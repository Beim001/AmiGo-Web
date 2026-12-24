// 服务器存档的数据边界、内容与大小校验、摘要提取及导出导入格式（前后端共享）

export const GAME_KEY_PREFIXES = ['amigo_', 'aminoac_'] as const;
export const CLOUD_META_PREFIX = 'amigo_cloud_';
export const SETTINGS_STORAGE_KEY = 'amigo_settings';

/** 仅保存在本机浏览器、严禁上传或从云端覆写的私有/设备键 */
export const LOCAL_ONLY_KEYS: ReadonlySet<string> = new Set([
  'amigo_active_user',
  'amigo_local_uid',
  SETTINGS_STORAGE_KEY,
]);

const FORBIDDEN_OBJECT_KEYS: ReadonlySet<string> = new Set([
  '__proto__',
  'prototype',
  'constructor',
]);

export const MAX_SAVE_CHARS = 1_000_000;
export const MAX_SAVE_BYTES = 1_500_000;
export const MAX_SAVE_KEYS = 256;
export const MAX_SAVE_KEY_LENGTH = 100;
export const MAX_SAVE_VALUE_CHARS = 512_000;
export const SAVE_HISTORY_LIMIT = 5;
export const SAVE_EXPORT_FORMAT_VERSION = 1;

/** 存档内容或大小校验失败的错误码 */
export type SaveValidationErrorCode = 'SAVE_TOO_LARGE' | 'INVALID_SAVE_DATA';

/** 存档校验结果：通过时返回白名单键值映射与键数，失败时返回错误码 */
export type SaveValidationResult =
  | { ok: true; record: Record<string, string>; keyCount: number }
  | { ok: false; code: SaveValidationErrorCode };

/** 存档可读摘要，用于多设备冲突对比与历史快照列表展示 */
export interface SaveSummary {
  isRegistered: boolean;
  playerName: string | null;
  gameYear: number | null;
  gameMonth: number | null;
  coins: number | null;
  logCount: number;
  keyCount: number;
}

/** 标准存档 JSON 导出文件结构，不含密码或会话凭证 */
export interface SaveExportEnvelope {
  format: 'amigo-save-export';
  formatVersion: number;
  exportedAt: string;
  source: 'cloud' | 'local';
  version: number;
  updatedAt: number | null;
  account?: {
    uid: string;
    displayName: string;
    emailVerified: boolean;
  };
  save: Record<string, string>;
  history?: Array<{
    version: number;
    savedAt: number;
    summary: SaveSummary;
  }>;
}

const utf8ByteLength = (text: string): number => new TextEncoder().encode(text).byteLength;

/** 判断一个 localStorage 键是否属于允许同步到服务器的私有游戏存档键 */
export const isSyncableSaveKey = (key: string): boolean => {
  if (!key || key.length > MAX_SAVE_KEY_LENGTH || FORBIDDEN_OBJECT_KEYS.has(key)) {
    return false;
  }
  if (key.startsWith(CLOUD_META_PREFIX) || LOCAL_ONLY_KEYS.has(key)) {
    return false;
  }
  return GAME_KEY_PREFIXES.some((prefix) => key.startsWith(prefix));
};

/** 校验存档 JSON 字符串的大小、结构与白名单键约束，供前后端共用 */
export const validateSaveSnapshot = (raw: unknown): SaveValidationResult => {
  if (typeof raw !== 'string') {
    return { ok: false, code: 'INVALID_SAVE_DATA' };
  }
  if (raw.length > MAX_SAVE_CHARS || utf8ByteLength(raw) > MAX_SAVE_BYTES) {
    return { ok: false, code: 'SAVE_TOO_LARGE' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, code: 'INVALID_SAVE_DATA' };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, code: 'INVALID_SAVE_DATA' };
  }

  const entries = Object.entries(parsed as Record<string, unknown>);
  if (entries.length > MAX_SAVE_KEYS) {
    return { ok: false, code: 'INVALID_SAVE_DATA' };
  }

  const record: Record<string, string> = Object.create(null);
  for (const [key, value] of entries) {
    if (!isSyncableSaveKey(key)) {
      return { ok: false, code: 'INVALID_SAVE_DATA' };
    }
    if (typeof value !== 'string' || value.length > MAX_SAVE_VALUE_CHARS) {
      return { ok: false, code: 'INVALID_SAVE_DATA' };
    }
    record[key] = value;
  }

  return { ok: true, record, keyCount: entries.length };
};

/** 检测存档记录中是否带有测试兑换码或上帝模式标记 */
export const hasSaveCheatFlag = (record: Record<string, string>): boolean =>
  record.amigo_god_mode === 'true' || record.amigo_season_cheat === 'true';

/** 将已校验的存档映射按固定键序序列化，确保内容相同产生相同字符串 */
export const serializeSaveRecord = (record: Record<string, string>): string => {
  const ordered: Record<string, string> = {};
  Object.keys(record)
    .filter(isSyncableSaveKey)
    .sort()
    .forEach((key) => {
      ordered[key] = record[key];
    });
  return JSON.stringify(ordered);
};

const parseOptionalInt = (raw: string | undefined): number | null => {
  if (raw === undefined || raw === '') {
    return null;
  }
  const n = Number(raw);
  return Number.isFinite(n) ? Math.trunc(n) : null;
};

/** 提取存档可读摘要，用于多设备冲突对比与历史快照列表展示 */
export const summarizeSaveSnapshot = (raw: string): SaveSummary => {
  const checked = validateSaveSnapshot(raw);
  if (!checked.ok) {
    return {
      isRegistered: false,
      playerName: null,
      gameYear: null,
      gameMonth: null,
      coins: null,
      logCount: 0,
      keyCount: 0,
    };
  }
  const rec = checked.record;
  let logCount = 0;
  if (rec.amigo_life_log) {
    try {
      const logs: unknown = JSON.parse(rec.amigo_life_log);
      if (Array.isArray(logs)) {
        logCount = logs.length;
      }
    } catch {
      logCount = 0;
    }
  }
  return {
    isRegistered: rec.amigo_is_registered === 'true',
    playerName: rec.amigo_player_name?.trim() || null,
    gameYear: parseOptionalInt(rec.amigo_game_year),
    gameMonth: parseOptionalInt(rec.amigo_game_month),
    coins: parseOptionalInt(rec.amigo_coins),
    logCount,
    keyCount: checked.keyCount,
  };
};

/** 构造可供玩家下载备份的存档导出包，不包含任何密钥或隐私凭证 */
export const buildSaveExportPayload = (params: {
  source: 'cloud' | 'local';
  snapshot: string;
  version: number;
  updatedAt: number | null;
  account?: { uid: string; displayName: string; emailVerified: boolean };
  history?: Array<{ version: number; savedAt: number; summary: SaveSummary }>;
}): SaveExportEnvelope => {
  const checked = validateSaveSnapshot(params.snapshot);
  const save: Record<string, string> = {};
  if (checked.ok) {
    Object.keys(checked.record)
      .sort()
      .forEach((k) => {
        save[k] = checked.record[k];
      });
  }
  return {
    format: 'amigo-save-export',
    formatVersion: SAVE_EXPORT_FORMAT_VERSION,
    exportedAt: new Date().toISOString(),
    source: params.source,
    version: params.version,
    updatedAt: params.updatedAt,
    ...(params.account ? { account: params.account } : {}),
    save,
    ...(params.history ? { history: params.history } : {}),
  };
};

/** 解析并严格校验玩家导入的 JSON 备份文件，返回规范化后的存档快照字符串 */
export const parseSaveExportFile = (
  raw: string,
): { ok: true; snapshot: string; summary: SaveSummary } | { ok: false; code: SaveValidationErrorCode } => {
  if (typeof raw !== 'string') {
    return { ok: false, code: 'INVALID_SAVE_DATA' };
  }
  if (raw.length > MAX_SAVE_CHARS * 2 || utf8ByteLength(raw) > MAX_SAVE_BYTES * 2) {
    return { ok: false, code: 'SAVE_TOO_LARGE' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, code: 'INVALID_SAVE_DATA' };
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, code: 'INVALID_SAVE_DATA' };
  }

  const obj = parsed as Record<string, unknown>;
  const candidate =
    obj.format === 'amigo-save-export' && obj.save && typeof obj.save === 'object' && !Array.isArray(obj.save)
      ? obj.save
      : obj;

  const serialized = JSON.stringify(candidate);
  const checked = validateSaveSnapshot(serialized);
  if (!checked.ok) {
    return checked;
  }
  const normalized = serializeSaveRecord(checked.record);
  return {
    ok: true,
    snapshot: normalized,
    summary: summarizeSaveSnapshot(normalized),
  };
};
