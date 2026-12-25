import React from 'react';
import { ArrowRight, Newspaper } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { StockItem, StockNewsItem, stockNewsText, stockText } from '../../lib/stockMarket';

/** 盘面快讯标签页属性 */
export interface StockNewsTabProps {
  newsFeed: StockNewsItem[];
  stocks: StockItem[];
  tradingDay: number;
  onSelectStock: (stock: StockItem) => void;
}

/** 证券交易所盘面快讯流 */
export const StockNewsTab: React.FC<StockNewsTabProps> = ({ newsFeed, stocks, tradingDay, onSelectStock }) => {
  const { t } = useTranslation('stock');

  return (
    <div className="bg-[#181b2a] border-2 border-black rounded-2xl p-3.5 shadow-[0_4px_0_#000] space-y-3 max-w-2xl mx-auto">
      <div className="text-white font-black text-xs border-b border-gray-800 pb-2 flex items-center justify-between">
        <span className="flex items-center gap-1.5">
          <Newspaper size={15} className="text-amber-400" />
          <span>{t('newsTitle')}</span>
        </span>
        <span className="text-gray-400 text-[10px] font-mono">{t('newsDay', { day: tradingDay })}</span>
      </div>

      <div className="space-y-2">
        {newsFeed.map((news) => {
          const linkedStock = news.stockId ? stocks.find((s) => s.id === news.stockId) : null;
          const nt = stockNewsText(news);

          return (
            <div key={news.id} className="bg-[#10121d] border border-black rounded-xl p-3 space-y-1.5">
              <div className="flex justify-between items-center">
                <span
                  className={`font-black text-xs ${
                    news.type === 'up' ? 'text-red-400' : news.type === 'down' ? 'text-emerald-400' : 'text-amber-300'
                  }`}
                >
                  {nt.title}
                </span>
                <span className="text-[9px] font-mono text-gray-500">{nt.time}</span>
              </div>
              <p className="text-gray-300 text-[11px] leading-relaxed">{nt.desc}</p>

              {linkedStock && (
                <div className="pt-1 flex justify-end">
                  <button
                    onClick={() => onSelectStock(linkedStock)}
                    className="text-[10px] text-amber-400 hover:text-amber-300 font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <span>{t('viewLinked', { name: stockText(linkedStock).name })}</span>
                    <ArrowRight size={11} />
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
