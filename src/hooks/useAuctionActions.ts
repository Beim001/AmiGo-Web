import { useTranslation } from 'react-i18next';
import type { Game } from './useGameState';
import { addHeirloom } from '../lib/family';
import { TICKET_PRICE, buyoutLot, heirloomById, heirloomText, normalizeLot, passLot, raiseBid } from '../lib/heirlooms';
import { addLifeLog } from '../lib/lifeLog';
import { CURRENCY } from '../data/seasons';

export type AuctionLotAction = { type: 'raise'; amount: number } | { type: 'buyout' } | { type: 'pass' };

/**
 * 拍卖会入场买票与拍品出价、一口价买断、流拍处理。
 */
export const useAuctionActions = (game: Game) => {
  const { t } = useTranslation('app');
  const { auction, coins, gameYear, gameMonth } = game.state;
  const { setCoins, setAuction, setFamily } = game.setters;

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
    const heirloom = heirloomById(lot.heirloomId);
    const localizedName = heirloom ? heirloomText(heirloom.id).name : t('auction.lotFallbackName');
    const updateLot = (nextLot: typeof lot) => {
      setAuction({ ...auction, lots: auction.lots.map((item, idx) => (idx === lotIndex ? nextLot : item)) });
    };

    if (action.type === 'pass') {
      updateLot(passLot(lot));
      return t('auction.passed', { name: localizedName });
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
    setFamily((prev) =>
      addHeirloom(prev, { id: lot.heirloomId, source: '拍卖会', year: gameYear, month: gameMonth, keeper: '当家人' }),
    );
    addLifeLog(
      '财富',
      `拍得传家宝：${heirloom?.name ?? ''}`,
      `在北城拍卖会以 ${paid.toLocaleString()} ${CURRENCY.symbol} ${action.type === 'buyout' ? '一口价买下' : '落槌拍得'}。`,
      undefined,
      {
        key: action.type === 'buyout' ? 'auctionBuyout' : 'auctionWon',
        params: {
          heirloomId: lot.heirloomId,
          name: heirloom?.name ?? '',
          paid: paid.toLocaleString(),
          symbol: CURRENCY.symbol,
        },
      },
    );
    return t(action.type === 'buyout' ? 'auction.wonBuyout' : 'auction.wonHammer', {
      paid: paid.toLocaleString(),
      symbol: CURRENCY.symbol,
      name: localizedName,
    });
  };

  return { buyTicket, handleLotAction };
};
