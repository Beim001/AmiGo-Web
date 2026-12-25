// 云端存档与账号数据管理 Worker 路由：版本乐观锁、内容校验、原子历史归档、导出、删除与注销账号

import type { Context, Hono } from 'hono';
import {
  SAVE_HISTORY_LIMIT,
  buildSaveExportPayload,
  hasSaveCheatFlag,
  serializeSaveRecord,
  summarizeSaveSnapshot,
  validateSaveSnapshot,
} from '../../src/lib/saveSchema';
import { currentSeason } from '../../src/data/seasons';

/** 存档路由所需的最小用户行字段 */
export interface SaveUserRow {
  id: string;
  email: string;
  password_hash: string;
  password_salt: string;
  display_name: string;
  email_verified: number;
}

/** 存档路由所需的 Worker 绑定环境 */
export interface SaveEnv {
  DB: D1Database;
}

/** 注入存档路由的认证、限流与响应辅助依赖 */
export interface SaveRouteDeps<E extends SaveEnv, U extends SaveUserRow> {
  requireVerifiedUser: (
    c: Context<{ Bindings: E }>,
  ) => Promise<{ user: U; error?: undefined } | { user?: undefined; error: Response }>;
  verifyPassword: (password: string, hashHex: string, saltHex: string) => Promise<boolean>;
  clearSessionCookie: (c: Context<{ Bindings: E }>) => void;
  rateLimit: (db: D1Database, key: string, limit: number, windowSec: number) => Promise<boolean>;
  readJson: (c: Context<{ Bindings: E }>) => Promise<Record<string, unknown>>;
  fail: (
    c: Context<{ Bindings: E }>,
    status: 400 | 401 | 403 | 404 | 409 | 413 | 429,
    code: string,
    extra?: Record<string, unknown>,
  ) => Response;
}

const SAVE_WRITES_PER_MINUTE = 30;
const SAVE_READS_PER_MINUTE = 30;
const SAVE_RESTORES_PER_MINUTE = 10;
const ACCOUNT_DELETE_ATTEMPTS_PER_HOUR = 5;

interface SaveRow {
  data: string;
  version: number;
  updated_at: number;
}

interface SaveHistoryRow {
  version: number;
  data: string;
  saved_at: number;
}

const parseStrictBaseVersion = (raw: unknown, allowUndefined: boolean): number | null => {
  if (raw === undefined) {
    return allowUndefined ? 0 : null;
  }
  if (typeof raw !== 'number' || !Number.isInteger(raw) || raw < 0) {
    return null;
  }
  return raw;
};

const markSeasonCheatStmt = (db: D1Database, userId: string, now: number) =>
  db
    .prepare(
      `INSERT INTO season_scores (user_id, season, score, completed_ms, lazy, cheat, updated_at)
       VALUES (?, ?, 0, NULL, 0, 1, ?)
       ON CONFLICT(user_id, season) DO UPDATE SET
         cheat = 1,
         updated_at = excluded.updated_at`,
    )
    .bind(userId, currentSeason().id, now);

/** 原子执行：先按精确版本号归档旧快照，再更新当前存档，最后修剪历史快照保留最近 N 份；若含作弊标记则同步记录 */
const atomicUpdateAndArchive = async (
  db: D1Database,
  userId: string,
  baseVersion: number,
  nextData: string,
  now: number,
  markCheat: boolean,
): Promise<boolean> => {
  const statements = [
    db
      .prepare(
        `INSERT OR IGNORE INTO save_history (user_id, version, data, saved_at)
         SELECT user_id, version, data, updated_at FROM saves WHERE user_id = ? AND version = ?`,
      )
      .bind(userId, baseVersion),
    db
      .prepare('UPDATE saves SET data = ?, version = version + 1, updated_at = ? WHERE user_id = ? AND version = ?')
      .bind(nextData, now, userId, baseVersion),
    db
      .prepare(
        `DELETE FROM save_history
         WHERE user_id = ?
           AND version NOT IN (
             SELECT version FROM save_history WHERE user_id = ? ORDER BY version DESC LIMIT ?
           )`,
      )
      .bind(userId, userId, SAVE_HISTORY_LIMIT),
  ];
  const [, updated] = await db.batch(statements);
  if (updated.meta.changes > 0 && markCheat) {
    await markSeasonCheatStmt(db, userId, now).run();
  }
  return updated.meta.changes > 0;
};

/** 在 Hono 应用上注册云端存档与账号数据管理路由 */
export const registerSaveRoutes = <E extends SaveEnv, U extends SaveUserRow>(
  app: Hono<{ Bindings: E }>,
  deps: SaveRouteDeps<E, U>,
) => {
  const { requireVerifiedUser, verifyPassword, clearSessionCookie, rateLimit, readJson, fail } = deps;

  /** 读取当前登录账号的云端存档与版本元信息 */
  app.get('/api/save', async (c) => {
    const { user, error } = await requireVerifiedUser(c);
    if (error) {
      return error;
    }
    const [row, histCount] = await Promise.all([
      c.env.DB.prepare('SELECT data, version, updated_at FROM saves WHERE user_id = ?')
        .bind(user.id)
        .first<SaveRow>(),
      c.env.DB.prepare('SELECT COUNT(*) AS n FROM save_history WHERE user_id = ?')
        .bind(user.id)
        .first<{ n: number }>(),
    ]);
    return c.json({
      ok: true,
      data: row?.data ?? null,
      version: row?.version ?? 0,
      updatedAt: row?.updated_at ?? null,
      historyCount: histCount?.n ?? 0,
    });
  });

  /** 写入云端存档：严格校验大小与白名单内容，规范化序列化并原子归档上一版本 */
  app.put('/api/save', async (c) => {
    const { user, error } = await requireVerifiedUser(c);
    if (error) {
      return error;
    }
    if (!(await rateLimit(c.env.DB, `save:put:${user.id}`, SAVE_WRITES_PER_MINUTE, 60))) {
      return fail(c, 429, 'TOO_MANY_REQUESTS');
    }

    const body = await readJson(c);
    const data = body.data;
    const baseVersion = parseStrictBaseVersion(body.baseVersion, true);
    if (typeof data !== 'string' || baseVersion === null) {
      return fail(c, 400, 'BAD_REQUEST');
    }

    const checked = validateSaveSnapshot(data);
    if (!checked.ok) {
      if (checked.code === 'SAVE_TOO_LARGE') {
        return fail(c, 413, 'SAVE_TOO_LARGE');
      }
      return fail(c, 400, 'INVALID_SAVE_DATA');
    }
    const normalizedData = serializeSaveRecord(checked.record);
    const markCheat = hasSaveCheatFlag(checked.record);

    const now = Date.now();
    if (baseVersion === 0) {
      const inserted = await c.env.DB.prepare(
        'INSERT INTO saves (user_id, data, version, updated_at) VALUES (?, ?, 1, ?) ON CONFLICT(user_id) DO NOTHING',
      )
        .bind(user.id, normalizedData, now)
        .run();
      if (inserted.meta.changes === 0) {
        const current = await c.env.DB.prepare('SELECT version, updated_at FROM saves WHERE user_id = ?')
          .bind(user.id)
          .first<{ version: number; updated_at: number }>();
        return fail(c, 409, 'SAVE_CONFLICT', {
          version: current?.version ?? 0,
          updatedAt: current?.updated_at ?? null,
        });
      }
      if (markCheat) {
        await markSeasonCheatStmt(c.env.DB, user.id, now).run();
      }
      return c.json({ ok: true, version: 1, updatedAt: now });
    }

    const ok = await atomicUpdateAndArchive(c.env.DB, user.id, baseVersion, normalizedData, now, markCheat);
    if (!ok) {
      const current = await c.env.DB.prepare('SELECT version, updated_at FROM saves WHERE user_id = ?')
        .bind(user.id)
        .first<{ version: number; updated_at: number }>();
      return fail(c, 409, 'SAVE_CONFLICT', {
        version: current?.version ?? 0,
        updatedAt: current?.updated_at ?? null,
      });
    }

    return c.json({ ok: true, version: baseVersion + 1, updatedAt: now });
  });

  /** 删除当前账号的云端存档与全部历史快照（保留账号本身） */
  app.delete('/api/save', async (c) => {
    const { user, error } = await requireVerifiedUser(c);
    if (error) {
      return error;
    }
    await c.env.DB.batch([
      c.env.DB.prepare('DELETE FROM save_history WHERE user_id = ?').bind(user.id),
      c.env.DB.prepare('DELETE FROM saves WHERE user_id = ?').bind(user.id),
    ]);
    return c.json({ ok: true });
  });

  /** 列出当前账号保留的最近历史快照摘要（最多 SAVE_HISTORY_LIMIT 条） */
  app.get('/api/save/history', async (c) => {
    const { user, error } = await requireVerifiedUser(c);
    if (error) {
      return error;
    }
    if (!(await rateLimit(c.env.DB, `save:history:${user.id}`, SAVE_READS_PER_MINUTE, 60))) {
      return fail(c, 429, 'TOO_MANY_REQUESTS');
    }
    const rows = (
      await c.env.DB.prepare(
        'SELECT version, data, saved_at FROM save_history WHERE user_id = ? ORDER BY version DESC LIMIT ?',
      )
        .bind(user.id, SAVE_HISTORY_LIMIT)
        .all<SaveHistoryRow>()
    ).results ?? [];

    return c.json({
      ok: true,
      limit: SAVE_HISTORY_LIMIT,
      history: rows.map((row) => ({
        version: row.version,
        savedAt: row.saved_at,
        summary: summarizeSaveSnapshot(row.data),
      })),
    });
  });

  /** 从历史快照恢复存档：按 baseVersion 校验防止并发覆盖，并原子归档被替换的当前存档 */
  app.post('/api/save/history/:version/restore', async (c) => {
    const { user, error } = await requireVerifiedUser(c);
    if (error) {
      return error;
    }
    if (!(await rateLimit(c.env.DB, `save:restore:${user.id}`, SAVE_RESTORES_PER_MINUTE, 60))) {
      return fail(c, 429, 'TOO_MANY_REQUESTS');
    }

    const targetVersion = Number(c.req.param('version'));
    const body = await readJson(c);
    const baseVersion = parseStrictBaseVersion(body.baseVersion, false);
    if (!Number.isInteger(targetVersion) || targetVersion <= 0 || baseVersion === null) {
      return fail(c, 400, 'BAD_REQUEST');
    }

    const target = await c.env.DB.prepare(
      'SELECT version, data, saved_at FROM save_history WHERE user_id = ? AND version = ?',
    )
      .bind(user.id, targetVersion)
      .first<SaveHistoryRow>();
    if (!target) {
      return fail(c, 404, 'NOT_FOUND');
    }

    const checked = validateSaveSnapshot(target.data);
    if (!checked.ok) {
      return fail(c, 400, 'INVALID_SAVE_DATA');
    }
    const normalizedData = serializeSaveRecord(checked.record);
    const markCheat = hasSaveCheatFlag(checked.record);

    const now = Date.now();
    if (baseVersion === 0) {
      const inserted = await c.env.DB.prepare(
        'INSERT INTO saves (user_id, data, version, updated_at) VALUES (?, ?, 1, ?) ON CONFLICT(user_id) DO NOTHING',
      )
        .bind(user.id, normalizedData, now)
        .run();
      if (inserted.meta.changes === 0) {
        const current = await c.env.DB.prepare('SELECT version, updated_at FROM saves WHERE user_id = ?')
          .bind(user.id)
          .first<{ version: number; updated_at: number }>();
        return fail(c, 409, 'SAVE_CONFLICT', {
          version: current?.version ?? 0,
          updatedAt: current?.updated_at ?? null,
        });
      }
      if (markCheat) {
        await markSeasonCheatStmt(c.env.DB, user.id, now).run();
      }
      return c.json({ ok: true, data: normalizedData, version: 1, updatedAt: now });
    }

    const ok = await atomicUpdateAndArchive(c.env.DB, user.id, baseVersion, normalizedData, now, markCheat);
    if (!ok) {
      const current = await c.env.DB.prepare('SELECT version, updated_at FROM saves WHERE user_id = ?')
        .bind(user.id)
        .first<{ version: number; updated_at: number }>();
      return fail(c, 409, 'SAVE_CONFLICT', {
        version: current?.version ?? 0,
        updatedAt: current?.updated_at ?? null,
      });
    }

    return c.json({ ok: true, data: normalizedData, version: baseVersion + 1, updatedAt: now });
  });

  /** 导出当前账号的云端存档 JSON 备份（不含密码哈希、盐、会话令牌或其他玩家数据） */
  app.get('/api/save/export', async (c) => {
    const { user, error } = await requireVerifiedUser(c);
    if (error) {
      return error;
    }
    if (!(await rateLimit(c.env.DB, `save:export:${user.id}`, SAVE_READS_PER_MINUTE, 60))) {
      return fail(c, 429, 'TOO_MANY_REQUESTS');
    }
    const [row, historyRows] = await Promise.all([
      c.env.DB.prepare('SELECT data, version, updated_at FROM saves WHERE user_id = ?')
        .bind(user.id)
        .first<SaveRow>(),
      c.env.DB.prepare(
        'SELECT version, data, saved_at FROM save_history WHERE user_id = ? ORDER BY version DESC LIMIT ?',
      )
        .bind(user.id, SAVE_HISTORY_LIMIT)
        .all<SaveHistoryRow>(),
    ]);

    if (row && !validateSaveSnapshot(row.data).ok) {
      console.error('[云存档] 导出时发现异常存档数据', user.id, row.version);
      return fail(c, 400, 'INVALID_SAVE_DATA');
    }

    const payload = buildSaveExportPayload({
      source: 'cloud',
      snapshot: row?.data ?? '{}',
      version: row?.version ?? 0,
      updatedAt: row?.updated_at ?? null,
      account: {
        uid: user.id,
        displayName: user.display_name,
        emailVerified: user.email_verified === 1,
      },
      history: (historyRows.results ?? []).map((h) => ({
        version: h.version,
        savedAt: h.saved_at,
        summary: summarizeSaveSnapshot(h.data),
      })),
    });

    return c.json({ ok: true, exportData: payload });
  });

  /** 永久注销账号：核验当前密码后清除账号及其在服务器上的全部数据 */
  app.delete('/api/account', async (c) => {
    const { user, error } = await requireVerifiedUser(c);
    if (error) {
      return error;
    }
    if (!(await rateLimit(c.env.DB, `account:delete:${user.id}`, ACCOUNT_DELETE_ATTEMPTS_PER_HOUR, 3600))) {
      return fail(c, 429, 'TOO_MANY_REQUESTS');
    }

    const body = await readJson(c);
    const password = typeof body.password === 'string' ? body.password : '';
    if (!password) {
      return fail(c, 400, 'BAD_REQUEST');
    }
    if (!(await verifyPassword(password, user.password_hash, user.password_salt))) {
      return fail(c, 401, 'INVALID_CREDENTIALS');
    }

    await c.env.DB.batch([
      c.env.DB.prepare('DELETE FROM save_history WHERE user_id = ?').bind(user.id),
      c.env.DB.prepare('DELETE FROM saves WHERE user_id = ?').bind(user.id),
      c.env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(user.id),
      c.env.DB.prepare('DELETE FROM email_tokens WHERE user_id = ?').bind(user.id),
      c.env.DB.prepare('DELETE FROM completions WHERE user_id = ?').bind(user.id),
      c.env.DB.prepare('DELETE FROM season_reports WHERE target_id = ? OR reporter_id = ?').bind(user.id, user.id),
      c.env.DB.prepare('DELETE FROM season_scores WHERE user_id = ?').bind(user.id),
      c.env.DB.prepare('DELETE FROM social_post_reactions WHERE user_id = ?').bind(user.id),
      c.env.DB.prepare('DELETE FROM social_post_replies WHERE author_id = ?').bind(user.id),
      c.env.DB.prepare('DELETE FROM social_post_reports WHERE reporter_id = ?').bind(user.id),
      c.env.DB.prepare('DELETE FROM social_posts WHERE author_id = ?').bind(user.id),
      c.env.DB.prepare('DELETE FROM social_friendships WHERE user_low = ? OR user_high = ?').bind(user.id, user.id),
      c.env.DB.prepare('DELETE FROM users WHERE id = ?').bind(user.id),
    ]);

    clearSessionCookie(c);
    return c.json({ ok: true });
  });
};
