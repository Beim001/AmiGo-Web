import React, { useRef, useState } from 'react';
import { Cloud, CloudOff, Download, History, ShieldAlert, Trash2, Upload } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  applySnapshot,
  collectSnapshot,
  type SaveHistoryEntry,
  type useCloudSave,
} from '../../lib/cloudSave';
import {
  MAX_SAVE_BYTES,
  SAVE_HISTORY_LIMIT,
  buildSaveExportPayload,
  parseSaveExportFile,
} from '../../lib/saveSchema';

/** 云端存档管理面板属性 */
export interface CloudSavePanelProps {
  cloud?: ReturnType<typeof useCloudSave>;
  showToast: (msg: string) => void;
}

const downloadJsonFile = (filename: string, payload: unknown) => {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
};

/**
 * 存档数据管理面板：展示云同步状态、导出/导入 JSON 备份、云端历史快照回退、删除云存档与永久注销账号。
 */
export const CloudSavePanel: React.FC<CloudSavePanelProps> = ({ cloud, showToast }) => {
  const { t, i18n } = useTranslation('profile');
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const historySeqRef = useRef(0);

  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [pendingImport, setPendingImport] = useState<{ raw: string; label: string } | null>(null);

  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyList, setHistoryList] = useState<SaveHistoryEntry[] | null>(null);
  const [confirmRestoreVersion, setConfirmRestoreVersion] = useState<number | null>(null);
  const [restoringVersion, setRestoringVersion] = useState<number | null>(null);

  const [confirmDeleteCloud, setConfirmDeleteCloud] = useState(false);
  const [deletingCloud, setDeletingCloud] = useState(false);

  const [showDeleteAccount, setShowDeleteAccount] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteAccountError, setDeleteAccountError] = useState<string | null>(null);

  const statusText = (() => {
    if (!cloud || !cloud.enabled) {
      return t('settings.cloudStatus.disabled');
    }
    switch (cloud.status) {
      case 'syncing':
        return t('settings.cloudStatus.syncing');
      case 'synced':
        return t('settings.cloudStatus.synced', { version: cloud.version });
      case 'offline':
        return t('settings.cloudStatus.offline');
      case 'conflict':
        return t('settings.cloudStatus.conflict');
      case 'paused':
        return t('settings.cloudStatus.paused');
      default:
        return t('settings.cloudStatus.disabled');
    }
  })();

  const handleExport = async () => {
    if (exporting) {
      return;
    }
    setExporting(true);
    try {
      const payload = cloud
        ? await cloud.exportSave()
        : buildSaveExportPayload({
            source: 'local',
            snapshot: collectSnapshot(),
            version: 0,
            updatedAt: null,
          });
      const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
      downloadJsonFile(`amigo-save-${stamp}.json`, payload);
      showToast(t('settings.exportDone'));
    } catch (err) {
      console.warn('[存档] 导出失败', err);
      showToast(t('settings.exportFailed'));
    } finally {
      setExporting(false);
    }
  };

  const handlePickFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) {
      return;
    }
    if (file.size > MAX_SAVE_BYTES * 2) {
      showToast(t('settings.importTooLarge'));
      return;
    }
    try {
      const raw = await file.text();
      const parsed = parseSaveExportFile(raw);
      if (!parsed.ok) {
        showToast(
          parsed.code === 'SAVE_TOO_LARGE'
            ? t('settings.importTooLarge')
            : t('settings.importInvalid'),
        );
        return;
      }
      const dateStr =
        parsed.summary.gameYear !== null && parsed.summary.gameMonth !== null
          ? `${parsed.summary.gameYear}.${parsed.summary.gameMonth < 10 ? `0${parsed.summary.gameMonth}` : parsed.summary.gameMonth}`
          : t('settings.historyUnregistered');
      const label = `${parsed.summary.playerName ?? t('settings.historyUnnamed')} · ${dateStr}`;
      setPendingImport({ raw, label });
    } catch (err) {
      console.warn('[存档] 读取导入文件失败', err);
      showToast(t('settings.importInvalid'));
    }
  };

  const handleConfirmImport = async () => {
    if (!pendingImport || importing) {
      return;
    }
    setImporting(true);
    try {
      if (cloud) {
        const res = await cloud.importSave(pendingImport.raw);
        if (!res.ok) {
          showToast(
            res.code === 'SAVE_CONFLICT'
              ? t('settings.importConflict')
              : res.code === 'SAVE_TOO_LARGE'
                ? t('settings.importTooLarge')
                : t('settings.importInvalid'),
          );
          return;
        }
      } else {
        const parsed = parseSaveExportFile(pendingImport.raw);
        if (!parsed.ok) {
          showToast(
            parsed.code === 'SAVE_TOO_LARGE'
              ? t('settings.importTooLarge')
              : t('settings.importInvalid'),
          );
          return;
        }
        applySnapshot(parsed.snapshot);
        window.location.reload();
      }
    } catch (err) {
      console.warn('[存档] 导入恢复失败', err);
      showToast(t('settings.importInvalid'));
    } finally {
      setImporting(false);
      setPendingImport(null);
    }
  };

  const handleToggleHistory = async () => {
    if (!cloud?.enabled || historyLoading) {
      return;
    }
    const next = !historyOpen;
    const seq = ++historySeqRef.current;
    setHistoryOpen(next);
    if (!next) {
      setConfirmRestoreVersion(null);
      return;
    }
    setHistoryLoading(true);
    try {
      const list = await cloud.listHistory();
      if (seq === historySeqRef.current) {
        setHistoryList(list);
      }
    } catch (err) {
      if (seq === historySeqRef.current) {
        console.warn('[云存档] 读取历史快照失败', err);
        showToast(t('settings.historyLoadFailed'));
      }
    } finally {
      if (seq === historySeqRef.current) {
        setHistoryLoading(false);
      }
    }
  };

  const handleRestoreVersion = async (ver: number) => {
    if (!cloud?.enabled || restoringVersion !== null) {
      return;
    }
    setRestoringVersion(ver);
    try {
      await cloud.restoreHistory(ver);
    } catch (err) {
      console.warn('[云存档] 恢复历史快照失败', ver, err);
      showToast(t('settings.historyRestoreFailed'));
    } finally {
      setRestoringVersion(null);
      setConfirmRestoreVersion(null);
    }
  };

  const handleDeleteCloudSave = async () => {
    if (!cloud?.enabled || deletingCloud) {
      return;
    }
    setDeletingCloud(true);
    try {
      await cloud.deleteCloudSave();
      setHistoryList([]);
      setConfirmDeleteCloud(false);
      showToast(t('settings.deleteCloudDone'));
    } catch (err) {
      console.warn('[云存档] 删除云端存档失败', err);
      showToast(t('settings.deleteCloudFailed'));
    } finally {
      setDeletingCloud(false);
    }
  };

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cloud?.enabled || deletingAccount || !deletePassword) {
      return;
    }
    setDeletingAccount(true);
    setDeleteAccountError(null);
    try {
      const res = await cloud.deleteAccount(deletePassword);
      if (!res.ok) {
        if (res.code === 'INVALID_CREDENTIALS') {
          setDeleteAccountError(t('settings.deleteAccountWrongPassword'));
        } else if (res.code === 'TOO_MANY_REQUESTS') {
          setDeleteAccountError(t('settings.deleteAccountRateLimited'));
        } else {
          setDeleteAccountError(t('settings.deleteAccountFailed'));
        }
      }
    } finally {
      setDeletingAccount(false);
    }
  };

  return (
    <div className="space-y-2.5 pt-2 border-t border-gray-700/80">
      <div className="bg-[#21232e] border border-black rounded-xl p-2.5 space-y-1">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-black text-white min-w-0">
            {cloud?.enabled && cloud.status !== 'offline' && cloud.status !== 'paused' ? (
              <Cloud size={14} className="text-sky-400 shrink-0" />
            ) : (
              <CloudOff size={14} className="text-gray-400 shrink-0" />
            )}
            <span className="truncate">{statusText}</span>
          </div>
          {cloud?.lastSyncedAt != null && (
            <span className="text-[10px] font-bold text-gray-400 shrink-0">
              {new Date(cloud.lastSyncedAt).toLocaleTimeString(i18n.language)}
            </span>
          )}
        </div>
        <p className="text-[10px] font-bold text-gray-400 leading-relaxed">
          {t('settings.syncScopeNote', { limit: SAVE_HISTORY_LIMIT })}
        </p>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept=".json,application/json"
        onChange={(e) => void handlePickFile(e)}
        className="hidden"
      />

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          disabled={exporting}
          onClick={() => void handleExport()}
          className="bg-[#21232e] hover:bg-[#35374a] text-gray-100 text-xs font-black py-2 rounded-xl border-2 border-black shadow-[0_2px_0_#000] active:translate-y-0.5 flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <Download size={13} />
          {t('settings.exportSave')}
        </button>
        <button
          type="button"
          disabled={importing}
          onClick={() => fileInputRef.current?.click()}
          className="bg-[#21232e] hover:bg-[#35374a] text-gray-100 text-xs font-black py-2 rounded-xl border-2 border-black shadow-[0_2px_0_#000] active:translate-y-0.5 flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <Upload size={13} />
          {t('settings.importSave')}
        </button>
      </div>

      {pendingImport && (
        <div className="bg-[#21232e] border-2 border-amber-500/80 rounded-xl p-2.5 space-y-2">
          <div className="text-[11px] font-bold text-amber-200">
            {t('settings.importConfirm', { summary: pendingImport.label })}
          </div>
          <div className="flex justify-end gap-1.5">
            <button
              type="button"
              disabled={importing}
              onClick={() => setPendingImport(null)}
              className="bg-gray-700 hover:bg-gray-600 text-gray-200 text-[10px] font-black px-2.5 py-1 rounded-lg border border-black cursor-pointer"
            >
              {t('settings.cancel')}
            </button>
            <button
              type="button"
              disabled={importing}
              onClick={() => void handleConfirmImport()}
              className="bg-amber-400 hover:bg-amber-300 text-black text-[10px] font-black px-2.5 py-1 rounded-lg border border-black cursor-pointer disabled:opacity-50"
            >
              {t('settings.confirmImport')}
            </button>
          </div>
        </div>
      )}

      {cloud?.enabled && (
        <div className="space-y-2">
          <button
            type="button"
            disabled={historyLoading}
            onClick={() => void handleToggleHistory()}
            className="w-full bg-[#21232e] hover:bg-[#35374a] text-gray-100 text-xs font-black py-2 px-3 rounded-xl border-2 border-black shadow-[0_2px_0_#000] flex items-center justify-between cursor-pointer disabled:opacity-60"
          >
            <span className="flex items-center gap-1.5">
              <History size={13} className="text-sky-400" />
              {t('settings.historyButton')}
            </span>
            <span className="text-[10px] text-gray-400">
              {historyOpen ? t('settings.collapse') : t('settings.expand')}
            </span>
          </button>

          {historyOpen && (
            <div className="bg-[#1b1c25] border border-black rounded-xl p-2.5 space-y-2">
              {historyLoading ? (
                <div className="text-[11px] font-bold text-gray-400 text-center py-1">
                  {t('settings.historyLoading')}
                </div>
              ) : !historyList || historyList.length === 0 ? (
                <div className="text-[11px] font-bold text-gray-500 text-center py-1">
                  {t('settings.historyEmpty')}
                </div>
              ) : (
                historyList.map((item) => {
                  const dateStr =
                    item.summary.gameYear !== null && item.summary.gameMonth !== null
                      ? `${item.summary.gameYear}.${item.summary.gameMonth < 10 ? `0${item.summary.gameMonth}` : item.summary.gameMonth}`
                      : t('settings.historyUnregistered');
                  return (
                    <div
                      key={item.version}
                      className="bg-[#262836] border border-black rounded-lg p-2 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] font-mono font-black text-yellow-300">
                            v{item.version}
                          </span>
                          <span className="text-[11px] font-black text-white truncate">
                            {item.summary.playerName ?? t('settings.historyUnnamed')}
                          </span>
                          <span className="text-[10px] font-bold text-gray-400">{dateStr}</span>
                        </div>
                        <div className="text-[10px] font-bold text-gray-400">
                          {new Date(item.savedAt).toLocaleString(i18n.language)}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {confirmRestoreVersion === item.version ? (
                          <>
                            <button
                              type="button"
                              disabled={restoringVersion === item.version}
                              onClick={() => void handleRestoreVersion(item.version)}
                              className="bg-sky-400 text-black text-[10px] font-black px-2 py-1 rounded border border-black cursor-pointer disabled:opacity-50"
                            >
                              {t('settings.confirm')}
                            </button>
                            <button
                              type="button"
                              disabled={restoringVersion === item.version}
                              onClick={() => setConfirmRestoreVersion(null)}
                              className="bg-gray-700 text-gray-200 text-[10px] font-black px-2 py-1 rounded border border-black cursor-pointer"
                            >
                              {t('settings.cancel')}
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmRestoreVersion(item.version)}
                            className="bg-[#3b3c4d] hover:bg-[#4c4e64] text-white text-[10px] font-black px-2 py-1 rounded border border-black cursor-pointer"
                          >
                            {t('settings.historyRestore')}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {confirmDeleteCloud ? (
            <div className="bg-[#21232e] border-2 border-rose-500/80 rounded-xl p-2.5 space-y-2">
              <div className="text-[11px] font-bold text-rose-200">
                {t('settings.deleteCloudConfirm')}
              </div>
              <div className="flex justify-end gap-1.5">
                <button
                  type="button"
                  disabled={deletingCloud}
                  onClick={() => setConfirmDeleteCloud(false)}
                  className="bg-gray-700 text-gray-200 text-[10px] font-black px-2.5 py-1 rounded-lg border border-black cursor-pointer"
                >
                  {t('settings.cancel')}
                </button>
                <button
                  type="button"
                  disabled={deletingCloud}
                  onClick={() => void handleDeleteCloudSave()}
                  className="bg-rose-600 text-white text-[10px] font-black px-2.5 py-1 rounded-lg border border-black cursor-pointer disabled:opacity-50"
                >
                  {t('settings.confirm')}
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmDeleteCloud(true)}
              className="w-full bg-[#21232e] hover:bg-rose-950/40 text-rose-300 text-xs font-black py-2 rounded-xl border-2 border-black shadow-[0_2px_0_#000] flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Trash2 size={13} />
              {t('settings.deleteCloudSave')}
            </button>
          )}

          {showDeleteAccount ? (
            <form
              onSubmit={handleDeleteAccount}
              className="bg-[#1b1c25] border-2 border-red-600/80 rounded-xl p-2.5 space-y-2"
            >
              <div className="flex items-start gap-1.5 text-[11px] font-bold text-red-300 leading-relaxed">
                <ShieldAlert size={14} className="shrink-0 mt-0.5" />
                <span>{t('settings.deleteAccountWarning')}</span>
              </div>
              <input
                type="password"
                value={deletePassword}
                onChange={(e) => {
                  setDeletePassword(e.target.value);
                  if (deleteAccountError) {
                    setDeleteAccountError(null);
                  }
                }}
                disabled={deletingAccount}
                placeholder={t('settings.deleteAccountPasswordPlaceholder')}
                className="w-full bg-[#12131a] text-white placeholder-gray-500 text-xs font-bold rounded-lg border border-black px-2.5 py-1.5 focus:outline-none focus:border-red-400"
              />
              {deleteAccountError && (
                <div className="text-[10px] font-bold text-rose-300">{deleteAccountError}</div>
              )}
              <div className="flex justify-end gap-1.5">
                <button
                  type="button"
                  disabled={deletingAccount}
                  onClick={() => {
                    setShowDeleteAccount(false);
                    setDeletePassword('');
                    setDeleteAccountError(null);
                  }}
                  className="bg-gray-700 text-gray-200 text-[10px] font-black px-2.5 py-1 rounded-lg border border-black cursor-pointer"
                >
                  {t('settings.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={deletingAccount || deletePassword.length === 0}
                  className="bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white text-[10px] font-black px-2.5 py-1 rounded-lg border border-black cursor-pointer disabled:cursor-not-allowed"
                >
                  {t('settings.deleteAccountConfirm')}
                </button>
              </div>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setShowDeleteAccount(true)}
              className="w-full bg-[#1b1c25] hover:bg-red-950/40 text-red-400 text-[11px] font-black py-2 rounded-xl border border-red-900/70 flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <ShieldAlert size={13} />
              {t('settings.deleteAccount')}
            </button>
          )}
        </div>
      )}
    </div>
  );
};
