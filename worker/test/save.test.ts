import { env } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { client, verifiedAccount } from './client';
import { MAX_SAVE_CHARS, SAVE_HISTORY_LIMIT, serializeSaveRecord } from '../../src/lib/saveSchema';

const saveJson = (coins: number, extra: Record<string, string> = {}) =>
  serializeSaveRecord({
    amigo_is_registered: 'true',
    amigo_player_name: '测试市民',
    amigo_game_year: '1888',
    amigo_game_month: '6',
    amigo_coins: String(coins),
    ...extra,
  });

describe('云存档', () => {
  it('按版本号写入：基于旧版本的写入返回 409 并告知服务器上的最新版本', async () => {
    const a = await verifiedAccount();
    const first = await a.req('PUT', '/api/save', { data: saveJson(1), baseVersion: 0 });
    const second = await a.req('PUT', '/api/save', { data: saveJson(2), baseVersion: first.data.version });
    const stale = await a.req('PUT', '/api/save', { data: saveJson(3), baseVersion: first.data.version });

    expect(second.data.version).toBe(first.data.version + 1);
    expect(stale.status).toBe(409);
    expect(stale.data).toMatchObject({ code: 'SAVE_CONFLICT', version: second.data.version });
    expect((await a.req('GET', '/api/save')).data).toMatchObject({
      data: saveJson(2),
      version: second.data.version,
      historyCount: 1,
    });
  });

  it('另一台设备首次上传时，若服务器已有存档则返回 409', async () => {
    const a = await verifiedAccount();
    await a.req('PUT', '/api/save', { data: '{}', baseVersion: 0 });
    expect((await a.req('PUT', '/api/save', { data: '{}', baseVersion: 0 })).status).toBe(409);
  });

  it('校验存档大小与内容白名单：拒绝非法 JSON、私有键与超大载荷', async () => {
    const a = await verifiedAccount();
    expect((await a.req('PUT', '/api/save', { data: 'not-json', baseVersion: 0 })).status).toBe(400);
    expect((await a.req('PUT', '/api/save', { data: '{"amigo_coins":100}', baseVersion: 0 })).status).toBe(400);
    expect((await a.req('PUT', '/api/save', { data: '{"amigo_active_user":"x"}', baseVersion: 0 })).status).toBe(400);
    expect((await a.req('PUT', '/api/save', { data: '{"amigo_cloud_owner":"x"}', baseVersion: 0 })).status).toBe(400);
    expect((await a.req('PUT', '/api/save', { data: '{"unknown":"1"}', baseVersion: 0 })).status).toBe(400);

    const oversized = JSON.stringify({ amigo_big: 'a'.repeat(MAX_SAVE_CHARS) });
    expect((await a.req('PUT', '/api/save', { data: oversized, baseVersion: 0 })).status).toBe(413);
  });

  it('存档、历史快照、导出与删除严格按账号隔离', async () => {
    const a = await verifiedAccount();
    const b = await verifiedAccount();
    const v1 = await a.req('PUT', '/api/save', { data: saveJson(100), baseVersion: 0 });
    await a.req('PUT', '/api/save', { data: saveJson(200), baseVersion: v1.data.version });

    expect((await b.req('GET', '/api/save')).data.data).toBeNull();
    expect((await b.req('GET', '/api/save/history')).data.history).toEqual([]);
    expect((await b.req('POST', '/api/save/history/1/restore', { baseVersion: 0 })).status).toBe(404);
    expect((await b.req('GET', '/api/save/export')).data.exportData.save).toEqual({});
  });

  it('历史快照最多保留最近 5 份，支持按乐观锁恢复并归档旧当前版本', async () => {
    const a = await verifiedAccount();
    let version = 0;
    for (let i = 1; i <= SAVE_HISTORY_LIMIT + 3; i++) {
      const res = await a.req('PUT', '/api/save', { data: saveJson(i * 100), baseVersion: version });
      expect(res.status).toBe(200);
      version = res.data.version;
    }

    const hist = await a.req('GET', '/api/save/history');
    expect(hist.status).toBe(200);
    expect(hist.data.history.length).toBe(SAVE_HISTORY_LIMIT);
    expect(hist.data.history.map((h: { version: number }) => h.version)).toEqual([7, 6, 5, 4, 3]);
    expect(hist.data.history[0].summary.coins).toBe(700);

    // 传入过期的 baseVersion 拒绝恢复并返回 409
    expect((await a.req('POST', '/api/save/history/5/restore', { baseVersion: version - 1 })).status).toBe(409);

    // 正确 baseVersion 恢复第 5 版，生成新版本并把原第 8 版归档进历史
    const restored = await a.req('POST', '/api/save/history/5/restore', { baseVersion: version });
    expect(restored.status).toBe(200);
    expect(restored.data.version).toBe(version + 1);
    expect(JSON.parse(restored.data.data).amigo_coins).toBe('500');

    const histAfter = await a.req('GET', '/api/save/history');
    expect(histAfter.data.history[0].version).toBe(version);
  });

  it('支持导出存档 JSON（不含凭证）与删除云端存档及历史', async () => {
    const a = await verifiedAccount('export-owner@example.com');
    const v1 = await a.req('PUT', '/api/save', { data: saveJson(321), baseVersion: 0 });
    await a.req('PUT', '/api/save', { data: saveJson(654), baseVersion: v1.data.version });

    const exp = await a.req('GET', '/api/save/export');
    expect(exp.status).toBe(200);
    expect(exp.data.exportData).toMatchObject({
      format: 'amigo-save-export',
      source: 'cloud',
      version: 2,
      account: { uid: a.uid, displayName: 'export-owner', emailVerified: true },
    });
    expect(exp.data.exportData.save.amigo_coins).toBe('654');
    expect(exp.data.exportData.history.length).toBe(1);
    expect(JSON.stringify(exp.data)).not.toContain('password_hash');
    expect(JSON.stringify(exp.data)).not.toContain('password_salt');

    expect((await a.req('DELETE', '/api/save')).status).toBe(200);
    expect((await a.req('GET', '/api/save')).data).toMatchObject({ data: null, version: 0, historyCount: 0 });
    expect((await a.req('GET', '/api/save/history')).data.history).toEqual([]);
  });

  it('上传含上帝模式或测试码标记的存档时，服务端自动标记本赛季作弊并排除排行', async () => {
    const a = await verifiedAccount();
    const put = await a.req('PUT', '/api/save', {
      data: saveJson(1_000_000_000, { amigo_god_mode: 'true' }),
      baseVersion: 0,
    });
    expect(put.status).toBe(200);
    expect((await a.req('POST', '/api/achievements/complete')).status).toBe(403);
  });

  it('未验证邮箱的账号不能使用云存档、历史、导出与注销接口', async () => {
    const u = client();
    await u.req('POST', '/api/auth/register', { email: 'nosave@example.com', password: 'secret123' });
    expect((await u.req('GET', '/api/save')).status).toBe(403);
    expect((await u.req('GET', '/api/save/history')).status).toBe(403);
    expect((await u.req('GET', '/api/save/export')).status).toBe(403);
    expect((await u.req('DELETE', '/api/save')).status).toBe(403);
    expect((await u.req('DELETE', '/api/account', { password: 'secret123' })).status).toBe(403);
  });
});

describe('账号与注销删除', () => {
  it('同一邮箱不能重复注册，邮箱大小写视为相同', async () => {
    await verifiedAccount('dup@example.com');
    const r = await client().req('POST', '/api/auth/register', { email: 'DUP@example.com', password: 'secret123' });
    expect(r.status).toBe(409);
  });

  it('密码错误时登录失败，正确时成功', async () => {
    await verifiedAccount('login@example.com');
    const wrong = await client().req('POST', '/api/auth/login', { email: 'login@example.com', password: 'wrong-password' });
    const right = await client().req('POST', '/api/auth/login', { email: 'login@example.com', password: 'secret123' });
    expect(wrong.status).toBe(401);
    expect(right.data.user.emailVerified).toBe(true);
  });

  it('注销账号必须核验当前密码，通过后清除存档、历史、动态与会话', async () => {
    const a = await verifiedAccount('delete-me@example.com');
    const v1 = await a.req('PUT', '/api/save', { data: saveJson(111), baseVersion: 0 });
    await a.req('PUT', '/api/save', { data: saveJson(222), baseVersion: v1.data.version });
    await a.req('POST', '/api/posts', { text: '注销前发布的动态' });

    expect((await a.req('DELETE', '/api/account', { password: 'wrong' })).status).toBe(401);

    const del = await a.req('DELETE', '/api/account', { password: 'secret123' });
    expect(del.status).toBe(200);
    expect((await a.req('GET', '/api/auth/me')).status).toBe(401);

    const [saveRow, histRow, postRow] = await Promise.all([
      env.DB.prepare('SELECT 1 AS x FROM saves WHERE user_id = ?').bind(a.uid).first(),
      env.DB.prepare('SELECT 1 AS x FROM save_history WHERE user_id = ?').bind(a.uid).first(),
      env.DB.prepare('SELECT 1 AS x FROM social_posts WHERE author_id = ?').bind(a.uid).first(),
    ]);
    expect(saveRow).toBeNull();
    expect(histRow).toBeNull();
    expect(postRow).toBeNull();
  });
});
