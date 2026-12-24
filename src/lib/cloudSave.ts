// 云端存档：把本地 localStorage 中的游戏存档（amigo_* / aminoac_*）整体同步到 Worker（/api/save）
//
// - 仅邮箱密码账号、且邮箱已验证时启用；B 站账号与开发测试账号仅使用本地存档（仍支持本地导入导出）
// - 服务器按版本号防止多设备互相覆盖：上传时带上 baseVersion，不一致返回 409（冲突）
// - 本地额外记录 amigo_cloud_owner / amigo_cloud_version / amigo_cloud_hash / amigo_cloud_paused，用于判断归属、离线恢复与删除后暂停自动重传

import { useCallback, useEffect, useRef, useState } from 'react';
import type { AppUser } from './bilibiliToy';
import { cacheUser, isPasswordUser } from './authClient';
import {
  CLOUD_META_PREFIX,
  buildSaveExportPayload,
  isSyncableSaveKey,
  parseSaveExportFile,
  serializeSaveRecord,
  summarizeSaveSnapshot,
  validateSaveSnapshot,
  type SaveExportEnvelope,
  type SaveSummary,
} from './saveSchema';

const OWNER_KEY = 'amigo_cloud_owner';
const VERSION_KEY = 'amigo_cloud_version';
const HASH_KEY = 'amigo_cloud_hash';
const PAUSED_KEY = 'amigo_cloud_paused';

export const AUTO_SAVE_INTERVAL_MS = 30_000;
const REQUEST_TIMEOUT_MS = 10_000;

const allKeys = (): string[] => {
  const keys: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k) {
      keys.push(k);
    }
  }
  return keys;
};

/** 当前本地存档快照（按白名单过滤、键排序后序列化，内容相同则字符串相同） */
export const collectSnapshot = (): string => {
  const data: Record<string, string> = {};
  allKeys()
    .filter(isSyncableSaveKey)
    .sort()
    .forEach((k) => {
      data[k] = localStorage.getItem(k) ?? '';
    });
  return serializeSaveRecord(data);
};

/** 严格校验后用快照替换本地存档；非法快照直接抛出错误，不破坏既有本地数据 */
export const applySnapshot = (snapshot: string) => {
  const checked = validateSaveSnapshot(snapshot);
  if (!checked.ok) {
    throw new Error(checked.code);
  }
  allKeys()
    .filter(isSyncableSaveKey)
    .forEach((k) => localStorage.removeItem(k));
  Object.entries(checked.record).forEach(([k, v]) => {
    if (isSyncableSaveKey(k)) {
      localStorage.setItem(k, v);
    }
  });
};

/** 清除本地游戏进度与云同步元数据，严格保留账号缓存、本机编号与设备偏好设置 */
export const clearLocalGameData = () => {
  allKeys()
    .filter((k) => isSyncableSaveKey(k) || k.startsWith(CLOUD_META_PREFIX))
    .forEach((k) => localStorage.removeItem(k));
};

/** 简单字符串哈希（仅用于判断本地存档是否相对上次同步发生变化） */
const hashOf = (text: string): string => {
  let h = 5381;
  for (let i = 0; i < text.length; i++) {
    h = ((h << 5) + h + text.charCodeAt(i)) | 0;
  }
  return `${text.length}:${h >>> 0}`;
};

const readMeta = () => {
  const rawVersion = Number(localStorage.getItem(VERSION_KEY) || 0);
  return {
    owner: localStorage.getItem(OWNER_KEY),
    version: Number.isInteger(rawVersion) && rawVersion >= 0 ? rawVersion : 0,
    hash: localStorage.getItem(HASH_KEY),
    pausedOwner: localStorage.getItem(PAUSED_KEY),
  };
};

const writeMeta = (owner: string, version: number, snapshot: string) => {
  localStorage.setItem(OWNER_KEY, owner);
  localStorage.setItem(VERSION_KEY, String(version));
  localStorage.setItem(HASH_KEY, hashOf(snapshot));
};

const setPausedOwner = (owner: string | null) => {
  if (owner) {
    localStorage.setItem(PAUSED_KEY, owner);
  } else {
    localStorage.removeItem(PAUSED_KEY);
  }
};

/** 本地是否有一份值得保留的存档（已办理出生登记即视为有进度） */
const hasMeaningfulLocalSave = () => localStorage.getItem('amigo_is_registered') === 'true';

// ---------- 后端通信 ----------

/** 云端存档接口抛出的结构化错误，携带服务端错误码、HTTP 状态码与冲突版本号 */
export class SaveApiError extends Error {
  code: string;
  status: number;
  remoteVersion?: number;
  constructor(code: string, status: number, remoteVersion?: number) {
    super(code);
    this.code = code;
    this.status = status;
    this.remoteVersion = remoteVersion;
  }
}

interface RemoteSave {
  data: string | null;
  version: number;
  updatedAt: number | null;
  historyCount?: number;
}

/** 历史快照列表条目（仅包含版本、时间与摘要，不含大体积原始数据） */
export interface SaveHistoryEntry {
  version: number;
  savedAt: number;
  summary: SaveSummary;
}

const requestSaveApi = async <T>(path: string, init: RequestInit = {}): Promise<T> => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetch(path, {
      credentials: 'same-origin',
      ...init,
      headers: { 'Content-Type': 'application/json', ...(init.headers || {}) },
      signal: controller.signal,
    });
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    console.warn('[云存档] 请求失败', path, err);
    throw new SaveApiError(isAbort ? 'REQUEST_TIMEOUT' : 'NETWORK_ERROR', 0);
  } finally {
    clearTimeout(timer);
  }
  let body: Record<string, unknown> | null = null;
  try {
    const parsed: unknown = await res.json();
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      body = parsed as Record<string, unknown>;
    }
  } catch (err) {
    console.warn('[云存档] 解析接口 JSON 响应失败', path, res.status, err);
  }
  if (!res.ok || !body || body.ok !== true) {
    const code =
      body && typeof body.code === 'string'
        ? body.code
        : res.ok
          ? 'INVALID_RESPONSE'
          : `HTTP_${res.status}`;
    const remoteVersion = typeof body?.version === 'number' ? body.version : undefined;
    throw new SaveApiError(code, res.status, remoteVersion);
  }
  return body as T;
};

const fetchRemote = (): Promise<RemoteSave> => requestSaveApi<RemoteSave>('/api/save');

const uploadRemote = async (data: string, baseVersion: number): Promise<{ version: number; updatedAt: number }> => {
  const res = await requestSaveApi<{ ok: true; version: number; updatedAt: number }>('/api/save', {
    method: 'PUT',
    body: JSON.stringify({ data, baseVersion }),
  });
  return { version: res.version, updatedAt: res.updatedAt };
};

// ---------- React Hook ----------

/** 云同步状态：disabled 未启用、syncing 对齐中、synced 已同步、offline 离线、conflict 存在冲突、paused 删除云存档后暂不自动上传 */
export type CloudSyncStatus = 'disabled' | 'syncing' | 'synced' | 'offline' | 'conflict' | 'paused';

/** 多设备存档冲突详情，供冲突选择弹窗对比云端与本机进度 */
export interface CloudConflict {
  remoteData: string;
  remoteVersion: number;
  remoteUpdatedAt: number | null;
  remoteSummary: SaveSummary;
  localVersion: number;
  localSummary: SaveSummary;
}

/** 管理当前账号的云端存档同步、冲突解决、离线恢复、历史回退、导入导出与注销 */
export const useCloudSave = (user: AppUser | null) => {
  const enabled = isPasswordUser(user) && !!user?.emailVerified;
  const uid = enabled ? user!.uid : null;
  const [status, setStatus] = useState<CloudSyncStatus>(enabled ? 'syncing' : 'disabled');
  const [version, setVersion] = useState<number>(() => (enabled ? readMeta().version : 0));
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
  const [conflict, setConflict] = useState<CloudConflict | null>(null);
  const [conflictBusy, setConflictBusy] = useState(false);
  const [conflictError, setConflictError] = useState<string | null>(null);
  const busy = useRef(false);
  const initialSyncedRef = useRef(false);
  const mountedRef = useRef(true);
  const syncSeqRef = useRef(0);
  const activeUidRef = useRef<string | null>(uid);

  activeUidRef.current = uid;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const isStale = (seq: number, targetUid: string) =>
    !mountedRef.current || seq !== syncSeqRef.current || activeUidRef.current !== targetUid;

  const buildConflict = (remote: RemoteSave, localSnapshot: string): CloudConflict => ({
    remoteData: remote.data ?? '{}',
    remoteVersion: remote.version,
    remoteUpdatedAt: remote.updatedAt,
    remoteSummary: summarizeSaveSnapshot(remote.data ?? '{}'),
    localVersion: readMeta().version,
    localSummary: summarizeSaveSnapshot(localSnapshot),
  });

  const reloadWith = useCallback(
    (snapshot: string, nextVersion: number) => {
      applySnapshot(snapshot);
      if (uid) {
        setPausedOwner(null);
        writeMeta(uid, nextVersion, snapshot);
      }
      window.location.reload();
    },
    [uid],
  );

  const openConflict = useCallback(
    async (seq?: number): Promise<boolean> => {
      const targetUid = activeUidRef.current;
      if (!targetUid) {
        return false;
      }
      const remote = await fetchRemote();
      if (!mountedRef.current || activeUidRef.current !== targetUid || (seq !== undefined && seq !== syncSeqRef.current)) {
        return false;
      }
      if (remote.data === null) {
        writeMeta(targetUid, 0, '');
        setPausedOwner(targetUid);
        setVersion(0);
        setLastSyncedAt(null);
        setConflict(null);
        setStatus('paused');
        return false;
      }
      const local = collectSnapshot();
      setConflict(buildConflict(remote, local));
      setConflictError(null);
      setStatus('conflict');
      return true;
    },
    [],
  );

  /** 执行完整云端对齐（首次登录、账号切换与离线恢复重连均走此路径，冲突时不静默覆盖） */
  const syncWithServer = useCallback(
    async (forceRestart = false): Promise<boolean> => {
      if (!uid) {
        return false;
      }
      if (busy.current && !forceRestart) {
        return false;
      }
      const seq = ++syncSeqRef.current;
      busy.current = true;
      setStatus('syncing');
      try {
        const remote = await fetchRemote();
        if (isStale(seq, uid)) {
          return false;
        }
        const meta = readMeta();
        const local = collectSnapshot();
        const localIsMine = meta.owner === null || meta.owner === uid;
        const localMeaningful = hasMeaningfulLocalSave() && localIsMine;

        if (remote.data === null) {
          if (meta.pausedOwner === uid) {
            initialSyncedRef.current = true;
            setVersion(0);
            setLastSyncedAt(null);
            setConflict(null);
            setStatus('paused');
            return true;
          }
          if (localMeaningful) {
            const uploaded = await uploadRemote(local, 0);
            if (isStale(seq, uid)) {
              return false;
            }
            writeMeta(uid, uploaded.version, local);
            setVersion(uploaded.version);
            setLastSyncedAt(uploaded.updatedAt);
          } else {
            if (!localIsMine) {
              clearLocalGameData();
              writeMeta(uid, 0, '');
              window.location.reload();
              return true;
            }
            writeMeta(uid, 0, '');
            setVersion(0);
            setLastSyncedAt(null);
          }
          initialSyncedRef.current = true;
          setConflict(null);
          setStatus('synced');
          return true;
        }

        // 云端已有有效存档时自动解除先前的本地暂停标记
        if (meta.pausedOwner === uid) {
          setPausedOwner(null);
        }

        if (!localMeaningful) {
          initialSyncedRef.current = true;
          reloadWith(remote.data, remote.version);
          return true;
        }

        if (local === remote.data) {
          writeMeta(uid, remote.version, local);
          setVersion(remote.version);
          setLastSyncedAt(remote.updatedAt);
          initialSyncedRef.current = true;
          setConflict(null);
          setStatus('synced');
          return true;
        }

        if (meta.owner === uid && meta.version === remote.version) {
          const uploaded = await uploadRemote(local, remote.version);
          if (isStale(seq, uid)) {
            return false;
          }
          writeMeta(uid, uploaded.version, local);
          setVersion(uploaded.version);
          setLastSyncedAt(uploaded.updatedAt);
          initialSyncedRef.current = true;
          setConflict(null);
          setStatus('synced');
          return true;
        }

        if (meta.owner === uid && meta.hash === hashOf(local)) {
          initialSyncedRef.current = true;
          reloadWith(remote.data, remote.version);
          return true;
        }

        initialSyncedRef.current = true;
        setVersion(remote.version);
        setConflict(buildConflict(remote, local));
        setConflictError(null);
        setStatus('conflict');
        return false;
      } catch (err) {
        if (isStale(seq, uid)) {
          return false;
        }
        if (err instanceof SaveApiError && err.status === 409) {
          await openConflict(seq).catch((openErr) => {
            console.warn('[云存档] 同步冲突后拉取远端存档失败', openErr);
            if (!isStale(seq, uid)) {
              setStatus('offline');
            }
          });
        } else {
          console.warn('[云存档] 对齐云端存档失败，转入离线模式', err);
          setStatus('offline');
        }
        return false;
      } finally {
        if (seq === syncSeqRef.current) {
          busy.current = false;
        }
      }
    },
    [openConflict, reloadWith, uid],
  );

  /** 立即上传当前本机进度；手动调用时会解除云存档删除后的暂停态 */
  const saveNow = useCallback(async (): Promise<boolean> => {
    if (!uid) {
      return false;
    }
    const meta = readMeta();
    if (meta.pausedOwner === uid) {
      setPausedOwner(null);
    }
    if (!initialSyncedRef.current || meta.owner !== uid) {
      return syncWithServer();
    }
    if (busy.current) {
      return false;
    }
    const snapshot = collectSnapshot();
    if (meta.version > 0 && meta.hash === hashOf(snapshot)) {
      setStatus('synced');
      return true;
    }
    const seq = ++syncSeqRef.current;
    busy.current = true;
    try {
      const uploaded = await uploadRemote(snapshot, meta.version);
      if (isStale(seq, uid)) {
        return false;
      }
      writeMeta(uid, uploaded.version, snapshot);
      setVersion(uploaded.version);
      setLastSyncedAt(uploaded.updatedAt);
      setStatus('synced');
      return true;
    } catch (err) {
      if (isStale(seq, uid)) {
        return false;
      }
      if (err instanceof SaveApiError && err.status === 409) {
        await openConflict(seq).catch((openErr) => {
          console.warn('[云存档] 冲突后拉取远端存档失败', openErr);
          if (!isStale(seq, uid)) {
            setStatus('offline');
          }
        });
      } else {
        console.warn('[云存档] 上传存档失败', err);
        setStatus('offline');
      }
      return false;
    } finally {
      if (seq === syncSeqRef.current) {
        busy.current = false;
      }
    }
  }, [openConflict, syncWithServer, uid]);

  // 登录或账号变更后强制重新对齐，打断旧账号尚未返回的请求
  useEffect(() => {
    syncSeqRef.current += 1;
    busy.current = false;
    initialSyncedRef.current = false;
    setConflict(null);
    setConflictError(null);
    if (!uid) {
      setStatus('disabled');
      setVersion(0);
      setLastSyncedAt(null);
      return;
    }
    void syncWithServer(true);
  }, [syncWithServer, uid]);

  // 监听浏览器联网/断网事件：恢复网络后统一走 syncWithServer 核对远端版本，避免漏掉其他设备更新
  useEffect(() => {
    if (!uid) {
      return;
    }
    const onOnline = () => {
      if (!initialSyncedRef.current || status === 'offline') {
        void syncWithServer();
      }
    };
    const onOffline = () => {
      setStatus((prev) => (prev === 'conflict' || prev === 'paused' ? prev : 'offline'));
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [status, syncWithServer, uid]);

  // 定时自动保存（仅在已同步或离线待重试时运行；paused 与 conflict 时不自动覆盖）
  useEffect(() => {
    if (!uid) {
      return;
    }
    const timer = setInterval(() => {
      if (status === 'synced') {
        void saveNow();
      } else if (status === 'offline') {
        void syncWithServer();
      }
    }, AUTO_SAVE_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [uid, status, saveNow, syncWithServer]);

  const resolveConflict = useCallback(
    async (choice: 'cloud' | 'local') => {
      if (!uid || !conflict || conflictBusy || busy.current) {
        return;
      }
      const seq = ++syncSeqRef.current;
      busy.current = true;
      setConflictBusy(true);
      setConflictError(null);
      try {
        if (choice === 'cloud') {
          reloadWith(conflict.remoteData, conflict.remoteVersion);
          return;
        }
        const local = collectSnapshot();
        const uploaded = await uploadRemote(local, conflict.remoteVersion);
        if (isStale(seq, uid)) {
          return;
        }
        setPausedOwner(null);
        writeMeta(uid, uploaded.version, local);
        setVersion(uploaded.version);
        setLastSyncedAt(uploaded.updatedAt);
        setConflict(null);
        setStatus('synced');
      } catch (err) {
        if (isStale(seq, uid)) {
          return;
        }
        if (err instanceof SaveApiError && err.status === 409) {
          setConflictError('SAVE_CONFLICT');
          await openConflict(seq).catch((openErr) => {
            console.warn('[云存档] 冲突重试时拉取远端失败', openErr);
            if (!isStale(seq, uid)) {
              setStatus('offline');
            }
          });
        } else {
          console.warn('[云存档] 解决冲突失败', err);
          setConflictError(err instanceof SaveApiError ? err.code : 'NETWORK_ERROR');
          setStatus('offline');
        }
      } finally {
        if (seq === syncSeqRef.current) {
          busy.current = false;
          if (mountedRef.current) {
            setConflictBusy(false);
          }
        }
      }
    },
    [conflict, conflictBusy, openConflict, reloadWith, uid],
  );

  /** 拉取最近保留的历史快照摘要列表（最多 5 条） */
  const listHistory = useCallback(async (): Promise<SaveHistoryEntry[]> => {
    if (!uid) {
      return [];
    }
    const res = await requestSaveApi<{ ok: true; history: SaveHistoryEntry[] }>('/api/save/history');
    return Array.isArray(res.history) ? res.history : [];
  }, [uid]);

  /** 恢复指定历史版本并重新加载页面；若遇并发冲突则转为打开冲突选择窗口并返回 false */
  const restoreHistory = useCallback(
    async (targetVersion: number): Promise<boolean> => {
      if (!uid || busy.current) {
        return false;
      }
      const seq = ++syncSeqRef.current;
      busy.current = true;
      try {
        const baseVersion = readMeta().version;
        const res = await requestSaveApi<{ ok: true; data: string; version: number; updatedAt: number }>(
          `/api/save/history/${targetVersion}/restore`,
          {
            method: 'POST',
            body: JSON.stringify({ baseVersion }),
          },
        );
        if (isStale(seq, uid)) {
          return false;
        }
        reloadWith(res.data, res.version);
        return true;
      } catch (err) {
        if (err instanceof SaveApiError && err.status === 409) {
          await openConflict(seq).catch((openErr) => {
            console.warn('[云存档] 历史恢复冲突后拉取远端失败', openErr);
          });
          return false;
        }
        throw err;
      } finally {
        if (seq === syncSeqRef.current) {
          busy.current = false;
        }
      }
    },
    [openConflict, reloadWith, uid],
  );

  /** 删除云端存档与全部历史快照（保留账号与当前本机数据，并暂停自动上传直至玩家手动保存） */
  const deleteCloudSave = useCallback(async (): Promise<boolean> => {
    if (!uid || busy.current) {
      return false;
    }
    const seq = ++syncSeqRef.current;
    busy.current = true;
    try {
      await requestSaveApi<{ ok: true }>('/api/save', { method: 'DELETE' });
      if (isStale(seq, uid)) {
        return false;
      }
      writeMeta(uid, 0, '');
      setPausedOwner(uid);
      setVersion(0);
      setLastSyncedAt(null);
      setConflict(null);
      setStatus('paused');
      return true;
    } finally {
      if (seq === syncSeqRef.current) {
        busy.current = false;
      }
    }
  }, [uid]);

  /** 导出存档 JSON：已验证账号优先导出云端含历史摘要的完整包，离线或本地账号直接导出本机快照 */
  const exportSave = useCallback(async (): Promise<SaveExportEnvelope> => {
    if (uid && status !== 'offline' && status !== 'paused') {
      try {
        const res = await requestSaveApi<{ ok: true; exportData: SaveExportEnvelope }>('/api/save/export');
        return res.exportData;
      } catch (err) {
        console.warn('[云存档] 拉取云端导出包失败，回退导出本机快照', err);
      }
    }
    const local = collectSnapshot();
    return buildSaveExportPayload({
      source: 'local',
      snapshot: local,
      version: uid ? readMeta().version : 0,
      updatedAt: lastSyncedAt,
    });
  }, [lastSyncedAt, status, uid]);

  /** 校验并导入备份 JSON；启用云同步时先与云端校验再覆写本机，遇 409 冲突不破坏原本地进度 */
  const importSave = useCallback(
    async (rawText: string): Promise<{ ok: true; summary: SaveSummary } | { ok: false; code: string }> => {
      const parsed = parseSaveExportFile(rawText);
      if (!parsed.ok) {
        return { ok: false, code: parsed.code };
      }
      if (!uid) {
        applySnapshot(parsed.snapshot);
        window.location.reload();
        return { ok: true, summary: parsed.summary };
      }
      if (busy.current) {
        return { ok: false, code: 'SYNC_BUSY' };
      }
      const seq = ++syncSeqRef.current;
      busy.current = true;
      const meta = readMeta();
      try {
        const uploaded = await uploadRemote(parsed.snapshot, meta.version);
        if (isStale(seq, uid)) {
          return { ok: false, code: 'CANCELLED' };
        }
        applySnapshot(parsed.snapshot);
        setPausedOwner(null);
        writeMeta(uid, uploaded.version, parsed.snapshot);
        setVersion(uploaded.version);
        setLastSyncedAt(uploaded.updatedAt);
        setStatus('synced');
        window.location.reload();
        return { ok: true, summary: parsed.summary };
      } catch (err) {
        if (isStale(seq, uid)) {
          return { ok: false, code: 'CANCELLED' };
        }
        if (err instanceof SaveApiError && err.status === 409) {
          await openConflict(seq).catch((openErr) => {
            console.warn('[云存档] 导入后冲突拉取失败', openErr);
          });
          return { ok: false, code: 'SAVE_CONFLICT' };
        }
        // 离线导入：写入本机并保留原基线版本号且置空已同步哈希，待联网对齐时安全上传或提示冲突
        console.warn('[云存档] 离线状态下导入备份，已保存在本机等待联网同步', err);
        applySnapshot(parsed.snapshot);
        setPausedOwner(null);
        writeMeta(uid, meta.version, '');
        setStatus('offline');
        window.location.reload();
        return { ok: true, summary: parsed.summary };
      } finally {
        if (seq === syncSeqRef.current) {
          busy.current = false;
        }
      }
    },
    [openConflict, uid],
  );

  /** 永久注销账号并清除本机与服务器上的全部数据 */
  const deleteAccount = useCallback(
    async (password: string): Promise<{ ok: true } | { ok: false; code: string }> => {
      if (!uid) {
        return { ok: false, code: 'UNAUTHORIZED' };
      }
      try {
        await requestSaveApi<{ ok: true }>('/api/account', {
          method: 'DELETE',
          body: JSON.stringify({ password }),
        });
        clearLocalGameData();
        cacheUser(null);
        window.location.reload();
        return { ok: true };
      } catch (err) {
        return { ok: false, code: err instanceof SaveApiError ? err.code : 'NETWORK_ERROR' };
      }
    },
    [uid],
  );

  return {
    enabled,
    status,
    version,
    lastSyncedAt,
    conflict,
    conflictBusy,
    conflictError,
    saveNow,
    syncWithServer,
    resolveConflict,
    listHistory,
    restoreHistory,
    deleteCloudSave,
    exportSave,
    importSave,
    deleteAccount,
  };
};
