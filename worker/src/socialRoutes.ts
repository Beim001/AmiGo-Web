// 社交动态墙与好友系统 Worker 路由：动态发布/筛选/分页、表态回应、异步回复、好友关系与管理员审核

import type { Context, Hono } from 'hono';
import {
  clampPostLimit,
  clampReplyLimit,
  decodePostCursor,
  encodePostCursor,
  isFriendRespondAction,
  isPostEventCategory,
  isPostFeedScope,
  isPostModerateAction,
  isPostReactionType,
  isPostReportReason,
  normalizeFriendPair,
  validatePostInput,
  validateReplyInput,
  type FriendRelation,
  type PostReactionType,
  type PostVisibility,
} from '../../src/lib/socialPost';

export interface SocialUserRow {
  id: string;
  email: string;
  display_name: string;
  email_verified: number;
}

export interface SocialEnv {
  DB: D1Database;
  ADMIN_EMAILS?: string;
}

export interface SocialRouteDeps<E extends SocialEnv, U extends SocialUserRow> {
  currentUser: (c: Context<{ Bindings: E }>) => Promise<U | null>;
  requireVerifiedUser: (
    c: Context<{ Bindings: E }>,
  ) => Promise<{ user: U; error?: undefined } | { user?: undefined; error: Response }>;
  requireAdmin: (
    c: Context<{ Bindings: E }>,
  ) => Promise<{ user: U; error?: undefined } | { user?: undefined; error: Response }>;
  isAdmin: (c: Context<{ Bindings: E }>, user: U) => boolean;
  rateLimit: (db: D1Database, key: string, limit: number, windowSec: number) => Promise<boolean>;
  readJson: (c: Context<{ Bindings: E }>) => Promise<Record<string, unknown>>;
  fail: (
    c: Context<{ Bindings: E }>,
    status: 400 | 401 | 403 | 404 | 409 | 413 | 429,
    code: string,
    extra?: Record<string, unknown>,
  ) => Response;
}

const POSTS_PER_10_MIN = 5;
const POSTS_PER_DAY = 30;
const POST_REPORTS_PER_HOUR = 10;
const REACTIONS_PER_MIN = 60;
const REPLIES_PER_10_MIN = 10;
const REPLIES_PER_DAY = 60;
const FRIEND_REQUESTS_PER_HOUR = 20;

interface SocialPostRow {
  id: string;
  author_id: string;
  author_name: string;
  text: string;
  game_year: number | null;
  game_month: number | null;
  event_category: string | null;
  event_summary: string | null;
  visibility: PostVisibility;
  hidden: number;
  created_at: number;
}

interface SocialReplyRow {
  id: string;
  post_id: string;
  author_id: string;
  author_name: string;
  text: string;
  created_at: number;
}

const emptyReactionCounts = (): Record<PostReactionType, number> => ({
  like: 0,
  clap: 0,
  wow: 0,
});

const areFriends = async (db: D1Database, uidA: string, uidB: string): Promise<boolean> => {
  if (uidA === uidB) {
    return false;
  }
  const [low, high] = normalizeFriendPair(uidA, uidB);
  const row = await db
    .prepare("SELECT 1 AS x FROM social_friendships WHERE user_low = ? AND user_high = ? AND status = 'accepted'")
    .bind(low, high)
    .first();
  return !!row;
};

const getFriendRelation = async (
  db: D1Database,
  viewerId: string | null,
  targetId: string,
): Promise<FriendRelation> => {
  if (!viewerId) {
    return 'none';
  }
  if (viewerId === targetId) {
    return 'self';
  }
  const [low, high] = normalizeFriendPair(viewerId, targetId);
  const row = await db
    .prepare('SELECT requester_id, status FROM social_friendships WHERE user_low = ? AND user_high = ?')
    .bind(low, high)
    .first<{ requester_id: string; status: string }>();
  if (!row) {
    return 'none';
  }
  if (row.status === 'accepted') {
    return 'friend';
  }
  return row.requester_id === viewerId ? 'outgoing' : 'incoming';
};

const canViewPost = async (
  db: D1Database,
  post: { author_id: string; visibility: string; hidden: number },
  viewerId: string | null,
  viewerIsAdmin: boolean,
): Promise<boolean> => {
  if (post.hidden === 1) {
    return false;
  }
  if (post.visibility === 'public') {
    return true;
  }
  if (!viewerId) {
    return false;
  }
  if (post.author_id === viewerId || viewerIsAdmin) {
    return true;
  }
  return areFriends(db, post.author_id, viewerId);
};

const fetchPostReactions = async (db: D1Database, postId: string, viewerId: string | null) => {
  const counts = emptyReactionCounts();
  const countRows = await db
    .prepare('SELECT reaction, COUNT(*) AS n FROM social_post_reactions WHERE post_id = ? GROUP BY reaction')
    .bind(postId)
    .all<{ reaction: string; n: number }>();
  for (const r of countRows.results ?? []) {
    if (isPostReactionType(r.reaction)) {
      counts[r.reaction] = r.n;
    }
  }
  const viewerReactions: PostReactionType[] = [];
  if (viewerId) {
    const mine = await db
      .prepare('SELECT reaction FROM social_post_reactions WHERE post_id = ? AND user_id = ?')
      .bind(postId, viewerId)
      .all<{ reaction: string }>();
    for (const r of mine.results ?? []) {
      if (isPostReactionType(r.reaction)) {
        viewerReactions.push(r.reaction);
      }
    }
  }
  return { reactions: counts, viewerReactions };
};

const hydratePosts = async (db: D1Database, rows: SocialPostRow[], viewerId: string | null) => {
  if (rows.length === 0) {
    return [];
  }
  const ids = rows.map((r) => r.id);
  const placeholders = ids.map(() => '?').join(', ');

  const reactionMap = new Map<string, Record<PostReactionType, number>>();
  const viewerReactionMap = new Map<string, PostReactionType[]>();
  const replyCountMap = new Map<string, number>();

  for (const id of ids) {
    reactionMap.set(id, emptyReactionCounts());
    viewerReactionMap.set(id, []);
    replyCountMap.set(id, 0);
  }

  const [reactionCounts, replyCounts, viewerOwnReactions] = await Promise.all([
    db
      .prepare(`SELECT post_id, reaction, COUNT(*) AS n FROM social_post_reactions WHERE post_id IN (${placeholders}) GROUP BY post_id, reaction`)
      .bind(...ids)
      .all<{ post_id: string; reaction: string; n: number }>(),
    db
      .prepare(`SELECT post_id, COUNT(*) AS n FROM social_post_replies WHERE post_id IN (${placeholders}) GROUP BY post_id`)
      .bind(...ids)
      .all<{ post_id: string; n: number }>(),
    viewerId
      ? db
          .prepare(`SELECT post_id, reaction FROM social_post_reactions WHERE post_id IN (${placeholders}) AND user_id = ?`)
          .bind(...ids, viewerId)
          .all<{ post_id: string; reaction: string }>()
      : Promise.resolve({ results: [] as Array<{ post_id: string; reaction: string }> }),
  ]);

  for (const r of reactionCounts.results ?? []) {
    const bucket = reactionMap.get(r.post_id);
    if (bucket && isPostReactionType(r.reaction)) {
      bucket[r.reaction] = r.n;
    }
  }
  for (const r of replyCounts.results ?? []) {
    replyCountMap.set(r.post_id, r.n);
  }
  for (const r of viewerOwnReactions.results ?? []) {
    const list = viewerReactionMap.get(r.post_id);
    if (list && isPostReactionType(r.reaction)) {
      list.push(r.reaction);
    }
  }

  return rows.map((row) => ({
    id: row.id,
    authorId: row.author_id,
    authorName: row.author_name,
    text: row.text,
    gameYear: row.game_year,
    gameMonth: row.game_month,
    eventCategory: row.event_category,
    eventSummary: row.event_summary,
    visibility: row.visibility,
    createdAt: row.created_at,
    isMine: viewerId !== null && row.author_id === viewerId,
    replyCount: replyCountMap.get(row.id) ?? 0,
    reactions: reactionMap.get(row.id) ?? emptyReactionCounts(),
    viewerReactions: viewerReactionMap.get(row.id) ?? [],
  }));
};

const FRIEND_EXISTS_SQL = `EXISTS (
  SELECT 1 FROM social_friendships f
  WHERE f.status = 'accepted'
    AND ((f.user_low = p.author_id AND f.user_high = ?) OR (f.user_low = ? AND f.user_high = p.author_id))
)`;

export const registerSocialRoutes = <E extends SocialEnv, U extends SocialUserRow>(
  app: Hono<{ Bindings: E }>,
  deps: SocialRouteDeps<E, U>,
) => {
  const { currentUser, requireVerifiedUser, requireAdmin, isAdmin, rateLimit, readJson, fail } = deps;

  /** 读取动态流：支持 scope（all/mine/friends）、事件分类 category、作者 authorId 与复合游标分页 */
  app.get('/api/posts', async (c) => {
    const rawCursor = c.req.query('cursor');
    const cursor = rawCursor ? decodePostCursor(rawCursor) : null;
    if (rawCursor && !cursor) {
      return fail(c, 400, 'BAD_REQUEST');
    }

    const rawScope = c.req.query('scope') || 'all';
    if (!isPostFeedScope(rawScope)) {
      return fail(c, 400, 'BAD_REQUEST');
    }

    const rawCategory = c.req.query('category');
    if (rawCategory && !isPostEventCategory(rawCategory)) {
      return fail(c, 400, 'BAD_REQUEST');
    }

    const authorId = c.req.query('authorId')?.trim() || null;
    const limit = clampPostLimit(c.req.query('limit'));
    const fetchLimit = limit + 1;

    const user = await currentUser(c);
    const viewerId = user ? user.id : null;
    const admin = !!user && isAdmin(c, user);
    const canPost = !!user && user.email_verified === 1;

    let authorInfo: { uid: string; displayName: string; relation: FriendRelation } | null = null;
    if (authorId) {
      const authorRow = await c.env.DB.prepare('SELECT id, display_name FROM users WHERE id = ?')
        .bind(authorId)
        .first<{ id: string; display_name: string }>();
      if (authorRow) {
        authorInfo = {
          uid: authorRow.id,
          displayName: authorRow.display_name,
          relation: await getFriendRelation(c.env.DB, viewerId, authorRow.id),
        };
      }
    }

    if ((rawScope === 'mine' || rawScope === 'friends') && !viewerId) {
      return c.json({
        ok: true,
        posts: [],
        nextCursor: null,
        admin,
        canPost,
        viewerUid: viewerId,
        author: authorInfo,
      });
    }

    const clauses: string[] = ['p.hidden = 0'];
    const params: unknown[] = [];

    if (rawScope === 'mine' && viewerId) {
      clauses.push('p.author_id = ?');
      params.push(viewerId);
    } else if (rawScope === 'friends' && viewerId) {
      clauses.push(FRIEND_EXISTS_SQL);
      params.push(viewerId, viewerId);
    } else if (viewerId) {
      clauses.push(`(p.visibility = 'public' OR p.author_id = ? OR (p.visibility = 'friends' AND ${FRIEND_EXISTS_SQL}))`);
      params.push(viewerId, viewerId, viewerId);
    } else {
      clauses.push("p.visibility = 'public'");
    }

    if (authorId) {
      clauses.push('p.author_id = ?');
      params.push(authorId);
    }
    if (rawCategory) {
      clauses.push('p.event_category = ?');
      params.push(rawCategory);
    }
    if (cursor) {
      clauses.push('(p.created_at < ? OR (p.created_at = ? AND p.id < ?))');
      params.push(cursor.createdAt, cursor.createdAt, cursor.id);
    }

    const sql = `SELECT p.id, p.author_id, p.author_name, p.text, p.game_year, p.game_month,
                        p.event_category, p.event_summary, p.visibility, p.hidden, p.created_at
                 FROM social_posts p
                 WHERE ${clauses.join(' AND ')}
                 ORDER BY p.created_at DESC, p.id DESC
                 LIMIT ?`;
    params.push(fetchLimit);

    const rows = (await c.env.DB.prepare(sql).bind(...params).all<SocialPostRow>()).results ?? [];
    const hasMore = rows.length > limit;
    const pageRows = hasMore ? rows.slice(0, limit) : rows;
    const lastRow = pageRows.at(-1);
    const nextCursor = hasMore && lastRow ? encodePostCursor(lastRow.created_at, lastRow.id) : null;
    const posts = await hydratePosts(c.env.DB, pageRows, viewerId);

    return c.json({
      ok: true,
      posts,
      nextCursor,
      admin,
      canPost,
      viewerUid: viewerId,
      author: authorInfo,
    });
  });

  /** 发布动态：支持 public 与 friends 可见性，作者身份完全由服务端认定 */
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
      visibility: validated.value.visibility,
      hidden: 0,
      created_at: now,
    };

    await c.env.DB.prepare(
      `INSERT INTO social_posts
         (id, author_id, author_name, text, game_year, game_month, event_category, event_summary, visibility, hidden, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`,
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
        row.visibility,
        row.created_at,
      )
      .run();

    return c.json(
      {
        ok: true,
        post: {
          id: row.id,
          authorId: row.author_id,
          authorName: row.author_name,
          text: row.text,
          gameYear: row.game_year,
          gameMonth: row.game_month,
          eventCategory: row.event_category,
          eventSummary: row.event_summary,
          visibility: row.visibility,
          createdAt: row.created_at,
          isMine: true,
          replyCount: 0,
          reactions: emptyReactionCounts(),
          viewerReactions: [] as PostReactionType[],
        },
      },
      201,
    );
  });

  /** 删除动态：仅作者本人或管理员可删除，级联清理关联举报、回应与回复 */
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

  /** 切换动态表态回应（点赞/鼓掌/惊叹），需已验证账号且有权查看目标动态 */
  app.post('/api/posts/:id/reactions', async (c) => {
    const { user, error } = await requireVerifiedUser(c);
    if (error) {
      return error;
    }
    const postId = c.req.param('id');
    const body = await readJson(c);
    const reaction = body.reaction;
    if (!isPostReactionType(reaction)) {
      return fail(c, 400, 'BAD_REQUEST');
    }

    const post = await c.env.DB.prepare('SELECT author_id, visibility, hidden FROM social_posts WHERE id = ?')
      .bind(postId)
      .first<{ author_id: string; visibility: string; hidden: number }>();
    if (!post || !(await canViewPost(c.env.DB, post, user.id, isAdmin(c, user)))) {
      return fail(c, 404, 'NOT_FOUND');
    }
    if (!(await rateLimit(c.env.DB, `post:react:${user.id}`, REACTIONS_PER_MIN, 60))) {
      return fail(c, 429, 'TOO_MANY_REQUESTS');
    }

    const deleted = await c.env.DB.prepare(
      'DELETE FROM social_post_reactions WHERE post_id = ? AND user_id = ? AND reaction = ?',
    )
      .bind(postId, user.id, reaction)
      .run();

    let active = false;
    if (deleted.meta.changes === 0) {
      try {
        await c.env.DB.prepare(
          'INSERT INTO social_post_reactions (post_id, user_id, reaction, created_at) VALUES (?, ?, ?, ?) ON CONFLICT(post_id, user_id, reaction) DO NOTHING',
        )
          .bind(postId, user.id, reaction, Date.now())
          .run();
        active = true;
      } catch (err) {
        if (/FOREIGN KEY constraint failed/i.test(String(err))) {
          return fail(c, 404, 'NOT_FOUND');
        }
        throw err;
      }
    }

    const updated = await fetchPostReactions(c.env.DB, postId, user.id);
    return c.json({ ok: true, active, ...updated });
  });

  /** 分页读取动态下的异步回复（按时间正序） */
  app.get('/api/posts/:id/replies', async (c) => {
    const postId = c.req.param('id');
    const rawCursor = c.req.query('cursor');
    const cursor = rawCursor ? decodePostCursor(rawCursor) : null;
    if (rawCursor && !cursor) {
      return fail(c, 400, 'BAD_REQUEST');
    }
    const limit = clampReplyLimit(c.req.query('limit'));
    const fetchLimit = limit + 1;

    const user = await currentUser(c);
    const viewerId = user ? user.id : null;
    const admin = !!user && isAdmin(c, user);

    const post = await c.env.DB.prepare('SELECT author_id, visibility, hidden FROM social_posts WHERE id = ?')
      .bind(postId)
      .first<{ author_id: string; visibility: string; hidden: number }>();
    if (!post || !(await canViewPost(c.env.DB, post, viewerId, admin))) {
      return fail(c, 404, 'NOT_FOUND');
    }

    const query = cursor
      ? c.env.DB.prepare(
          `SELECT id, post_id, author_id, author_name, text, created_at
           FROM social_post_replies
           WHERE post_id = ? AND (created_at > ? OR (created_at = ? AND id > ?))
           ORDER BY created_at ASC, id ASC
           LIMIT ?`,
        ).bind(postId, cursor.createdAt, cursor.createdAt, cursor.id, fetchLimit)
      : c.env.DB.prepare(
          `SELECT id, post_id, author_id, author_name, text, created_at
           FROM social_post_replies
           WHERE post_id = ?
           ORDER BY created_at ASC, id ASC
           LIMIT ?`,
        ).bind(postId, fetchLimit);

    const rows = (await query.all<SocialReplyRow>()).results ?? [];
    const hasMore = rows.length > limit;
    const pageRows = hasMore ? rows.slice(0, limit) : rows;
    const lastRow = pageRows.at(-1);
    const nextCursor = hasMore && lastRow ? encodePostCursor(lastRow.created_at, lastRow.id) : null;

    return c.json({
      ok: true,
      replies: pageRows.map((row) => ({
        id: row.id,
        postId: row.post_id,
        authorId: row.author_id,
        authorName: row.author_name,
        text: row.text,
        createdAt: row.created_at,
        isMine: viewerId !== null && row.author_id === viewerId,
        canDelete:
          viewerId !== null && (row.author_id === viewerId || post.author_id === viewerId || admin),
      })),
      nextCursor,
    });
  });

  /** 发表动态回复：接入敏感词校验、长度限制与频率限制 */
  app.post('/api/posts/:id/replies', async (c) => {
    const { user, error } = await requireVerifiedUser(c);
    if (error) {
      return error;
    }
    const postId = c.req.param('id');
    const post = await c.env.DB.prepare('SELECT author_id, visibility, hidden FROM social_posts WHERE id = ?')
      .bind(postId)
      .first<{ author_id: string; visibility: string; hidden: number }>();
    if (!post || !(await canViewPost(c.env.DB, post, user.id, isAdmin(c, user)))) {
      return fail(c, 404, 'NOT_FOUND');
    }

    const body = await readJson(c);
    const validated = validateReplyInput(body);
    if (!validated.ok) {
      return fail(c, 400, validated.code);
    }
    if (
      !(await rateLimit(c.env.DB, `post:reply:10m:${user.id}`, REPLIES_PER_10_MIN, 600)) ||
      !(await rateLimit(c.env.DB, `post:reply:day:${user.id}`, REPLIES_PER_DAY, 86400))
    ) {
      return fail(c, 429, 'TOO_MANY_REQUESTS');
    }

    const now = Date.now();
    const id = crypto.randomUUID();
    try {
      await c.env.DB.prepare(
        'INSERT INTO social_post_replies (id, post_id, author_id, author_name, text, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      )
        .bind(id, postId, user.id, user.display_name, validated.value.text, now)
        .run();
    } catch (err) {
      if (/FOREIGN KEY constraint failed/i.test(String(err))) {
        return fail(c, 404, 'NOT_FOUND');
      }
      throw err;
    }

    return c.json(
      {
        ok: true,
        reply: {
          id,
          postId,
          authorId: user.id,
          authorName: user.display_name,
          text: validated.value.text,
          createdAt: now,
          isMine: true,
          canDelete: true,
        },
      },
      201,
    );
  });

  /** 删除回复：仅回复作者、原动态作者或管理员可删 */
  app.delete('/api/posts/:postId/replies/:replyId', async (c) => {
    const { user, error } = await requireVerifiedUser(c);
    if (error) {
      return error;
    }
    const postId = c.req.param('postId');
    const replyId = c.req.param('replyId');
    const row = await c.env.DB.prepare(
      `SELECT r.id, r.author_id AS reply_author_id, p.author_id AS post_author_id
       FROM social_post_replies r
       JOIN social_posts p ON p.id = r.post_id
       WHERE r.id = ? AND r.post_id = ?`,
    )
      .bind(replyId, postId)
      .first<{ id: string; reply_author_id: string; post_author_id: string }>();
    if (!row) {
      return fail(c, 404, 'NOT_FOUND');
    }
    if (row.reply_author_id !== user.id && row.post_author_id !== user.id && !isAdmin(c, user)) {
      return fail(c, 403, 'FORBIDDEN');
    }
    await c.env.DB.prepare('DELETE FROM social_post_replies WHERE id = ? AND post_id = ?')
      .bind(replyId, postId)
      .run();
    return c.json({ ok: true });
  });

  /** 举报动态：不能举报自己或无权查看的动态；同一人对同一动态重复举报更新原因并重开待审 */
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
    const post = await c.env.DB.prepare('SELECT author_id, visibility, hidden FROM social_posts WHERE id = ?')
      .bind(postId)
      .first<{ author_id: string; visibility: string; hidden: number }>();
    if (!post || !(await canViewPost(c.env.DB, post, user.id, isAdmin(c, user)))) {
      return fail(c, 404, 'NOT_FOUND');
    }
    if (post.author_id === user.id) {
      return fail(c, 400, 'CANNOT_REPORT_OWN_POST');
    }
    if (!(await rateLimit(c.env.DB, `post:report:${user.id}`, POST_REPORTS_PER_HOUR, 3600))) {
      return fail(c, 429, 'TOO_MANY_REQUESTS');
    }

    try {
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
    } catch (err) {
      if (/FOREIGN KEY constraint failed/i.test(String(err))) {
        return fail(c, 404, 'NOT_FOUND');
      }
      throw err;
    }

    return c.json({ ok: true });
  });

  // ---------- 好友系统 ----------

  /** 读取我的好友、收到的待处理申请与发出的申请 */
  app.get('/api/friends', async (c) => {
    const { user, error } = await requireVerifiedUser(c);
    if (error) {
      return error;
    }
    const rows = await c.env.DB.prepare(
      `SELECT f.user_low, f.user_high, f.requester_id, f.status, f.created_at, f.updated_at,
              u.id AS other_id, u.display_name AS other_name
       FROM social_friendships f
       JOIN users u ON u.id = CASE WHEN f.user_low = ? THEN f.user_high ELSE f.user_low END
       WHERE f.user_low = ? OR f.user_high = ?
       ORDER BY f.updated_at DESC`,
    )
      .bind(user.id, user.id, user.id)
      .all<{
        requester_id: string;
        status: string;
        created_at: number;
        updated_at: number;
        other_id: string;
        other_name: string;
      }>();

    const friends: Array<{ uid: string; displayName: string; createdAt: number }> = [];
    const incoming: Array<{ uid: string; displayName: string; createdAt: number }> = [];
    const outgoing: Array<{ uid: string; displayName: string; createdAt: number }> = [];

    for (const r of rows.results ?? []) {
      const item = { uid: r.other_id, displayName: r.other_name, createdAt: r.updated_at };
      if (r.status === 'accepted') {
        friends.push(item);
      } else if (r.requester_id === user.id) {
        outgoing.push(item);
      } else {
        incoming.push(item);
      }
    }

    return c.json({ ok: true, myUid: user.id, friends, incoming, outgoing });
  });

  /** 发起好友申请：支持传 targetUid 或按已验证昵称查找；若对方已先申请则自动成为好友 */
  app.post('/api/friends/request', async (c) => {
    const { user, error } = await requireVerifiedUser(c);
    if (error) {
      return error;
    }
    const body = await readJson(c);
    const targetUid = typeof body.targetUid === 'string' ? body.targetUid.trim() : '';
    const displayName = typeof body.displayName === 'string' ? body.displayName.trim() : '';
    if (!targetUid && !displayName) {
      return fail(c, 400, 'BAD_REQUEST');
    }
    if (targetUid && targetUid === user.id) {
      return fail(c, 400, 'CANNOT_ADD_SELF');
    }
    if (!(await rateLimit(c.env.DB, `friend:req:${user.id}`, FRIEND_REQUESTS_PER_HOUR, 3600))) {
      return fail(c, 429, 'TOO_MANY_REQUESTS');
    }

    let target: { id: string; display_name: string } | null = null;
    if (targetUid) {
      target = await c.env.DB.prepare('SELECT id, display_name FROM users WHERE id = ? AND email_verified = 1')
        .bind(targetUid)
        .first<{ id: string; display_name: string }>();
    } else {
      const matches = (
        await c.env.DB.prepare(
          'SELECT id, display_name FROM users WHERE display_name = ? COLLATE NOCASE AND email_verified = 1 AND id != ? LIMIT 2',
        )
          .bind(displayName, user.id)
          .all<{ id: string; display_name: string }>()
      ).results ?? [];
      if (matches.length > 1) {
        return fail(c, 409, 'AMBIGUOUS_USER');
      }
      target = matches[0] ?? null;
    }

    if (!target) {
      return fail(c, 404, 'USER_NOT_FOUND');
    }
    if (target.id === user.id) {
      return fail(c, 400, 'CANNOT_ADD_SELF');
    }

    const [low, high] = normalizeFriendPair(user.id, target.id);
    const now = Date.now();
    const upserted = await c.env.DB.prepare(
      `INSERT INTO social_friendships (user_low, user_high, requester_id, status, created_at, updated_at)
       VALUES (?, ?, ?, 'pending', ?, ?)
       ON CONFLICT(user_low, user_high) DO UPDATE SET
         status = CASE
           WHEN social_friendships.status = 'pending' AND social_friendships.requester_id != excluded.requester_id THEN 'accepted'
           ELSE social_friendships.status
         END,
         updated_at = CASE
           WHEN social_friendships.status = 'pending' AND social_friendships.requester_id != excluded.requester_id THEN excluded.updated_at
           ELSE social_friendships.updated_at
         END
       RETURNING status, created_at`,
    )
      .bind(low, high, user.id, now, now)
      .first<{ status: string; created_at: number }>();

    const status = upserted?.status === 'accepted' ? 'accepted' : 'pending';
    const createdFresh = status === 'pending' && upserted?.created_at === now;
    return c.json(
      { ok: true, status, target: { uid: target.id, displayName: target.display_name } },
      createdFresh ? 201 : 200,
    );
  });

  /** 响应收到的好友申请：accept 通过，reject 拒绝并删除申请 */
  app.post('/api/friends/respond', async (c) => {
    const { user, error } = await requireVerifiedUser(c);
    if (error) {
      return error;
    }
    const body = await readJson(c);
    const requesterUid = typeof body.requesterUid === 'string' ? body.requesterUid.trim() : '';
    const action = body.action;
    if (!requesterUid || requesterUid === user.id || !isFriendRespondAction(action)) {
      return fail(c, 400, 'BAD_REQUEST');
    }

    const [low, high] = normalizeFriendPair(user.id, requesterUid);
    if (action === 'accept') {
      const updated = await c.env.DB.prepare(
        "UPDATE social_friendships SET status = 'accepted', updated_at = ? WHERE user_low = ? AND user_high = ? AND status = 'pending' AND requester_id = ?",
      )
        .bind(Date.now(), low, high, requesterUid)
        .run();
      if (updated.meta.changes === 0) {
        return fail(c, 404, 'NOT_FOUND');
      }
      return c.json({ ok: true, status: 'accepted' });
    }

    const deleted = await c.env.DB.prepare(
      "DELETE FROM social_friendships WHERE user_low = ? AND user_high = ? AND status = 'pending' AND requester_id = ?",
    )
      .bind(low, high, requesterUid)
      .run();
    if (deleted.meta.changes === 0) {
      return fail(c, 404, 'NOT_FOUND');
    }
    return c.json({ ok: true, status: 'rejected' });
  });

  /** 移除好友或撤回已发出的好友申请 */
  app.delete('/api/friends/:uid', async (c) => {
    const { user, error } = await requireVerifiedUser(c);
    if (error) {
      return error;
    }
    const otherUid = c.req.param('uid').trim();
    if (!otherUid || otherUid === user.id) {
      return fail(c, 400, 'BAD_REQUEST');
    }
    const [low, high] = normalizeFriendPair(user.id, otherUid);
    const deleted = await c.env.DB.prepare('DELETE FROM social_friendships WHERE user_low = ? AND user_high = ?')
      .bind(low, high)
      .run();
    if (deleted.meta.changes === 0) {
      return fail(c, 404, 'NOT_FOUND');
    }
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
              p.event_category, p.event_summary, p.visibility, p.hidden, p.created_at,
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
      visibility: row.visibility,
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
};
