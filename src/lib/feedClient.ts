// 社交动态墙与好友系统客户端接口：对接 Cloudflare Worker 的 /api/posts、/api/friends 与 /api/admin/posts/*

import i18n from '../i18n';
import { AuthError } from './authClient';
import {
  devCreatePost,
  devCreatePostReply,
  devDeletePost,
  devDeletePostReply,
  devFetchFriends,
  devFetchPostReplies,
  devFetchPostReports,
  devFetchPosts,
  devModeratePost,
  devRemoveFriend,
  devReportPost,
  devRequestFriend,
  devRespondFriendRequest,
  devTogglePostReaction,
} from './devMockFeed';
import {
  POST_MAX_LENGTH,
  type CreatePostInput,
  type FriendRelation,
  type FriendRespondAction,
  type PostEventCategory,
  type PostFeedScope,
  type PostModerateAction,
  type PostReactionType,
  type PostReportReason,
  type PostVisibility,
} from './socialPost';

const REQUEST_TIMEOUT_MS = 8000;

/** 仅在 npm run dev 且跳过登录（VITE_SKIP_AUTH=true）时启用本地模拟动态墙，生产构建中恒为 false */
export const isDevMockFeedEnabled = (): boolean =>
  import.meta.env.DEV && import.meta.env.VITE_SKIP_AUTH === 'true';

export type ReactionCounts = Record<PostReactionType, number>;

export interface SocialPost {
  id: string;
  authorId: string;
  authorName: string;
  text: string;
  gameYear: number | null;
  gameMonth: number | null;
  eventCategory: PostEventCategory | null;
  eventSummary: string | null;
  visibility: PostVisibility;
  createdAt: number;
  isMine: boolean;
  replyCount: number;
  reactions: ReactionCounts;
  viewerReactions: PostReactionType[];
}

export interface AuthorProfile {
  uid: string;
  displayName: string;
  relation: FriendRelation;
}

export interface SocialFeedPage {
  posts: SocialPost[];
  nextCursor: string | null;
  admin: boolean;
  canPost: boolean;
  viewerUid: string | null;
  author: AuthorProfile | null;
}

export interface FetchPostsParams {
  cursor?: string | null;
  limit?: number;
  scope?: PostFeedScope;
  category?: PostEventCategory | null;
  authorId?: string | null;
}

export interface SocialReply {
  id: string;
  postId: string;
  authorId: string;
  authorName: string;
  text: string;
  createdAt: number;
  isMine: boolean;
  canDelete: boolean;
}

export interface SocialRepliesPage {
  replies: SocialReply[];
  nextCursor: string | null;
}

export interface ReactionToggleResult {
  active: boolean;
  reactions: ReactionCounts;
  viewerReactions: PostReactionType[];
}

export interface FriendEntry {
  uid: string;
  displayName: string;
  createdAt: number;
}

export interface FriendsSnapshot {
  myUid: string;
  friends: FriendEntry[];
  incoming: FriendEntry[];
  outgoing: FriendEntry[];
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
  visibility?: PostVisibility;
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

/** 分页获取动态列表，支持范围、事件分类与作者筛选 */
export const fetchPosts = async (params: FetchPostsParams = {}): Promise<SocialFeedPage> => {
  if (isDevMockFeedEnabled()) {
    return devFetchPosts(params);
  }
  const qs = new URLSearchParams();
  if (params.cursor) {
    qs.set('cursor', params.cursor);
  }
  if (params.limit !== undefined) {
    qs.set('limit', String(params.limit));
  }
  if (params.scope && params.scope !== 'all') {
    qs.set('scope', params.scope);
  }
  if (params.category) {
    qs.set('category', params.category);
  }
  if (params.authorId) {
    qs.set('authorId', params.authorId);
  }
  const query = qs.toString();
  const data = await requestFeed<SocialFeedPage & { ok: true }>(`/posts${query ? `?${query}` : ''}`);
  return {
    posts: data.posts,
    nextCursor: data.nextCursor,
    admin: data.admin,
    canPost: data.canPost,
    viewerUid: data.viewerUid ?? null,
    author: data.author ?? null,
  };
};

/** 发布一条动态 */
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

/** 切换动态表态回应 */
export const togglePostReaction = async (
  postId: string,
  reaction: PostReactionType,
): Promise<ReactionToggleResult> => {
  if (isDevMockFeedEnabled()) {
    return devTogglePostReaction(postId, reaction);
  }
  const data = await requestFeed<ReactionToggleResult & { ok: true }>(
    `/posts/${encodeURIComponent(postId)}/reactions`,
    {
      method: 'POST',
      body: JSON.stringify({ reaction }),
    },
  );
  return {
    active: data.active,
    reactions: data.reactions,
    viewerReactions: data.viewerReactions,
  };
};

/** 分页获取动态回复 */
export const fetchPostReplies = async (
  postId: string,
  cursor?: string | null,
  limit?: number,
): Promise<SocialRepliesPage> => {
  if (isDevMockFeedEnabled()) {
    return devFetchPostReplies(postId, cursor, limit);
  }
  const qs = new URLSearchParams();
  if (cursor) {
    qs.set('cursor', cursor);
  }
  if (limit !== undefined) {
    qs.set('limit', String(limit));
  }
  const query = qs.toString();
  const data = await requestFeed<SocialRepliesPage & { ok: true }>(
    `/posts/${encodeURIComponent(postId)}/replies${query ? `?${query}` : ''}`,
  );
  return {
    replies: data.replies,
    nextCursor: data.nextCursor,
  };
};

/** 发表动态回复 */
export const createPostReply = async (postId: string, text: string): Promise<SocialReply> => {
  if (isDevMockFeedEnabled()) {
    return devCreatePostReply(postId, text);
  }
  const data = await requestFeed<{ ok: true; reply: SocialReply }>(
    `/posts/${encodeURIComponent(postId)}/replies`,
    {
      method: 'POST',
      body: JSON.stringify({ text }),
    },
  );
  return data.reply;
};

/** 删除动态回复（回复作者、原动态作者或管理员） */
export const deletePostReply = async (postId: string, replyId: string): Promise<void> => {
  if (isDevMockFeedEnabled()) {
    devDeletePostReply(postId, replyId);
    return;
  }
  await requestFeed<{ ok: true }>(
    `/posts/${encodeURIComponent(postId)}/replies/${encodeURIComponent(replyId)}`,
    { method: 'DELETE' },
  );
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

/** 获取当前账号的好友列表与待处理申请 */
export const fetchFriends = async (): Promise<FriendsSnapshot> => {
  if (isDevMockFeedEnabled()) {
    return devFetchFriends();
  }
  const data = await requestFeed<FriendsSnapshot & { ok: true }>('/friends');
  return {
    myUid: typeof data.myUid === 'string' ? data.myUid : '',
    friends: Array.isArray(data.friends) ? data.friends : [],
    incoming: Array.isArray(data.incoming) ? data.incoming : [],
    outgoing: Array.isArray(data.outgoing) ? data.outgoing : [],
  };
};

/** 发起好友申请（按玩家编号或昵称） */
export const requestFriend = async (
  target: { targetUid?: string; displayName?: string },
): Promise<{ status: 'pending' | 'accepted'; target: { uid: string; displayName: string } }> => {
  if (isDevMockFeedEnabled()) {
    return devRequestFriend(target);
  }
  const data = await requestFeed<{
    ok: true;
    status: 'pending' | 'accepted';
    target: { uid: string; displayName: string };
  }>('/friends/request', {
    method: 'POST',
    body: JSON.stringify(target),
  });
  return { status: data.status, target: data.target };
};

/** 接受或拒绝好友申请 */
export const respondFriendRequest = async (
  requesterUid: string,
  action: FriendRespondAction,
): Promise<'accepted' | 'rejected'> => {
  if (isDevMockFeedEnabled()) {
    return devRespondFriendRequest(requesterUid, action);
  }
  const data = await requestFeed<{ ok: true; status: 'accepted' | 'rejected' }>('/friends/respond', {
    method: 'POST',
    body: JSON.stringify({ requesterUid, action }),
  });
  return data.status;
};

/** 移除好友或撤回已发出的好友申请 */
export const removeFriend = async (uid: string): Promise<void> => {
  if (isDevMockFeedEnabled()) {
    devRemoveFriend(uid);
    return;
  }
  await requestFeed<{ ok: true }>(`/friends/${encodeURIComponent(uid)}`, {
    method: 'DELETE',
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
export const translateFeedError = (err: unknown, options: { maxLength?: number } = {}): string => {
  const code = err instanceof AuthError ? err.code : typeof err === 'string' ? err : '';
  const maxLength = options.maxLength ?? POST_MAX_LENGTH;
  switch (code) {
    case 'EMPTY_TEXT':
      return i18n.t('feed:errors.emptyText');
    case 'TEXT_TOO_LONG':
      return i18n.t('feed:errors.textTooLong', { max: maxLength });
    case 'SENSITIVE_CONTENT':
      return i18n.t('feed:errors.sensitiveContent');
    case 'INVALID_GAME_DATE':
      return i18n.t('feed:errors.invalidGameDate');
    case 'INVALID_EVENT':
      return i18n.t('feed:errors.invalidEvent');
    case 'INVALID_VISIBILITY':
      return i18n.t('feed:errors.invalidVisibility');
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
    case 'USER_NOT_FOUND':
      return i18n.t('feed:errors.userNotFound');
    case 'CANNOT_ADD_SELF':
      return i18n.t('feed:errors.cannotAddSelf');
    case 'AMBIGUOUS_USER':
      return i18n.t('feed:errors.ambiguousUser');
    case 'NETWORK_ERROR':
      return i18n.t('feed:errors.network');
    default:
      return i18n.t('feed:errors.unknown');
  }
};
