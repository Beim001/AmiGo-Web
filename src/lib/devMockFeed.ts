// 本地开发测试模式（VITE_SKIP_AUTH=true）专用的动态墙与好友本地存储实现
// 复用与 Worker 一致的校验、权限与游标分页规则，确保不启动后端也能完整体验全部社交功能

import { AuthError } from './authClient';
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
  validatePostInput,
  validateReplyInput,
  type CreatePostInput,
  type FriendRelation,
  type FriendRespondAction,
  type PostEventCategory,
  type PostModerateAction,
  type PostReactionType,
  type PostReportReason,
  type PostVisibility,
} from './socialPost';
import type {
  AuthorProfile,
  FetchPostsParams,
  FriendEntry,
  FriendsSnapshot,
  ReactionCounts,
  ReactionToggleResult,
  SocialFeedPage,
  SocialPost,
  SocialPostReportRow,
  SocialRepliesPage,
  SocialReply,
} from './feedClient';

// 键名不带 amigo_ 前缀，避免被云存档上传或重置人生时清空
const DEV_FEED_STORAGE_KEY = 'dev_social_feed_v2';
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
  visibility: PostVisibility;
  hidden: boolean;
  createdAt: number;
}

interface StoredReaction {
  postId: string;
  userId: string;
  reaction: PostReactionType;
}

interface StoredReply {
  id: string;
  postId: string;
  authorId: string;
  authorName: string;
  text: string;
  createdAt: number;
}

interface StoredReport {
  postId: string;
  reporterId: string;
  reason: PostReportReason;
  createdAt: number;
  resolved: boolean;
}

interface StoredFriend {
  uid: string;
  displayName: string;
  status: 'accepted' | 'incoming' | 'outgoing';
  createdAt: number;
}

interface DevDirectoryUser {
  uid: string;
  displayName: string;
}

interface DevFeedStore {
  posts: StoredPost[];
  reactions: StoredReaction[];
  replies: StoredReply[];
  reports: StoredReport[];
  friends: StoredFriend[];
}

const DEV_DIRECTORY: readonly DevDirectoryUser[] = [
  { uid: 'dev-npc-1', displayName: '维多利亚旅人' },
  { uid: 'dev-npc-2', displayName: '北城档案员' },
  { uid: 'dev-npc-3', displayName: '蒸汽工程师' },
];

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
        visibility: 'public',
        hidden: false,
        createdAt: now - 15 * 60 * 1000,
      },
      {
        id: 'dev-seed-friends',
        authorId: 'dev-npc-1',
        authorName: '维多利亚旅人',
        text: '给好友分享一个小秘密：下个月准备移民去日内瓦休养。',
        gameYear: 1895,
        gameMonth: 3,
        eventCategory: 'travel',
        eventSummary: '获得瑞士联邦永久居留',
        visibility: 'friends',
        hidden: false,
        createdAt: now - 45 * 60 * 1000,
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
        visibility: 'public',
        hidden: false,
        createdAt: now - 2 * 60 * 60 * 1000,
      },
    ],
    reactions: [
      { postId: 'dev-seed-1', userId: 'dev-npc-2', reaction: 'clap' },
    ],
    replies: [
      {
        id: 'dev-reply-1',
        postId: 'dev-seed-1',
        authorId: 'dev-npc-2',
        authorName: '北城档案员',
        text: '恭喜拍下好物件！',
        createdAt: now - 10 * 60 * 1000,
      },
    ],
    reports: [],
    friends: [
      { uid: 'dev-npc-1', displayName: '维多利亚旅人', status: 'accepted', createdAt: now - 86_400_000 },
      { uid: 'dev-npc-3', displayName: '蒸汽工程师', status: 'incoming', createdAt: now - 3_600_000 },
    ],
  };
};

const readStore = (): DevFeedStore => {
  try {
    const raw = localStorage.getItem(DEV_FEED_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<DevFeedStore>;
      if (
        Array.isArray(parsed.posts) &&
        Array.isArray(parsed.reactions) &&
        Array.isArray(parsed.replies) &&
        Array.isArray(parsed.reports) &&
        Array.isArray(parsed.friends)
      ) {
        return {
          posts: parsed.posts,
          reactions: parsed.reactions,
          replies: parsed.replies,
          reports: parsed.reports,
          friends: parsed.friends,
        };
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

const compareCodePoint = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

const sortPostsDesc = (a: StoredPost, b: StoredPost) => {
  if (b.createdAt !== a.createdAt) {
    return b.createdAt - a.createdAt;
  }
  return compareCodePoint(b.id, a.id);
};

const sortRepliesAsc = (a: StoredReply, b: StoredReply) => {
  if (a.createdAt !== b.createdAt) {
    return a.createdAt - b.createdAt;
  }
  return compareCodePoint(a.id, b.id);
};

const isFriendUid = (store: DevFeedStore, uid: string): boolean =>
  store.friends.some((f) => f.uid === uid && f.status === 'accepted');

const canViewMockPost = (store: DevFeedStore, post: StoredPost): boolean => {
  if (post.hidden) {
    return false;
  }
  if (post.visibility === 'public' || post.authorId === DEV_USER_ID) {
    return true;
  }
  return isFriendUid(store, post.authorId);
};

const relationOf = (store: DevFeedStore, uid: string): FriendRelation => {
  if (uid === DEV_USER_ID) {
    return 'self';
  }
  const entry = store.friends.find((f) => f.uid === uid);
  if (!entry) {
    return 'none';
  }
  if (entry.status === 'accepted') {
    return 'friend';
  }
  return entry.status;
};

const computeReactions = (store: DevFeedStore, postId: string): { reactions: ReactionCounts; viewerReactions: PostReactionType[] } => {
  const reactions: ReactionCounts = { like: 0, clap: 0, wow: 0 };
  const viewerReactions: PostReactionType[] = [];
  for (const r of store.reactions) {
    if (r.postId !== postId) {
      continue;
    }
    reactions[r.reaction] += 1;
    if (r.userId === DEV_USER_ID) {
      viewerReactions.push(r.reaction);
    }
  }
  return { reactions, viewerReactions };
};

const toPublicPost = (store: DevFeedStore, row: StoredPost): SocialPost => {
  const { reactions, viewerReactions } = computeReactions(store, row.id);
  const replyCount = store.replies.filter((r) => r.postId === row.id).length;
  return {
    id: row.id,
    authorId: row.authorId,
    authorName: row.authorName,
    text: row.text,
    gameYear: row.gameYear,
    gameMonth: row.gameMonth,
    eventCategory: row.eventCategory,
    eventSummary: row.eventSummary,
    visibility: row.visibility,
    createdAt: row.createdAt,
    isMine: row.authorId === DEV_USER_ID,
    replyCount,
    reactions,
    viewerReactions,
  };
};

const lookupDirectoryName = (store: DevFeedStore, uid: string): string | null => {
  if (uid === DEV_USER_ID) {
    return DEV_USER_NAME;
  }
  const dir = DEV_DIRECTORY.find((u) => u.uid === uid);
  if (dir) {
    return dir.displayName;
  }
  const friend = store.friends.find((f) => f.uid === uid);
  if (friend) {
    return friend.displayName;
  }
  const post = store.posts.find((p) => p.authorId === uid);
  return post ? post.authorName : null;
};

export const devFetchPosts = (params: FetchPostsParams = {}): SocialFeedPage => {
  const parsedCursor = params.cursor ? decodePostCursor(params.cursor) : null;
  if (params.cursor && !parsedCursor) {
    throw new AuthError('BAD_REQUEST', 400);
  }
  const scope = params.scope ?? 'all';
  if (!isPostFeedScope(scope)) {
    throw new AuthError('BAD_REQUEST', 400);
  }
  if (params.category && !isPostEventCategory(params.category)) {
    throw new AuthError('BAD_REQUEST', 400);
  }

  const pageSize = clampPostLimit(params.limit !== undefined ? String(params.limit) : undefined);
  const store = readStore();

  let author: AuthorProfile | null = null;
  if (params.authorId) {
    const name = lookupDirectoryName(store, params.authorId);
    if (name) {
      author = {
        uid: params.authorId,
        displayName: name,
        relation: relationOf(store, params.authorId),
      };
    }
  }

  const visible = store.posts
    .filter((p) => {
      if (!canViewMockPost(store, p)) {
        return false;
      }
      if (scope === 'mine' && p.authorId !== DEV_USER_ID) {
        return false;
      }
      if (scope === 'friends' && !isFriendUid(store, p.authorId)) {
        return false;
      }
      if (params.authorId && p.authorId !== params.authorId) {
        return false;
      }
      if (params.category && p.eventCategory !== params.category) {
        return false;
      }
      return true;
    })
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
    posts: pageRows.map((row) => toPublicPost(store, row)),
    nextCursor: hasMore && lastRow ? encodePostCursor(lastRow.createdAt, lastRow.id) : null,
    admin: true,
    canPost: true,
    viewerUid: DEV_USER_ID,
    author,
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
    visibility: validated.value.visibility,
    hidden: false,
    createdAt: Date.now(),
  };
  store.posts.unshift(created);
  writeStore(store);
  return toPublicPost(store, created);
};

export const devDeletePost = (postId: string): void => {
  const store = readStore();
  const idx = store.posts.findIndex((p) => p.id === postId);
  if (idx === -1) {
    throw new AuthError('NOT_FOUND', 404);
  }
  store.posts.splice(idx, 1);
  store.reports = store.reports.filter((r) => r.postId !== postId);
  store.reactions = store.reactions.filter((r) => r.postId !== postId);
  store.replies = store.replies.filter((r) => r.postId !== postId);
  writeStore(store);
};

export const devTogglePostReaction = (postId: string, reaction: PostReactionType): ReactionToggleResult => {
  if (!isPostReactionType(reaction)) {
    throw new AuthError('BAD_REQUEST', 400);
  }
  const store = readStore();
  const target = store.posts.find((p) => p.id === postId && canViewMockPost(store, p));
  if (!target) {
    throw new AuthError('NOT_FOUND', 404);
  }
  const idx = store.reactions.findIndex(
    (r) => r.postId === postId && r.userId === DEV_USER_ID && r.reaction === reaction,
  );
  let active = false;
  if (idx >= 0) {
    store.reactions.splice(idx, 1);
    active = false;
  } else {
    store.reactions.push({ postId, userId: DEV_USER_ID, reaction });
    active = true;
  }
  writeStore(store);
  return { active, ...computeReactions(store, postId) };
};

export const devFetchPostReplies = (
  postId: string,
  cursor?: string | null,
  limit?: number,
): SocialRepliesPage => {
  const parsedCursor = cursor ? decodePostCursor(cursor) : null;
  if (cursor && !parsedCursor) {
    throw new AuthError('BAD_REQUEST', 400);
  }
  const store = readStore();
  const post = store.posts.find((p) => p.id === postId && canViewMockPost(store, p));
  if (!post) {
    throw new AuthError('NOT_FOUND', 404);
  }
  const pageSize = clampReplyLimit(limit !== undefined ? String(limit) : undefined);
  const filtered = store.replies
    .filter((r) => r.postId === postId)
    .sort(sortRepliesAsc)
    .filter((r) => {
      if (!parsedCursor) {
        return true;
      }
      return r.createdAt > parsedCursor.createdAt || (r.createdAt === parsedCursor.createdAt && r.id > parsedCursor.id);
    });

  const hasMore = filtered.length > pageSize;
  const pageRows = hasMore ? filtered.slice(0, pageSize) : filtered;
  const lastRow = pageRows.at(-1);

  return {
    replies: pageRows.map((row) => ({
      id: row.id,
      postId: row.postId,
      authorId: row.authorId,
      authorName: row.authorName,
      text: row.text,
      createdAt: row.createdAt,
      isMine: row.authorId === DEV_USER_ID,
      canDelete: true,
    })),
    nextCursor: hasMore && lastRow ? encodePostCursor(lastRow.createdAt, lastRow.id) : null,
  };
};

export const devCreatePostReply = (postId: string, text: string): SocialReply => {
  const store = readStore();
  const post = store.posts.find((p) => p.id === postId && canViewMockPost(store, p));
  if (!post) {
    throw new AuthError('NOT_FOUND', 404);
  }
  const validated = validateReplyInput({ text });
  if (!validated.ok) {
    throw new AuthError(validated.code, 400);
  }
  const created: StoredReply = {
    id: `dev-reply-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    postId,
    authorId: DEV_USER_ID,
    authorName: DEV_USER_NAME,
    text: validated.value.text,
    createdAt: Date.now(),
  };
  store.replies.push(created);
  writeStore(store);
  return {
    ...created,
    isMine: true,
    canDelete: true,
  };
};

export const devDeletePostReply = (postId: string, replyId: string): void => {
  const store = readStore();
  const idx = store.replies.findIndex((r) => r.postId === postId && r.id === replyId);
  if (idx === -1) {
    throw new AuthError('NOT_FOUND', 404);
  }
  store.replies.splice(idx, 1);
  writeStore(store);
};

export const devReportPost = (postId: string, reason: PostReportReason): void => {
  if (!isPostReportReason(reason)) {
    throw new AuthError('BAD_REQUEST', 400);
  }
  const store = readStore();
  const target = store.posts.find((p) => p.id === postId && canViewMockPost(store, p));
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

export const devFetchFriends = (): FriendsSnapshot => {
  const store = readStore();
  const friends: FriendEntry[] = [];
  const incoming: FriendEntry[] = [];
  const outgoing: FriendEntry[] = [];
  for (const f of store.friends) {
    const entry = { uid: f.uid, displayName: f.displayName, createdAt: f.createdAt };
    if (f.status === 'accepted') {
      friends.push(entry);
    } else if (f.status === 'incoming') {
      incoming.push(entry);
    } else {
      outgoing.push(entry);
    }
  }
  return { myUid: DEV_USER_ID, friends, incoming, outgoing };
};

export const devRequestFriend = (target: {
  targetUid?: string;
  displayName?: string;
}): { status: 'pending' | 'accepted'; target: { uid: string; displayName: string } } => {
  const uidInput = target.targetUid?.trim() ?? '';
  const nameInput = target.displayName?.trim() ?? '';
  if (!uidInput && !nameInput) {
    throw new AuthError('BAD_REQUEST', 400);
  }
  if (uidInput === DEV_USER_ID) {
    throw new AuthError('CANNOT_ADD_SELF', 400);
  }
  const store = readStore();
  const found = uidInput
    ? DEV_DIRECTORY.find((u) => u.uid === uidInput)
    : DEV_DIRECTORY.find((u) => u.displayName.toLowerCase() === nameInput.toLowerCase());
  if (!found) {
    throw new AuthError('USER_NOT_FOUND', 404);
  }

  const existing = store.friends.find((f) => f.uid === found.uid);
  if (existing) {
    if (existing.status === 'accepted') {
      return { status: 'accepted', target: { uid: found.uid, displayName: found.displayName } };
    }
    if (existing.status === 'incoming') {
      existing.status = 'accepted';
      existing.createdAt = Date.now();
      writeStore(store);
      return { status: 'accepted', target: { uid: found.uid, displayName: found.displayName } };
    }
    return { status: 'pending', target: { uid: found.uid, displayName: found.displayName } };
  }

  store.friends.push({
    uid: found.uid,
    displayName: found.displayName,
    status: 'outgoing',
    createdAt: Date.now(),
  });
  writeStore(store);
  return { status: 'pending', target: { uid: found.uid, displayName: found.displayName } };
};

export const devRespondFriendRequest = (
  requesterUid: string,
  action: FriendRespondAction,
): 'accepted' | 'rejected' => {
  if (!isFriendRespondAction(action)) {
    throw new AuthError('BAD_REQUEST', 400);
  }
  const store = readStore();
  const idx = store.friends.findIndex((f) => f.uid === requesterUid && f.status === 'incoming');
  if (idx === -1) {
    throw new AuthError('NOT_FOUND', 404);
  }
  if (action === 'accept') {
    store.friends[idx].status = 'accepted';
    store.friends[idx].createdAt = Date.now();
    writeStore(store);
    return 'accepted';
  }
  store.friends.splice(idx, 1);
  writeStore(store);
  return 'rejected';
};

export const devRemoveFriend = (uid: string): void => {
  const store = readStore();
  const idx = store.friends.findIndex((f) => f.uid === uid);
  if (idx === -1) {
    throw new AuthError('NOT_FOUND', 404);
  }
  store.friends.splice(idx, 1);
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
      visibility: post.visibility,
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
    devDeletePost(postId);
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
