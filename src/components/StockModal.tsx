import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  BarChart2,
  ChevronLeft,
  History,
  Newspaper,
  Wallet,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { CURRENCY } from '../data/seasons';
import { addLifeLog } from '../lib/lifeLog';
import {
  INITIAL_STOCKS,
  STOCK_KEYS,
  StockHolding,
  StockItem,
  StockNewsItem,
  StockTradeLog,
  TRADING_DAYS_PER_MONTH,
  loadMarket,
  loadTradeLogs,
  stockText,
} from '../lib/stockMarket';
import {
  BIG_STOCK_LOG_THRESHOLD,
  STOCK_SECTOR_ALL,
  computeMarketBreadth,
  executeBuyOrder,
  executeSellOrder,
  filterStocks,
  rankTopMovers,
  summarizePortfolio,
} from '../lib/stockTrading';
import { AccountOpeningView } from './stock/AccountOpeningView';
import { StockDetailView } from './stock/StockDetailView';
import { StockQuotesTab } from './stock/StockQuotesTab';
import { StockPortfolioTab } from './stock/StockPortfolioTab';
import { StockNewsTab } from './stock/StockNewsTab';
import { StockLogsTab } from './stock/StockLogsTab';

export type { StockItem, StockHolding, StockTradeLog, StockNewsItem } from '../lib/stockMarket';
export { INITIAL_STOCKS, NEWS_TEMPLATES } from '../lib/stockMarket';

/** 帝国证券交易所弹窗属性 */
export interface StockModalProps {
  onClose: () => void;
  coins: number;
  setCoins: React.Dispatch<React.SetStateAction<number>>;
  financeBackground: string | null;
}

/** 帝国证券交易所弹窗：协调开户检查、行情浏览、个股交易、持仓、快讯与成交记录 */
export const StockModal: React.FC<StockModalProps> = ({ onClose, coins, setCoins, financeBackground }) => {
  const { t, i18n } = useTranslation('stock');

  const [accountOpened, setAccountOpened] = useState<boolean>(() => {
    try {
      if (localStorage.getItem(STOCK_KEYS.accountOpened) === 'true') {
        return true;
      }
      const legacy = JSON.parse(localStorage.getItem(STOCK_KEYS.holdings) || '[]');
      return Array.isArray(legacy) && legacy.length > 0;
    } catch (err) {
      console.warn('[证券] 读取开户状态失败', err);
      return false;
    }
  });

  const [stocks] = useState<StockItem[]>(() => {
    try {
      const saved = localStorage.getItem(STOCK_KEYS.stocks);
      return saved ? JSON.parse(saved) : INITIAL_STOCKS;
    } catch (err) {
      console.warn('[证券] 读取股票行情存档失败', err);
      return INITIAL_STOCKS;
    }
  });

  const [holdings, setHoldings] = useState<StockHolding[]>(() => {
    try {
      const saved = localStorage.getItem(STOCK_KEYS.holdings);
      return saved ? JSON.parse(saved) : [];
    } catch (err) {
      console.warn('[证券] 读取股票持仓存档失败', err);
      return [];
    }
  });

  const [tradeLogs, setTradeLogs] = useState<StockTradeLog[]>(() => loadTradeLogs());

  const [newsFeed] = useState<StockNewsItem[]>(() => loadMarket().news);

  const [tradingDay] = useState<number>(() => {
    try {
      const saved = localStorage.getItem(STOCK_KEYS.tradingDay);
      return saved ? parseInt(saved, 10) : 1;
    } catch (err) {
      console.warn('[证券] 读取交易日存档失败', err);
      return 1;
    }
  });

  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(STOCK_KEYS.favorites);
      return saved ? JSON.parse(saved) : ['s1', 's6'];
    } catch (err) {
      console.warn('[证券] 读取自选股存档失败', err);
      return ['s1', 's6'];
    }
  });

  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const logSeqRef = useRef(0);
  const [activeTab, setActiveTab] = useState<'quotes' | 'portfolio' | 'news' | 'history'>('quotes');
  const [selectedStock, setSelectedStock] = useState<StockItem | null>(null);
  const [sectorFilter, setSectorFilter] = useState(STOCK_SECTOR_ALL);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const showToast = (msg: string) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast(msg);
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 2500);
  };

  const nextLogId = () => `${Date.now()}_${++logSeqRef.current}`;

  const toggleFavorite = (e: React.MouseEvent, stockId: string) => {
    e.stopPropagation();
    let updated: string[];
    if (favorites.includes(stockId)) {
      updated = favorites.filter((id) => id !== stockId);
      showToast(t('toast.unfavorited'));
    } else {
      updated = [...favorites, stockId];
      showToast(t('toast.favorited'));
    }
    setFavorites(updated);
    try {
      localStorage.setItem(STOCK_KEYS.favorites, JSON.stringify(updated));
    } catch (err) {
      console.warn('[证券] 保存自选股失败', err);
    }
  };

  const saveAllData = (
    newStocks: StockItem[],
    newHoldings: StockHolding[],
    newLogs: StockTradeLog[],
    newNews: StockNewsItem[],
    newDay: number,
  ) => {
    try {
      localStorage.setItem(STOCK_KEYS.stocks, JSON.stringify(newStocks));
      localStorage.setItem(STOCK_KEYS.holdings, JSON.stringify(newHoldings));
      localStorage.setItem(STOCK_KEYS.tradeLogs, JSON.stringify(newLogs));
      localStorage.setItem(STOCK_KEYS.news, JSON.stringify(newNews));
      localStorage.setItem(STOCK_KEYS.tradingDay, newDay.toString());
    } catch (err) {
      console.warn('[证券] 持久化交易存档失败', err);
    }
  };

  const portfolioSummary = useMemo(() => summarizePortfolio(holdings, stocks), [holdings, stocks]);
  const breadth = useMemo(() => computeMarketBreadth(stocks), [stocks]);
  const { topGainers, topLosers } = useMemo(() => rankTopMovers(stocks, 3), [stocks]);
  const currentLang = i18n.language;
  const filteredStocks = useMemo(
    () => (currentLang ? filterStocks(stocks, { sectorFilter, favorites, searchQuery }) : []),
    [stocks, sectorFilter, favorites, searchQuery, currentLang],
  );

  const handleBuy = (stock: StockItem, shares: number) => {
    const res = executeBuyOrder({
      stock,
      shares,
      coins,
      holdings,
      tradeLogs,
      tradingDay,
      logId: nextLogId(),
    });
    if (!res.ok) {
      if (res.reason === 'invalid_shares') {
        showToast(t('toast.buyInvalid'));
      } else {
        showToast(
          t('toast.buyNoCash', {
            shares,
            cost: res.cost.toLocaleString(),
            coins: coins.toLocaleString(),
            symbol: CURRENCY.symbol,
          }),
        );
      }
      return;
    }

    setCoins((prev) => prev - res.cost);
    setHoldings(res.nextHoldings);
    setTradeLogs(res.nextLogs);
    saveAllData(stocks, res.nextHoldings, res.nextLogs, newsFeed, tradingDay);
    showToast(
      t('toast.bought', {
        stock: stockText(stock).name,
        shares: shares.toLocaleString(),
        cost: res.cost.toLocaleString(),
        symbol: CURRENCY.symbol,
      }),
    );
  };

  const handleSell = (stock: StockItem, shares: number) => {
    const res = executeSellOrder({
      stock,
      shares,
      holdings,
      tradeLogs,
      tradingDay,
      logId: nextLogId(),
    });
    if (!res.ok) {
      if (res.reason === 'invalid_shares') {
        showToast(t('toast.sellInvalid'));
      } else {
        showToast(t('toast.sellShort', { shares: res.availableShares, stock: stockText(stock).name }));
      }
      return;
    }

    setCoins((prev) => prev + res.revenue);
    setHoldings(res.nextHoldings);
    setTradeLogs(res.nextLogs);
    saveAllData(stocks, res.nextHoldings, res.nextLogs, newsFeed, tradingDay);

    if (Math.abs(res.realizedProfit) >= BIG_STOCK_LOG_THRESHOLD) {
      addLifeLog(
        '财富',
        res.realizedProfit > 0 ? `股票大赚：${stock.name}` : `股票重亏：${stock.name}`,
        `卖出 ${shares.toLocaleString()} 股，${res.realizedProfit > 0 ? '盈利' : '亏损'} ${Math.abs(res.realizedProfit).toLocaleString()} ${CURRENCY.symbol}。`,
        undefined,
        {
          key: res.realizedProfit > 0 ? 'stockBigProfit' : 'stockBigLoss',
          params: {
            stockId: stock.id,
            stock: stock.name,
            shares: shares.toLocaleString(),
            amount: Math.abs(res.realizedProfit).toLocaleString(),
            symbol: CURRENCY.symbol,
          },
        },
      );
    }
    showToast(
      t('toast.sold', {
        stock: stockText(stock).name,
        shares: shares.toLocaleString(),
        revenue: res.revenue.toLocaleString(),
        symbol: CURRENCY.symbol,
      }),
    );
  };

  const handleOpenAccount = () => {
    if (!financeBackground) {
      return;
    }
    try {
      localStorage.setItem(STOCK_KEYS.accountOpened, 'true');
    } catch (err) {
      console.warn('[证券] 保存开户标记失败', err);
    }
    setAccountOpened(true);
    addLifeLog('财富', '开立证券账户', `开户资格：${financeBackground}。`, undefined, {
      key: 'stockOpened',
      params: { background: financeBackground },
    });
    showToast(t('toast.opened'));
  };

  if (!accountOpened) {
    return (
      <AccountOpeningView
        financeBackground={financeBackground}
        toast={toast}
        onClose={onClose}
        onOpenAccount={handleOpenAccount}
      />
    );
  }

  const currentHoldingShares = selectedStock ? holdings.find((h) => h.stockId === selectedStock.id)?.shares ?? 0 : 0;

  return (
    <div className="absolute inset-0 bg-[#0d0f18] text-gray-100 flex flex-col z-50 animate-in slide-in-from-bottom-4 duration-200 overflow-hidden font-sans">
      {toast && (
        <div className="absolute top-14 left-1/2 -translate-x-1/2 z-50 bg-[#161928]/95 backdrop-blur-md text-amber-300 border-2 border-amber-400/80 text-xs font-black px-4 py-2 rounded-xl shadow-[0_6px_20px_rgba(0,0,0,0.8)] animate-in fade-in slide-in-from-top-2 duration-200 text-center max-w-[85%]">
          {toast}
        </div>
      )}

      <div className="relative w-full h-15 bg-[#141724] border-b-2 border-black shadow-[0_4px_12px_rgba(0,0,0,0.6)] z-20 flex items-center justify-between px-3 flex-shrink-0">
        <button
          onClick={selectedStock ? () => setSelectedStock(null) : onClose}
          className="h-9 px-2.5 bg-[#23273a] hover:bg-[#2e334a] border-2 border-black rounded-xl active:translate-y-0.5 shadow-[0_2px_0_#000] cursor-pointer text-white flex items-center gap-1 transition-all z-10"
        >
          <ChevronLeft size={18} className="text-white" strokeWidth={3} />
          {selectedStock && <span className="text-xs font-bold text-gray-200">{t('back')}</span>}
        </button>

        <div className="flex-1 flex flex-col items-center justify-center pointer-events-none px-2">
          <div className="bg-[#1b1f30] border border-amber-500/50 px-3 py-1 rounded-xl shadow-[0_2px_0_#000] flex items-center gap-2 max-w-[90%]">
            <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse flex-shrink-0" />
            <span className="text-amber-300 text-xs sm:text-sm font-black tracking-wider truncate">
              {selectedStock ? t('stockTitle', { name: stockText(selectedStock).name, code: selectedStock.code }) : t('exchange')}
            </span>
            {!selectedStock && <span className="text-[10px] text-gray-400 font-mono hidden sm:inline">IMPERIAL EXCHANGE</span>}
          </div>
        </div>

        <div className="z-10 text-right leading-tight">
          <div className="text-[9px] text-gray-400 font-bold">{t('marketByMonth')}</div>
          <div className="text-[10px] text-amber-300 font-black">{t('tradingDays', { count: TRADING_DAYS_PER_MONTH })}</div>
        </div>
      </div>

      {!selectedStock && (
        <div className="bg-[#121420] border-b-2 border-black px-3.5 py-2 flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-3">
            <div>
              <div className="text-[10px] text-gray-400 font-bold flex items-center gap-1.5">
                <span>{t('index')}</span>
                <span className="bg-amber-500/20 text-amber-300 border border-amber-500/30 px-1 py-0.2 rounded font-mono text-[9px]">
                  {t('tradingDay', { day: tradingDay })}
                </span>
              </div>
              <div className="flex items-baseline gap-2 font-mono font-black mt-0.5">
                <span className="text-white text-base tracking-tight">{breadth.stockIndexValue.toLocaleString()} pt</span>
                <span
                  className={`text-xs font-bold flex items-center ${breadth.avgPctChange >= 0 ? 'text-red-400' : 'text-emerald-400'}`}
                >
                  {breadth.avgPctChange >= 0 ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}
                  {breadth.avgPctChange >= 0 ? `+${breadth.avgPctChange.toFixed(2)}%` : `${breadth.avgPctChange.toFixed(2)}%`}
                </span>
              </div>
            </div>
          </div>

          <div className="text-right">
            <div className="flex items-center justify-end gap-2 text-[10px] font-mono">
              <span className="text-red-400 font-bold">{t('up', { count: breadth.gainersCount })}</span>
              <span className="text-gray-400">{t('flat', { count: breadth.flatCount })}</span>
              <span className="text-emerald-400 font-bold">{t('down', { count: breadth.losersCount })}</span>
            </div>
            <div className="w-28 sm:w-36 h-1.5 bg-gray-800 rounded-full overflow-hidden flex mt-1 border border-black/80">
              <div className="bg-red-500 transition-all duration-300" style={{ width: `${(breadth.gainersCount / stocks.length) * 100}%` }} />
              <div className="bg-gray-500 transition-all duration-300" style={{ width: `${(breadth.flatCount / stocks.length) * 100}%` }} />
              <div
                className="bg-emerald-500 transition-all duration-300"
                style={{ width: `${(breadth.losersCount / stocks.length) * 100}%` }}
              />
            </div>
          </div>
        </div>
      )}

      {!selectedStock && (
        <div className="grid grid-cols-4 bg-[#141724] p-1.5 border-b-2 border-black gap-1 flex-shrink-0">
          <button
            onClick={() => setActiveTab('quotes')}
            className={`py-1.5 px-1 text-[10px] sm:text-xs font-black rounded-xl border transition-all cursor-pointer leading-tight flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 ${
              activeTab === 'quotes'
                ? 'bg-amber-400 text-black border-black shadow-[0_2px_0_#000]'
                : 'text-gray-400 border-transparent hover:text-white hover:bg-[#1f2334]'
            }`}
          >
            <BarChart2 size={13} className="shrink-0" />
            <span>{t('tabs.market')}</span>
          </button>
          <button
            onClick={() => setActiveTab('portfolio')}
            className={`py-1.5 px-1 text-[10px] sm:text-xs font-black rounded-xl border transition-all cursor-pointer leading-tight flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 ${
              activeTab === 'portfolio'
                ? 'bg-amber-400 text-black border-black shadow-[0_2px_0_#000]'
                : 'text-gray-400 border-transparent hover:text-white hover:bg-[#1f2334]'
            }`}
          >
            <Wallet size={13} className="shrink-0" />
            <span>{t('tabs.holdings', { count: holdings.length })}</span>
          </button>
          <button
            onClick={() => setActiveTab('news')}
            className={`py-1.5 px-1 text-[10px] sm:text-xs font-black rounded-xl border transition-all cursor-pointer leading-tight flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 ${
              activeTab === 'news'
                ? 'bg-amber-400 text-black border-black shadow-[0_2px_0_#000]'
                : 'text-gray-400 border-transparent hover:text-white hover:bg-[#1f2334]'
            }`}
          >
            <Newspaper size={13} className="shrink-0" />
            <span>{t('tabs.news')}</span>
          </button>
          <button
            onClick={() => setActiveTab('history')}
            className={`py-1.5 px-1 text-[10px] sm:text-xs font-black rounded-xl border transition-all cursor-pointer leading-tight flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 ${
              activeTab === 'history'
                ? 'bg-amber-400 text-black border-black shadow-[0_2px_0_#000]'
                : 'text-gray-400 border-transparent hover:text-white hover:bg-[#1f2334]'
            }`}
          >
            <History size={13} className="shrink-0" />
            <span>{t('tabs.logs')}</span>
          </button>
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-3 space-y-3 custom-scrollbar">
        {selectedStock ? (
          <StockDetailView
            key={selectedStock.id}
            stock={selectedStock}
            isFavorite={favorites.includes(selectedStock.id)}
            coins={coins}
            currentHoldingShares={currentHoldingShares}
            onToggleFavorite={toggleFavorite}
            onBuy={handleBuy}
            onSell={handleSell}
          />
        ) : activeTab === 'quotes' ? (
          <StockQuotesTab
            topGainers={topGainers}
            topLosers={topLosers}
            filteredStocks={filteredStocks}
            holdings={holdings}
            favorites={favorites}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            sectorFilter={sectorFilter}
            onSectorChange={setSectorFilter}
            onSelectStock={setSelectedStock}
            onToggleFavorite={toggleFavorite}
          />
        ) : activeTab === 'portfolio' ? (
          <StockPortfolioTab
            holdings={holdings}
            stocks={stocks}
            summary={portfolioSummary}
            onSelectStock={setSelectedStock}
            onClosePosition={handleSell}
          />
        ) : activeTab === 'news' ? (
          <StockNewsTab newsFeed={newsFeed} stocks={stocks} tradingDay={tradingDay} onSelectStock={setSelectedStock} />
        ) : (
          <StockLogsTab tradeLogs={tradeLogs} />
        )}
      </div>
    </div>
  );
};
