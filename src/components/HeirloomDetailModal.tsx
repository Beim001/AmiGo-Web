import React, { useEffect, useRef } from 'react';
import {
  Amphora,
  BookOpen,
  Building2,
  Crown,
  Gem,
  Lock,
  Map as MapIcon,
  Medal,
  ScrollText,
  Shield,
  Sparkles,
  Swords,
  Watch,
  X,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { CURRENCY } from '../data/seasons';
import {
  HEIRLOOM_REPUTATION,
  HeirloomDef,
  OwnedHeirloom,
  QUALITY_STYLE,
  heirloomById,
  heirloomFutureStoryText,
  heirloomQualityLabel,
  heirloomSourceLabel,
  heirloomText,
  isSellableHeirloom,
} from '../lib/heirlooms';

/** 传家宝图标标识到 Lucide 图标组件的统一映射，供传家宝列表与详情弹窗复用 */
export const HEIRLOOM_ICONS: Record<HeirloomDef['icon'], React.ElementType> = {
  crown: Crown,
  building: Building2,
  shield: Shield,
  medal: Medal,
  watch: Watch,
  ring: Gem,
  book: BookOpen,
  sword: Swords,
  gem: Gem,
  scroll: ScrollText,
  vase: Amphora,
  map: MapIcon,
};

/** 传家宝详情弹窗属性 */
export interface HeirloomDetailModalProps {
  /** 传家宝定义 ID */
  heirloomId: string;
  /** 若玩家已拥有该件传家宝，传入持有记录以展示来源与入手时间 */
  owned?: OwnedHeirloom | null;
  /** 关闭弹窗回调 */
  onClose: () => void;
}

/** 传家宝详情弹窗：展示估价、声望加成、象征寓意、由来典故及未来时代剧情预告 */
export const HeirloomDetailModal: React.FC<HeirloomDetailModalProps> = ({ heirloomId, owned = null, onClose }) => {
  const { t } = useTranslation('family');
  const item = heirloomById(heirloomId);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!item) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        event.stopImmediatePropagation();
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [item]);

  if (!item) {
    return null;
  }

  const Icon = HEIRLOOM_ICONS[item.icon] ?? Sparkles;
  const ht = heirloomText(item.id);
  const repBonus = HEIRLOOM_REPUTATION[item.quality];
  const sellable = isSellableHeirloom(item.id);
  const futureStory = heirloomFutureStoryText(item.id);

  return (
    <div
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={ht.name}
      className="fixed inset-0 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 z-[60]"
    >
      <div
        onClick={(event) => event.stopPropagation()}
        className="bg-[#2d2f3d] border-4 border-black rounded-2xl max-w-sm w-full max-h-[85vh] flex flex-col shadow-[0_8px_0_#000] relative animate-in fade-in zoom-in-95 overflow-hidden"
      >
        <div className="p-4 pb-3 border-b-2 border-black bg-[#262836] flex items-start gap-3 shrink-0">
          <div className="w-12 h-12 rounded-xl bg-[#3b3c4d] border-2 border-black flex items-center justify-center shrink-0 shadow-[0_2px_0_#000]">
            <Icon size={26} className="text-yellow-400 drop-shadow-[0_1px_0_#000]" strokeWidth={2} />
          </div>
          <div className="flex-1 min-w-0 pr-7">
            <h3 className="text-white font-black text-base leading-snug break-words">{ht.name}</h3>
            <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
              <span className={`text-[10px] font-black px-2 py-0.5 rounded border ${QUALITY_STYLE[item.quality]}`}>
                {heirloomQualityLabel(item.quality)}
              </span>
              <span className="text-[10px] font-black px-1.5 py-0.5 rounded border bg-sky-950/80 text-sky-300 border-sky-500/50">
                {t('heirlooms.repBonus', { rep: repBonus })}
              </span>
              {!sellable && (
                <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-amber-950/70 text-amber-300 border border-amber-600/50 inline-flex items-center gap-0.5">
                  <Lock size={9} /> {t('heirlooms.ancestralTag')}
                </span>
              )}
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label={t('heirlooms.close')}
            className="absolute top-3 right-3 text-gray-400 hover:text-white bg-black/40 p-1 rounded-lg border border-black cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        <div className="p-4 space-y-3 overflow-y-auto">
          <div className="bg-[#21232e] border-2 border-black rounded-xl p-3 space-y-1.5 text-xs font-bold">
            <div className="flex justify-between gap-2 text-gray-300">
              <span>{t('heirlooms.valueLabel')}</span>
              <span className="text-amber-300 font-black font-mono">
                {item.value.toLocaleString()} {CURRENCY.symbol}
              </span>
            </div>
            <div className="flex justify-between gap-2 text-gray-300">
              <span>{t('heirlooms.meaningHeading')}</span>
              <span className="text-emerald-300 font-black text-right">{ht.meaning}</span>
            </div>
            {owned && (
              <>
                <div className="flex justify-between gap-2 text-gray-300">
                  <span>{t('heirlooms.sourceLabel')}</span>
                  <span className="text-white font-black">{heirloomSourceLabel(owned.source)}</span>
                </div>
                <div className="flex justify-between gap-2 text-gray-300">
                  <span>{t('heirlooms.obtainedLabel')}</span>
                  <span className="text-white font-black font-mono">
                    {t('heirlooms.obtainedDate', { year: owned.year, month: owned.month })}
                  </span>
                </div>
              </>
            )}
          </div>

          <div className="bg-[#21232e] border-2 border-black rounded-xl p-3 space-y-1">
            <div className="text-[11px] text-gray-400 font-black">{t('heirlooms.summaryHeading')}</div>
            <p className="text-gray-200 text-xs font-bold leading-relaxed">{ht.desc}</p>
          </div>

          <div className="bg-[#272119] border-2 border-amber-700/70 rounded-xl p-3 space-y-1.5">
            <div className="flex items-center gap-1.5 text-amber-300 font-black text-xs">
              <ScrollText size={14} />
              <span>{t('heirlooms.originHeading')}</span>
            </div>
            <p className="text-amber-100/95 text-xs font-bold leading-relaxed whitespace-pre-line">{ht.origin}</p>
          </div>

          {futureStory && (
            <div className="bg-indigo-950/75 border-2 border-indigo-500/60 rounded-xl p-3 space-y-1.5">
              <div className="flex items-center gap-1.5 text-indigo-300 font-black text-xs">
                <Sparkles size={14} />
                <span>{t('heirlooms.futureStoryHeading')}</span>
              </div>
              <p className="text-indigo-100 text-xs font-bold leading-relaxed">{futureStory}</p>
            </div>
          )}
        </div>

        <div className="p-3 pt-2 border-t-2 border-black bg-[#262836] shrink-0">
          <button
            onClick={onClose}
            className="w-full bg-yellow-400 hover:bg-yellow-300 text-black text-xs font-black py-2 rounded-xl border-2 border-black shadow-[0_3px_0_#000] active:translate-y-0.5 cursor-pointer"
          >
            {t('heirlooms.close')}
          </button>
        </div>
      </div>
    </div>
  );
};
