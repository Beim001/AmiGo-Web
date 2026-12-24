import React from 'react';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useGameState, type Game } from './useGameState';
import { useAuctionActions } from './useAuctionActions';
import { getHeirlooms } from '../lib/family';
import { HEIRLOOMS, TICKET_PRICE, type Auction } from '../lib/heirlooms';

const AUCTION_HEIRLOOM = HEIRLOOMS.find((item) => item.auctionable)!;

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let latestGame: Game | null = null;
let latestAuction: ReturnType<typeof useAuctionActions> | null = null;

const Harness: React.FC = () => {
  latestGame = useGameState();
  latestAuction = useAuctionActions(latestGame);
  return null;
};

const makeAuction = (): Auction => ({
  year: 1880,
  month: 5,
  invited: false,
  admitted: false,
  lots: [
    {
      heirloomId: AUCTION_HEIRLOOM.id,
      startPrice: 10000,
      rivalMax: 18000,
      status: 'open',
      currentPrice: 10000,
      buyout: 25000,
      increment: 1000,
    },
  ],
});

describe('useAuctionActions', () => {
  let container: HTMLDivElement;
  let root: ReturnType<typeof createRoot>;

  beforeEach(() => {
    localStorage.clear();
    latestGame = null;
    latestAuction = null;
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    localStorage.clear();
  });

  it('购票入场扣除门票费并标记 admitted，重复购票不再扣费', () => {
    act(() => {
      root.render(React.createElement(Harness));
    });
    act(() => {
      latestGame!.setters.setCoins(100_000);
      latestGame!.setters.setAuction(makeAuction());
    });

    act(() => {
      latestAuction!.buyTicket();
    });
    expect(latestGame!.state.coins).toBe(100_000 - TICKET_PRICE);
    expect(latestGame!.state.auction?.admitted).toBe(true);

    act(() => {
      latestAuction!.buyTicket();
    });
    expect(latestGame!.state.coins).toBe(100_000 - TICKET_PRICE);
  });

  it('一口价买断扣除拍品金额并将传家宝加入家族收藏', () => {
    act(() => {
      root.render(React.createElement(Harness));
    });
    act(() => {
      latestGame!.setters.setCoins(100_000);
      latestGame!.setters.setAuction({ ...makeAuction(), admitted: true });
    });

    act(() => {
      latestAuction!.handleLotAction(0, { type: 'buyout' });
    });

    expect(latestGame!.state.coins).toBe(75_000);
    expect(latestGame!.state.auction?.lots[0].status).toBe('won');
    expect(getHeirlooms(latestGame!.state.family).some((item) => item.id === AUCTION_HEIRLOOM.id)).toBe(true);
  });
});
