import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useGodMode } from './useGodMode';
import { readAchievements } from '../lib/achievements';
import { isSeasonCheat } from '../lib/season';
import { GOD_COINS } from '../lib/testCode';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: ReturnType<typeof createRoot> | null = null;
let container: HTMLDivElement | null = null;

beforeEach(() => {
  localStorage.clear();
  vi.stubEnv('VITE_SKIP_AUTH', 'false');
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
  vi.unstubAllEnvs();
});

const mountGodMode = (cloudEnabled: boolean) => {
  let godMode = false;
  let coins = 1000;
  let health = 80;
  let activate!: () => Promise<string>;

  const Harness = () => {
    const hook = useGodMode({
      godMode,
      setGodMode: (next) => {
        godMode = typeof next === 'function' ? next(godMode) : next;
      },
      coins,
      setCoins: (next) => {
        coins = typeof next === 'function' ? next(coins) : next;
      },
      health,
      setHealth: (next) => {
        health = typeof next === 'function' ? next(health) : next;
      },
      isRegistered: true,
      setDisease: () => {},
      cloud: { enabled: cloudEnabled },
      familyClass: { id: 'commoner' },
      autoPlayCreditsIfComplete: () => {},
    });
    activate = hook.activateGodMode;
    return null;
  };

  act(() => {
    root!.render(createElement(Harness));
  });

  return {
    activate: () => activate(),
    state: () => ({ godMode, coins, health }),
  };
};

describe('测试兑换码防绕过（Issue #40）', () => {
  it('未登录或未验证邮箱账号拒绝兑换测试码，不解锁成就也不加钱', async () => {
    const { activate, state } = mountGodMode(false);
    const msg = await activate();
    expect(msg).toContain('登录已验证的邮箱账号');
    expect(state()).toMatchObject({ godMode: false, coins: 1000 });
    expect(Object.keys(readAchievements())).toEqual([]);
    expect(isSeasonCheat()).toBe(false);
  });

  it('已验证账号离线（服务器登记失败）时拒绝兑换测试码，不解锁成就', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('offline'))));
    const { activate, state } = mountGodMode(true);
    const msg = await activate();
    expect(msg).toContain('无法连接服务器');
    expect(state()).toMatchObject({ godMode: false, coins: 1000 });
    expect(Object.keys(readAchievements())).toEqual([]);
    expect(isSeasonCheat()).toBe(false);
  });

  it('已验证账号在线且服务器确认写入 cheat=1 后，才激活上帝模式并解锁成就', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url === '/api/season/cheat') {
        return new Response(JSON.stringify({ ok: true, season: 'S1', cheat: true }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(JSON.stringify({ ok: true, score: 100, completedMs: null }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });
    vi.stubGlobal('fetch', fetchMock);

    const { activate, state } = mountGodMode(true);
    await act(async () => {
      await activate();
    });

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/season/cheat',
      expect.objectContaining({ method: 'POST' }),
    );
    expect(state()).toMatchObject({ godMode: true, coins: GOD_COINS, health: 100 });
    expect(Object.keys(readAchievements()).length).toBeGreaterThan(0);
    expect(isSeasonCheat()).toBe(true);
  });

  it('本地开发跳过登录模式（VITE_SKIP_AUTH=true）允许离线激活测试码', async () => {
    vi.stubEnv('VITE_SKIP_AUTH', 'true');
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('offline'))));
    const { activate, state } = mountGodMode(false);
    await act(async () => {
      await activate();
    });
    expect(state()).toMatchObject({ godMode: true, coins: GOD_COINS });
    expect(isSeasonCheat()).toBe(true);
  });
});
