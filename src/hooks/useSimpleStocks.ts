import type { Game } from './useGameState';
import { CURRENCY } from '../data/seasons';
import { buyRecommended, sellAll } from '../lib/simpleMode';
import { addLifeLog } from '../lib/lifeLog';
import { STOCK_KEYS, loadMarket, type StockHolding, type StockTradeLog } from '../lib/stockMarket';
import { loadStored } from '../lib/storage';
import i18n from '../i18n';

/**
 * 简洁模式一键买卖股票与当前持仓估值读取。
 */
export const useSimpleStocks = (game: Game, showToast: (msg: string) => void) => {
  const { coins } = game.state;
  const { setCoins } = game.setters;

  const stockOpenedNow = localStorage.getItem(STOCK_KEYS.accountOpened) === 'true';
  const simpleStock = (() => {
    const market = loadMarket();
    const holdings = loadStored<StockHolding[]>(STOCK_KEYS.holdings, []);
    const value = holdings.reduce(
      (sum, h) => sum + Math.round(h.shares * (market.stocks.find((x) => x.id === h.stockId)?.price ?? 0)),
      0,
    );
    return { market, holdings, value };
  })();

  const saveTrade = (holdings: StockHolding[], logs: StockTradeLog[]) => {
    try {
      localStorage.setItem(STOCK_KEYS.holdings, JSON.stringify(holdings));
      const prev = JSON.parse(localStorage.getItem(STOCK_KEYS.tradeLogs) || '[]');
      localStorage.setItem(STOCK_KEYS.tradeLogs, JSON.stringify([...logs, ...(Array.isArray(prev) ? prev : [])]));
    } catch {
      // 存储不可用时忽略
    }
  };

  const handleSimpleBuyStocks = () => {
    const result = buyRecommended(
      simpleStock.market.stocks,
      simpleStock.holdings,
      Math.floor(coins * 0.3),
      simpleStock.market.tradingDay,
    );
    if (result.cashDelta === 0) {
      showToast(i18n.t('simple:toast.stockTooPoor'));
      return;
    }
    saveTrade(result.holdings, result.logs);
    setCoins((prev) => prev + result.cashDelta);
    addLifeLog(
      '财富',
      '一键买入股票',
      `${result.summary.join('、')}，共 ${(-result.cashDelta).toLocaleString()} ${CURRENCY.symbol}。`,
      undefined,
      {
        key: 'stockQuickBuy',
        params: { summary: result.summary.join('、'), cost: (-result.cashDelta).toLocaleString(), symbol: CURRENCY.symbol },
      },
    );
    showToast(i18n.t('simple:toast.stockBought', { summary: result.summary.join(i18n.t('common:listSeparator')) }));
  };

  const handleSimpleSellStocks = () => {
    const result = sellAll(simpleStock.market.stocks, simpleStock.holdings, simpleStock.market.tradingDay);
    if (result.cashDelta === 0) {
      return;
    }
    saveTrade(result.holdings, result.logs);
    setCoins((prev) => prev + result.cashDelta);
    addLifeLog(
      '财富',
      '一键卖出全部股票',
      `收回 ${result.cashDelta.toLocaleString()} ${CURRENCY.symbol}，${result.profit >= 0 ? '赚了' : '亏了'} ${Math.abs(result.profit).toLocaleString()} ${CURRENCY.symbol}。`,
      undefined,
      {
        key: result.profit >= 0 ? 'stockQuickSellProfit' : 'stockQuickSellLoss',
        params: {
          revenue: result.cashDelta.toLocaleString(),
          amount: Math.abs(result.profit).toLocaleString(),
          symbol: CURRENCY.symbol,
        },
      },
    );
    showToast(
      i18n.t(result.profit >= 0 ? 'simple:toast.stockSoldProfit' : 'simple:toast.stockSoldLoss', {
        amount: Math.abs(result.profit).toLocaleString(),
        symbol: CURRENCY.symbol,
      }),
    );
  };

  return {
    stockOpenedNow,
    simpleStock,
    handleSimpleBuyStocks,
    handleSimpleSellStocks,
  };
};
