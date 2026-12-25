import { StockHolding, StockItem, StockTradeLog, stockText } from './stockMarket';

/** 板块筛选常量：全部与自选 */
export const STOCK_SECTOR_ALL = 'all';
export const STOCK_SECTOR_FAV = 'favorites';

/** 板块筛选栏完整列表 */
export const STOCK_SECTORS = [
  STOCK_SECTOR_ALL,
  STOCK_SECTOR_FAV,
  '重工',
  '医药',
  '工坊',
  '物流',
  '矿业',
  '科技',
  '消费',
  '金融',
] as const;

/** 单笔卖出盈亏达到该阈值（₽）时写入人生日志 */
export const BIG_STOCK_LOG_THRESHOLD = 10000;

/** 持仓市值与浮盈汇总 */
export interface PortfolioSummary {
  totalMarketValue: number;
  totalCostValue: number;
  totalFloatProfit: number;
  totalProfitPercent: number;
}

/** 汇总持仓总市值、成本与浮动盈亏 */
export const summarizePortfolio = (holdings: StockHolding[], stocks: StockItem[]): PortfolioSummary => {
  const totalMarketValue = holdings.reduce((sum, h) => {
    const stock = stocks.find((s) => s.id === h.stockId);
    return sum + h.shares * (stock ? stock.price : h.avgCost);
  }, 0);
  const totalCostValue = holdings.reduce((sum, h) => sum + h.shares * h.avgCost, 0);
  const totalFloatProfit = totalMarketValue - totalCostValue;
  const totalProfitPercent = totalCostValue > 0 ? (totalFloatProfit / totalCostValue) * 100 : 0;
  return { totalMarketValue, totalCostValue, totalFloatProfit, totalProfitPercent };
};

/** 市场涨跌家数与大盘指数汇总 */
export interface MarketBreadth {
  gainersCount: number;
  losersCount: number;
  flatCount: number;
  avgPctChange: number;
  totalVolumeVal: number;
  stockIndexValue: number;
}

/** 计算当日大盘涨跌家数、平均涨跌幅与帝国综合指数 */
export const computeMarketBreadth = (stocks: StockItem[]): MarketBreadth => {
  let gainersCount = 0;
  let losersCount = 0;
  let flatCount = 0;
  let sumPct = 0;
  let totalVolumeVal = 0;

  stocks.forEach((s) => {
    const pct = ((s.price - s.prevPrice) / s.prevPrice) * 100;
    sumPct += pct;
    totalVolumeVal += s.volume;
    if (pct > 0.05) {
      gainersCount++;
    } else if (pct < -0.05) {
      losersCount++;
    } else {
      flatCount++;
    }
  });

  const avgPctChange = stocks.length > 0 ? sumPct / stocks.length : 0;
  const averagePrice = stocks.length > 0 ? stocks.reduce((sum, s) => sum + s.price, 0) / stocks.length : 100;
  const stockIndexValue = Math.round(3000 + averagePrice * 3.5);
  return { gainersCount, losersCount, flatCount, avgPctChange, totalVolumeVal, stockIndexValue };
};

/** 按涨跌幅计算领涨与领跌榜单 */
export const rankTopMovers = (
  stocks: StockItem[],
  count = 3,
): { topGainers: StockItem[]; topLosers: StockItem[] } => {
  const sorted = [...stocks].sort((a, b) => {
    const pctA = ((a.price - a.prevPrice) / a.prevPrice) * 100;
    const pctB = ((b.price - b.prevPrice) / b.prevPrice) * 100;
    return pctB - pctA;
  });
  return {
    topGainers: sorted.slice(0, count),
    topLosers: [...sorted].reverse().slice(0, count),
  };
};

/** 按搜索关键字、自选列表与行业板块筛选股票 */
export const filterStocks = (
  stocks: StockItem[],
  options: { sectorFilter: string; favorites: string[]; searchQuery: string },
): StockItem[] => {
  const q = options.searchQuery.trim().toLowerCase();
  return stocks.filter((s) => {
    const st = stockText(s);
    const matchSearch =
      q === '' ||
      s.name.toLowerCase().includes(q) ||
      st.name.toLowerCase().includes(q) ||
      s.code.toLowerCase().includes(q) ||
      s.sector.toLowerCase().includes(q) ||
      st.sector.toLowerCase().includes(q);
    if (!matchSearch) {
      return false;
    }
    if (options.sectorFilter === STOCK_SECTOR_FAV) {
      return options.favorites.includes(s.id);
    }
    if (options.sectorFilter === STOCK_SECTOR_ALL) {
      return true;
    }
    return s.sector.includes(options.sectorFilter);
  });
};

/** 股票买入撮合结果 */
export type BuyOrderResult =
  | { ok: false; reason: 'invalid_shares' }
  | { ok: false; reason: 'insufficient_cash'; cost: number }
  | { ok: true; cost: number; nextHoldings: StockHolding[]; nextLogs: StockTradeLog[]; log: StockTradeLog };

/** 校验并结算股票买入委托（纯函数，按加权成本重算持仓均价） */
export const executeBuyOrder = (params: {
  stock: StockItem;
  shares: number;
  coins: number;
  holdings: StockHolding[];
  tradeLogs: StockTradeLog[];
  tradingDay: number;
  logId: string;
}): BuyOrderResult => {
  const { stock, shares, coins, holdings, tradeLogs, tradingDay, logId } = params;
  if (!Number.isInteger(shares) || shares <= 0) {
    return { ok: false, reason: 'invalid_shares' };
  }
  const cost = Math.round(shares * stock.price);
  if (coins < cost) {
    return { ok: false, reason: 'insufficient_cash', cost };
  }

  const nextHoldings = [...holdings];
  const existingIndex = nextHoldings.findIndex((h) => h.stockId === stock.id);
  if (existingIndex >= 0) {
    const existing = nextHoldings[existingIndex];
    const newShares = existing.shares + shares;
    const newAvgCost = parseFloat(((existing.shares * existing.avgCost + cost) / newShares).toFixed(2));
    nextHoldings[existingIndex] = { ...existing, shares: newShares, avgCost: newAvgCost };
  } else {
    nextHoldings.push({ stockId: stock.id, shares, avgCost: stock.price });
  }

  const log: StockTradeLog = {
    id: logId,
    type: 'buy',
    stockId: stock.id,
    stockName: stock.name,
    shares,
    price: stock.price,
    total: cost,
    time: `交易日 #${tradingDay}`,
    tradingDay,
  };
  return { ok: true, cost, nextHoldings, nextLogs: [log, ...tradeLogs], log };
};

/** 股票卖出撮合结果 */
export type SellOrderResult =
  | { ok: false; reason: 'invalid_shares' }
  | { ok: false; reason: 'insufficient_shares'; availableShares: number }
  | {
      ok: true;
      revenue: number;
      realizedProfit: number;
      nextHoldings: StockHolding[];
      nextLogs: StockTradeLog[];
      log: StockTradeLog;
    };

/** 校验并结算股票卖出委托（纯函数，清仓时移除持仓记录并计算已实现盈亏） */
export const executeSellOrder = (params: {
  stock: StockItem;
  shares: number;
  holdings: StockHolding[];
  tradeLogs: StockTradeLog[];
  tradingDay: number;
  logId: string;
}): SellOrderResult => {
  const { stock, shares, holdings, tradeLogs, tradingDay, logId } = params;
  if (!Number.isInteger(shares) || shares <= 0) {
    return { ok: false, reason: 'invalid_shares' };
  }

  const existingIndex = holdings.findIndex((h) => h.stockId === stock.id);
  const existing = existingIndex >= 0 ? holdings[existingIndex] : undefined;
  if (!existing || existing.shares < shares) {
    return { ok: false, reason: 'insufficient_shares', availableShares: existing ? existing.shares : 0 };
  }

  const revenue = Math.round(shares * stock.price);
  const nextHoldings = [...holdings];
  if (existing.shares === shares) {
    nextHoldings.splice(existingIndex, 1);
  } else {
    nextHoldings[existingIndex] = { ...existing, shares: existing.shares - shares };
  }

  const log: StockTradeLog = {
    id: logId,
    type: 'sell',
    stockId: stock.id,
    stockName: stock.name,
    shares,
    price: stock.price,
    total: revenue,
    time: `交易日 #${tradingDay}`,
    tradingDay,
  };
  const realizedProfit = Math.round(revenue - shares * existing.avgCost);
  return { ok: true, revenue, realizedProfit, nextHoldings, nextLogs: [log, ...tradeLogs], log };
};
