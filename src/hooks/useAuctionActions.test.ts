import React from 'react';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useGameState, type Game } from './useGameState';
import { useAuctionActions } from './useAuctionActions';
import { addHeirloom, getConsignedHeirloomIds, getCurios, getHeirlooms } from '../lib/family';
import { CURIOS, HEIRLOOMS, HEIRLOOM_REPUTATION, TICKET_PRICE, type Auction } from '../lib/heirlooms';
import { readAchievements } from '../lib/achievements';

const AUCTION_HEIRLOOM = HEIRLOOMS.find((item) => item.auctionable)!;
const SAMPLE_CURIO = CURIOS[0];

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

  it('一口价买断传家宝扣除金额、加入收藏并按品质增加声望', () => {
    act(() => {
      root.render(React.createElement(Harness));
    });
    act(() => {
      latestGame!.setters.setCoins(100_000);
      latestGame!.setters.setReputation(20);
      latestGame!.setters.setAuction({ ...makeAuction(), admitted: true });
    });

    act(() => {
      latestAuction!.handleLotAction(0, { type: 'buyout' });
    });

    expect(latestGame!.state.coins).toBe(75_000);
    expect(latestGame!.state.auction?.lots[0].status).toBe('won');
    expect(getHeirlooms(latestGame!.state.family).some((item) => item.id === AUCTION_HEIRLOOM.id)).toBe(true);
    expect(latestGame!.state.reputation).toBe(20 + HEIRLOOM_REPUTATION[AUCTION_HEIRLOOM.quality]);
    expect(readAchievements().auction_win).toBeTypeOf('number');
  });

  it('拍得普通古玩仅计入家族古玩资产，不加入传家宝收藏也不加声望', () => {
    act(() => {
      root.render(React.createElement(Harness));
    });
    const curioAuction: Auction = {
      year: 1880,
      month: 6,
      invited: true,
      admitted: true,
      lots: [
        {
          heirloomId: SAMPLE_CURIO.id,
          isCurio: true,
          startPrice: 10000,
          rivalMax: 15000,
          status: 'open',
          currentPrice: 10000,
          buyout: 20000,
          increment: 1000,
        },
      ],
    };
    act(() => {
      latestGame!.setters.setCoins(50_000);
      latestGame!.setters.setReputation(30);
      latestGame!.setters.setAuction(curioAuction);
    });

    act(() => {
      latestAuction!.handleLotAction(0, { type: 'buyout' });
    });

    expect(latestGame!.state.coins).toBe(30_000);
    expect(latestGame!.state.reputation).toBe(30);
    expect(getCurios(latestGame!.state.family)).toHaveLength(1);
    expect(getCurios(latestGame!.state.family)[0].id).toBe(SAMPLE_CURIO.id);
    expect(getHeirlooms(latestGame!.state.family).some((h) => h.id === SAMPLE_CURIO.id)).toBe(false);
    expect(readAchievements().auction_win).toBeUndefined();
  });

  it('委托拍卖售出非祖传传家宝入账净得、扣回声望并回流拍卖池；旧存档传家宝不净扣声望；祖传三件禁止出售', () => {
    act(() => {
      root.render(React.createElement(Harness));
    });
    act(() => {
      latestGame!.setters.setCoins(10_000);
      latestGame!.setters.setReputation(40);
      latestGame!.setters.setAuction({ ...makeAuction(), admitted: true });
      latestGame!.setters.setFamily((prev) => {
        const withNew = addHeirloom(prev, { id: 'persian_vase', source: '拍卖会', year: 1879, month: 5, repGranted: true });
        return addHeirloom(withNew, { id: 'amber_necklace', source: '拍卖会', year: 1875, month: 2 });
      });
    });

    // 祖传传家宝不可出售
    let ancestralMsg = '';
    act(() => {
      ancestralMsg = latestAuction!.consignOwnedHeirloom('valentine_watch', () => 0.5);
    });
    expect(ancestralMsg).toContain('不可');
    expect(getHeirlooms(latestGame!.state.family).some((h) => h.id === 'valentine_watch')).toBe(true);
    expect(latestGame!.state.reputation).toBe(40);

    // 新版本获得的非祖传传家宝（估价 200,000，rng=0.5 对应 90% 成交价 180,000，佣金 18,000，实得 162,000，稀有扣 2 声望）
    act(() => {
      latestAuction!.consignOwnedHeirloom('persian_vase', () => 0.5);
    });
    expect(latestGame!.state.coins).toBe(10_000 + 162_000);
    expect(latestGame!.state.reputation).toBe(38);
    expect(getHeirlooms(latestGame!.state.family).some((h) => h.id === 'persian_vase')).toBe(false);
    expect(getConsignedHeirloomIds(latestGame!.state.family)).toContain('persian_vase');

    // 旧存档遗留传家宝（无 repGranted 标记）：售出后入账并回流，但不净扣声望
    act(() => {
      latestAuction!.consignOwnedHeirloom('amber_necklace', () => 0.5);
    });
    expect(latestGame!.state.reputation).toBe(38);
    expect(getHeirlooms(latestGame!.state.family).some((h) => h.id === 'amber_necklace')).toBe(false);
    expect(getConsignedHeirloomIds(latestGame!.state.family)).toContain('amber_necklace');
  });

  it('已拥有同件传家宝时拦截重复竞拍，不扣款也不改写拍品状态', () => {
    act(() => {
      root.render(React.createElement(Harness));
    });
    act(() => {
      latestGame!.setters.setCoins(100_000);
      latestGame!.setters.setAuction({ ...makeAuction(), admitted: true });
      latestGame!.setters.setFamily((prev) =>
        addHeirloom(prev, { id: AUCTION_HEIRLOOM.id, source: '旧货摊', year: 1880, month: 5, repGranted: true }),
      );
    });

    let msg = '';
    act(() => {
      msg = latestAuction!.handleLotAction(0, { type: 'buyout' });
    });
    expect(msg).toContain('已收藏');
    expect(latestGame!.state.coins).toBe(100_000);
    expect(latestGame!.state.auction?.lots[0].status).toBe('open');
  });
});
