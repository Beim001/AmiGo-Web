import React from 'react';
import { ShieldAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { SocialPostReportRow } from '../../lib/feedClient';
import type { PostModerateAction } from '../../lib/socialPost';

export interface FeedModerationPanelProps {
  reports: SocialPostReportRow[] | null;
  busyPostId: string | null;
  onModerate: (postId: string, action: PostModerateAction) => void;
}

/**
 * 管理员动态审核面板：展示待处理举报与已隐藏动态，提供隐藏、恢复、删除与驳回举报操作。
 */
export const FeedModerationPanel: React.FC<FeedModerationPanelProps> = ({
  reports,
  busyPostId,
  onModerate,
}) => {
  const { t } = useTranslation('feed');
  const smallBtn =
    'text-[10px] font-black px-2 py-0.5 rounded border border-black cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shrink-0';

  return (
    <div className="bg-[#2d2f3d] border-2 border-rose-500/70 rounded-xl p-3 shadow-[0_3px_0_#000] space-y-2">
      <div className="flex items-center gap-1.5 text-white font-black text-xs">
        <ShieldAlert size={14} className="text-rose-400" />
        <span>{t('admin.title')}</span>
      </div>

      {reports === null ? (
        <div className="text-[11px] text-gray-400 font-bold">{t('admin.loading')}</div>
      ) : reports.length === 0 ? (
        <div className="text-[11px] text-gray-400 font-bold">{t('admin.empty')}</div>
      ) : (
        <div className="space-y-2">
          {reports.map((item) => {
            const busy = busyPostId === item.id;
            const reasonsText = item.reasons
              .map((reason) => t(`reasons.${reason}`))
              .join(t('listSeparator', { ns: 'common' }));
            return (
              <div key={item.id} className="bg-[#1b1c25] border-2 border-black rounded-lg p-2.5 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-black text-white truncate">{item.authorName}</span>
                  {item.hidden && (
                    <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-rose-700 text-white shrink-0">
                      {t('admin.hiddenTag')}
                    </span>
                  )}
                </div>

                <p className="text-xs font-bold text-gray-200 whitespace-pre-wrap break-words">{item.text}</p>

                {item.reports > 0 && (
                  <div className="text-[10px] font-bold text-amber-300">
                    {t('admin.reportsSummary', { count: item.reports, reasons: reasonsText })}
                  </div>
                )}

                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {item.hidden ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => onModerate(item.id, 'unhide')}
                      className={`${smallBtn} bg-emerald-600 text-white`}
                    >
                      {t('admin.unhide')}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => onModerate(item.id, 'hide')}
                      className={`${smallBtn} bg-rose-600 text-white`}
                    >
                      {t('admin.hide')}
                    </button>
                  )}

                  {item.reports > 0 && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => onModerate(item.id, 'dismiss')}
                      className={`${smallBtn} bg-[#3b3c4d] text-gray-200`}
                    >
                      {t('admin.dismiss')}
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => onModerate(item.id, 'delete')}
                    className={`${smallBtn} bg-black text-rose-300`}
                  >
                    {t('admin.delete')}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
