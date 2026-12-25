import React from 'react';
import { BarChart2, Wallet } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { CURRENCY } from '../../data/seasons';
import { StockHolding, StockItem, stockText } from '../../lib/stockMarket';
import { PortfolioSummary } from '../../lib/stockTrading';

/** 我的持仓标签页属性 */
export interface StockPortfolioTabProps {
  holdings: StockHolding[];
  stocks: StockItem[];
  summary: PortfolioSummary;
  onSelectStock: (stock: StockItem) => void;
  onClosePosition: (stock: StockItem, shares: number) => void;
}

/** 证券持仓资产汇总与持仓个股列表 */
export const StockPortfolioTab: React.FC<StockPortfolioTabProps> = ({
  holdings,
  stocks,
  summary,
  onSelectStock,
  onClosePosition,
}) => {
  const { t } = useTranslation('stock');

  return (
    <div className="space-y-3 max-w-2xl mx-auto">
      <div className="bg-[#181b2a] border-2 border-black rounded-2xl p-4 shadow-[0_4px_0_#000] relative space-y-3">
        <div className="flex items-center justify-between border-b border-gray-800 pb-2">
          <span className="text-white font-black text-xs flex items-center gap-1.5">
            <Wallet size={15} className="text-amber-400" />
            <span>{t('portfolio')}</span>
          </span>
          <span className="text-amber-300 font-mono text-xs font-bold">{t('holdingCount', { count: holdings.length })}</span>
        </div>

        <div className="grid grid-cols-2 gap-3 pt-1">
          <div className="bg-[#10121d] p-3 rounded-xl border border-black">
            <div className="text-gray-400 text-[10px] font-bold">{t('marketValue')}</div>
            <div className="text-white text-lg font-black font-mono mt-0.5">
              {summary.totalMarketValue.toLocaleString()} {CURRENCY.symbol}
            </div>
          </div>

          <div className="bg-[#10121d] p-3 rounded-xl border border-black">
            <div className="text-gray-400 text-[10px] font-bold">{t('floatingPL')}</div>
            <div
              className={`text-lg font-black font-mono mt-0.5 ${
                summary.totalFloatProfit >= 0 ? 'text-red-400' : 'text-emerald-400'
              }`}
            >
              {summary.totalFloatProfit >= 0 ? `+${summary.totalFloatProfit.toLocaleString()}` : summary.totalFloatProfit.toLocaleString()}{' '}
              {CURRENCY.symbol}
              <span className="text-[10px] font-bold ml-1">
                ({summary.totalProfitPercent >= 0 ? '+' : ''}
                {summary.totalProfitPercent.toFixed(2)}%)
              </span>
            </div>
          </div>
        </div>
      </div>

      {holdings.length === 0 ? (
        <div className="bg-[#181b2a] border-2 border-black rounded-2xl p-8 text-center text-gray-400 space-y-2">
          <BarChart2 size={32} className="mx-auto text-gray-600 mb-1" />
          <div className="text-xs font-bold text-gray-300">{t('noHoldings')}</div>
          <p className="text-[10px] text-gray-500">{t('noHoldingsHint')}</p>
        </div>
      ) : (
        <div className="bg-[#181b2a] border-2 border-black rounded-2xl overflow-hidden shadow-[0_4px_0_#000] divide-y divide-black/60">
          {holdings.map((h) => {
            const stock = stocks.find((s) => s.id === h.stockId);
            if (!stock) {
              return null;
            }
            const currentMarketVal = h.shares * stock.price;
            const floatProfit = currentMarketVal - h.shares * h.avgCost;
            const floatPct = ((stock.price - h.avgCost) / h.avgCost) * 100;
            const isUp = floatProfit >= 0;

            return (
              <div key={h.stockId} className="p-3.5 space-y-2.5 hover:bg-[#202436]/50 transition-colors">
                <div className="flex justify-between items-start">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-white font-black text-xs">{stockText(stock).name}</span>
                      <span className="bg-[#10121d] text-amber-400 text-[9px] font-mono px-1 rounded border border-amber-500/40">
                        {stock.code}
                      </span>
                    </div>
                    <div className="text-gray-400 text-[10px] font-mono mt-0.5">
                      {t('holdingDetail', { shares: h.shares.toLocaleString(), cost: h.avgCost.toFixed(2), symbol: CURRENCY.symbol })}
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="text-white font-black text-xs font-mono">
                      {currentMarketVal.toLocaleString()} {CURRENCY.symbol}
                    </div>
                    <div className={`text-[10px] font-mono font-black mt-0.5 ${isUp ? 'text-red-400' : 'text-emerald-400'}`}>
                      {isUp ? `+${floatProfit.toFixed(0)} ${CURRENCY.symbol}` : `${floatProfit.toFixed(0)} ${CURRENCY.symbol}`} (
                      {isUp ? '+' : ''}
                      {floatPct.toFixed(2)}%)
                    </div>
                  </div>
                </div>

                <div className="flex gap-2">
                  <button
                    onClick={() => onSelectStock(stock)}
                    className="flex-1 bg-amber-400 hover:bg-amber-300 text-black text-[11px] font-black py-1.5 rounded-xl border border-black shadow-[0_1px_0_#000] cursor-pointer"
                  >
                    {t('addOrView')}
                  </button>
                  <button
                    onClick={() => onClosePosition(stock, h.shares)}
                    className="bg-emerald-500 hover:bg-emerald-400 text-black text-[11px] font-black px-4 py-1.5 rounded-xl border border-black shadow-[0_1px_0_#000] cursor-pointer"
                  >
                    {t('closeAll')}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
