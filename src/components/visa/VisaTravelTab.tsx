import React from 'react';
import { Compass, Ship } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { CURRENCY } from '../../data/seasons';
import { IssuedVisa, issuedVisaDisplay } from '../../lib/visa';
import { HistoricalFlag } from '../HistoricalFlag';

/** 出境游历标签页属性 */
export interface VisaTravelTabProps {
  issuedVisas: IssuedVisa[];
  isTravelling: boolean;
  onGoHall: () => void;
  onDepart: (visa: IssuedVisa) => void;
}

/** 海外出境游历与登船启程列表 */
export const VisaTravelTab: React.FC<VisaTravelTabProps> = ({ issuedVisas, isTravelling, onGoHall, onDepart }) => {
  const { t } = useTranslation('visa');
  const validVisas = issuedVisas.filter((v) => v.status === 'valid');

  return (
    <div className="space-y-4">
      <div className="bg-[#1e212f] border-2 border-black rounded-2xl p-4 shadow-[0_4px_0_#000] space-y-3">
        <div className="flex items-center justify-between border-b border-black/60 pb-2">
          <div className="flex items-center gap-2">
            <Compass size={16} className="text-sky-400" />
            <span className="text-white font-black text-xs">{t('travel.title')}</span>
          </div>
          <span className="text-[10px] text-gray-400 font-mono">{t('travel.ticket', { symbol: CURRENCY.symbol })}</span>
        </div>

        <div className="bg-[#14161f] p-3 rounded-xl border border-black/60 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-sky-500/20 border border-sky-500/50 flex items-center justify-center text-sky-300 flex-shrink-0">
            <Ship size={20} />
          </div>
          <div className="text-xs">
            <div className="text-white font-bold">{t('travel.noticeTitle')}</div>
            <div className="text-gray-400 text-[11px] mt-0.5 leading-relaxed">{t('travel.notice')}</div>
          </div>
        </div>

        <div className="space-y-2.5 pt-1">
          <div className="text-xs font-black text-gray-300">{t('travel.ports')}</div>
          {validVisas.length === 0 ? (
            <div className="p-4 bg-[#14161f] border border-black/60 rounded-xl text-center space-y-2">
              <div className="text-amber-300 text-xs font-bold">{t('travel.empty')}</div>
              <p className="text-gray-400 text-[11px]">{t('travel.emptyDesc')}</p>
              <button
                onClick={onGoHall}
                className="bg-sky-500 text-black text-xs font-black py-1.5 px-3 rounded-xl border-2 border-black shadow-[0_2px_0_#000] cursor-pointer"
              >
                {t('travel.go')}
              </button>
            </div>
          ) : (
            validVisas.map((visa) => {
              const idisp = issuedVisaDisplay(visa);
              return (
                <div
                  key={visa.id}
                  className="bg-[#181d2a] border-2 border-black rounded-2xl p-3.5 shadow-[0_3px_0_#000] flex items-center justify-between gap-3 group hover:border-sky-400 transition-all"
                >
                  <div className="flex items-center gap-3">
                    <HistoricalFlag code={visa.countryCode} width={38} height={24} />
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-white font-black text-xs">{idisp.country}</span>
                        <span className="text-[10px] bg-sky-500/20 text-sky-300 px-1.5 py-0.2 rounded font-mono border border-sky-500/40">
                          {visa.visaCode}
                        </span>
                      </div>
                      <div className="text-[11px] text-gray-400 mt-0.5">
                        {t('travel.entries', { type: idisp.visaType, count: visa.entriesRemaining })}
                      </div>
                    </div>
                  </div>

                  <button
                    onClick={() => onDepart(visa)}
                    disabled={isTravelling}
                    className="bg-sky-500 hover:bg-sky-400 text-black text-xs font-black py-2 px-3.5 rounded-xl border-2 border-black active:translate-y-0.5 cursor-pointer shadow-[0_2px_0_#000] flex items-center gap-1.5 flex-shrink-0"
                  >
                    <Ship size={14} />
                    <span>{t('travel.board', { symbol: CURRENCY.symbol })}</span>
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
