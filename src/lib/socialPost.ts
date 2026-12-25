// 社交动态墙的共享约束、内容校验、游标编解码与人生日志分享草稿构造

import { findSensitiveWord } from './sensitiveWordList';

export const POST_MAX_LENGTH = 280;
export const REPLY_MAX_LENGTH = 200;
export const EVENT_SUMMARY_MAX_LENGTH = 120;
export const POST_PAGE_DEFAULT = 20;
export const POST_PAGE_MAX = 50;
export const REPLY_PAGE_DEFAULT = 20;
export const REPLY_PAGE_MAX = 50;
export const GAME_YEAR_MIN = 1800;
export const GAME_YEAR_MAX = 2500;
export const GAME_MONTH_MIN = 1;
export const GAME_MONTH_MAX = 12;

export const POST_EVENT_CATEGORIES = ['growth', 'career', 'wealth', 'travel', 'health', 'milestone'] as const;
export type PostEventCategory = (typeof POST_EVENT_CATEGORIES)[number];

export const POST_VISIBILITIES = ['public', 'friends'] as const;
export type PostVisibility = (typeof POST_VISIBILITIES)[number];

export const POST_REACTIONS = ['like', 'clap', 'wow'] as const;
export type PostReactionType = (typeof POST_REACTIONS)[number];

export const POST_FEED_SCOPES = ['all', 'mine', 'friends'] as const;
export type PostFeedScope = (typeof POST_FEED_SCOPES)[number];

export const POST_REPORT_REASONS = ['spam', 'harassment', 'inappropriate', 'other'] as const;
export type PostReportReason = (typeof POST_REPORT_REASONS)[number];

export const POST_MODERATE_ACTIONS = ['hide', 'unhide', 'delete', 'dismiss'] as const;
export type PostModerateAction = (typeof POST_MODERATE_ACTIONS)[number];

export const FRIEND_RESPOND_ACTIONS = ['accept', 'reject'] as const;
export type FriendRespondAction = (typeof FRIEND_RESPOND_ACTIONS)[number];

export type FriendRelation = 'self' | 'friend' | 'outgoing' | 'incoming' | 'none';

const EVENT_CATEGORY_SET = new Set<string>(POST_EVENT_CATEGORIES);
const VISIBILITY_SET = new Set<string>(POST_VISIBILITIES);
const REACTION_SET = new Set<string>(POST_REACTIONS);
const FEED_SCOPE_SET = new Set<string>(POST_FEED_SCOPES);
const REPORT_REASON_SET = new Set<string>(POST_REPORT_REASONS);
const MODERATE_ACTION_SET = new Set<string>(POST_MODERATE_ACTIONS);
const FRIEND_RESPOND_SET = new Set<string>(FRIEND_RESPOND_ACTIONS);

/** 人生日志内部中文分类到动态墙标准分类键的映射 */
export const LOG_CATEGORY_TO_EVENT_CATEGORY: Record<string, PostEventCategory> = {
  成长: 'growth',
  事业: 'career',
  财富: 'wealth',
  出行: 'travel',
  健康: 'health',
  大事: 'milestone',
};

// 动态正文允许出现游戏历史背景内的中性词汇，防止分享结婚、签证、入伍等正常日志被误拦
const POST_ALLOWED_WORDS = new Set<string>([
  '帝国',
  '皇帝',
  '皇上',
  '日本',
  '中国',
  '美国',
  '人民',
  '赌博',
  '审查',
  '封锁',
]);

const POST_EXCLUDED_CATEGORIES = ['官方与系统伪冒'] as const;

export interface CreatePostInput {
  text: string;
  gameYear?: number | null;
  gameMonth?: number | null;
  eventCategory?: PostEventCategory | null;
  eventSummary?: string | null;
  visibility?: PostVisibility;
}

export interface ValidatedPostInput {
  text: string;
  gameYear: number | null;
  gameMonth: number | null;
  eventCategory: PostEventCategory | null;
  eventSummary: string | null;
  visibility: PostVisibility;
}

export type PostValidationErrorCode =
  | 'EMPTY_TEXT'
  | 'TEXT_TOO_LONG'
  | 'SENSITIVE_CONTENT'
  | 'INVALID_GAME_DATE'
  | 'INVALID_EVENT'
  | 'INVALID_VISIBILITY';

export type PostValidationResult =
  | { ok: true; value: ValidatedPostInput }
  | { ok: false; code: PostValidationErrorCode };

export type ReplyValidationErrorCode = 'EMPTY_TEXT' | 'TEXT_TOO_LONG' | 'SENSITIVE_CONTENT';

export type ReplyValidationResult =
  | { ok: true; value: { text: string } }
  | { ok: false; code: ReplyValidationErrorCode };

export interface PostCursor {
  createdAt: number;
  id: string;
}

export interface ShareEventDraft {
  text: string;
  gameYear: number;
  gameMonth: number;
  eventCategory: PostEventCategory;
  eventSummary: string;
}

export const isPostEventCategory = (value: unknown): value is PostEventCategory =>
  typeof value === 'string' && EVENT_CATEGORY_SET.has(value);

export const isPostVisibility = (value: unknown): value is PostVisibility =>
  typeof value === 'string' && VISIBILITY_SET.has(value);

export const isPostReactionType = (value: unknown): value is PostReactionType =>
  typeof value === 'string' && REACTION_SET.has(value);

export const isPostFeedScope = (value: unknown): value is PostFeedScope =>
  typeof value === 'string' && FEED_SCOPE_SET.has(value);

export const isPostReportReason = (value: unknown): value is PostReportReason =>
  typeof value === 'string' && REPORT_REASON_SET.has(value);

export const isPostModerateAction = (value: unknown): value is PostModerateAction =>
  typeof value === 'string' && MODERATE_ACTION_SET.has(value);

export const isFriendRespondAction = (value: unknown): value is FriendRespondAction =>
  typeof value === 'string' && FRIEND_RESPOND_SET.has(value);

/** 按字典序规整两名玩家 ID，用于好友关系表主键定位 */
export const normalizeFriendPair = (uidA: string, uidB: string): [string, string] =>
  uidA < uidB ? [uidA, uidB] : [uidB, uidA];

/** 去除不可见零宽字符并规整换行，保留纯文本内容 */
export const sanitizePostText = (raw: string): string =>
  raw
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\r\n?/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

const sanitizeSingleLine = (raw: string): string =>
  raw
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

/** 检测动态内容是否命中违禁词 */
export const findPostSensitiveWord = (text: string) =>
  findSensitiveWord(text, {
    excludeCategories: POST_EXCLUDED_CATEGORIES,
    allowWords: POST_ALLOWED_WORDS,
  });

/** 校验发帖请求载荷，供前后端共用 */
export const validatePostInput = (raw: unknown): PostValidationResult => {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, code: 'EMPTY_TEXT' };
  }
  const input = raw as Record<string, unknown>;
  if (typeof input.text !== 'string') {
    return { ok: false, code: 'EMPTY_TEXT' };
  }

  const text = sanitizePostText(input.text);
  if (text.length === 0) {
    return { ok: false, code: 'EMPTY_TEXT' };
  }
  if (text.length > POST_MAX_LENGTH) {
    return { ok: false, code: 'TEXT_TOO_LONG' };
  }
  if (findPostSensitiveWord(text)) {
    return { ok: false, code: 'SENSITIVE_CONTENT' };
  }

  const hasYear = input.gameYear !== undefined && input.gameYear !== null && input.gameYear !== '';
  const hasMonth = input.gameMonth !== undefined && input.gameMonth !== null && input.gameMonth !== '';
  let gameYear: number | null = null;
  let gameMonth: number | null = null;
  if (hasYear || hasMonth) {
    if (!hasYear || !hasMonth) {
      return { ok: false, code: 'INVALID_GAME_DATE' };
    }
    const parseStrictInt = (v: unknown): number | null => {
      if (typeof v === 'number') {
        return Number.isInteger(v) ? v : null;
      }
      if (typeof v === 'string' && /^\d+$/.test(v.trim())) {
        const parsed = Number(v.trim());
        return Number.isSafeInteger(parsed) ? parsed : null;
      }
      return null;
    };
    const y = parseStrictInt(input.gameYear);
    const m = parseStrictInt(input.gameMonth);
    if (
      y === null ||
      y < GAME_YEAR_MIN ||
      y > GAME_YEAR_MAX ||
      m === null ||
      m < GAME_MONTH_MIN ||
      m > GAME_MONTH_MAX
    ) {
      return { ok: false, code: 'INVALID_GAME_DATE' };
    }
    gameYear = y;
    gameMonth = m;
  }

  const hasCategory = input.eventCategory !== undefined && input.eventCategory !== null && input.eventCategory !== '';
  const hasSummary = input.eventSummary !== undefined && input.eventSummary !== null && input.eventSummary !== '';
  let eventCategory: PostEventCategory | null = null;
  let eventSummary: string | null = null;

  if (hasCategory) {
    if (!isPostEventCategory(input.eventCategory)) {
      return { ok: false, code: 'INVALID_EVENT' };
    }
    eventCategory = input.eventCategory;
  }

  if (hasSummary) {
    if (typeof input.eventSummary !== 'string') {
      return { ok: false, code: 'INVALID_EVENT' };
    }
    const cleaned = sanitizeSingleLine(input.eventSummary);
    if (cleaned.length === 0 || cleaned.length > EVENT_SUMMARY_MAX_LENGTH) {
      return { ok: false, code: 'INVALID_EVENT' };
    }
    if (findPostSensitiveWord(cleaned)) {
      return { ok: false, code: 'SENSITIVE_CONTENT' };
    }
    eventSummary = cleaned;
  }

  let visibility: PostVisibility = 'public';
  if (input.visibility !== undefined && input.visibility !== null && input.visibility !== '') {
    if (!isPostVisibility(input.visibility)) {
      return { ok: false, code: 'INVALID_VISIBILITY' };
    }
    visibility = input.visibility;
  }

  return {
    ok: true,
    value: {
      text,
      gameYear,
      gameMonth,
      eventCategory,
      eventSummary,
      visibility,
    },
  };
};

/** 校验动态回复正文，供前后端共用 */
export const validateReplyInput = (raw: unknown): ReplyValidationResult => {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, code: 'EMPTY_TEXT' };
  }
  const input = raw as Record<string, unknown>;
  if (typeof input.text !== 'string') {
    return { ok: false, code: 'EMPTY_TEXT' };
  }
  const text = sanitizePostText(input.text);
  if (text.length === 0) {
    return { ok: false, code: 'EMPTY_TEXT' };
  }
  if (text.length > REPLY_MAX_LENGTH) {
    return { ok: false, code: 'TEXT_TOO_LONG' };
  }
  if (findPostSensitiveWord(text)) {
    return { ok: false, code: 'SENSITIVE_CONTENT' };
  }
  return { ok: true, value: { text } };
};

const CURSOR_ID_RE = /^[A-Za-z0-9_-]{1,64}$/;

/** 编码复合游标（时间戳 + 帖子 ID），防止同一毫秒内多条动态分页错漏 */
export const encodePostCursor = (createdAt: number, id: string): string => `${createdAt}_${id}`;

export const decodePostCursor = (raw: string | undefined): PostCursor | null => {
  if (!raw) {
    return null;
  }
  const idx = raw.indexOf('_');
  if (idx <= 0) {
    return null;
  }
  const tsPart = raw.slice(0, idx);
  const idPart = raw.slice(idx + 1);
  if (!/^\d+$/.test(tsPart) || !CURSOR_ID_RE.test(idPart)) {
    return null;
  }
  const createdAt = Number(tsPart);
  if (!Number.isSafeInteger(createdAt) || createdAt <= 0) {
    return null;
  }
  return { createdAt, id: idPart };
};

export const clampPostLimit = (raw: string | undefined): number => {
  if (!raw) {
    return POST_PAGE_DEFAULT;
  }
  const n = Number(raw);
  if (!Number.isInteger(n)) {
    return POST_PAGE_DEFAULT;
  }
  return Math.max(1, Math.min(POST_PAGE_MAX, n));
};

export const clampReplyLimit = (raw: string | undefined): number => {
  if (!raw) {
    return REPLY_PAGE_DEFAULT;
  }
  const n = Number(raw);
  if (!Number.isInteger(n)) {
    return REPLY_PAGE_DEFAULT;
  }
  return Math.max(1, Math.min(REPLY_PAGE_MAX, n));
};

const truncateText = (text: string, max: number): string => {
  if (text.length <= max) {
    return text;
  }
  return `${text.slice(0, max - 1)}…`;
};

/** 从单条人生日志构造可供玩家审阅编辑的分享草稿，仅携带年月、分类与事件摘要 */
export const buildSharedEventDraft = (entry: {
  year: number;
  month: number;
  category: string;
  title: string;
  desc: string;
}): ShareEventDraft => {
  const eventCategory: PostEventCategory = LOG_CATEGORY_TO_EVENT_CATEGORY[entry.category] ?? 'milestone';
  const title = sanitizeSingleLine(entry.title);
  const desc = sanitizeSingleLine(entry.desc);
  const eventSummary = truncateText(title || desc, EVENT_SUMMARY_MAX_LENGTH);
  const combined = title && desc ? `${title}：${desc}` : title || desc;
  const text = truncateText(combined, POST_MAX_LENGTH);
  return {
    text,
    gameYear: Math.max(GAME_YEAR_MIN, Math.min(GAME_YEAR_MAX, Math.trunc(entry.year))),
    gameMonth: Math.max(GAME_MONTH_MIN, Math.min(GAME_MONTH_MAX, Math.trunc(entry.month))),
    eventCategory,
    eventSummary,
  };
};
