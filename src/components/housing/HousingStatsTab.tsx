import React from 'react';
import { FileCheck, TrendingUp } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { CURRENCY } from '../../data/seasons';

/** 房产行情概况标签页属性 */
export interface HousingStatsTabProps {
  ownedCount: number;
  totalRentCollectedAllTime: number;
}

/** 房产行情统计与交易制度说明页 */
export const HousingStatsTab: React.FC<HousingStatsTabProps> = ({ ownedCount, totalRentCollectedAllTime }) => {
  const { t } = useTranslation('housing');

  return (
    <div className="space-y-4">
      <div className="bg-[#202331] border-2 border-black rounded-2xl p-4 sm:p-5 shadow-[0_3px_0_#000] space-y-3.5">
        <div className="flex items-center justify-between border-b border-black/60 pb-3">
          <div className="flex items-center gap-2 text-sm font-black text-white">
            <TrendingUp size={16} className="text-amber-400" />
            <span>{t('stats.title')}</span>
          </div>
          <span className="text-emerald-400 text-[10px] font-mono font-bold bg-emerald-950/60 px-2.5 py-0.5 rounded-full border border-emerald-500/40">
            {t('stats.boom')}
          </span>
        </div>

        <p className="text-gray-300 text-xs leading-relaxed bg-[#161823] p-3.5 rounded-xl border border-black/80 shadow-inner font-sans">
          {t('stats.desc')}
        </p>

        <div className="grid grid-cols-2 gap-3 text-xs font-mono text-center">
          <div className="bg-[#161823] p-3 rounded-xl border border-black shadow-inner space-y-0.5">
            <div className="text-gray-400 text-[10px] font-sans">{t('stats.count')}</div>
            <div className="text-white font-black text-base">{t('stats.countValue', { count: ownedCount })}</div>
          </div>
          <div className="bg-[#161823] p-3 rounded-xl border border-black shadow-inner space-y-0.5">
            <div className="text-gray-400 text-[10px] font-sans">{t('stats.totalRent')}</div>
            <div className="text-amber-300 font-black text-base">
              {totalRentCollectedAllTime.toLocaleString()} {CURRENCY.symbol}
            </div>
          </div>
        </div>
      </div>

      <div className="bg-[#202331] border-2 border-black rounded-2xl p-4 sm:p-5 shadow-[0_3px_0_#000] space-y-3">
        <div className="text-xs font-black text-gray-200 flex items-center gap-1.5 border-b border-black/60 pb-2.5">
          <FileCheck size={16} className="text-purple-400" />
          <span>{t('stats.rulesTitle')}</span>
        </div>

        <div className="space-y-2.5 text-xs text-gray-300 leading-relaxed font-sans">
          <div className="p-3 bg-[#161823] rounded-xl border border-black shadow-inner space-y-0.5">
            <strong className="text-amber-300 block">{t('stats.rule1Title')}</strong>
            {t('stats.rule1')}
          </div>
          <div className="p-3 bg-[#161823] rounded-xl border border-black shadow-inner space-y-0.5">
            <strong className="text-emerald-300 block">{t('stats.rule2Title')}</strong>
            {t('stats.rule2')}
          </div>
          <div className="p-3 bg-[#161823] rounded-xl border border-black shadow-inner space-y-0.5">
            <strong className="text-blue-300 block">{t('stats.rule3Title')}</strong>
            {t('stats.rule3')}
          </div>
        </div>
      </div>
    </div>
  );
};
