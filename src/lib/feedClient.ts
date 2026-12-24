// 社交动态墙客户端接口：对接 Cloudflare Worker 的 /api/posts 与 /api/admin/posts/*

import i18n from '../i18n';
import { AuthError } from './authClient';
import {
  devCreatePost,
  devDeletePost,
  devFetchPostReports,
  devFetchPosts,
  devModeratePost,
  devReportPost,
} from './devMockFeed';
import {
  POST_MAX_LENGTH,
  type CreatePostInput,
  type PostEventCategory,
  type PostModerateAction,
  type PostReportReason,
} from './socialPost';

const REQUEST_TIMEOUT_MS = 8000;

/** 仅在 npm run dev 且跳过登录（VITE_SKIP_AUTH=true）时启用本地模拟动态墙，生产构建中恒为 false */
export const isDevMockFeedEnabled = (): boolean =>
  import.meta.env.DEV && import.meta.env.VITE_SKIP_AUTH === 'true';

export interface SocialPost {
  id: string;
  authorId: string;
  authorName: string;
  text: string;
  gameYear: number | null;
  gameMonth: number | null;
  eventCategory: PostEventCategory | null;
  eventSummary: string | null;
  createdAt: number;
  isMine: boolean;
}

export interface SocialFeedPage {
  posts: SocialPost[];
  nextCursor: string | null;
  admin: boolean;
  canPost: boolean;
}

export interface SocialPostReportRow {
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
  reports: number;
  reasons: PostReportReason[];
}

const requestFeed = async <T>(path: string, init: RequestInit = {}): Promise<T> => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      credentials: 'same-origin',
      ...init,
      headers: { 'Content-Type': 'application/json', ...(init.headers || {}) },
      signal: controller.signal,
    });
  } catch {
    throw new AuthError('NETWORK_ERROR', 0);
  } finally {
    clearTimeout(timer);
  }
  let data: Record<string, unknown> | null = null;
  try {
    const parsed: unknown = await res.json();
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      data = parsed as Record<string, unknown>;
    }
  } catch (err) {
    console.warn('[动态墙] 解析接口响应 JSON 失败', path, res.status, err);
  }
  if (!res.ok || !data || data.ok !== true) {
    const code = data && typeof data.code === 'string'
      ? data.code
      : res.ok
        ? 'INVALID_RESPONSE'
        : `HTTP_${res.status}`;
    throw new AuthError(code, res.status);
  }
  return data as T;
};

/** 分页获取公开动态列表 */
export const fetchPosts = async (cursor?: string | null, limit?: number): Promise<SocialFeedPage> => {
  if (isDevMockFeedEnabled()) {
    return devFetchPosts(cursor, limit);
  }
  const params = new URLSearchParams();
  if (cursor) {
    params.set('cursor', cursor);
  }
  if (limit !== undefined) {
    params.set('limit', String(limit));
  }
  const qs = params.toString();
  const data = await requestFeed<SocialFeedPage & { ok: true }>(`/posts${qs ? `?${qs}` : ''}`);
  return {
    posts: data.posts,
    nextCursor: data.nextCursor,
    admin: data.admin,
    canPost: data.canPost,
  };
};

/** 发布一条公开动态 */
export const createPost = async (input: CreatePostInput): Promise<SocialPost> => {
  if (isDevMockFeedEnabled()) {
    return devCreatePost(input);
  }
  const data = await requestFeed<{ ok: true; post: SocialPost }>('/posts', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return data.post;
};

/** 删除动态（作者本人或管理员） */
export const deletePost = async (postId: string): Promise<void> => {
  if (isDevMockFeedEnabled()) {
    devDeletePost(postId);
    return;
  }
  await requestFeed<{ ok: true }>(`/posts/${encodeURIComponent(postId)}`, {
    method: 'DELETE',
  });
};

/** 举报一条动态 */
export const reportPost = async (postId: string, reason: PostReportReason): Promise<void> => {
  if (isDevMockFeedEnabled()) {
    devReportPost(postId, reason);
    return;
  }
  await requestFeed<{ ok: true }>(`/posts/${encodeURIComponent(postId)}/report`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  });
};

/** 管理员：获取待处理举报与已隐藏动态 */
export const fetchPostReports = async (): Promise<SocialPostReportRow[]> => {
  if (isDevMockFeedEnabled()) {
    return devFetchPostReports();
  }
  const data = await requestFeed<{ ok: true; list: SocialPostReportRow[] }>('/admin/posts/reports');
  return data.list;
};

/** 管理员：对动态执行隐藏、恢复、删除或驳回举报 */
export const moderatePost = async (postId: string, action: PostModerateAction): Promise<void> => {
  if (isDevMockFeedEnabled()) {
    devModeratePost(postId, action);
    return;
  }
  await requestFeed<{ ok: true }>('/admin/posts/moderate', {
    method: 'POST',
    body: JSON.stringify({ postId, action }),
  });
};

/** 将动态墙接口错误码映射为当前界面语言文案 */
export const translateFeedError = (err: unknown): string => {
  const code = err instanceof AuthError ? err.code : typeof err === 'string' ? err : '';
  switch (code) {
    case 'EMPTY_TEXT':
      return i18n.t('feed:errors.emptyText');
    case 'TEXT_TOO_LONG':
      return i18n.t('feed:errors.textTooLong', { max: POST_MAX_LENGTH });
    case 'SENSITIVE_CONTENT':
      return i18n.t('feed:errors.sensitiveContent');
    case 'INVALID_GAME_DATE':
      return i18n.t('feed:errors.invalidGameDate');
    case 'INVALID_EVENT':
      return i18n.t('feed:errors.invalidEvent');
    case 'TOO_MANY_REQUESTS':
      return i18n.t('feed:errors.tooManyRequests');
    case 'UNAUTHORIZED':
      return i18n.t('feed:errors.unauthorized');
    case 'EMAIL_NOT_VERIFIED':
      return i18n.t('feed:errors.emailNotVerified');
    case 'FORBIDDEN':
      return i18n.t('feed:errors.forbidden');
    case 'NOT_FOUND':
      return i18n.t('feed:errors.notFound');
    case 'CANNOT_REPORT_OWN_POST':
      return i18n.t('feed:errors.cannotReportOwnPost');
    case 'NETWORK_ERROR':
      return i18n.t('feed:errors.network');
    default:
      return i18n.t('feed:errors.unknown');
  }
};
