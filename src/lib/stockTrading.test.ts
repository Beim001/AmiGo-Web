import { afterEach, describe, expect, it } from 'vitest';
import { DEFAULT_LANGUAGE, changeLanguage } from '../i18n';
import {
  INITIAL_STOCKS,
  STOCK_KEYS,
  StockHolding,
  StockItem,
  StockNewsItem,
  StockTradeLog,
  advanceOneDay,
  loadMarket,
  loadTradeLogs,
  stockNewsText,
  tradeLogText,
} from './stockMarket';
import {
  STOCK_SECTOR_ALL,
  STOCK_SECTOR_FAV,
  computeMarketBreadth,
  executeBuyOrder,
  executeSellOrder,
  filterStocks,
  rankTopMovers,
  summarizePortfolio,
} from './stockTrading';

describe('证券交易撮合、持仓盈亏与行情筛选', () => {
  const sampleStock: StockItem = { ...INITIAL_STOCKS[0], price: 100, prevPrice: 90 };

  it('买入股票按加权均价更新持仓，余额不足或股数非法时拒绝委托', () => {
    expect(
      executeBuyOrder({ stock: sampleStock, shares: 0, coins: 50000, holdings: [], tradeLogs: [], tradingDay: 5, logId: 'l0' }),
    ).toEqual({ ok: false, reason: 'invalid_shares' });
    expect(
      executeBuyOrder({ stock: sampleStock, shares: 1.5, coins: 50000, holdings: [], tradeLogs: [], tradingDay: 5, logId: 'l0f' }),
    ).toEqual({ ok: false, reason: 'invalid_shares' });
    expect(
      executeBuyOrder({ stock: sampleStock, shares: Number.POSITIVE_INFINITY, coins: 50000, holdings: [], tradeLogs: [], tradingDay: 5, logId: 'l0i' }),
    ).toEqual({ ok: false, reason: 'invalid_shares' });

    expect(
      executeBuyOrder({ stock: sampleStock, shares: 100, coins: 9999, holdings: [], tradeLogs: [], tradingDay: 5, logId: 'l1' }),
    ).toEqual({ ok: false, reason: 'insufficient_cash', cost: 10000 });

    const first = executeBuyOrder({
      stock: sampleStock,
      shares: 100,
      coins: 50000,
      holdings: [],
      tradeLogs: [],
      tradingDay: 5,
      logId: 'l2',
    });
    expect(first.ok).toBe(true);
    if (!first.ok) {
      return;
    }

    const higherPrice: StockItem = { ...sampleStock, price: 130 };
    const second = executeBuyOrder({
      stock: higherPrice,
      shares: 100,
      coins: 50000,
      holdings: first.nextHoldings,
      tradeLogs: first.nextLogs,
      tradingDay: 6,
      logId: 'l3',
    });
    expect(second.ok).toBe(true);
    if (!second.ok) {
      return;
    }
    expect(second.nextHoldings[0]).toEqual({ stockId: sampleStock.id, shares: 200, avgCost: 115 });
    expect(second.nextLogs).toHaveLength(2);
  });

  it('部分卖出扣减持仓并结算盈亏，全部卖出后移除持仓，超卖被拒绝', () => {
    const holdings: StockHolding[] = [{ stockId: sampleStock.id, shares: 200, avgCost: 80 }];

    expect(
      executeSellOrder({ stock: sampleStock, shares: 2.5, holdings, tradeLogs: [], tradingDay: 8, logId: 'sf' }),
    ).toEqual({ ok: false, reason: 'invalid_shares' });
    const shortSell = executeSellOrder({
      stock: sampleStock,
      shares: 250,
      holdings,
      tradeLogs: [],
      tradingDay: 8,
      logId: 's0',
    });
    expect(shortSell).toEqual({ ok: false, reason: 'insufficient_shares', availableShares: 200 });

    const partial = executeSellOrder({
      stock: sampleStock,
      shares: 50,
      holdings,
      tradeLogs: [],
      tradingDay: 8,
      logId: 's1',
    });
    expect(partial.ok).toBe(true);
    if (!partial.ok) {
      return;
    }
    expect(partial.revenue).toBe(5000);
    expect(partial.realizedProfit).toBe(1000);
    expect(partial.nextHoldings[0].shares).toBe(150);

    const closed = executeSellOrder({
      stock: sampleStock,
      shares: 150,
      holdings: partial.nextHoldings,
      tradeLogs: partial.nextLogs,
      tradingDay: 9,
      logId: 's2',
    });
    expect(closed.ok).toBe(true);
    if (!closed.ok) {
      return;
    }
    expect(closed.nextHoldings).toHaveLength(0);
  });

  it('正确计算持仓汇总、市场广度、领涨领跌榜与板块自选筛选', () => {
    const summary = summarizePortfolio([{ stockId: sampleStock.id, shares: 100, avgCost: 80 }], [sampleStock]);
    expect(summary).toEqual({
      totalMarketValue: 10000,
      totalCostValue: 8000,
      totalFloatProfit: 2000,
      totalProfitPercent: 25,
    });

    const breadth = computeMarketBreadth(INITIAL_STOCKS);
    expect(breadth.gainersCount + breadth.losersCount + breadth.flatCount).toBe(INITIAL_STOCKS.length);
    expect(breadth.stockIndexValue).toBeGreaterThan(3000);

    const { topGainers, topLosers } = rankTopMovers(INITIAL_STOCKS, 3);
    expect(topGainers).toHaveLength(3);
    expect(topLosers).toHaveLength(3);
    const firstGainPct = (topGainers[0].price - topGainers[0].prevPrice) / topGainers[0].prevPrice;
    const firstLossPct = (topLosers[0].price - topLosers[0].prevPrice) / topLosers[0].prevPrice;
    expect(firstGainPct).toBeGreaterThanOrEqual(firstLossPct);

    const favOnly = filterStocks(INITIAL_STOCKS, {
      sectorFilter: STOCK_SECTOR_FAV,
      favorites: ['s2', 's6'],
      searchQuery: '',
    });
    expect(favOnly.map((s) => s.id)).toEqual(['s2', 's6']);

    const byCode = filterStocks(INITIAL_STOCKS, {
      sectorFilter: STOCK_SECTOR_ALL,
      favorites: [],
      searchQuery: '0006.ai',
    });
    expect(byCode.map((s) => s.id)).toEqual(['s6']);
  });
});

describe('股票成交流水与盘面快讯多语言回译与旧存档迁移', () => {
  afterEach(async () => {
    localStorage.clear();
    await changeLanguage(DEFAULT_LANGUAGE);
  });

  it('新撮合流水与新快讯保存结构化字段，旧存档纯文本记录自动迁移并实时回译', async () => {
    const buy = executeBuyOrder({
      stock: INITIAL_STOCKS[0],
      shares: 10,
      coins: 50000,
      holdings: [],
      tradeLogs: [],
      tradingDay: 7,
      logId: 'new_1',
    });
    expect(buy.ok).toBe(true);
    if (buy.ok) {
      expect(buy.log.stockId).toBe('s1');
      expect(buy.log.tradingDay).toBe(7);
    }

    const legacyLogs: StockTradeLog[] = [
      { id: 'old_zh', type: 'buy', stockName: '卡罗尼亚重工', shares: 10, price: 88, total: 880, time: '交易日 #3' },
      { id: 'old_en', type: 'sell', stockName: 'Aminoac Pharmaceuticals', shares: 5, price: 135, total: 675, time: 'Trading Day #4' },
    ];
    localStorage.setItem(STOCK_KEYS.tradeLogs, JSON.stringify(legacyLogs));

    const loadedLogs = loadTradeLogs();
    expect(loadedLogs[0]).toMatchObject({ stockId: 's1', tradingDay: 3 });
    expect(loadedLogs[1]).toMatchObject({ stockId: 's2', tradingDay: 4 });

    const legacyNews: StockNewsItem[] = [
      {
        id: 'news_5',
        title: '【科技突破】微型齿轮AI发布新一代差分机芯片，引发科技板块暴涨！',
        desc: '交易日 #5 快报：盘面波动率 2.4%，大盘量能充沛，多空博弈激烈。',
        type: 'up',
        time: '交易日 #5',
      },
    ];
    localStorage.setItem(STOCK_KEYS.news, JSON.stringify(legacyNews));
    const market = loadMarket();
    expect(market.news[0]).toMatchObject({ kind: 'template', templateIndex: 1, tradingDay: 5, volatility: '2.4' });

    const nextMarket = advanceOneDay(market, () => 0.1);
    expect(nextMarket.news[0].kind).toBe('template');
    expect(nextMarket.news[0].tradingDay).toBe(2);

    await changeLanguage('en');
    expect(tradeLogText(loadedLogs[0])).toEqual({ stockName: 'Caronia Heavy Industries', time: 'Day #3' });
    expect(stockNewsText(market.news[0]).title).not.toMatch(/[\u4e00-\u9fff]/);
    expect(stockNewsText(market.news[0]).desc).toContain('2.4%');

    await changeLanguage('zh-TW');
    expect(tradeLogText(loadedLogs[1])).toEqual({ stockName: '阿米諾斯醫藥', time: '交易日 #4' });
    expect(stockNewsText(market.news[0]).title).toContain('微型齒輪AI');
  });
});
