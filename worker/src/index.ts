// AmiGO 后端：Cloudflare Worker（账号、邮箱验证、找回密码、云存档）
// 同一个 Worker 也负责托管前端静态文件（dist/），接口统一在 /api/* 下。

import { Hono, type Context } from 'hono';
import { getCookie, setCookie, deleteCookie } from 'hono/cookie';
import { hashPassword, verifyPassword, generateToken, sha256Hex, PBKDF2_ITERATIONS } from './crypto';
import { currentSeason } from '../../src/data/seasons';
import {
  clampPostLimit,
  decodePostCursor,
  encodePostCursor,
  isPostModerateAction,
  isPostReportReason,
  validatePostInput,
} from '../../src/lib/socialPost';

export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  /** 站点地址，用于邮件中的链接，例如 https://www.aminoac.com（本地为 http://localhost:3000） */
  APP_URL?: string;
  /** 发件人，例如 "AmiGO <noreply@auth.aminoac.com>"；与 RESEND_API_KEY 都配置后才真正发信 */
  MAIL_FROM?: string;
  RESEND_API_KEY?: string;
  /** 'true' 时在接口响应里附带邮件链接，便于本地测试；线上不要开启 */
  DEV_MODE?: string;
  /** Resend 使用的邮件模板 */
  RESEND_TEMPLATE_ID?: string;
  /** 管理员邮箱，逗号分隔；这些已验证账号可以查看举报、隐藏或恢复赛季成绩 */
  ADMIN_EMAILS?: string;
}

type AppContext = Context<{ Bindings: Env }>;

const SESSION_COOKIE = 'amigo_session';
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const VERIFY_TTL_MS = 24 * 60 * 60 * 1000;
const RESET_TTL_MS = 60 * 60 * 1000;
const MAX_SAVE_CHARS = 1_000_000;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface UserRow {
  id: string;
  email: string;
  password_hash: string;
  password_salt: string;
  display_name: string;
  email_verified: number;
  created_at: number;
}

const publicUser = (u: UserRow) => ({
  uid: u.id,
  email: u.email,
  displayName: u.display_name,
  emailVerified: u.email_verified === 1,
});

const fail = (c: AppContext, status: 400 | 401 | 403 | 404 | 409 | 413 | 429, code: string, extra: Record<string, unknown> = {}) =>
  c.json({ ok: false, code, ...extra }, status);

const readJson = async (c: AppContext): Promise<Record<string, unknown>> => {
  try {
    const body = await c.req.json();
    return body && typeof body === 'object' ? (body as Record<string, unknown>) : {};
  } catch {
    return {};
  }
};

const clientIp = (c: AppContext) => c.req.header('CF-Connecting-IP') || 'local';
const appUrl = (c: AppContext) => (c.env.APP_URL || new URL(c.req.url).origin).replace(/\/+$/, '');
const isDev = (c: AppContext) => c.env.DEV_MODE === 'true';

// ---------- 限流（固定时间窗口） ----------

const rateLimit = async (db: D1Database, key: string, limit: number, windowSec: number): Promise<boolean> => {
  const now = Date.now();
  const row = await db.prepare('SELECT window_start, count FROM rate_limits WHERE key = ?').bind(key).first<{ window_start: number; count: number }>();
  if (!row || now - row.window_start >= windowSec * 1000) {
    await db.prepare('INSERT OR REPLACE INTO rate_limits (key, window_start, count) VALUES (?, ?, 1)').bind(key, now).run();
    return true;
  }
  if (row.count >= limit) return false;
  await db.prepare('UPDATE rate_limits SET count = count + 1 WHERE key = ?').bind(key).run();
  return true;
};

// ---------- 会话 ----------

const createSession = async (c: AppContext, userId: string) => {
  const token = generateToken();
  const now = Date.now();
  await c.env.DB.batch([
    c.env.DB.prepare('DELETE FROM sessions WHERE expires_at < ?').bind(now),
    c.env.DB.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)').bind(await sha256Hex(token), userId, now + SESSION_TTL_MS),
  ]);
  setCookie(c, SESSION_COOKIE, token, {
    httpOnly: true,
    // 线上为 HTTPS；本地开发经 Vite 转发时是 HTTP，Secure Cookie 会被手机等局域网设备拒收
    secure: new URL(c.req.url).protocol === 'https:',
    sameSite: 'Lax',
    path: '/',
    maxAge: SESSION_TTL_MS / 1000,
  });
};

const currentUser = async (c: AppContext): Promise<UserRow | null> => {
  const token = getCookie(c, SESSION_COOKIE);
  if (!token) return null;
  return c.env.DB.prepare(
    `SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ? AND s.expires_at > ?`,
  )
    .bind(await sha256Hex(token), Date.now())
    .first<UserRow>();
};

// ---------- 邮件 ----------

const createEmailToken = async (db: D1Database, userId: string, kind: 'verify' | 'reset') => {
  const token = generateToken();
  const ttl = kind === 'verify' ? VERIFY_TTL_MS : RESET_TTL_MS;
  await db
    .prepare('INSERT INTO email_tokens (token_hash, user_id, kind, expires_at) VALUES (?, ?, ?, ?)')
    .bind(await sha256Hex(token), userId, kind, Date.now() + ttl)
    .run();
  return token;
};

const mailLayout = (title: string, body: string, link: string, linkText: string) => `
<div style="font-family:sans-serif;max-width:480px;margin:auto;padding:24px;border:2px solid #222;border-radius:12px">
  <h2 style="margin-top:0">${title}</h2>
  <p>${body}</p>
  <p><a href="${link}" style="display:inline-block;background:#facc15;color:#000;padding:10px 18px;border-radius:8px;font-weight:bold;text-decoration:none">${linkText}</a></p>
  <p style="color:#666;font-size:12px">如果按钮无法点击，请复制以下链接到浏览器打开：<br>${link}</p>
  <p style="color:#666;font-size:12px">如果这不是你的操作，请忽略本邮件。—— AmiGO Lite</p>
</div>`;

/** 已配置 Resend 时真正发信；否则只打印到控制台（本地开发） */
const sendMail = async (env: Env, to: string, subject: string, html: string, link: string): Promise<void> => {
  if (!env.RESEND_API_KEY || !env.MAIL_FROM) {
    console.log(`[开发模式·未发送邮件] 收件人 ${to}｜${subject}｜${link}`);
    return;
  }
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: env.MAIL_FROM, to, subject, html }),
  });
  if (!res.ok) console.error(`[邮件发送失败] ${res.status} ${await res.text()}`);
};

const sendVerifyMail = async (c: AppContext, user: UserRow) => {
  const token = await createEmailToken(c.env.DB, user.id, 'verify');
  const link = `${appUrl(c)}/api/auth/verify?token=${token}`;
  await sendMail(c.env, user.email, '验证你的 AmiGO 账号邮箱', mailLayout('欢迎来到 AmiGO Lite', `${user.display_name}，请点击下方按钮验证邮箱，链接 24 小时内有效。`, link, '验证邮箱'), link);
  return link;
};

// ---------- 路由 ----------

const app = new Hono<{ Bindings: Env }>();

app.post('/api/auth/register', async (c) => {
  const body = await readJson(c);
  const email = String(body.email ?? '').trim().toLowerCase();
  const password = String(body.password ?? '');
  const displayName = String(body.displayName ?? '').trim().slice(0, 20) || email.split('@')[0];

  if (!EMAIL_RE.test(email) || email.length > 254) return fail(c, 400, 'INVALID_EMAIL');
  if (password.length < 6 || password.length > 128) return fail(c, 400, 'WEAK_PASSWORD');
  if (!(await rateLimit(c.env.DB, `register:ip:${clientIp(c)}`, 5, 3600))) return fail(c, 429, 'TOO_MANY_REQUESTS');

  const exists = await c.env.DB.prepare('SELECT id FROM users WHERE email = ?').bind(email).first();
  if (exists) return fail(c, 409, 'EMAIL_IN_USE');

  const { hash, salt } = await hashPassword(password);
  const user: UserRow = {
    id: crypto.randomUUID(),
    email,
    password_hash: hash,
    password_salt: salt,
    display_name: displayName,
    email_verified: 0,
    created_at: Date.now(),
  };
  await c.env.DB.prepare(
    'INSERT INTO users (id, email, password_hash, password_salt, display_name, email_verified, created_at) VALUES (?, ?, ?, ?, ?, 0, ?)',
  )
    .bind(user.id, user.email, user.password_hash, user.password_salt, user.display_name, user.created_at)
    .run();

  await createSession(c, user.id);
  const link = await sendVerifyMail(c, user);
  return c.json({ ok: true, user: publicUser(user), ...(isDev(c) ? { devLink: link } : {}) });
});

app.post('/api/auth/login', async (c) => {
  const body = await readJson(c);
  const email = String(body.email ?? '').trim().toLowerCase();
  const password = String(body.password ?? '');

  if (
    !(await rateLimit(c.env.DB, `login:ip:${clientIp(c)}`, 20, 600)) ||
    !(await rateLimit(c.env.DB, `login:email:${email}`, 5, 600))
  ) {
    return fail(c, 429, 'TOO_MANY_REQUESTS');
  }

  const user = await c.env.DB.prepare('SELECT * FROM users WHERE email = ?').bind(email).first<UserRow>();
  if (!user) {
    // 账号不存在时也做一次哈希，避免通过响应时间判断邮箱是否注册
    await hashPassword(password, PBKDF2_ITERATIONS);
    return fail(c, 401, 'INVALID_CREDENTIALS');
  }
  if (!(await verifyPassword(password, user.password_hash, user.password_salt))) return fail(c, 401, 'INVALID_CREDENTIALS');

  await createSession(c, user.id);
  return c.json({ ok: true, user: publicUser(user) });
});

app.post('/api/auth/logout', async (c) => {
  const token = getCookie(c, SESSION_COOKIE);
  if (token) await c.env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await sha256Hex(token)).run();
  deleteCookie(c, SESSION_COOKIE, { path: '/', secure: new URL(c.req.url).protocol === 'https:' });
  return c.json({ ok: true });
});

app.get('/api/auth/me', async (c) => {
  const user = await currentUser(c);
  if (!user) return fail(c, 401, 'UNAUTHORIZED');
  return c.json({ ok: true, user: publicUser(user) });
});

app.post('/api/auth/resend-verification', async (c) => {
  const user = await currentUser(c);
  if (!user) return fail(c, 401, 'UNAUTHORIZED');
  if (user.email_verified === 1) return c.json({ ok: true, alreadyVerified: true });
  if (!(await rateLimit(c.env.DB, `verify-mail:${user.id}`, 3, 600))) return fail(c, 429, 'TOO_MANY_REQUESTS');
  const link = await sendVerifyMail(c, user);
  return c.json({ ok: true, ...(isDev(c) ? { devLink: link } : {}) });
});

app.get('/api/auth/verify', async (c) => {
  const token = c.req.query('token') || '';
  const row = await c.env.DB.prepare(
    "SELECT user_id FROM email_tokens WHERE token_hash = ? AND kind = 'verify' AND used_at IS NULL AND expires_at > ?",
  )
    .bind(await sha256Hex(token), Date.now())
    .first<{ user_id: string }>();
  if (!row) return c.redirect(`${appUrl(c)}/?verify_error=1`, 302);

  await c.env.DB.batch([
    c.env.DB.prepare('UPDATE users SET email_verified = 1 WHERE id = ?').bind(row.user_id),
    c.env.DB.prepare("UPDATE email_tokens SET used_at = ? WHERE user_id = ? AND kind = 'verify' AND used_at IS NULL").bind(Date.now(), row.user_id),
  ]);
  return c.redirect(`${appUrl(c)}/?verified=1`, 302);
});

app.post('/api/auth/request-password-reset', async (c) => {
  const body = await readJson(c);
  const email = String(body.email ?? '').trim().toLowerCase();
  if (!EMAIL_RE.test(email)) return fail(c, 400, 'INVALID_EMAIL');
  if (
    !(await rateLimit(c.env.DB, `reset:ip:${clientIp(c)}`, 5, 3600)) ||
    !(await rateLimit(c.env.DB, `reset:email:${email}`, 3, 3600))
  ) {
    return fail(c, 429, 'TOO_MANY_REQUESTS');
  }

  // 无论邮箱是否注册都返回成功，避免被用来探测邮箱
  const user = await c.env.DB.prepare('SELECT * FROM users WHERE email = ?').bind(email).first<UserRow>();
  let link: string | undefined;
  if (user) {
    const token = await createEmailToken(c.env.DB, user.id, 'reset');
    link = `${appUrl(c)}/?reset_token=${token}`;
    await sendMail(c.env, user.email, '重置你的 AmiGO 账号密码', mailLayout('重置密码', `${user.display_name}，请点击下方按钮设置新密码，链接 1 小时内有效。`, link, '设置新密码'), link);
  }
  return c.json({ ok: true, ...(isDev(c) && link ? { devLink: link } : {}) });
});

app.post('/api/auth/reset-password', async (c) => {
  const body = await readJson(c);
  const token = String(body.token ?? '');
  const password = String(body.password ?? '');
  if (password.length < 6 || password.length > 128) return fail(c, 400, 'WEAK_PASSWORD');

  const row = await c.env.DB.prepare(
    "SELECT user_id FROM email_tokens WHERE token_hash = ? AND kind = 'reset' AND used_at IS NULL AND expires_at > ?",
  )
    .bind(await sha256Hex(token), Date.now())
    .first<{ user_id: string }>();
  if (!row) return fail(c, 400, 'INVALID_TOKEN');

  const { hash, salt } = await hashPassword(password);
  await c.env.DB.batch([
    c.env.DB.prepare('UPDATE users SET password_hash = ?, password_salt = ? WHERE id = ?').bind(hash, salt, row.user_id),
    c.env.DB.prepare("UPDATE email_tokens SET used_at = ? WHERE user_id = ? AND kind = 'reset' AND used_at IS NULL").bind(Date.now(), row.user_id),
    // 改密码后让所有已登录设备失效
    c.env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(row.user_id),
  ]);
  return c.json({ ok: true });
});

// ---------- 云存档 ----------

const requireVerifiedUser = async (c: AppContext) => {
  const user = await currentUser(c);
  if (!user) return { error: fail(c, 401, 'UNAUTHORIZED') };
  if (user.email_verified !== 1) return { error: fail(c, 403, 'EMAIL_NOT_VERIFIED') };
  return { user };
};

app.get('/api/save', async (c) => {
  const { user, error } = await requireVerifiedUser(c);
  if (error) return error;
  const row = await c.env.DB.prepare('SELECT data, version, updated_at FROM saves WHERE user_id = ?')
    .bind(user.id)
    .first<{ data: string; version: number; updated_at: number }>();
  return c.json({ ok: true, data: row?.data ?? null, version: row?.version ?? 0, updatedAt: row?.updated_at ?? null });
});

app.put('/api/save', async (c) => {
  const { user, error } = await requireVerifiedUser(c);
  if (error) return error;
  const body = await readJson(c);
  const data = body.data;
  const baseVersion = Number(body.baseVersion ?? 0);
  if (typeof data !== 'string' || !Number.isInteger(baseVersion) || baseVersion < 0) return fail(c, 400, 'BAD_REQUEST');
  if (data.length > MAX_SAVE_CHARS) return fail(c, 413, 'SAVE_TOO_LARGE');

  const now = Date.now();
  // 只有服务器上的版本等于客户端所基于的版本时才写入，防止多设备互相覆盖
  const result =
    baseVersion === 0
      ? await c.env.DB.prepare('INSERT INTO saves (user_id, data, version, updated_at) VALUES (?, ?, 1, ?) ON CONFLICT(user_id) DO NOTHING')
          .bind(user.id, data, now)
          .run()
      : await c.env.DB.prepare('UPDATE saves SET data = ?, version = version + 1, updated_at = ? WHERE user_id = ? AND version = ?')
          .bind(data, now, user.id, baseVersion)
          .run();

  if (result.meta.changes === 0) {
    const current = await c.env.DB.prepare('SELECT version, updated_at FROM saves WHERE user_id = ?')
      .bind(user.id)
      .first<{ version: number; updated_at: number }>();
    return fail(c, 409, 'SAVE_CONFLICT', { version: current?.version ?? 0, updatedAt: current?.updated_at ?? null });
  }
  return c.json({ ok: true, version: baseVersion + 1, updatedAt: now });
});

// ---------- 全成就名次（致谢名单） ----------

/**
 * 记录当前账号集齐全部成就，返回名次（第几个集齐的玩家）。
 * 同一账号重复调用返回同一个名次。成就数据保存在客户端，服务器无法核验是否真的集齐；
 * 只能拒绝服务器已知用过测试兑换码或被管理员隐藏过赛季成绩的账号。
 */
app.post('/api/achievements/complete', async (c) => {
  const { user, error } = await requireVerifiedUser(c);
  if (error) return error;
  const findRank = () =>
    c.env.DB.prepare('SELECT rank FROM completions WHERE user_id = ?').bind(user.id).first<{ rank: number }>();
  const existing = await findRank();
  if (existing) return c.json({ ok: true, rank: existing.rank });
  const flagged = await c.env.DB.prepare('SELECT 1 AS x FROM season_scores WHERE user_id = ? AND (cheat = 1 OR hidden = 1) LIMIT 1')
    .bind(user.id)
    .first();
  if (flagged) return fail(c, 403, 'NOT_ELIGIBLE');

  // 并发时两个请求可能算出同一个名次，rank 的唯一约束会让其中一个失败，失败后重试。
  // 「WHERE true」用于消除 SQLite 中 INSERT ... SELECT 与 ON CONFLICT 的语法歧义。
  for (let attempt = 0; ; attempt++) {
    try {
      await c.env.DB.prepare(
        'INSERT INTO completions (user_id, rank, completed_at) SELECT ?, COALESCE(MAX(rank), 0) + 1, ? FROM completions WHERE true ON CONFLICT(user_id) DO NOTHING',
      )
        .bind(user.id, Date.now())
        .run();
      break;
    } catch (err) {
      if (attempt >= 4 || !/UNIQUE constraint failed: completions\.rank/.test(String(err))) throw err;
    }
  }
  const row = await findRank();
  return c.json({ ok: true, rank: row?.rank ?? null });
});

// ---------- 赛季排行（第 55 题） ----------

const SEASON_RE = /^S\d{1,3}$/;
const MAX_SEASON_SCORE = 10_000_000;
const MAX_COMPLETION_MS = 10 * 365 * 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;
// 成绩由客户端计算，服务器无法复算，只能按现实时间限制涨分速度：超出的部分先截掉，之后随时间补上
const SCORE_PER_HOUR = 3000;
// 正常集齐全部成就约需 50 分钟，更短的用时视为伪造，不计入速通榜
const MIN_COMPLETION_MS = 30 * 60 * 1000;
const SCORE_SUBMITS_PER_MINUTE = 30;
const REPORTS_PER_HOUR = 10;
const REPORT_REASONS = ['score', 'speed'];
const MODERATE_ACTIONS = ['hide', 'unhide', 'dismiss'];
// 排行与名次只统计没用过测试兑换码、也没被管理员隐藏的成绩
const VISIBLE = 's.cheat = 0 AND s.hidden = 0';

const isAdmin = (c: AppContext, user: UserRow) =>
  user.email_verified === 1 &&
  (c.env.ADMIN_EMAILS ?? '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean)
    .includes(user.email.toLowerCase());

const requireAdmin = async (c: AppContext) => {
  const { user, error } = await requireVerifiedUser(c);
  if (error) return { error };
  if (!isAdmin(c, user)) return { error: fail(c, 403, 'FORBIDDEN') };
  return { user };
};

/**
 * 上报本赛季成绩，只接受当前赛季。积分取最新值，但比上次最多多涨「SCORE_PER_HOUR × 间隔小时数」，首次最多 SCORE_PER_HOUR；
 * 全成就用时保留第一次有效的值；偷懒、作弊标记一旦为真就不再取消。返回服务器实际记录的积分与用时。
 */
app.put('/api/season/score', async (c) => {
  const { user, error } = await requireVerifiedUser(c);
  if (error) return error;
  const body = await readJson(c);
  const season = String(body.season ?? '');
  const score = Number(body.score);
  const completed = body.completedMs === null || body.completedMs === undefined ? null : Number(body.completedMs);
  const lazy = body.lazy === true ? 1 : 0;
  const cheat = body.cheat === true ? 1 : 0;
  if (!SEASON_RE.test(season) || !Number.isInteger(score) || score < 0 || score > MAX_SEASON_SCORE) return fail(c, 400, 'BAD_REQUEST');
  if (completed !== null && (!Number.isInteger(completed) || completed < 0 || completed > MAX_COMPLETION_MS)) return fail(c, 400, 'BAD_REQUEST');
  if (season !== currentSeason().id) return fail(c, 409, 'SEASON_CLOSED');
  if (!(await rateLimit(c.env.DB, `season:${user.id}`, SCORE_SUBMITS_PER_MINUTE, 60))) return fail(c, 429, 'TOO_MANY_REQUESTS');

  const now = Date.now();
  const prev = await c.env.DB.prepare('SELECT score, updated_at FROM season_scores WHERE user_id = ? AND season = ?')
    .bind(user.id, season)
    .first<{ score: number; updated_at: number }>();
  const cap = prev ? prev.score + Math.floor((SCORE_PER_HOUR * Math.max(0, now - prev.updated_at)) / HOUR_MS) : SCORE_PER_HOUR;
  const accepted = Math.min(score, cap);
  const validCompleted = completed !== null && completed >= MIN_COMPLETION_MS ? completed : null;
  const row = await c.env.DB.prepare(
    `INSERT INTO season_scores (user_id, season, score, completed_ms, lazy, cheat, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(user_id, season) DO UPDATE SET
       score = excluded.score,
       completed_ms = COALESCE(season_scores.completed_ms, excluded.completed_ms),
       lazy = MAX(season_scores.lazy, excluded.lazy),
       cheat = MAX(season_scores.cheat, excluded.cheat),
       updated_at = excluded.updated_at
     RETURNING score, completed_ms`,
  )
    .bind(user.id, season, accepted, validCompleted, lazy, cheat, now)
    .first<{ score: number; completed_ms: number | null }>();
  return c.json({ ok: true, score: row?.score ?? accepted, completedMs: row?.completed_ms ?? null });
});

/** 赛季排行：board=score（积分榜）或 speed（全成就速通榜，只含已集齐的玩家）；附带当前登录账号的名次与是否为管理员 */
app.get('/api/season/leaderboard', async (c) => {
  const season = c.req.query('season') ?? '';
  const board = c.req.query('board') === 'speed' ? 'speed' : 'score';
  if (!SEASON_RE.test(season)) return fail(c, 400, 'BAD_REQUEST');
  const where = board === 'speed' ? `WHERE s.season = ? AND ${VISIBLE} AND s.completed_ms IS NOT NULL` : `WHERE s.season = ? AND ${VISIBLE}`;
  const order = board === 'speed' ? 's.completed_ms ASC, s.updated_at ASC' : 's.score DESC, s.updated_at ASC';
  const rows = await c.env.DB.prepare(
    `SELECT s.user_id, u.display_name AS name, s.score, s.completed_ms, s.lazy FROM season_scores s JOIN users u ON u.id = s.user_id ${where} ORDER BY ${order} LIMIT 50`,
  )
    .bind(season)
    .all<{ user_id: string; name: string; score: number; completed_ms: number | null; lazy: number }>();
  const list = (rows.results ?? []).map((r, i) => ({ rank: i + 1, uid: r.user_id, name: r.name, score: r.score, completedMs: r.completed_ms, lazy: r.lazy === 1, isMe: false }));

  let me: { rank: number | null; score: number; completedMs: number | null; lazy: boolean; excluded: 'cheat' | 'hidden' | null } | null = null;
  const user = await currentUser(c);
  if (user) {
    const mine = await c.env.DB.prepare('SELECT score, completed_ms, lazy, cheat, hidden, updated_at FROM season_scores WHERE user_id = ? AND season = ?')
      .bind(user.id, season)
      .first<{ score: number; completed_ms: number | null; lazy: number; cheat: number; hidden: number; updated_at: number }>();
    if (mine) {
      const excluded = mine.cheat === 1 ? 'cheat' : mine.hidden === 1 ? 'hidden' : null;
      let rank: number | null = null;
      // 名次的并列规则必须与上面列表的 ORDER BY 一致，否则「我的名次」会与列表中的位置对不上
      if (!excluded && board === 'score') {
        const better = await c.env.DB.prepare(`SELECT COUNT(*) AS n FROM season_scores s WHERE s.season = ? AND ${VISIBLE} AND (s.score > ? OR (s.score = ? AND s.updated_at < ?))`)
          .bind(season, mine.score, mine.score, mine.updated_at)
          .first<{ n: number }>();
        rank = (better?.n ?? 0) + 1;
      } else if (!excluded && mine.completed_ms !== null) {
        const better = await c.env.DB.prepare(
          `SELECT COUNT(*) AS n FROM season_scores s WHERE s.season = ? AND ${VISIBLE} AND s.completed_ms IS NOT NULL AND (s.completed_ms < ? OR (s.completed_ms = ? AND s.updated_at < ?))`,
        )
          .bind(season, mine.completed_ms, mine.completed_ms, mine.updated_at)
          .first<{ n: number }>();
        rank = (better?.n ?? 0) + 1;
      }
      me = { rank, score: mine.score, completedMs: mine.completed_ms, lazy: mine.lazy === 1, excluded };
    }
    list.forEach((r) => (r.isMe = r.uid === user.id));
  }
  return c.json({ ok: true, season, board, admin: !!user && isAdmin(c, user), list, me });
});

/** 举报某位玩家的赛季成绩：不能举报自己；同一人对同一玩家重复举报只更新原记录 */
app.post('/api/season/report', async (c) => {
  const { user, error } = await requireVerifiedUser(c);
  if (error) return error;
  const body = await readJson(c);
  const season = String(body.season ?? '');
  const uid = String(body.uid ?? '');
  const reason = String(body.reason ?? '');
  if (!SEASON_RE.test(season) || !uid || uid === user.id || !REPORT_REASONS.includes(reason)) return fail(c, 400, 'BAD_REQUEST');
  if (!(await rateLimit(c.env.DB, `report:${user.id}`, REPORTS_PER_HOUR, 3600))) return fail(c, 429, 'TOO_MANY_REQUESTS');
  const target = await c.env.DB.prepare('SELECT 1 AS x FROM season_scores WHERE user_id = ? AND season = ?').bind(uid, season).first();
  if (!target) return fail(c, 404, 'NOT_FOUND');
  await c.env.DB.prepare(
    `INSERT INTO season_reports (season, target_id, reporter_id, reason, created_at) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(season, target_id, reporter_id) DO UPDATE SET reason = excluded.reason, created_at = excluded.created_at, resolved = 0`,
  )
    .bind(season, uid, user.id, reason, Date.now())
    .run();
  return c.json({ ok: true });
});

// ---------- 赛季排行管理（仅 ADMIN_EMAILS 中的账号） ----------

/** 待处理举报与已隐藏的成绩：按未处理举报数从多到少 */
app.get('/api/admin/season/reports', async (c) => {
  const { error } = await requireAdmin(c);
  if (error) return error;
  const season = c.req.query('season') ?? '';
  if (!SEASON_RE.test(season)) return fail(c, 400, 'BAD_REQUEST');
  const rows = await c.env.DB.prepare(
    `SELECT s.user_id, u.display_name AS name, s.score, s.completed_ms, s.lazy, s.cheat, s.hidden,
            COUNT(r.reporter_id) AS reports, GROUP_CONCAT(DISTINCT r.reason) AS reasons
     FROM season_scores s
     JOIN users u ON u.id = s.user_id
     LEFT JOIN season_reports r ON r.season = s.season AND r.target_id = s.user_id AND r.resolved = 0
     WHERE s.season = ?
     GROUP BY s.user_id
     HAVING reports > 0 OR s.hidden = 1
     ORDER BY reports DESC, s.score DESC
     LIMIT 100`,
  )
    .bind(season)
    .all<{ user_id: string; name: string; score: number; completed_ms: number | null; lazy: number; cheat: number; hidden: number; reports: number; reasons: string | null }>();
  const list = (rows.results ?? []).map((r) => ({
    uid: r.user_id,
    name: r.name,
    score: r.score,
    completedMs: r.completed_ms,
    lazy: r.lazy === 1,
    cheat: r.cheat === 1,
    hidden: r.hidden === 1,
    reports: r.reports,
    reasons: r.reasons ? r.reasons.split(',') : [],
  }));
  return c.json({ ok: true, season, list });
});

/** 处理某位玩家的赛季成绩：hide 隐藏、unhide 恢复、dismiss 驳回举报；三种操作都会把该玩家的待处理举报标为已处理 */
app.post('/api/admin/season/moderate', async (c) => {
  const { error } = await requireAdmin(c);
  if (error) return error;
  const body = await readJson(c);
  const season = String(body.season ?? '');
  const uid = String(body.uid ?? '');
  const action = String(body.action ?? '');
  if (!SEASON_RE.test(season) || !uid || !MODERATE_ACTIONS.includes(action)) return fail(c, 400, 'BAD_REQUEST');
  const resolve = c.env.DB.prepare('UPDATE season_reports SET resolved = 1 WHERE season = ? AND target_id = ? AND resolved = 0').bind(season, uid);
  if (action === 'dismiss') {
    await resolve.run();
    return c.json({ ok: true });
  }
  const [updated] = await c.env.DB.batch([
    c.env.DB.prepare('UPDATE season_scores SET hidden = ? WHERE user_id = ? AND season = ?').bind(action === 'hide' ? 1 : 0, uid, season),
    resolve,
  ]);
  if (updated.meta.changes === 0) return fail(c, 404, 'NOT_FOUND');
  return c.json({ ok: true });
});

// ---------- 社交动态墙 ----------

const POSTS_PER_10_MIN = 5;
const POSTS_PER_DAY = 30;
const POST_REPORTS_PER_HOUR = 10;

interface SocialPostRow {
  id: string;
  author_id: string;
  author_name: string;
  text: string;
  game_year: number | null;
  game_month: number | null;
  event_category: string | null;
  event_summary: string | null;
  hidden: number;
  created_at: number;
}

const publicPost = (row: SocialPostRow, viewerId: string | null) => ({
  id: row.id,
  authorId: row.author_id,
  authorName: row.author_name,
  text: row.text,
  gameYear: row.game_year,
  gameMonth: row.game_month,
  eventCategory: row.event_category,
  eventSummary: row.event_summary,
  createdAt: row.created_at,
  isMine: viewerId !== null && row.author_id === viewerId,
});

/** 读取公开动态流（游标分页）；所有玩家可读，响应附带当前账号发帖权限与管理员标识 */
app.get('/api/posts', async (c) => {
  const rawCursor = c.req.query('cursor');
  const cursor = rawCursor ? decodePostCursor(rawCursor) : null;
  if (rawCursor && !cursor) {
    return fail(c, 400, 'BAD_REQUEST');
  }
  const limit = clampPostLimit(c.req.query('limit'));
  const fetchLimit = limit + 1;

  const query = cursor
    ? c.env.DB.prepare(
        `SELECT id, author_id, author_name, text, game_year, game_month, event_category, event_summary, hidden, created_at
         FROM social_posts
         WHERE hidden = 0 AND visibility = 'public' AND (created_at < ? OR (created_at = ? AND id < ?))
         ORDER BY created_at DESC, id DESC
         LIMIT ?`,
      ).bind(cursor.createdAt, cursor.createdAt, cursor.id, fetchLimit)
    : c.env.DB.prepare(
        `SELECT id, author_id, author_name, text, game_year, game_month, event_category, event_summary, hidden, created_at
         FROM social_posts
         WHERE hidden = 0 AND visibility = 'public'
         ORDER BY created_at DESC, id DESC
         LIMIT ?`,
      ).bind(fetchLimit);

  const rows = (await query.all<SocialPostRow>()).results ?? [];
  const hasMore = rows.length > limit;
  const pageRows = hasMore ? rows.slice(0, limit) : rows;
  const lastRow = pageRows.at(-1);
  const nextCursor = hasMore && lastRow ? encodePostCursor(lastRow.created_at, lastRow.id) : null;

  const user = await currentUser(c);
  const viewerId = user ? user.id : null;
  const admin = !!user && isAdmin(c, user);
  const canPost = !!user && user.email_verified === 1;

  return c.json({
    ok: true,
    posts: pageRows.map((row) => publicPost(row, viewerId)),
    nextCursor,
    admin,
    canPost,
  });
});

/** 发布公开动态：仅已验证邮箱账号可用，作者信息完全由服务器会话认定 */
app.post('/api/posts', async (c) => {
  const { user, error } = await requireVerifiedUser(c);
  if (error) {
    return error;
  }
  const body = await readJson(c);
  const validated = validatePostInput(body);
  if (!validated.ok) {
    return fail(c, 400, validated.code);
  }
  if (
    !(await rateLimit(c.env.DB, `post:create:10m:${user.id}`, POSTS_PER_10_MIN, 600)) ||
    !(await rateLimit(c.env.DB, `post:create:day:${user.id}`, POSTS_PER_DAY, 86400))
  ) {
    return fail(c, 429, 'TOO_MANY_REQUESTS');
  }

  const now = Date.now();
  const row: SocialPostRow = {
    id: crypto.randomUUID(),
    author_id: user.id,
    author_name: user.display_name,
    text: validated.value.text,
    game_year: validated.value.gameYear,
    game_month: validated.value.gameMonth,
    event_category: validated.value.eventCategory,
    event_summary: validated.value.eventSummary,
    hidden: 0,
    created_at: now,
  };

  await c.env.DB.prepare(
    `INSERT INTO social_posts
       (id, author_id, author_name, text, game_year, game_month, event_category, event_summary, visibility, hidden, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'public', 0, ?)`,
  )
    .bind(
      row.id,
      row.author_id,
      row.author_name,
      row.text,
      row.game_year,
      row.game_month,
      row.event_category,
      row.event_summary,
      row.created_at,
    )
    .run();

  return c.json({ ok: true, post: publicPost(row, user.id) }, 201);
});

/** 删除动态：仅作者本人或管理员可删除，删除后同时级联清理举报记录 */
app.delete('/api/posts/:id', async (c) => {
  const { user, error } = await requireVerifiedUser(c);
  if (error) {
    return error;
  }
  const postId = c.req.param('id');
  const existing = await c.env.DB.prepare('SELECT id, author_id FROM social_posts WHERE id = ?')
    .bind(postId)
    .first<{ id: string; author_id: string }>();
  if (!existing) {
    return fail(c, 404, 'NOT_FOUND');
  }
  if (existing.author_id !== user.id && !isAdmin(c, user)) {
    return fail(c, 403, 'FORBIDDEN');
  }
  await c.env.DB.prepare('DELETE FROM social_posts WHERE id = ?').bind(postId).run();
  return c.json({ ok: true });
});

/** 举报动态：不能举报自己的动态；同一人对同一条动态重复举报时更新原因并重新标为未处理 */
app.post('/api/posts/:id/report', async (c) => {
  const { user, error } = await requireVerifiedUser(c);
  if (error) {
    return error;
  }
  const postId = c.req.param('id');
  const body = await readJson(c);
  const reason = body.reason;
  if (!isPostReportReason(reason)) {
    return fail(c, 400, 'BAD_REQUEST');
  }
  const post = await c.env.DB.prepare('SELECT author_id, hidden FROM social_posts WHERE id = ?')
    .bind(postId)
    .first<{ author_id: string; hidden: number }>();
  if (!post || post.hidden === 1) {
    return fail(c, 404, 'NOT_FOUND');
  }
  if (post.author_id === user.id) {
    return fail(c, 400, 'CANNOT_REPORT_OWN_POST');
  }
  if (!(await rateLimit(c.env.DB, `post:report:${user.id}`, POST_REPORTS_PER_HOUR, 3600))) {
    return fail(c, 429, 'TOO_MANY_REQUESTS');
  }

  await c.env.DB.prepare(
    `INSERT INTO social_post_reports (post_id, reporter_id, reason, created_at, resolved)
     VALUES (?, ?, ?, ?, 0)
     ON CONFLICT(post_id, reporter_id) DO UPDATE SET
       reason = excluded.reason,
       created_at = excluded.created_at,
       resolved = 0`,
  )
    .bind(postId, user.id, reason, Date.now())
    .run();

  return c.json({ ok: true });
});

// ---------- 社交动态墙审核管理（仅 ADMIN_EMAILS 中的账号） ----------

/** 待处理举报与已隐藏的动态：按未处理举报数从多到少排列 */
app.get('/api/admin/posts/reports', async (c) => {
  const { error } = await requireAdmin(c);
  if (error) {
    return error;
  }
  const rows = await c.env.DB.prepare(
    `SELECT p.id, p.author_id, p.author_name, p.text, p.game_year, p.game_month,
            p.event_category, p.event_summary, p.hidden, p.created_at,
            COUNT(r.reporter_id) AS reports, GROUP_CONCAT(DISTINCT r.reason) AS reasons
     FROM social_posts p
     LEFT JOIN social_post_reports r ON r.post_id = p.id AND r.resolved = 0
     GROUP BY p.id
     HAVING reports > 0 OR p.hidden = 1
     ORDER BY reports DESC, p.created_at DESC
     LIMIT 100`,
  ).all<
    SocialPostRow & {
      reports: number;
      reasons: string | null;
    }
  >();

  const list = (rows.results ?? []).map((row) => ({
    id: row.id,
    authorId: row.author_id,
    authorName: row.author_name,
    text: row.text,
    gameYear: row.game_year,
    gameMonth: row.game_month,
    eventCategory: row.event_category,
    eventSummary: row.event_summary,
    hidden: row.hidden === 1,
    createdAt: row.created_at,
    reports: row.reports,
    reasons: row.reasons ? row.reasons.split(',') : [],
  }));
  return c.json({ ok: true, list });
});

/** 管理员处理动态：hide 隐藏、unhide 恢复、delete 彻底删除、dismiss 驳回举报 */
app.post('/api/admin/posts/moderate', async (c) => {
  const { error } = await requireAdmin(c);
  if (error) {
    return error;
  }
  const body = await readJson(c);
  const postId = String(body.postId ?? '');
  const action = body.action;
  if (!postId || !isPostModerateAction(action)) {
    return fail(c, 400, 'BAD_REQUEST');
  }

  const existing = await c.env.DB.prepare('SELECT id FROM social_posts WHERE id = ?')
    .bind(postId)
    .first<{ id: string }>();
  if (!existing) {
    return fail(c, 404, 'NOT_FOUND');
  }

  if (action === 'delete') {
    await c.env.DB.prepare('DELETE FROM social_posts WHERE id = ?').bind(postId).run();
    return c.json({ ok: true });
  }

  const resolve = c.env.DB.prepare(
    'UPDATE social_post_reports SET resolved = 1 WHERE post_id = ? AND resolved = 0',
  ).bind(postId);

  if (action === 'dismiss') {
    await resolve.run();
    return c.json({ ok: true });
  }

  const [updated] = await c.env.DB.batch([
    c.env.DB.prepare('UPDATE social_posts SET hidden = ? WHERE id = ?').bind(action === 'hide' ? 1 : 0, postId),
    resolve,
  ]);
  if (updated.meta.changes === 0) {
    return fail(c, 404, 'NOT_FOUND');
  }
  return c.json({ ok: true });
});

// 未知接口返回 JSON 404；其余请求交给前端静态文件
app.all('/api/*', (c) => fail(c, 404, 'NOT_FOUND'));
app.all('*', (c) => c.env.ASSETS.fetch(c.req.raw));

export default app;
