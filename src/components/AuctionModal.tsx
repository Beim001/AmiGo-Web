import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, Gavel, Ticket, Mail, Lock, Tag, ScrollText } from 'lucide-react';
import { HeirloomDetailModal } from './HeirloomDetailModal';
import {
  Auction,
  CONSIGN_COMMISSION,
  CONSIGN_MAX_RATIO,
  CONSIGN_MIN_RATIO,
  HEIRLOOM_REPUTATION,
  INVITE_REPUTATION,
  OwnedHeirloom,
  QUALITY_STYLE,
  TICKET_PRICE,
  auctionLotItem,
  curioText,
  heirloomById,
  heirloomQualityLabel,
  heirloomSourceLabel,
  heirloomText,
  isSellableHeirloom,
  minNextBid,
  normalizeLot,
} from '../lib/heirlooms';
import { CURRENCY } from '../data/seasons';
import { useTranslation } from 'react-i18next';

export interface AuctionModalProps {
  auction: Auction;
  coins: number;
  ownedHeirlooms?: OwnedHeirloom[];
  onClose: () => void;
  onBuyTicket: () => string;
  /** 加价、一口价或放弃，返回提示文字 */
  onAction: (lotIndex: number, action: { type: 'raise'; amount: number } | { type: 'buyout' } | { type: 'pass' }) => string;
  /** 委托拍卖出售已拥有的传家宝，返回提示文字 */
  onConsign?: (heirloomId: string) => string;
}

/** 北城拍卖会：受邀或购票入场，支持加价竞拍、古玩拍品与委托拍卖传家宝 */
export const AuctionModal: React.FC<AuctionModalProps> = ({
  auction,
  coins,
  ownedHeirlooms = [],
  onClose,
  onBuyTicket,
  onAction,
  onConsign,
}) => {
  const { t } = useTranslation('auction');
  const [bids, setBids] = useState<Record<number, string>>({});
  const [activeTab, setActiveTab] = useState<'buy' | 'consign'>('buy');
  const [confirmConsignId, setConfirmConsignId] = useState<string | null>(null);
  const [detailTarget, setDetailTarget] = useState<{ id: string; owned?: OwnedHeirloom | null } | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const show = (msg: string) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast(msg);
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 2800);
  };

  return (
    <div className="absolute inset-0 bg-[#1a1410] flex flex-col z-50 animate-in slide-in-from-bottom-4 duration-200 overflow-hidden">
      {toast && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-50 bg-black/90 text-yellow-300 border-2 border-yellow-500 text-xs font-black px-4 py-2 rounded-xl text-center max-w-[85%]">
          {toast}
        </div>
      )}
      <div className="bg-[#5a3d1e] border-b-4 border-black px-4 py-3 flex items-center gap-3 shrink-0">
        <button onClick={onClose} className="p-1.5 bg-black/20 border-2 border-black rounded-xl active:scale-95 cursor-pointer">
          <ChevronLeft size={22} className="text-white" strokeWidth={3} />
        </button>
        <div className="flex items-center gap-2 text-amber-100">
          <Gavel size={20} />
          <span className="font-black text-xl tracking-widest">{t('title')}</span>
        </div>
        <span className="ml-auto text-[11px] text-amber-200 font-black">
          {auction.year}.{auction.month < 10 ? `0${auction.month}` : auction.month}
        </span>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        <div className="bg-[#2b2118] border-2 border-black rounded-2xl p-3 text-xs font-bold text-amber-100/90 space-y-1">
          <p>{t('rules')}</p>
          <p className="text-amber-300/80">{t('cash', { coins: coins.toLocaleString(), symbol: CURRENCY.symbol })}</p>
        </div>

        {!auction.admitted ? (
          <div className="bg-[#2b2118] border-2 border-amber-700 rounded-2xl p-4 text-center space-y-3">
            <Ticket size={36} className="mx-auto text-amber-400" />
            <p className="text-amber-100 text-sm font-black">{t('noInvite')}</p>
            <p className="text-amber-200/70 text-[11px] font-bold">{t('inviteRule', { reputation: INVITE_REPUTATION })}</p>
            <button
              onClick={() => show(onBuyTicket())}
              className="bg-amber-400 hover:bg-amber-300 text-black text-xs font-black px-5 py-2 rounded-xl border-2 border-black shadow-[0_3px_0_#000] cursor-pointer"
            >
              {t('buyTicket', { price: TICKET_PRICE.toLocaleString(), symbol: CURRENCY.symbol })}
            </button>
          </div>
        ) : (
          <>
            {auction.invited && (
              <div className="bg-amber-900/40 border border-amber-600 rounded-xl px-3 py-2 text-[11px] font-black text-amber-200 flex items-center gap-1.5">
                <Mail size={13} /> {t('invited')}
              </div>
            )}

            {onConsign && (
              <div className="grid grid-cols-2 bg-[#231a12] p-1 rounded-xl border-2 border-black gap-1 shadow-[0_2px_0_#000]">
                <button
                  onClick={() => {
                    setActiveTab('buy');
                    setConfirmConsignId(null);
                  }}
                  className={`py-1.5 px-2 text-xs font-black rounded-lg border transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                    activeTab === 'buy'
                      ? 'bg-amber-400 text-black border-black shadow-[0_1px_0_#000]'
                      : 'text-amber-200/70 border-transparent hover:text-white'
                  }`}
                >
                  <Gavel size={13} /> {t('tabs.buy')}
                </button>
                <button
                  onClick={() => setActiveTab('consign')}
                  className={`py-1.5 px-2 text-xs font-black rounded-lg border transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                    activeTab === 'consign'
                      ? 'bg-amber-400 text-black border-black shadow-[0_1px_0_#000]'
                      : 'text-amber-200/70 border-transparent hover:text-white'
                  }`}
                >
                  <Tag size={13} /> {t('tabs.consign', { count: ownedHeirlooms.length })}
                </button>
              </div>
            )}

            {activeTab === 'buy' ? (
              auction.lots.map((raw, i) => {
                const itemInfo = auctionLotItem(raw);
                if (!itemInfo) {
                  return null;
                }
                const display = itemInfo.isCurio ? curioText(itemInfo.id) : heirloomText(itemInfo.id);
                const lot = normalizeLot(raw);
                const min = minNextBid(lot);
                const repBonus = !itemInfo.isCurio && itemInfo.quality ? HEIRLOOM_REPUTATION[itemInfo.quality] : 0;
                return (
                  <div key={`${lot.heirloomId}_${i}`} className="bg-[#2b2118] border-2 border-black rounded-2xl p-3 shadow-[0_3px_0_#000] space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-white font-black text-sm">{display.name}</span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {itemInfo.isCurio ? (
                          <span className="text-[10px] font-black px-2 py-0.5 rounded border bg-stone-800/90 text-amber-200 border-amber-500/60">
                            {t('curioBadge')}
                          </span>
                        ) : (
                          <>
                            {repBonus > 0 && (
                              <span className="text-[10px] font-black px-1.5 py-0.5 rounded border bg-sky-950/80 text-sky-300 border-sky-500/50">
                                {t('repBonus', { rep: repBonus })}
                              </span>
                            )}
                            {itemInfo.quality && (
                              <span className={`text-[10px] font-black px-2 py-0.5 rounded border ${QUALITY_STYLE[itemInfo.quality]}`}>
                                {heirloomQualityLabel(itemInfo.quality)}
                              </span>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                    <p className="text-amber-100/80 text-[11px] font-bold leading-relaxed">{display.desc}</p>
                    {!itemInfo.isCurio && (
                      <div>
                        <button
                          type="button"
                          onClick={() => setDetailTarget({ id: itemInfo.id, owned: null })}
                          className="text-[10px] font-black text-amber-300 hover:text-amber-200 bg-amber-950/60 border border-amber-700/70 px-2 py-0.5 rounded-md inline-flex items-center gap-1 cursor-pointer"
                        >
                          <ScrollText size={11} /> {t('viewOrigin')}
                        </button>
                      </div>
                    )}
                    {itemInfo.isCurio && (
                      <div className="text-[10px] text-amber-200/70 font-bold">{t('curioNote')}</div>
                    )}
                    <div className="text-[11px] font-bold text-amber-300">
                      {t('lotPrices', {
                        value: itemInfo.value.toLocaleString(),
                        start: lot.startPrice.toLocaleString(),
                        buyout: lot.buyout.toLocaleString(),
                        symbol: CURRENCY.symbol,
                      })}
                    </div>
                    {lot.status === 'open' && (
                      <div className="text-[11px] font-black text-white">
                        {t('currentPrice', { price: lot.currentPrice.toLocaleString(), symbol: CURRENCY.symbol })}{' '}
                        {lot.leader === null ? t('noBid') : lot.leader === 'player' ? t('youLead') : <span className="text-rose-300">{t('othersLead')}</span>}
                      </div>
                    )}
                    {lot.status === 'open' ? (
                      <div className="space-y-1.5">
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            onClick={() => show(onAction(i, { type: 'raise', amount: min }))}
                            className="bg-amber-400 hover:bg-amber-300 text-black text-[11px] sm:text-xs font-black py-1.5 px-2 leading-tight rounded-lg border-2 border-black cursor-pointer"
                          >
                            {t(lot.leader === null ? 'openBid' : 'raise', { amount: min.toLocaleString(), symbol: CURRENCY.symbol })}
                          </button>
                          <button
                            onClick={() => show(onAction(i, { type: 'buyout' }))}
                            className="bg-emerald-400 hover:bg-emerald-300 text-black text-[11px] sm:text-xs font-black py-1.5 px-2 leading-tight rounded-lg border-2 border-black cursor-pointer"
                          >
                            {t('buyout', { amount: lot.buyout.toLocaleString(), symbol: CURRENCY.symbol })}
                          </button>
                        </div>
                        <div className="flex gap-1.5">
                          <input
                            value={bids[i] ?? ''}
                            onChange={(e) => setBids((b) => ({ ...b, [i]: e.target.value }))}
                            inputMode="numeric"
                            placeholder={t('customBid', { min: min.toLocaleString() })}
                            className="flex-1 min-w-0 bg-[#1a1410] text-white text-xs font-mono px-2 py-1.5 rounded-lg border border-black focus:outline-none focus:border-amber-400"
                          />
                          <button
                            onClick={() => show(onAction(i, { type: 'raise', amount: Number((bids[i] ?? '').replace(/[,\s_]/g, '')) }))}
                            className="bg-amber-200 hover:bg-amber-100 text-black text-xs font-black px-3 rounded-lg border-2 border-black cursor-pointer shrink-0"
                          >
                            {t('bid')}
                          </button>
                          <button
                            onClick={() => show(onAction(i, { type: 'pass' }))}
                            className="bg-gray-600 hover:bg-gray-500 text-white text-xs font-black px-3 rounded-lg border-2 border-black cursor-pointer shrink-0"
                          >
                            {t('pass')}
                          </button>
                        </div>
                      </div>
                    ) : lot.status === 'won' ? (
                      <div className="text-emerald-300 text-xs font-black">
                        {t(itemInfo.isCurio ? 'wonCurio' : 'won', { paid: lot.paid?.toLocaleString(), symbol: CURRENCY.symbol })}
                      </div>
                    ) : (
                      <div className="text-gray-400 text-xs font-black">
                        {t('lost', { price: lot.currentPrice.toLocaleString(), symbol: CURRENCY.symbol })}
                      </div>
                    )}
                  </div>
                );
              })
            ) : (
              <div className="space-y-2.5">
                <div className="bg-[#231a12] border border-amber-700/60 rounded-xl p-3 text-[11px] font-bold text-amber-200/90 leading-relaxed">
                  {t('consign.rules', {
                    minPct: Math.round(CONSIGN_MIN_RATIO * 100),
                    maxPct: Math.round(CONSIGN_MAX_RATIO * 100),
                    feePct: Math.round(CONSIGN_COMMISSION * 100),
                  })}
                </div>
                {ownedHeirlooms.length === 0 ? (
                  <div className="bg-[#2b2118] border-2 border-black rounded-2xl p-6 text-center text-xs font-bold text-amber-200/60">
                    {t('consign.empty')}
                  </div>
                ) : (
                  ownedHeirlooms.map((owned) => {
                    const def = heirloomById(owned.id);
                    if (!def) {
                      return null;
                    }
                    const ht = heirloomText(def.id);
                    const sellable = isSellableHeirloom(def.id);
                    const repBonus = HEIRLOOM_REPUTATION[def.quality];
                    const repLoss = owned.repGranted ? repBonus : 0;
                    const minNet = Math.round(Math.round(def.value * CONSIGN_MIN_RATIO) * (1 - CONSIGN_COMMISSION));
                    const maxNet = Math.round(Math.round(def.value * CONSIGN_MAX_RATIO) * (1 - CONSIGN_COMMISSION));
                    const isConfirming = confirmConsignId === def.id;

                    return (
                      <div key={def.id} className="bg-[#2b2118] border-2 border-black rounded-2xl p-3 shadow-[0_3px_0_#000] space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-white font-black text-sm">{ht.name}</span>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="text-[10px] font-black px-1.5 py-0.5 rounded border bg-sky-950/80 text-sky-300 border-sky-500/50">
                              {t('repBonus', { rep: repBonus })}
                            </span>
                            <span className={`text-[10px] font-black px-2 py-0.5 rounded border ${QUALITY_STYLE[def.quality]}`}>
                              {heirloomQualityLabel(def.quality)}
                            </span>
                          </div>
                        </div>
                        <p className="text-amber-100/80 text-[11px] font-bold leading-relaxed">{ht.desc}</p>
                        <div>
                          <button
                            type="button"
                            onClick={() => setDetailTarget({ id: def.id, owned })}
                            className="text-[10px] font-black text-amber-300 hover:text-amber-200 bg-amber-950/60 border border-amber-700/70 px-2 py-0.5 rounded-md inline-flex items-center gap-1 cursor-pointer"
                          >
                            <ScrollText size={11} /> {t('viewOrigin')}
                          </button>
                        </div>
                        <div className="text-[11px] font-bold text-amber-300">
                          {t('consign.estimate', {
                            value: def.value.toLocaleString(),
                            minNet: minNet.toLocaleString(),
                            maxNet: maxNet.toLocaleString(),
                            symbol: CURRENCY.symbol,
                          })}
                        </div>
                        <div className="flex items-center justify-between gap-2 pt-1">
                          <span className="text-[10px] text-amber-200/70 font-bold">
                            {t('consign.sourceMeta', { source: heirloomSourceLabel(owned.source), year: owned.year })}
                          </span>
                          {sellable ? (
                            <div className="flex items-center gap-1.5 shrink-0">
                              {isConfirming && (
                                <button
                                  onClick={() => setConfirmConsignId(null)}
                                  className="bg-gray-600 hover:bg-gray-500 text-white text-[11px] font-black px-2.5 py-1.5 rounded-lg border-2 border-black cursor-pointer"
                                >
                                  {t('consign.cancel')}
                                </button>
                              )}
                              <button
                                onClick={() => {
                                  if (!isConfirming) {
                                    setConfirmConsignId(def.id);
                                    return;
                                  }
                                  setConfirmConsignId(null);
                                  if (onConsign) {
                                    show(onConsign(def.id));
                                  }
                                }}
                                className={`${
                                  isConfirming ? 'bg-rose-500 hover:bg-rose-400 text-white' : 'bg-amber-400 hover:bg-amber-300 text-black'
                                } text-[11px] font-black px-3 py-1.5 rounded-lg border-2 border-black cursor-pointer`}
                              >
                                {isConfirming
                                  ? repLoss > 0
                                    ? t('consign.confirmButton', { rep: repLoss })
                                    : t('consign.confirmButtonNoRep')
                                  : t('consign.sellButton')}
                              </button>
                            </div>
                          ) : (
                            <span className="text-[10px] font-black text-amber-300/80 bg-amber-950/70 border border-amber-600/60 px-2 py-1 rounded-lg flex items-center gap-1 shrink-0">
                              <Lock size={11} /> {t('consign.ancestralLocked')}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </>
        )}
      </div>

      {detailTarget && (
        <HeirloomDetailModal
          heirloomId={detailTarget.id}
          owned={detailTarget.owned ?? null}
          onClose={() => setDetailTarget(null)}
        />
      )}
    </div>
  );
};
