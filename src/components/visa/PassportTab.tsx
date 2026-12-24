import React from 'react';
import { BookOpen, CheckCircle2, Landmark } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { CURRENCY } from '../../data/seasons';
import { PassportData } from '../../lib/visa';

/** 帝国护照证件页属性 */
export interface PassportTabProps {
  passport: PassportData;
  playerName: string;
  gameYear: number;
  onApplyPassport: () => void;
}

/** 帝国护照信息展示与申领入口 */
export const PassportTab: React.FC<PassportTabProps> = ({ passport, playerName, gameYear, onApplyPassport }) => {
  const { t } = useTranslation('visa');

  return (
    <div className="space-y-4">
      <div className="bg-gradient-to-b from-[#2a1e17] via-[#221711] to-[#1a110d] border-4 border-[#8c6d3d] rounded-3xl p-5 shadow-[0_8px_20px_rgba(0,0,0,0.8)] relative overflow-hidden space-y-4">
        <div className="absolute top-2 right-2 text-[#8c6d3d]/15 text-8xl font-black select-none pointer-events-none font-serif">
          {gameYear}
        </div>

        <div className="flex items-center justify-between border-b-2 border-[#8c6d3d]/40 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-full bg-[#8c6d3d]/20 border-2 border-[#8c6d3d] flex items-center justify-center text-amber-300 font-bold shadow-inner">
              <Landmark size={20} className="text-amber-300" />
            </div>
            <div>
              <div className="text-amber-200 text-xs font-black tracking-widest uppercase">{t('passport.authority')}</div>
              <div className="text-[#a88a54] text-[10px] font-mono font-bold tracking-wider">
                IMPERIAL EMPIRE OF AMINOAC · {gameYear}
              </div>
            </div>
          </div>

          <div className="text-right">
            <span
              className={`text-[10px] px-2 py-0.5 rounded font-bold border ${
                passport.issued
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                  : 'bg-red-500/20 text-red-300 border-red-500/40'
              }`}
            >
              {passport.issued ? t('passport.valid') : t('passport.unissued')}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 text-xs">
          <div className="bg-[#140c08]/80 p-2.5 rounded-xl border border-[#8c6d3d]/30 space-y-0.5">
            <div className="text-[#a88a54] text-[10px] font-bold">{t('passport.number')}</div>
            <div className="text-amber-200 font-mono font-black text-sm">
              {passport.issued ? passport.passportNumber : '--------'}
            </div>
          </div>

          <div className="bg-[#140c08]/80 p-2.5 rounded-xl border border-[#8c6d3d]/30 space-y-0.5">
            <div className="text-[#a88a54] text-[10px] font-bold">{t('passport.name')}</div>
            <div className="text-amber-200 font-black text-sm">{playerName || t('passport.defaultName')}</div>
          </div>

          <div className="bg-[#140c08]/80 p-2.5 rounded-xl border border-[#8c6d3d]/30 space-y-0.5">
            <div className="text-[#a88a54] text-[10px] font-bold">{t('passport.nationality')}</div>
            <div className="text-amber-200 font-bold">{t('passport.nationalityValue')}</div>
          </div>

          <div className="bg-[#140c08]/80 p-2.5 rounded-xl border border-[#8c6d3d]/30 space-y-0.5">
            <div className="text-[#a88a54] text-[10px] font-bold">{t('passport.rating')}</div>
            <div className="text-emerald-400 font-mono font-black">
              {t('passport.ratingValue', { score: passport.creditScore })}
            </div>
          </div>
        </div>

        <div className="pt-2 border-t border-[#8c6d3d]/40 flex items-center justify-between">
          <div className="text-[11px] text-[#a88a54]">
            {passport.issued
              ? t('passport.issuedAt', { date: `${passport.issueYear}.${passport.issueMonth}` })
              : t('passport.fee', { symbol: CURRENCY.symbol })}
          </div>

          {!passport.issued ? (
            <button
              onClick={onApplyPassport}
              className="bg-[#d4a359] hover:bg-[#e6b56b] text-black text-xs font-black py-2 px-4 rounded-xl border-2 border-black active:translate-y-0.5 cursor-pointer shadow-[0_2px_0_#000] flex items-center gap-1.5"
            >
              <BookOpen size={14} />
              <span>{t('passport.apply', { symbol: CURRENCY.symbol })}</span>
            </button>
          ) : (
            <div className="flex items-center gap-1.5 text-emerald-400 text-xs font-bold">
              <CheckCircle2 size={15} />
              <span>{t('passport.carried')}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
