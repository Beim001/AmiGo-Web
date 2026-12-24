import React from 'react';
import { ChevronRight, Plane, Stamp } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { IssuedVisa, issuedVisaDisplay } from '../../lib/visa';
import { HistoricalFlag } from '../HistoricalFlag';

/** 已持签证标签页属性 */
export interface MyVisasTabProps {
  issuedVisas: IssuedVisa[];
  onGoHall: () => void;
  onGoTravel: () => void;
}

/** 已签发签证列表（含有效期与剩余入境次数） */
export const MyVisasTab: React.FC<MyVisasTabProps> = ({ issuedVisas, onGoHall, onGoTravel }) => {
  const { t } = useTranslation('visa');

  return (
    <div className="space-y-4">
      <div className="bg-[#1e212f] border-2 border-black rounded-2xl p-4 shadow-[0_4px_0_#000] space-y-3">
        <div className="flex items-center justify-between border-b border-black/60 pb-2">
          <div className="flex items-center gap-2">
            <Stamp size={16} className="text-sky-400" />
            <span className="text-white font-black text-xs">{t('mine.title')}</span>
          </div>
          <span className="text-[11px] font-mono text-gray-400">
            {t('mine.count', { count: issuedVisas.filter((v) => v.status === 'valid').length })}
          </span>
        </div>

        {issuedVisas.length === 0 ? (
          <div className="py-8 text-center space-y-2">
            <div className="w-12 h-12 rounded-full bg-[#14161f] border border-black/80 flex items-center justify-center text-gray-500 mx-auto">
              <Plane size={24} />
            </div>
            <div className="text-gray-400 text-xs font-bold">{t('mine.empty')}</div>
            <p className="text-gray-500 text-[11px]">{t('mine.emptyDesc')}</p>
            <button
              onClick={onGoHall}
              className="bg-sky-500 hover:bg-sky-400 text-black text-xs font-black py-1.5 px-4 rounded-xl border-2 border-black shadow-[0_2px_0_#000] cursor-pointer mt-2"
            >
              {t('mine.go')}
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {issuedVisas.map((visa) => {
              const isValid = visa.status === 'valid';
              const idisp = issuedVisaDisplay(visa);
              return (
                <div
                  key={visa.id}
                  className={`p-3.5 rounded-2xl border-2 border-black shadow-[0_3px_0_#000] relative overflow-hidden ${
                    isValid ? 'bg-[#181d2a]' : 'bg-[#151722] opacity-60'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="pt-0.5">
                        <HistoricalFlag code={visa.countryCode} width={38} height={24} />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-white font-black text-sm">{idisp.country}</span>
                          <span className="text-[10px] bg-sky-500/20 text-sky-300 font-mono px-1.5 py-0.2 rounded border border-sky-500/40">
                            {visa.visaCode}
                          </span>
                        </div>
                        <div className="text-gray-300 text-xs font-bold mt-0.5">{idisp.visaType}</div>
                      </div>
                    </div>

                    <div className="text-right">
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded font-bold border ${
                          isValid
                            ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                            : 'bg-gray-700 text-gray-400 border-gray-600'
                        }`}
                      >
                        {isValid ? t('mine.valid') : t('mine.expired')}
                      </span>
                      <div className="text-[10px] text-gray-400 font-mono mt-1">
                        {t('mine.entriesLabel')}
                        <strong className="text-amber-300">{t('mine.entries', { count: visa.entriesRemaining })}</strong>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-[10px] text-gray-400 pt-2.5 mt-2.5 border-t border-black/40">
                    <div>
                      {t('mine.period', {
                        from: `${visa.issueYear}.${visa.issueMonth}`,
                        to: `${visa.expireYear}.${visa.expireMonth}`,
                      })}
                    </div>
                    {isValid && (
                      <button
                        onClick={onGoTravel}
                        className="text-sky-400 font-bold hover:underline cursor-pointer flex items-center gap-0.5"
                      >
                        <span>{t('mine.travel')}</span>
                        <ChevronRight size={12} />
                      </button>
                    )}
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
