import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applySnapshot, clearLocalGameData, collectSnapshot, useCloudSave } from './cloudSave';
import { CloudConflictDialog } from '../components/CloudConflictDialog';
import type { AppUser } from './bilibiliToy';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: ReturnType<typeof createRoot> | null = null;
let container: HTMLDivElement | null = null;

const verifiedUser: AppUser = {
  uid: 'user-1',
  displayName: '测试玩家',
  photoURL: null,
  email: 'u1@example.com',
  emailVerified: true,
  providerData: [{ providerId: 'password' }],
};

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

beforeEach(() => {
  localStorage.clear();
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root?.unmount());
  root = null;
  container?.remove();
  container = null;
  vi.unstubAllGlobals();
});

describe('云存档快照与离线恢复冲突', () => {
  it('collectSnapshot 排除私有本机键，applySnapshot 拒绝非法快照且不破坏原数据', () => {
    localStorage.setItem('amigo_coins', '500');
    localStorage.setItem('amigo_active_user', '{"uid":"user-1"}');
    localStorage.setItem('amigo_settings', '{"bgm":false}');
    localStorage.setItem('amigo_cloud_version', '3');
    localStorage.setItem('ui_language', 'en');

    const snap = JSON.parse(collectSnapshot()) as Record<string, string>;
    expect(snap).toEqual({ amigo_coins: '500' });

    expect(() => applySnapshot('{"amigo_settings":"bad"}')).toThrow('INVALID_SAVE_DATA');
    expect(localStorage.getItem('amigo_coins')).toBe('500');
    expect(localStorage.getItem('amigo_settings')).toBe('{"bgm":false}');

    clearLocalGameData();
    expect(localStorage.getItem('amigo_coins')).toBeNull();
    expect(localStorage.getItem('amigo_cloud_version')).toBeNull();
    expect(localStorage.getItem('amigo_active_user')).toBe('{"uid":"user-1"}');
    expect(localStorage.getItem('amigo_settings')).toBe('{"bgm":false}');
  });

  it('离线启动后联网恢复时执行对齐，发现云端差异弹出对比冲突框而非静默覆盖', async () => {
    localStorage.setItem('amigo_is_registered', 'true');
    localStorage.setItem('amigo_player_name', '本机角色');
    localStorage.setItem('amigo_game_year', '1890');
    localStorage.setItem('amigo_game_month', '4');
    localStorage.setItem('amigo_coins', '8800');

    let online = false;
    const remoteData = JSON.stringify({
      amigo_is_registered: 'true',
      amigo_player_name: '云端角色',
      amigo_game_year: '1895',
      amigo_game_month: '9',
      amigo_coins: '99900',
    });

    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      if (!online) {
        throw new Error('offline');
      }
      if (String(input) === '/api/save') {
        return jsonResponse({
          ok: true,
          data: remoteData,
          version: 4,
          updatedAt: Date.now() - 60_000,
          historyCount: 2,
        });
      }
      return jsonResponse({ ok: false, code: 'NOT_FOUND' }, 404);
    });
    vi.stubGlobal('fetch', fetchMock);

    let latestCloud: ReturnType<typeof useCloudSave> | null = null;
    const Harness = () => {
      const cloud = useCloudSave(verifiedUser);
      latestCloud = cloud;
      return createElement(CloudConflictDialog, { cloud });
    };

    await act(async () => {
      root!.render(createElement(Harness));
    });

    expect(latestCloud!.status).toBe('offline');
    expect(latestCloud!.conflict).toBeNull();

    // 恢复网络并触发浏览器 online 事件
    online = true;
    await act(async () => {
      window.dispatchEvent(new Event('online'));
    });

    expect(latestCloud!.status).toBe('conflict');
    expect(latestCloud!.conflict).not.toBeNull();
    expect(container!.textContent).toContain('云端角色');
    expect(container!.textContent).toContain('本机角色');
    expect(container!.textContent).toContain('1895.09');
    expect(container!.textContent).toContain('1890.04');
    expect(container!.textContent).toContain('99,900');
    expect(container!.textContent).toContain('8,800');
  });

  it('删除云端存档后进入暂停态不静默回传，导入遇 409 冲突时不破坏原本地存档', async () => {
    localStorage.setItem('amigo_is_registered', 'true');
    localStorage.setItem('amigo_player_name', '原始本地角色');
    localStorage.setItem('amigo_coins', '1234');
    const initialSnap = collectSnapshot();

    let serverData: string | null = initialSnap;
    let serverVersion = 1;
    let putCalls = 0;

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        const method = init?.method ?? 'GET';
        if (url === '/api/save' && method === 'GET') {
          return jsonResponse({ ok: true, data: serverData, version: serverVersion, updatedAt: Date.now() });
        }
        if (url === '/api/save' && method === 'DELETE') {
          serverData = null;
          serverVersion = 0;
          return jsonResponse({ ok: true });
        }
        if (url === '/api/save' && method === 'PUT') {
          putCalls += 1;
          return jsonResponse({ ok: false, code: 'SAVE_CONFLICT', version: 9 }, 409);
        }
        return jsonResponse({ ok: false, code: 'NOT_FOUND' }, 404);
      }),
    );

    let latestCloud: ReturnType<typeof useCloudSave> | null = null;
    const Harness = () => {
      latestCloud = useCloudSave(verifiedUser);
      return null;
    };

    await act(async () => {
      root!.render(createElement(Harness));
    });
    expect(latestCloud!.status).toBe('synced');

    await act(async () => {
      await latestCloud!.deleteCloudSave();
    });
    expect(latestCloud!.status).toBe('paused');

    // 重新对齐时云端为空且处于暂停态，不会自动重新上传
    await act(async () => {
      await latestCloud!.syncWithServer();
    });
    expect(latestCloud!.status).toBe('paused');
    expect(putCalls).toBe(0);

    // 另一台设备上传了新存档，此时导入备份遇到 409，原始本地存档必须保持完好
    serverData = JSON.stringify({ amigo_is_registered: 'true', amigo_player_name: '远端新档', amigo_coins: '9999' });
    serverVersion = 9;
    let importResult: unknown = null;
    await act(async () => {
      importResult = await latestCloud!.importSave(
        JSON.stringify({ amigo_is_registered: 'true', amigo_player_name: '导入备份', amigo_coins: '5555' }),
      );
    });
    expect(importResult).toEqual({ ok: false, code: 'SAVE_CONFLICT' });
    expect(localStorage.getItem('amigo_player_name')).toBe('原始本地角色');
    expect(localStorage.getItem('amigo_coins')).toBe('1234');
  });
});
