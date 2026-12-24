import React from 'react';
import { Award, Sparkles, Stamp } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { TravelLog, travelLogDisplay } from '../../lib/visa';
import { HistoricalFlag } from '../HistoricalFlag';

/** 海关戳印记录标签页属性 */
export interface CustomsLogTabProps {
  travelLogs: TravelLog[];
}

/** 出入境海关戳印与游历见闻档案 */
export const CustomsLogTab: React.FC<CustomsLogTabProps> = ({ travelLogs }) => {
  const { t } = useTranslation('visa');

  return (
    <div className="space-y-4">
      <div className="bg-[#1e212f] border-2 border-black rounded-2xl p-4 shadow-[0_4px_0_#000] space-y-3">
        <div className="flex items-center justify-between border-b border-black/60 pb-2">
          <div className="flex items-center gap-2">
            <Award size={16} className="text-amber-400" />
            <span className="text-white font-black text-xs">{t('customs.title')}</span>
          </div>
          <span className="text-[11px] font-mono text-amber-300">{t('customs.count', { count: travelLogs.length })}</span>
        </div>

        {travelLogs.length === 0 ? (
          <div className="py-8 text-center space-y-2">
            <div className="w-12 h-12 rounded-full bg-[#14161f] border border-black/80 flex items-center justify-center text-gray-500 mx-auto">
              <Stamp size={24} />
            </div>
            <div className="text-gray-400 text-xs font-bold">{t('customs.empty')}</div>
            <p className="text-gray-500 text-[11px]">{t('customs.emptyDesc')}</p>
          </div>
        ) : (
          <div className="space-y-3">
            {travelLogs.map((log) => {
              const tl = travelLogDisplay(log);
              return (
                <div
                  key={log.id}
                  className="bg-[#14161f] border-2 border-black rounded-2xl p-3.5 space-y-2 shadow-[0_2px_0_#000] relative overflow-hidden"
                >
                  <div
                    className="absolute right-3 top-2 border-2 border-dashed rounded-full px-2.5 py-1 rotate-12 opacity-80 pointer-events-none text-[10px] font-mono font-black uppercase tracking-wider"
                    style={{ color: log.stampColor, borderColor: log.stampColor }}
                  >
                    PASSED · {log.year}
                  </div>

                  <div className="flex items-center gap-2 text-xs">
                    <HistoricalFlag code={log.countryCode} width={24} height={15} />
                    <span className="text-white font-black">{tl.destination}</span>
                    <span className="text-gray-500 font-mono text-[10px]">
                      {log.year}.{log.month < 10 ? '0' + log.month : log.month}
                    </span>
                  </div>

                  <p className="text-gray-300 text-[11px] leading-relaxed pr-16">{tl.story}</p>

                  <div className="text-emerald-300 font-bold text-[10px] bg-emerald-950/30 border border-emerald-500/30 px-2 py-1 rounded-lg flex items-center gap-1">
                    <Sparkles size={12} className="text-emerald-400" />
                    <span>{tl.rewardText}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
