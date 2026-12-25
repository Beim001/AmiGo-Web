import React from 'react';
import { Search, Star, TrendingDown, TrendingUp } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { CURRENCY } from '../../data/seasons';
import { StockHolding, StockItem, sectorLabel, stockText } from '../../lib/stockMarket';
import { STOCK_SECTORS, STOCK_SECTOR_ALL, STOCK_SECTOR_FAV } from '../../lib/stockTrading';

/** 行情看板标签页属性 */
export interface StockQuotesTabProps {
  topGainers: StockItem[];
  topLosers: StockItem[];
  filteredStocks: StockItem[];
  holdings: StockHolding[];
  favorites: string[];
  searchQuery: string;
  onSearchChange: (value: string) => void;
  sectorFilter: string;
  onSectorChange: (sector: string) => void;
  onSelectStock: (stock: StockItem) => void;
  onToggleFavorite: (e: React.MouseEvent, stockId: string) => void;
}

/** 行情看板：领涨领跌榜、搜索筛选与个股实时列表 */
export const StockQuotesTab: React.FC<StockQuotesTabProps> = ({
  topGainers,
  topLosers,
  filteredStocks,
  holdings,
  favorites,
  searchQuery,
  onSearchChange,
  sectorFilter,
  onSectorChange,
  onSelectStock,
  onToggleFavorite,
}) => {
  const { t } = useTranslation('stock');

  return (
    <div className="space-y-3 max-w-2xl mx-auto">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div className="bg-[#181b2a] border-2 border-black rounded-2xl p-3 shadow-[0_3px_0_#000] space-y-2">
          <div className="flex items-center justify-between border-b border-gray-800 pb-1.5">
            <div className="flex items-center gap-1.5">
              <div className="p-1 bg-red-500/20 border border-red-500/50 rounded-lg text-red-400">
                <TrendingUp size={13} />
              </div>
              <span className="text-white font-black text-xs tracking-wide">{t('topGainers')}</span>
            </div>
            <span className="text-red-400 font-mono font-bold text-[10px]">{t('bulls')}</span>
          </div>

          <div className="space-y-1.5">
            {topGainers.map((stk, idx) => {
              const pct = ((stk.price - stk.prevPrice) / stk.prevPrice) * 100;
              return (
                <div
                  key={`gainer-${stk.id}`}
                  onClick={() => onSelectStock(stk)}
                  className="bg-[#10121d] hover:bg-[#202436] border border-black rounded-xl p-2 flex items-center justify-between cursor-pointer transition-all active:translate-y-0.5"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-5 h-5 rounded bg-red-500 text-black flex items-center justify-center font-black text-[10px] flex-shrink-0">
                      {idx + 1}
                    </span>
                    <div className="truncate">
                      <div className="text-white font-black text-xs truncate">{stockText(stk).name}</div>
                      <div className="text-gray-400 text-[9px] font-mono">
                        {stk.code} · {stockText(stk).sector}
                      </div>
                    </div>
                  </div>

                  <div className="text-right flex-shrink-0">
                    <div className="text-white font-mono font-black text-xs">
                      {stk.price.toFixed(2)} {CURRENCY.symbol}
                    </div>
                    <div className="text-red-400 font-mono font-black text-[10px] flex items-center justify-end">
                      +{pct.toFixed(2)}%
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-[#181b2a] border-2 border-black rounded-2xl p-3 shadow-[0_3px_0_#000] space-y-2">
          <div className="flex items-center justify-between border-b border-gray-800 pb-1.5">
            <div className="flex items-center gap-1.5">
              <div className="p-1 bg-emerald-500/20 border border-emerald-500/50 rounded-lg text-emerald-400">
                <TrendingDown size={13} />
              </div>
              <span className="text-white font-black text-xs tracking-wide">{t('topLosers')}</span>
            </div>
            <span className="text-emerald-400 font-mono font-bold text-[10px]">{t('bears')}</span>
          </div>

          <div className="space-y-1.5">
            {topLosers.map((stk, idx) => {
              const pct = ((stk.price - stk.prevPrice) / stk.prevPrice) * 100;
              const isUp = pct >= 0;
              return (
                <div
                  key={`loser-${stk.id}`}
                  onClick={() => onSelectStock(stk)}
                  className="bg-[#10121d] hover:bg-[#202436] border border-black rounded-xl p-2 flex items-center justify-between cursor-pointer transition-all active:translate-y-0.5"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-5 h-5 rounded bg-emerald-500 text-black flex items-center justify-center font-black text-[10px] flex-shrink-0">
                      {idx + 1}
                    </span>
                    <div className="truncate">
                      <div className="text-white font-black text-xs truncate">{stockText(stk).name}</div>
                      <div className="text-gray-400 text-[9px] font-mono">
                        {stk.code} · {stockText(stk).sector}
                      </div>
                    </div>
                  </div>

                  <div className="text-right flex-shrink-0">
                    <div className="text-white font-mono font-black text-xs">
                      {stk.price.toFixed(2)} {CURRENCY.symbol}
                    </div>
                    <div
                      className={`${isUp ? 'text-red-400' : 'text-emerald-400'} font-mono font-black text-[10px] flex items-center justify-end`}
                    >
                      {isUp ? `+${pct.toFixed(2)}%` : `${pct.toFixed(2)}%`}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="space-y-2">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={14} />
          <input
            type="text"
            placeholder={t('searchPlaceholder')}
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            className="w-full bg-[#141724] text-white placeholder-gray-500 text-xs rounded-xl border-2 border-black pl-8.5 pr-3 py-2 focus:outline-none focus:border-amber-400 shadow-[0_2px_0_#000]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {STOCK_SECTORS.map((sec) => (
            <button
              key={sec}
              onClick={() => onSectorChange(sec)}
              className={`px-2.5 py-1 rounded-xl text-[11px] sm:text-xs font-black border transition-all flex-shrink-0 cursor-pointer whitespace-nowrap flex items-center gap-1 ${
                sectorFilter === sec
                  ? 'bg-amber-400 text-black border-black shadow-[0_2px_0_#000]'
                  : 'bg-[#181b2a] text-gray-400 border-black hover:text-white'
              }`}
            >
              <span>{sec === STOCK_SECTOR_ALL ? t('all') : sec === STOCK_SECTOR_FAV ? t('favorites') : sectorLabel(sec)}</span>
              {sec === STOCK_SECTOR_FAV && <span className="text-[10px] opacity-80">({favorites.length})</span>}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-[#181b2a] border-2 border-black rounded-2xl overflow-hidden shadow-[0_4px_0_#000] divide-y divide-black/60">
        {filteredStocks.length === 0 ? (
          <div className="p-8 text-center text-gray-400 text-xs font-bold space-y-1">
            <div>{t('noMatch')}</div>
            <div className="text-[10px] text-gray-500 font-normal">{t('noMatchHint')}</div>
          </div>
        ) : (
          filteredStocks.map((stock) => {
            const change = stock.price - stock.prevPrice;
            const pct = (change / stock.prevPrice) * 100;
            const isUp = change >= 0;
            const holding = holdings.find((h) => h.stockId === stock.id);
            const isFav = favorites.includes(stock.id);

            const pts = stock.history;
            const min = Math.min(...pts);
            const max = Math.max(...pts);
            const range = max - min || 1;
            const sparkCoords = pts
              .map((val, idx) => {
                const x = (idx / (pts.length - 1)) * 48;
                const y = 20 - ((val - min) / range) * 18;
                return `${x.toFixed(1)},${y.toFixed(1)}`;
              })
              .join(' ');

            return (
              <div
                key={stock.id}
                onClick={() => onSelectStock(stock)}
                className="p-3 hover:bg-[#222638] active:bg-[#282d42] transition-colors cursor-pointer flex items-center justify-between gap-3 group"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <button
                    onClick={(e) => onToggleFavorite(e, stock.id)}
                    className="p-1 text-amber-400 hover:scale-110 active:scale-95 transition-transform cursor-pointer flex-shrink-0"
                    title={isFav ? t('unfavorite') : t('favorite')}
                  >
                    <Star size={16} fill={isFav ? '#f59e0b' : 'none'} />
                  </button>

                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-white font-black text-xs truncate group-hover:text-amber-300 transition-colors">
                        {stockText(stock).name}
                      </span>
                      {holding && holding.shares > 0 && (
                        <span className="bg-amber-400 text-black text-[9px] font-black px-1 rounded border border-black flex-shrink-0">
                          {t('holding', { shares: holding.shares })}
                        </span>
                      )}
                    </div>
                    <div className="text-gray-400 text-[10px] font-mono mt-0.5 truncate">
                      {stock.code} · {stockText(stock).sector}
                    </div>
                  </div>
                </div>

                <div className="hidden sm:block w-14 h-6 flex-shrink-0">
                  <svg viewBox="0 0 48 20" className="w-full h-full overflow-visible">
                    <polyline fill="none" stroke={isUp ? '#ef4444' : '#10b981'} strokeWidth="1.5" points={sparkCoords} />
                  </svg>
                </div>

                <div className="text-right flex items-center gap-3 flex-shrink-0">
                  <div>
                    <div className="text-white font-black text-xs font-mono">
                      {stock.price.toFixed(2)} {CURRENCY.symbol}
                    </div>
                    <div className="text-[10px] text-gray-500 font-mono">{t('prev', { price: stock.prevPrice.toFixed(2) })}</div>
                  </div>

                  <div
                    className={`min-w-[62px] text-center font-mono font-black text-[11px] px-2 py-1 rounded-lg border flex items-center justify-center gap-0.5 ${
                      isUp ? 'bg-red-500/15 text-red-400 border-red-500/30' : 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                    }`}
                  >
                    {isUp ? '+' : ''}
                    {pct.toFixed(2)}%
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
