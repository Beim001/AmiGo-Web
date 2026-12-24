import React from 'react';
import { useTranslation } from 'react-i18next';
import { CURRENCY } from '../../data/seasons';
import { StockTradeLog, tradeLogText } from '../../lib/stockMarket';

/** 股票成交流水标签页属性 */
export interface StockLogsTabProps {
  tradeLogs: StockTradeLog[];
}

/** 证券成交流水明细列表 */
export const StockLogsTab: React.FC<StockLogsTabProps> = ({ tradeLogs }) => {
  const { t } = useTranslation('stock');

  return (
    <div className="bg-[#181b2a] border-2 border-black rounded-2xl p-3.5 shadow-[0_4px_0_#000] space-y-3 max-w-2xl mx-auto">
      <div className="text-white font-black text-xs border-b border-gray-800 pb-2 flex items-center justify-between">
        <span>{t('logsTitle')}</span>
        <span className="text-gray-400 text-[10px] font-mono">{t('logsCount', { count: tradeLogs.length })}</span>
      </div>

      {tradeLogs.length === 0 ? (
        <div className="py-8 text-center text-gray-500 text-xs font-bold">{t('noLogs')}</div>
      ) : (
        <div className="bg-[#10121d] border border-black rounded-xl divide-y divide-black/60">
          {tradeLogs.map((log) => {
            const lt = tradeLogText(log);
            return (
              <div key={log.id} className="p-2.5 flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`text-[9px] font-black px-1.5 py-0.2 rounded border border-black ${
                        log.type === 'buy' ? 'bg-red-500 text-black' : 'bg-emerald-500 text-black'
                      }`}
                    >
                      {log.type === 'buy' ? t('buy') : t('sell')}
                    </span>
                    <span className="text-white font-black text-xs">{lt.stockName}</span>
                  </div>
                  <div className="text-gray-400 text-[10px] font-mono mt-0.5">
                    {t('logDetail', {
                      shares: log.shares.toLocaleString(),
                      price: log.price.toFixed(2),
                      time: lt.time,
                      symbol: CURRENCY.symbol,
                    })}
                  </div>
                </div>

                <div className={`font-black font-mono text-xs ${log.type === 'buy' ? 'text-red-400' : 'text-emerald-400'}`}>
                  {log.type === 'buy' ? `-${log.total.toLocaleString()}` : `+${log.total.toLocaleString()}`} {CURRENCY.symbol}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
