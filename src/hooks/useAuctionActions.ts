import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import type { Game } from './useGameState';
import { addCurio, addHeirloom, getHeirlooms, removeHeirloom } from '../lib/family';
import {
  TICKET_PRICE,
  auctionLotItem,
  buyoutLot,
  consignHeirloom,
  curioText,
  heirloomReputationOf,
  heirloomText,
  normalizeLot,
  passLot,
  raiseBid,
} from '../lib/heirlooms';
import { clampReputation } from '../lib/reputation';
import { unlockAchievement } from '../lib/achievements';
import { addLifeLog } from '../lib/lifeLog';
import { CURRENCY } from '../data/seasons';

export type AuctionLotAction = { type: 'raise'; amount: number } | { type: 'buyout' } | { type: 'pass' };

/**
 * 拍卖会入场买票、拍品竞拍与传家宝委托拍卖处理。
 */
export const useAuctionActions = (game: Game) => {
  const { t } = useTranslation('app');
  const { auction, coins, gameYear, gameMonth, family } = game.state;
  const { setCoins, setAuction, setFamily, setReputation } = game.setters;
  const consigningIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const ownedIds = new Set(getHeirlooms(family).map((item) => item.id));
    for (const id of Array.from(consigningIdsRef.current)) {
      if (!ownedIds.has(id)) {
        consigningIdsRef.current.delete(id);
      }
    }
  }, [family]);

  const buyTicket = (): string => {
    if (!auction) {
      return t('auction.lotMissing');
    }
    if (auction.admitted) {
      return t('auction.alreadyAdmitted');
    }
    if (coins < TICKET_PRICE) {
      return t('auction.ticketNoMoney', { price: TICKET_PRICE.toLocaleString(), symbol: CURRENCY.symbol });
    }
    setCoins((c) => c - TICKET_PRICE);
    setAuction({ ...auction, admitted: true });
    return t('auction.ticketBought', { price: TICKET_PRICE.toLocaleString(), symbol: CURRENCY.symbol });
  };

  const handleLotAction = (lotIndex: number, action: AuctionLotAction): string => {
    if (!auction) {
      return t('auction.lotMissing');
    }
    const lot = auction.lots[lotIndex];
    if (!lot) {
      return t('auction.lotMissing');
    }
    const itemInfo = auctionLotItem(lot);
    if (!itemInfo) {
      return t('auction.lotMissing');
    }
    const localizedName = itemInfo.isCurio ? curioText(itemInfo.id).name : heirloomText(itemInfo.id).name;
    const updateLot = (nextLot: typeof lot) => {
      setAuction({ ...auction, lots: auction.lots.map((item, idx) => (idx === lotIndex ? nextLot : item)) });
    };

    if (action.type === 'pass') {
      updateLot(passLot(lot));
      return t('auction.passed', { name: localizedName });
    }

    if (!itemInfo.isCurio && getHeirlooms(family).some((item) => item.id === lot.heirloomId)) {
      return t('auction.alreadyOwned', { name: localizedName });
    }

    const want = action.type === 'buyout' ? normalizeLot(lot).buyout : action.amount;
    if (!Number.isFinite(want) || want <= 0) {
      return t('auction.bidRequired');
    }
    if (want > coins) {
      return t('auction.bidNoMoney', { want: want.toLocaleString(), coins: coins.toLocaleString(), symbol: CURRENCY.symbol });
    }
    const result = action.type === 'buyout' ? buyoutLot(lot) : raiseBid(lot, want);
    if (result.outcome === 'error') {
      return result.error ?? t('auction.bidInvalid');
    }
    updateLot(result.lot);
    if (result.outcome === 'outbid') {
      return t('auction.outbid', { price: (result.lot.currentPrice ?? 0).toLocaleString(), symbol: CURRENCY.symbol });
    }
    const paid = result.lot.paid ?? want;
    setCoins((c) => c - paid);

    if (itemInfo?.isCurio) {
      setFamily((prev) =>
        addCurio(prev, {
          uid: `curio_${gameYear}_${gameMonth}_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
          id: itemInfo.id,
          year: gameYear,
          month: gameMonth,
          paid,
          value: itemInfo.value,
        }),
      );
      addLifeLog(
        '财富',
        `拍得古玩：${itemInfo.rawName}`,
        `在北城拍卖会以 ${paid.toLocaleString()} ${CURRENCY.symbol} ${action.type === 'buyout' ? '一口价买下' : '落槌拍得'}，已计入家族资产。`,
        undefined,
        {
          key: action.type === 'buyout' ? 'auctionCurioBuyout' : 'auctionCurioWon',
          params: {
            curioId: itemInfo.id,
            name: itemInfo.rawName,
            paid: paid.toLocaleString(),
            symbol: CURRENCY.symbol,
          },
        },
      );
      return t(action.type === 'buyout' ? 'auction.wonCurioBuyout' : 'auction.wonCurioHammer', {
        paid: paid.toLocaleString(),
        symbol: CURRENCY.symbol,
        name: localizedName,
      });
    }

    const repGain = heirloomReputationOf(lot.heirloomId);
    setFamily((prev) =>
      addHeirloom(prev, {
        id: lot.heirloomId,
        source: '拍卖会',
        year: gameYear,
        month: gameMonth,
        keeper: '当家人',
        repGranted: true,
      }),
    );
    if (repGain > 0) {
      setReputation((r) => clampReputation(r + repGain));
    }
    unlockAchievement('auction_win');
    addLifeLog(
      '财富',
      `拍得传家宝：${itemInfo?.rawName ?? ''}`,
      `在北城拍卖会以 ${paid.toLocaleString()} ${CURRENCY.symbol} ${action.type === 'buyout' ? '一口价买下' : '落槌拍得'}。`,
      undefined,
      {
        key: action.type === 'buyout' ? 'auctionBuyout' : 'auctionWon',
        params: {
          heirloomId: lot.heirloomId,
          name: itemInfo?.rawName ?? '',
          paid: paid.toLocaleString(),
          symbol: CURRENCY.symbol,
        },
      },
    );
    return t(action.type === 'buyout' ? 'auction.wonBuyout' : 'auction.wonHammer', {
      paid: paid.toLocaleString(),
      symbol: CURRENCY.symbol,
      name: localizedName,
      rep: repGain,
    });
  };

  /** 在拍卖会上委托出售已拥有的非祖传传家宝 */
  const consignOwnedHeirloom = (heirloomId: string, rng: () => number = Math.random): string => {
    if (!auction || !auction.admitted) {
      return t('auction.consignNeedAdmitted');
    }
    if (consigningIdsRef.current.has(heirloomId)) {
      return t('auction.consignNotOwned');
    }
    const ownedEntry = getHeirlooms(family).find((item) => item.id === heirloomId);
    if (!ownedEntry) {
      return t('auction.consignNotOwned');
    }
    const res = consignHeirloom(heirloomId, rng);
    if (!res.ok) {
      return res.reason === 'ancestral' ? t('auction.consignAncestral') : t('auction.consignNotOwned');
    }

    consigningIdsRef.current.add(heirloomId);
    const repDeducted = ownedEntry.repGranted ? res.reputationLoss : 0;
    const localizedName = heirloomText(res.heirloom.id).name;
    setCoins((c) => c + res.netProceeds);
    setFamily((prev) => removeHeirloom(prev, heirloomId));
    if (repDeducted > 0) {
      setReputation((r) => clampReputation(r - repDeducted));
    }
    addLifeLog(
      '财富',
      `委托拍卖传家宝：${res.heirloom.name}`,
      `在北城拍卖会以 ${res.hammerPrice.toLocaleString()} ${CURRENCY.symbol} 成交，扣除佣金 ${res.commission.toLocaleString()} ${CURRENCY.symbol} 后实得 ${res.netProceeds.toLocaleString()} ${CURRENCY.symbol}，声望 -${repDeducted}。`,
      undefined,
      {
        key: 'heirloomConsigned',
        params: {
          heirloomId: res.heirloom.id,
          name: res.heirloom.name,
          hammer: res.hammerPrice.toLocaleString(),
          commission: res.commission.toLocaleString(),
          net: res.netProceeds.toLocaleString(),
          rep: repDeducted,
          symbol: CURRENCY.symbol,
        },
      },
    );
    return t(repDeducted > 0 ? 'auction.consignSold' : 'auction.consignSoldNoRep', {
      name: localizedName,
      hammer: res.hammerPrice.toLocaleString(),
      commission: res.commission.toLocaleString(),
      net: res.netProceeds.toLocaleString(),
      rep: repDeducted,
      symbol: CURRENCY.symbol,
    });
  };

  return { buyTicket, handleLotAction, consignOwnedHeirloom };
};
