import React from 'react';
import { AlertCircle, CheckCircle2, ChevronLeft, FileText } from 'lucide-react';
import { useTranslation } from 'react-i18next';

/** 证券开户拦截页属性 */
export interface AccountOpeningViewProps {
  financeBackground: string | null;
  toast: string | null;
  onClose: () => void;
  onOpenAccount: () => void;
}

/** 证券交易所开户柜台：校验家族金融背景后开启交易权限 */
export const AccountOpeningView: React.FC<AccountOpeningViewProps> = ({
  financeBackground,
  toast,
  onClose,
  onOpenAccount,
}) => {
  const { t } = useTranslation('stock');

  return (
    <div className="absolute inset-0 bg-[#0d0f18] text-gray-100 flex flex-col z-50 animate-in slide-in-from-bottom-4 duration-200 overflow-hidden font-sans">
      <div className="relative w-full bg-[#141724] border-b-2 border-black px-3 py-3 flex items-center gap-3 flex-shrink-0">
        <button
          onClick={onClose}
          className="h-9 px-2.5 bg-[#23273a] hover:bg-[#2e334a] border-2 border-black rounded-xl active:translate-y-0.5 shadow-[0_2px_0_#000] cursor-pointer text-white"
        >
          <ChevronLeft size={18} strokeWidth={3} />
        </button>
        <span className="text-amber-300 text-sm font-black tracking-wider">{t('openCounter')}</span>
      </div>

      <div className="flex-1 overflow-y-auto p-5 flex flex-col items-center justify-center gap-4 text-center">
        <FileText size={48} className="text-amber-400" />
        <h2 className="text-white font-black text-lg">{t('openTitle')}</h2>
        <p className="text-gray-300 text-xs font-bold leading-relaxed max-w-xs">{t('openRule')}</p>
        {financeBackground ? (
          <>
            <div className="bg-emerald-950/80 border-2 border-emerald-500/70 text-emerald-200 text-xs font-bold px-3 py-2 rounded-xl flex items-center gap-2">
              <CheckCircle2 size={14} /> {t('eligible', { background: financeBackground })}
            </div>
            <button
              onClick={onOpenAccount}
              className="bg-gradient-to-r from-amber-400 to-amber-500 text-black font-black text-sm px-6 py-2.5 rounded-xl border-2 border-black shadow-[0_3px_0_#000] cursor-pointer active:translate-y-0.5"
            >
              {t('openNow')}
            </button>
          </>
        ) : (
          <div className="bg-red-950/70 border-2 border-red-500/60 text-red-200 text-xs font-bold px-3 py-2 rounded-xl flex items-start gap-2 max-w-xs text-left">
            <AlertCircle size={14} className="shrink-0 mt-0.5" />
            <span>{t('notEligible')}</span>
          </div>
        )}
      </div>

      {toast && (
        <div className="absolute top-14 left-1/2 -translate-x-1/2 z-50 bg-[#161928]/95 text-amber-300 border-2 border-amber-400/80 text-xs font-black px-4 py-2 rounded-xl">
          {toast}
        </div>
      )}
    </div>
  );
};
