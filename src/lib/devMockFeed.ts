// 本地开发测试模式（VITE_SKIP_AUTH=true）专用的动态墙本地存储实现
// 复用与 Worker 一致的校验与游标分页规则，确保不启动后端也能完整体验发帖、分享、删帖、举报与审核

import { AuthError } from './authClient';
import {
  clampPostLimit,
  decodePostCursor,
  encodePostCursor,
  isPostModerateAction,
  isPostReportReason,
  validatePostInput,
  type CreatePostInput,
  type PostEventCategory,
  type PostModerateAction,
  type PostReportReason,
} from './socialPost';
import type { SocialFeedPage, SocialPost, SocialPostReportRow } from './feedClient';

// 键名不带 amigo_ 前缀，避免被云存档上传或重置人生时清空
const DEV_FEED_STORAGE_KEY = 'dev_social_feed_v1';
const DEV_USER_ID = 'dev-local-user';
const DEV_USER_NAME = '本地测试玩家';

interface StoredPost {
  id: string;
  authorId: string;
  authorName: string;
  text: string;
  gameYear: number | null;
  gameMonth: number | null;
  eventCategory: PostEventCategory | null;
  eventSummary: string | null;
  hidden: boolean;
  createdAt: number;
}

interface StoredReport {
  postId: string;
  reporterId: string;
  reason: PostReportReason;
  createdAt: number;
  resolved: boolean;
}

interface DevFeedStore {
  posts: StoredPost[];
  reports: StoredReport[];
}

const seedStore = (): DevFeedStore => {
  const now = Date.now();
  return {
    posts: [
      {
        id: 'dev-seed-1',
        authorId: 'dev-npc-1',
        authorName: '维多利亚旅人',
        text: '拍得传家宝：终于在北城拍卖会拿下心仪已久的航海怀表！',
        gameYear: 1894,
        gameMonth: 8,
        eventCategory: 'wealth',
        eventSummary: '拍得传家宝：古董航海怀表',
        hidden: false,
        createdAt: now - 15 * 60 * 1000,
      },
      {
        id: 'dev-seed-2',
        authorId: 'dev-npc-2',
        authorName: '北城档案员',
        text: '刚刚熬过西伯利亚寒潮，幸好提前添置了棉衣。',
        gameYear: 1882,
        gameMonth: 12,
        eventCategory: 'health',
        eventSummary: '西伯利亚寒潮南下，气温骤降！',
        hidden: false,
        createdAt: now - 2 * 60 * 60 * 1000,
      },
    ],
    reports: [],
  };
};

const readStore = (): DevFeedStore => {
  try {
    const raw = localStorage.getItem(DEV_FEED_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<DevFeedStore>;
      if (Array.isArray(parsed.posts) && Array.isArray(parsed.reports)) {
        return { posts: parsed.posts, reports: parsed.reports };
      }
    }
  } catch (err) {
    console.warn('[动态墙·测试模式] 读取本地存储失败，重置为默认示例数据', err);
  }
  const initial = seedStore();
  writeStore(initial);
  return initial;
};

const writeStore = (store: DevFeedStore) => {
  try {
    localStorage.setItem(DEV_FEED_STORAGE_KEY, JSON.stringify(store));
  } catch (err) {
    console.warn('[动态墙·测试模式] 保存本地存储失败', err);
  }
};

const sortPostsDesc = (a: StoredPost, b: StoredPost) => {
  if (b.createdAt !== a.createdAt) {
    return b.createdAt - a.createdAt;
  }
  return b.id.localeCompare(a.id);
};

const toPublicPost = (row: StoredPost): SocialPost => ({
  id: row.id,
  authorId: row.authorId,
  authorName: row.authorName,
  text: row.text,
  gameYear: row.gameYear,
  gameMonth: row.gameMonth,
  eventCategory: row.eventCategory,
  eventSummary: row.eventSummary,
  createdAt: row.createdAt,
  isMine: row.authorId === DEV_USER_ID,
});

export const devFetchPosts = (cursor?: string | null, limit?: number): SocialFeedPage => {
  const parsedCursor = cursor ? decodePostCursor(cursor) : null;
  if (cursor && !parsedCursor) {
    throw new AuthError('BAD_REQUEST', 400);
  }
  const pageSize = clampPostLimit(limit !== undefined ? String(limit) : undefined);
  const store = readStore();
  const visible = store.posts
    .filter((p) => !p.hidden)
    .sort(sortPostsDesc)
    .filter((p) => {
      if (!parsedCursor) {
        return true;
      }
      return p.createdAt < parsedCursor.createdAt || (p.createdAt === parsedCursor.createdAt && p.id < parsedCursor.id);
    });

  const hasMore = visible.length > pageSize;
  const pageRows = hasMore ? visible.slice(0, pageSize) : visible;
  const lastRow = pageRows.at(-1);

  return {
    posts: pageRows.map(toPublicPost),
    nextCursor: hasMore && lastRow ? encodePostCursor(lastRow.createdAt, lastRow.id) : null,
    admin: true,
    canPost: true,
  };
};

export const devCreatePost = (input: CreatePostInput): SocialPost => {
  const validated = validatePostInput(input);
  if (!validated.ok) {
    throw new AuthError(validated.code, 400);
  }
  const store = readStore();
  const created: StoredPost = {
    id: `dev-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    authorId: DEV_USER_ID,
    authorName: DEV_USER_NAME,
    text: validated.value.text,
    gameYear: validated.value.gameYear,
    gameMonth: validated.value.gameMonth,
    eventCategory: validated.value.eventCategory,
    eventSummary: validated.value.eventSummary,
    hidden: false,
    createdAt: Date.now(),
  };
  store.posts.unshift(created);
  writeStore(store);
  return toPublicPost(created);
};

export const devDeletePost = (postId: string): void => {
  const store = readStore();
  const idx = store.posts.findIndex((p) => p.id === postId);
  if (idx === -1) {
    throw new AuthError('NOT_FOUND', 404);
  }
  store.posts.splice(idx, 1);
  store.reports = store.reports.filter((r) => r.postId !== postId);
  writeStore(store);
};

export const devReportPost = (postId: string, reason: PostReportReason): void => {
  if (!isPostReportReason(reason)) {
    throw new AuthError('BAD_REQUEST', 400);
  }
  const store = readStore();
  const target = store.posts.find((p) => p.id === postId && !p.hidden);
  if (!target) {
    throw new AuthError('NOT_FOUND', 404);
  }
  if (target.authorId === DEV_USER_ID) {
    throw new AuthError('CANNOT_REPORT_OWN_POST', 400);
  }
  const existing = store.reports.find((r) => r.postId === postId && r.reporterId === DEV_USER_ID);
  if (existing) {
    existing.reason = reason;
    existing.createdAt = Date.now();
    existing.resolved = false;
  } else {
    store.reports.push({
      postId,
      reporterId: DEV_USER_ID,
      reason,
      createdAt: Date.now(),
      resolved: false,
    });
  }
  writeStore(store);
};

export const devFetchPostReports = (): SocialPostReportRow[] => {
  const store = readStore();
  const list: SocialPostReportRow[] = [];
  for (const post of store.posts) {
    const openReports = store.reports.filter((r) => r.postId === post.id && !r.resolved);
    if (openReports.length === 0 && !post.hidden) {
      continue;
    }
    const reasons = Array.from(new Set(openReports.map((r) => r.reason)));
    list.push({
      id: post.id,
      authorId: post.authorId,
      authorName: post.authorName,
      text: post.text,
      gameYear: post.gameYear,
      gameMonth: post.gameMonth,
      eventCategory: post.eventCategory,
      eventSummary: post.eventSummary,
      hidden: post.hidden,
      createdAt: post.createdAt,
      reports: openReports.length,
      reasons,
    });
  }
  return list.sort((a, b) => (b.reports !== a.reports ? b.reports - a.reports : b.createdAt - a.createdAt));
};

export const devModeratePost = (postId: string, action: PostModerateAction): void => {
  if (!isPostModerateAction(action)) {
    throw new AuthError('BAD_REQUEST', 400);
  }
  const store = readStore();
  const post = store.posts.find((p) => p.id === postId);
  if (!post) {
    throw new AuthError('NOT_FOUND', 404);
  }
  if (action === 'delete') {
    store.posts = store.posts.filter((p) => p.id !== postId);
    store.reports = store.reports.filter((r) => r.postId !== postId);
    writeStore(store);
    return;
  }
  for (const r of store.reports) {
    if (r.postId === postId && !r.resolved) {
      r.resolved = true;
    }
  }
  if (action === 'hide') {
    post.hidden = true;
  } else if (action === 'unhide') {
    post.hidden = false;
  }
  writeStore(store);
};
