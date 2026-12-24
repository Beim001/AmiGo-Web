import React from 'react';
import { useTranslation } from 'react-i18next';
import type { useCloudSave } from '../lib/cloudSave';
import type { SaveSummary } from '../lib/saveSchema';

const formatGameDate = (year: number | null, month: number | null): string | null => {
  if (year === null || month === null) {
    return null;
  }
  return `${year}.${month < 10 ? `0${month}` : month}`;
};

/** 云端存档冲突：并排展示本机与云端两份存档摘要，由玩家明确选择保留哪一份，不静默覆盖 */
export const CloudConflictDialog: React.FC<{ cloud: ReturnType<typeof useCloudSave> }> = ({ cloud }) => {
  const { t, i18n } = useTranslation('app');
  if (!cloud.conflict) {
    return null;
  }

  const renderSummaryCard = (
    heading: string,
    version: number,
    summary: SaveSummary,
    savedAt?: number | null,
  ) => {
    const dateStr = formatGameDate(summary.gameYear, summary.gameMonth);
    return (
      <div className="bg-[#21232e] border-2 border-black rounded-xl p-2.5 space-y-1 text-left">
        <div className="flex items-center justify-between gap-1">
          <span className="text-[11px] font-black text-white">{heading}</span>
          <span className="text-[10px] font-mono font-black text-yellow-300">v{version}</span>
        </div>
        <div className="text-[11px] font-bold text-gray-200 truncate">
          {summary.playerName ?? t('cloudConflict.unnamed')}
        </div>
        <div className="text-[10px] font-bold text-gray-400 space-y-0.5">
          <div>
            {dateStr ? t('cloudConflict.gameDate', { date: dateStr }) : t('cloudConflict.unregistered')}
          </div>
          {summary.coins !== null && (
            <div>{t('cloudConflict.coins', { amount: summary.coins.toLocaleString() })}</div>
          )}
          <div>{t('cloudConflict.logs', { count: summary.logCount })}</div>
          {savedAt != null && (
            <div className="text-[9px] text-gray-500">
              {new Date(savedAt).toLocaleString(i18n.language)}
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-[120] bg-black/80 flex items-center justify-center p-4">
      <div className="bg-[#2d2f3d] border-4 border-black rounded-2xl p-4 max-w-md w-full shadow-[0_8px_0_#000] space-y-3 text-white">
        <h3 className="font-black text-base text-center">{t('cloudConflict.title')}</h3>
        <p className="text-xs text-gray-300 font-bold leading-relaxed text-center">{t('cloudConflict.desc')}</p>

        <div className="grid grid-cols-2 gap-2">
          {renderSummaryCard(
            t('cloudConflict.cloudLabel'),
            cloud.conflict.remoteVersion,
            cloud.conflict.remoteSummary,
            cloud.conflict.remoteUpdatedAt,
          )}
          {renderSummaryCard(
            t('cloudConflict.localLabel'),
            cloud.conflict.localVersion,
            cloud.conflict.localSummary,
          )}
        </div>

        {cloud.conflict.remoteUpdatedAt != null && (
          <p className="text-[10px] text-gray-400 font-bold text-center">
            {t('cloudConflict.remoteSavedAt', {
              time: new Date(cloud.conflict.remoteUpdatedAt).toLocaleString(i18n.language),
            })}
          </p>
        )}

        {cloud.conflictError && (
          <p className="text-[11px] text-rose-300 font-bold text-center">
            {t('cloudConflict.retryFailed')}
          </p>
        )}

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={cloud.conflictBusy}
            onClick={() => void cloud.resolveConflict('cloud')}
            className="bg-sky-400 hover:bg-sky-300 disabled:opacity-50 text-black text-xs font-black py-2.5 rounded-xl border-2 border-black shadow-[0_3px_0_#000] cursor-pointer disabled:cursor-not-allowed"
          >
            {cloud.conflictBusy ? t('cloudConflict.resolving') : t('cloudConflict.useCloud')}
          </button>
          <button
            type="button"
            disabled={cloud.conflictBusy}
            onClick={() => void cloud.resolveConflict('local')}
            className="bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-black text-xs font-black py-2.5 rounded-xl border-2 border-black shadow-[0_3px_0_#000] cursor-pointer disabled:cursor-not-allowed"
          >
            {cloud.conflictBusy ? t('cloudConflict.resolving') : t('cloudConflict.useLocal')}
          </button>
        </div>
      </div>
    </div>
  );
};
