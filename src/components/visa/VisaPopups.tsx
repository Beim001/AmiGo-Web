import React from 'react';
import { Check, Crown, Flame, Landmark, RefreshCw, ShieldCheck, Ship, Sparkles, Stamp, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { CURRENCY } from '../../data/seasons';
import { IssuedVisa, PassportData, TravelLog, VisaItem, travelLogDisplay, visaText } from '../../lib/visa';
import { HistoricalFlag } from '../HistoricalFlag';

/** 签证公文详情弹窗 */
export const VisaDetailPopup: React.FC<{
  visa: VisaItem;
  isHeld: boolean;
  isApplying: boolean;
  onClose: () => void;
  onApply: (visa: VisaItem, isExpedited: boolean) => void;
}> = ({ visa, isHeld, isApplying, onClose, onApply }) => {
  const { t } = useTranslation('visa');
  const svt = visaText(visa);

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 animate-in fade-in">
      <div className="bg-[#1e212f] border-4 border-black rounded-3xl p-5 max-w-md w-full space-y-4 shadow-[0_10px_30px_rgba(0,0,0,0.9)] relative overflow-hidden">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-gray-400 hover:text-white p-1 rounded-lg bg-[#14161f] border border-black cursor-pointer"
        >
          <X size={16} />
        </button>

        <div className="flex items-center gap-3">
          <HistoricalFlag code={visa.countryCode} width={50} height={32} />
          <div>
            <div className="flex items-center gap-2">
              <span className="text-white font-black text-base">{svt.country}</span>
              <span
                className="text-[10px] font-mono font-bold px-1.5 py-0.2 rounded border"
                style={{ backgroundColor: `${visa.color}20`, color: visa.color, borderColor: `${visa.color}50` }}
              >
                {visa.visaCode}
              </span>
            </div>
            <div className="text-sky-300 text-xs font-bold mt-0.5">{svt.visaType}</div>
          </div>
        </div>

        <p className="text-gray-200 text-xs leading-relaxed bg-[#14161f] p-3 rounded-xl border border-black/80">{svt.description}</p>

        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="bg-[#14161f] p-2.5 rounded-xl border border-black/60">
            <span className="text-gray-400 text-[10px]">{t('detail.fee')}</span>
            <div className="text-amber-300 font-mono font-black">
              {visa.cost.toLocaleString()} {CURRENCY.symbol}
            </div>
          </div>
          <div className="bg-[#14161f] p-2.5 rounded-xl border border-black/60">
            <span className="text-gray-400 text-[10px]">{t('detail.validity')}</span>
            <div className="text-sky-300 font-mono font-bold">{t('detail.months', { months: visa.durationMonths })}</div>
          </div>
          <div className="bg-[#14161f] p-2.5 rounded-xl border border-black/60">
            <span className="text-gray-400 text-[10px]">{t('detail.minAssets')}</span>
            <div className="text-emerald-400 font-mono font-bold">
              ≥ {visa.minAssets.toLocaleString()} {CURRENCY.symbol}
            </div>
          </div>
          <div className="bg-[#14161f] p-2.5 rounded-xl border border-black/60">
            <span className="text-gray-400 text-[10px]">{t('detail.expediteFee')}</span>
            <div className="text-amber-400 font-mono font-bold">
              +{visa.expediteFee} {CURRENCY.symbol}
            </div>
          </div>
        </div>

        <div className="space-y-2 text-xs bg-[#14161f] p-3 rounded-xl border border-black/80">
          <div className="text-gray-400 text-[11px] font-bold">{t('detail.perks')}</div>
          <div className="text-amber-300/90 text-[11px] space-y-1">
            {svt.benefits.map((b, i) => (
              <div key={i} className="flex items-start gap-1.5">
                <Check size={13} className="text-amber-400 flex-shrink-0 mt-0.5" />
                <span>{b}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 pt-2">
          <button
            onClick={() => onApply(visa, false)}
            disabled={isApplying || isHeld}
            className={`flex-1 py-2.5 px-4 rounded-xl font-black text-xs border-2 border-black shadow-[0_2px_0_#000] active:translate-y-0.5 cursor-pointer flex items-center justify-center gap-1.5 ${
              isHeld ? 'bg-gray-700 text-gray-400 cursor-not-allowed border-gray-600' : 'bg-sky-500 hover:bg-sky-400 text-black'
            }`}
          >
            <Stamp size={14} />
            <span>{isHeld ? t('detail.held') : t('detail.applyNormal', { cost: visa.cost, symbol: CURRENCY.symbol })}</span>
          </button>

          {!isHeld && (
            <button
              onClick={() => onApply(visa, true)}
              disabled={isApplying}
              className="bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border-2 border-amber-500/60 py-2.5 px-3 rounded-xl font-bold text-xs active:translate-y-0.5 cursor-pointer flex items-center gap-1 shadow-[0_2px_0_#000]"
            >
              <Flame size={14} className="text-amber-400" />
              <span>{t('detail.expedite', { fee: visa.expediteFee, symbol: CURRENCY.symbol })}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

/** 签证领事审核三阶段进度遮罩 */
export const VisaReviewOverlay: React.FC<{
  visa: VisaItem;
  isExpedited: boolean;
  step: number;
}> = ({ visa, isExpedited, step }) => {
  const { t } = useTranslation('visa');
  const avt = visaText(visa);

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in">
      <div className="bg-[#1b1e2c] border-4 border-black rounded-3xl p-6 max-w-sm w-full space-y-5 shadow-[0_12px_40px_rgba(0,0,0,0.9)] text-center relative overflow-hidden">
        <div className="flex flex-col items-center justify-center gap-2">
          <div className="relative">
            <HistoricalFlag code={visa.countryCode} width={56} height={36} className="shadow-md rounded border border-black" />
            {isExpedited && (
              <span className="absolute -top-2 -right-2 bg-amber-500 text-black text-[9px] font-black px-1.5 py-0.5 rounded-full border border-black flex items-center gap-0.5 animate-pulse">
                <Flame size={10} /> {t('expedited')}
              </span>
            )}
          </div>
          <div className="mt-1">
            <div className="text-amber-400 text-[11px] font-mono font-bold tracking-widest uppercase">
              {t('review.office', { country: avt.country })}
            </div>
            <h3 className="text-white text-base font-black mt-0.5">{t('review.checking', { type: avt.visaType })}</h3>
          </div>
        </div>

        <div className="bg-[#12141f] border-2 border-black rounded-2xl p-5 relative overflow-hidden flex flex-col items-center justify-center min-h-[140px]">
          <div className="absolute inset-0 bg-gradient-to-b from-sky-500/5 via-transparent to-transparent animate-pulse pointer-events-none" />

          {step === 1 && (
            <div className="space-y-3 flex flex-col items-center animate-in fade-in">
              <div className="w-12 h-12 rounded-2xl bg-sky-500/10 border-2 border-sky-400/40 flex items-center justify-center text-sky-400 animate-spin">
                <RefreshCw size={24} />
              </div>
              <div className="text-sky-200 text-xs font-bold">{t('review.step1')}</div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-3 flex flex-col items-center animate-in fade-in">
              <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border-2 border-amber-400/40 flex items-center justify-center text-amber-400">
                <ShieldCheck size={26} className="animate-pulse" />
              </div>
              <div className="text-amber-200 text-xs font-bold">
                {t('review.step2', { amount: visa.minAssets.toLocaleString(), symbol: CURRENCY.symbol })}
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-2 flex flex-col items-center animate-in zoom-in-75 duration-200">
              <div className="w-16 h-16 rounded-full bg-red-950/80 border-4 border-red-500 flex items-center justify-center text-red-400 shadow-[0_0_20px_rgba(239,68,68,0.5)] rotate-[-12deg] transform scale-110 transition-transform">
                <div className="text-center font-black leading-tight text-[10px] text-red-200 uppercase tracking-tighter">
                  <div>APPROVED</div>
                  <Stamp size={18} className="mx-auto my-0.5 text-red-400" />
                  <div>{t('review.approved')}</div>
                </div>
              </div>
              <div className="text-emerald-300 text-xs font-black pt-1">{t('review.step3')}</div>
            </div>
          )}
        </div>

        <div className="space-y-1.5 text-left text-[11px]">
          <div className="flex items-center justify-between text-gray-400 font-bold">
            <span>{t('review.progress')}</span>
            <span className="font-mono text-sky-400">{step === 1 ? '35%' : step === 2 ? '70%' : '100%'}</span>
          </div>
          <div className="w-full bg-[#12141f] h-2 rounded-full overflow-hidden border border-black/80">
            <div
              className="bg-gradient-to-r from-sky-400 via-amber-400 to-emerald-400 h-full transition-all duration-500"
              style={{ width: `${step === 1 ? 35 : step === 2 ? 70 : 100}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

/** 签证获批公证书弹窗 */
export const VisaCertificatePopup: React.FC<{
  visa: VisaItem;
  issuedVisa: IssuedVisa;
  passport: PassportData;
  gameYear: number;
  onClose: () => void;
  onGoTravel: () => void;
}> = ({ visa, issuedVisa, passport, gameYear, onClose, onGoTravel }) => {
  const { t } = useTranslation('visa');
  const cvt = visaText(visa);

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in zoom-in-95">
      <div className="bg-[#181a27] border-4 border-amber-600/80 rounded-3xl max-w-lg w-full p-5 sm:p-6 shadow-[0_0_50px_rgba(217,119,6,0.3)] relative overflow-hidden space-y-4">
        <div className="absolute top-0 left-0 right-0 h-2 bg-gradient-to-r from-amber-600 via-yellow-400 to-amber-600" />
        <div className="absolute right-4 bottom-12 opacity-5 pointer-events-none text-amber-300">
          <Landmark size={180} />
        </div>

        <div className="text-center space-y-1 border-b border-amber-500/30 pb-3">
          <div className="inline-flex items-center gap-2 bg-amber-500/10 border border-amber-500/40 text-amber-300 px-3 py-1 rounded-full text-[11px] font-bold">
            <Crown size={14} className="text-amber-400" />
            <span>{t('cert.title')}</span>
          </div>
          <h2 className="text-white text-lg sm:text-xl font-black tracking-wide pt-1">{t('cert.subtitle', { country: cvt.country })}</h2>
          <p className="text-gray-400 text-[10px] font-mono">OFFICIAL CONSULAR VISA CERTIFICATE — ISSUED IN {gameYear}</p>
        </div>

        <div className="bg-[#11131d] border-2 border-black rounded-2xl p-4 space-y-3 relative">
          <div className="absolute right-3 bottom-3 w-24 h-24 rounded-full border-4 border-red-500/80 bg-red-950/40 flex flex-col items-center justify-center text-red-400 rotate-[-15deg] shadow-lg pointer-events-none select-none backdrop-blur-xs">
            <div className="text-[9px] font-black uppercase tracking-tighter text-red-300">CONSULATE</div>
            <Stamp size={20} className="my-0.5 text-red-400" />
            <div className="text-[9px] font-black text-red-200">{t('cert.stamp')}</div>
            <div className="text-[7px] font-mono text-red-400 opacity-80">{visa.countryCode}-1870</div>
          </div>

          <div className="flex items-center justify-between border-b border-black/60 pb-2.5">
            <div className="flex items-center gap-3">
              <HistoricalFlag code={visa.countryCode} width={42} height={26} className="shadow-md rounded border border-black" />
              <div>
                <div className="text-white font-black text-sm">{cvt.country}</div>
                <div className="text-sky-300 font-bold text-xs">{cvt.visaType}</div>
              </div>
            </div>
            <div className="text-right">
              <span className="text-amber-300 bg-amber-950/60 border border-amber-500/50 font-mono font-black text-xs px-2 py-0.5 rounded">
                {visa.visaCode}
              </span>
              <div className="text-gray-400 text-[10px] font-mono mt-0.5">{t('cert.category', { category: cvt.categoryLabel })}</div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="bg-[#181a26] p-2 rounded-xl border border-black/50">
              <span className="text-gray-400 text-[10px] block font-bold">{t('cert.holder')}</span>
              <span className="text-white font-black">{passport.holderName}</span>
            </div>
            <div className="bg-[#181a26] p-2 rounded-xl border border-black/50">
              <span className="text-gray-400 text-[10px] block font-bold">{t('cert.passport')}</span>
              <span className="text-sky-300 font-mono font-bold">{passport.passportNumber}</span>
            </div>
            <div className="bg-[#181a26] p-2 rounded-xl border border-black/50">
              <span className="text-gray-400 text-[10px] block font-bold">{t('cert.validity')}</span>
              <span className="text-emerald-300 font-mono font-bold">
                {t('cert.validityValue', {
                  months: visa.durationMonths,
                  date: `${issuedVisa.expireYear}.${issuedVisa.expireMonth < 10 ? '0' + issuedVisa.expireMonth : issuedVisa.expireMonth}`,
                })}
              </span>
            </div>
            <div className="bg-[#181a26] p-2 rounded-xl border border-black/50">
              <span className="text-gray-400 text-[10px] block font-bold">{t('cert.entries')}</span>
              <span className="text-amber-300 font-bold">{t('cert.entriesValue', { count: issuedVisa.entriesRemaining })}</span>
            </div>
          </div>

          <div className="bg-[#181a26] p-2.5 rounded-xl border border-black/50 space-y-1">
            <div className="text-amber-400 text-[11px] font-bold flex items-center gap-1">
              <Sparkles size={12} />
              <span>{t('cert.perks')}</span>
            </div>
            <div className="space-y-0.5 text-[11px] text-gray-200">
              {cvt.benefits.slice(0, 3).map((b, i) => (
                <div key={i} className="flex items-start gap-1.5">
                  <Check size={12} className="text-emerald-400 flex-shrink-0 mt-0.5" />
                  <span>{b}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-center gap-2 pt-1">
          <button
            onClick={onClose}
            className="w-full sm:flex-1 bg-[#25283a] hover:bg-[#31354d] text-gray-200 font-bold py-2.5 rounded-xl border border-black text-xs cursor-pointer active:translate-y-0.5 transition-colors shadow-[0_2px_0_#000]"
          >
            {t('cert.collect')}
          </button>
          <button
            onClick={onGoTravel}
            className="w-full sm:flex-1 bg-sky-500 hover:bg-sky-400 text-black font-black py-2.5 rounded-xl border-2 border-black text-xs cursor-pointer active:translate-y-0.5 transition-all shadow-[0_2px_0_#000] flex items-center justify-center gap-1.5"
          >
            <Ship size={15} />
            <span>{t('cert.travel')}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

/** 海外出境游历归来结算弹窗 */
export const TravelResultPopup: React.FC<{
  log: TravelLog;
  onClose: () => void;
}> = ({ log, onClose }) => {
  const { t } = useTranslation('visa');
  const tl = travelLogDisplay(log);

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 animate-in fade-in">
      <div className="bg-[#1e212f] border-4 border-black rounded-3xl p-5 max-w-sm w-full space-y-4 shadow-[0_10px_30px_rgba(0,0,0,0.9)] text-center relative overflow-hidden">
        <div className="flex items-center justify-center">
          <HistoricalFlag code={log.countryCode} width={64} height={40} />
        </div>

        <div>
          <div className="text-amber-400 font-bold text-xs">{t('trip.title')}</div>
          <h2 className="text-white text-base font-black mt-0.5">{tl.destination}</h2>
        </div>

        <p className="text-gray-200 text-xs leading-relaxed bg-[#14161f] p-3 rounded-2xl border border-black/80 text-left">
          {tl.story}
        </p>

        <div className="bg-emerald-950/40 border border-emerald-500/50 p-2.5 rounded-xl text-emerald-300 text-xs font-bold flex items-center justify-center gap-1.5">
          <Sparkles size={14} className="text-emerald-400 flex-shrink-0" />
          <span>{tl.rewardText}</span>
        </div>

        <button
          onClick={onClose}
          className="w-full bg-sky-500 hover:bg-sky-400 text-black font-black py-2.5 rounded-xl border-2 border-black shadow-[0_2px_0_#000] active:translate-y-0.5 cursor-pointer text-xs"
        >
          {t('trip.collect')}
        </button>
      </div>
    </div>
  );
};
