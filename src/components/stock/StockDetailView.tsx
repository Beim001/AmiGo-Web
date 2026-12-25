import React, { useState } from 'react';
import { ArrowDownRight, ArrowUpRight, BarChart2, Star } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { CURRENCY } from '../../data/seasons';
import { StockItem, stockText } from '../../lib/stockMarket';

/** 个股详情与交易台视图属性 */
export interface StockDetailViewProps {
  stock: StockItem;
  isFavorite: boolean;
  coins: number;
  currentHoldingShares: number;
  onToggleFavorite: (e: React.MouseEvent, stockId: string) => void;
  onBuy: (stock: StockItem, shares: number) => void;
  onSell: (stock: StockItem, shares: number) => void;
}

/** 个股详情页：展示行情指标、分时/K 线走势图及买卖下单面板 */
export const StockDetailView: React.FC<StockDetailViewProps> = ({
  stock,
  isFavorite,
  coins,
  currentHoldingShares,
  onToggleFavorite,
  onBuy,
  onSell,
}) => {
  const { t } = useTranslation('stock');
  const [orderType, setOrderType] = useState<'buy' | 'sell'>('buy');
  const [tradeSharesInput, setTradeSharesInput] = useState('100');
  const [chartMode, setChartMode] = useState<'line' | 'candlestick'>('line');
  const [hoveredDataPoint, setHoveredDataPoint] = useState<{ day: number; price: number } | null>(null);

  const st = stockText(stock);
  const change = stock.price - stock.prevPrice;
  const pct = (change / stock.prevPrice) * 100;
  const isUp = change >= 0;

  const maxBuyShares = Math.floor(coins / stock.price);
  const maxSellShares = currentHoldingShares;
  const count = parseInt(tradeSharesInput, 10) || 0;
  const totalEstimated = Math.round(count * stock.price);
  const canExecute = orderType === 'buy' ? count > 0 && coins >= totalEstimated : count > 0 && currentHoldingShares >= count;

  const pts = stock.history;
  const min = Math.min(...pts) * 0.96;
  const max = Math.max(...pts) * 1.04;
  const range = max - min || 1;
  const width = 380;
  const height = 130;
  const coords = pts.map((val, idx) => ({
    x: (idx / (pts.length - 1)) * (width - 24) + 12,
    y: height - ((val - min) / range) * (height - 24) - 12,
    val,
    day: idx + 1,
  }));
  const polylineStr = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  const areaStr = `12,${height} ${polylineStr} ${width - 12},${height}`;

  return (
    <div className="space-y-3 animate-in fade-in zoom-in-95 duration-150 max-w-2xl mx-auto">
      <div className="bg-[#181b2a] border-2 border-black rounded-2xl p-4 shadow-[0_4px_0_#000] relative overflow-hidden">
        <div className="flex justify-between items-start">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-white font-black text-lg tracking-wide">{st.name}</span>
              <span className="bg-[#10121d] text-amber-400 text-[10px] font-mono font-black px-2 py-0.5 rounded border border-amber-500/40">
                {stock.code}
              </span>
              <span className="bg-purple-950/80 text-purple-300 text-[10px] font-bold px-2 py-0.5 rounded border border-purple-500/40">
                {t('sectorBoard', { sector: st.sector })}
              </span>
              <span className="bg-[#121522] text-gray-400 text-[10px] font-mono px-1.5 py-0.5 rounded border border-black">
                {t('mainBoard')}
              </span>
            </div>
            <p className="text-gray-300 text-xs font-medium leading-relaxed max-w-md">{st.desc}</p>
          </div>

          <button
            onClick={(e) => onToggleFavorite(e, stock.id)}
            className="p-2 bg-[#23273a] hover:bg-[#2e334a] border-2 border-black rounded-xl text-amber-400 flex items-center gap-1 cursor-pointer shadow-[0_2px_0_#000] active:translate-y-0.5 transition-all text-xs font-black flex-shrink-0"
          >
            <Star size={15} fill={isFavorite ? '#f59e0b' : 'none'} />
            <span>{isFavorite ? t('favorited') : t('follow')}</span>
          </button>
        </div>

        <div className="mt-3.5 pt-3 border-t border-gray-800 flex items-end justify-between">
          <div>
            <span className="text-gray-400 text-[10px] font-bold block">{t('price', { symbol: CURRENCY.symbol })}</span>
            <div className="text-amber-300 text-2xl sm:text-3xl font-black font-mono tracking-tight mt-0.5">
              {stock.price.toFixed(2)} {CURRENCY.symbol}
            </div>
          </div>

          <div className="text-right">
            <span className="text-gray-400 text-[10px] font-bold block">{t('dailyChange')}</span>
            <div
              className={`text-base sm:text-lg font-black font-mono mt-0.5 flex items-center justify-end ${
                isUp ? 'text-red-400' : 'text-emerald-400'
              }`}
            >
              {isUp ? <ArrowUpRight size={18} /> : <ArrowDownRight size={18} />}
              {isUp ? `+${change.toFixed(2)} (+${pct.toFixed(2)}%)` : `${change.toFixed(2)} (${pct.toFixed(2)}%)`}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-4 gap-2 mt-3 pt-3 border-t border-gray-800 text-center font-mono">
          <div className="bg-[#10121d] p-2 rounded-xl border border-black">
            <div className="text-[9px] text-gray-400 font-bold font-sans">{t('high')}</div>
            <div className="text-red-400 font-black text-xs mt-0.5">{stock.highPrice.toFixed(2)}</div>
          </div>
          <div className="bg-[#10121d] p-2 rounded-xl border border-black">
            <div className="text-[9px] text-gray-400 font-bold font-sans">{t('low')}</div>
            <div className="text-emerald-400 font-black text-xs mt-0.5">{stock.lowPrice.toFixed(2)}</div>
          </div>
          <div className="bg-[#10121d] p-2 rounded-xl border border-black">
            <div className="text-[9px] text-gray-400 font-bold font-sans">{t('prevClose')}</div>
            <div className="text-gray-300 font-black text-xs mt-0.5">{stock.prevPrice.toFixed(2)}</div>
          </div>
          <div className="bg-[#10121d] p-2 rounded-xl border border-black">
            <div className="text-[9px] text-gray-400 font-bold font-sans">{t('volume')}</div>
            <div className="text-amber-300 font-black text-xs mt-0.5">{t('wan', { n: (stock.volume / 10000).toFixed(0) })}</div>
          </div>
        </div>
      </div>

      <div className="bg-[#181b2a] border-2 border-black rounded-2xl p-3.5 shadow-[0_4px_0_#000] space-y-2">
        <div className="flex justify-between items-center text-xs font-black text-gray-300 border-b border-gray-800 pb-2">
          <div className="flex items-center gap-2">
            <BarChart2 size={15} className="text-amber-400" />
            <span>{t('trend')}</span>
          </div>

          <div className="flex items-center gap-1 bg-[#10121d] p-0.5 rounded-lg border border-black">
            <button
              onClick={() => setChartMode('line')}
              className={`px-2 py-0.5 rounded text-[10px] font-bold transition-all ${
                chartMode === 'line' ? 'bg-amber-400 text-black' : 'text-gray-400 hover:text-white'
              }`}
            >
              {t('intraday')}
            </button>
            <button
              onClick={() => setChartMode('candlestick')}
              className={`px-2 py-0.5 rounded text-[10px] font-bold transition-all ${
                chartMode === 'candlestick' ? 'bg-amber-400 text-black' : 'text-gray-400 hover:text-white'
              }`}
            >
              {t('kline')}
            </button>
          </div>
        </div>

        <div className="h-44 w-full relative pt-2 pb-1 px-2 flex flex-col justify-end bg-[#10121d]/80 rounded-xl border border-black/80">
          <div className="relative w-full h-full">
            <div className="absolute top-1 right-2 text-[9px] font-mono text-gray-500">
              {t('chartHigh', { price: max.toFixed(1), symbol: CURRENCY.symbol })}
            </div>
            <div className="absolute bottom-1 right-2 text-[9px] font-mono text-gray-500">
              {t('chartLow', { price: min.toFixed(1), symbol: CURRENCY.symbol })}
            </div>

            {hoveredDataPoint && (
              <div className="absolute top-1 left-2 bg-[#23273a] text-amber-300 border border-amber-500/40 text-[10px] font-mono px-2 py-0.5 rounded shadow z-10">
                {t('chartPoint', { day: hoveredDataPoint.day, price: hoveredDataPoint.price.toFixed(2), symbol: CURRENCY.symbol })}
              </div>
            )}

            <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-full overflow-visible">
              <defs>
                <linearGradient id="chartGlow" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.4" />
                  <stop offset="100%" stopColor="#f59e0b" stopOpacity="0.0" />
                </linearGradient>
              </defs>

              <line x1="12" y1={height * 0.25} x2={width - 12} y2={height * 0.25} stroke="#222738" strokeDasharray="3,3" />
              <line x1="12" y1={height * 0.5} x2={width - 12} y2={height * 0.5} stroke="#222738" strokeDasharray="3,3" />
              <line x1="12" y1={height * 0.75} x2={width - 12} y2={height * 0.75} stroke="#222738" strokeDasharray="3,3" />

              {chartMode === 'line' ? (
                <>
                  <polygon points={areaStr} fill="url(#chartGlow)" />
                  <polyline
                    fill="none"
                    stroke="#f59e0b"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={polylineStr}
                  />
                  {coords.map((c, idx) => {
                    const isLast = idx === coords.length - 1;
                    return (
                      <g
                        key={idx}
                        onMouseEnter={() => setHoveredDataPoint({ day: c.day, price: c.val })}
                        onMouseLeave={() => setHoveredDataPoint(null)}
                        className="cursor-pointer"
                      >
                        <circle
                          cx={c.x}
                          cy={c.y}
                          r={isLast ? '5' : '3.5'}
                          className={isLast ? 'fill-red-400 stroke-black stroke-2' : 'fill-amber-400 hover:fill-white'}
                        />
                      </g>
                    );
                  })}
                </>
              ) : (
                coords.map((c, idx) => {
                  const prevVal = idx > 0 ? coords[idx - 1].val : c.val * 0.98;
                  const isBullish = c.val >= prevVal;
                  const candleColor = isBullish ? '#ef4444' : '#10b981';
                  const openY = height - ((prevVal - min) / range) * (height - 24) - 12;
                  const closeY = c.y;
                  const highY = Math.min(openY, closeY) - 5;
                  const lowY = Math.max(openY, closeY) + 5;
                  const barTop = Math.min(openY, closeY);
                  const barHeight = Math.max(4, Math.abs(closeY - openY));

                  return (
                    <g
                      key={`candle-${idx}`}
                      onMouseEnter={() => setHoveredDataPoint({ day: c.day, price: c.val })}
                      onMouseLeave={() => setHoveredDataPoint(null)}
                      className="cursor-pointer"
                    >
                      <line x1={c.x} y1={highY} x2={c.x} y2={lowY} stroke={candleColor} strokeWidth="1.5" />
                      <rect x={c.x - 6} y={barTop} width="12" height={barHeight} fill={candleColor} rx="1" className="hover:opacity-80" />
                    </g>
                  );
                })
              )}
            </svg>
          </div>
        </div>
      </div>

      <div className="bg-[#181b2a] border-2 border-black rounded-2xl p-4 shadow-[0_4px_0_#000] space-y-3.5">
        <div className="grid grid-cols-2 bg-[#10121d] p-1 rounded-xl border-2 border-black gap-1">
          <button
            onClick={() => setOrderType('buy')}
            className={`py-2 px-2 text-[11px] sm:text-xs font-black rounded-lg transition-all leading-tight flex items-center justify-center gap-1 cursor-pointer ${
              orderType === 'buy' ? 'bg-red-500 text-black shadow-[0_2px_0_#000]' : 'text-gray-400 hover:text-white'
            }`}
          >
            <ArrowUpRight size={14} className="shrink-0" />
            <span>{t('buyTab')}</span>
          </button>
          <button
            onClick={() => setOrderType('sell')}
            className={`py-2 px-2 text-[11px] sm:text-xs font-black rounded-lg transition-all leading-tight flex items-center justify-center gap-1 cursor-pointer ${
              orderType === 'sell' ? 'bg-emerald-500 text-black shadow-[0_2px_0_#000]' : 'text-gray-400 hover:text-white'
            }`}
          >
            <ArrowDownRight size={14} className="shrink-0" />
            <span>{t('sellTab')}</span>
          </button>
        </div>

        <div className="flex items-center justify-between text-xs bg-[#10121d] p-2.5 rounded-xl border border-black font-mono">
          <span className="text-gray-400">{orderType === 'buy' ? t('availableCash') : t('availableShares')}</span>
          <span className="text-amber-300 font-bold">
            {orderType === 'buy'
              ? `${coins.toLocaleString()} ${CURRENCY.symbol}`
              : t('shares', { count: currentHoldingShares.toLocaleString() })}
          </span>
        </div>

        <div className="space-y-2">
          <div className="flex justify-between items-center text-xs font-bold text-gray-300">
            <span>{t('orderShares')}</span>
            <span className="text-gray-400 text-[10px] font-mono">
              {orderType === 'buy' ? t('maxBuy') : t('maxSell')}{' '}
              <strong className="text-white">
                {t('shares', { count: orderType === 'buy' ? maxBuyShares.toLocaleString() : maxSellShares.toLocaleString() })}
              </strong>
            </span>
          </div>

          <div className="flex gap-2">
            <input
              type="number"
              value={tradeSharesInput}
              onChange={(e) => setTradeSharesInput(e.target.value)}
              placeholder={t('sharesPlaceholder')}
              className="w-36 bg-[#10121d] text-white font-black font-mono text-sm px-3 py-2 rounded-xl border-2 border-black focus:border-amber-400 focus:outline-none flex-shrink-0"
            />
            <div className="grid grid-cols-3 gap-1.5 flex-1">
              {[100, 500, 1000].map((num) => (
                <button
                  key={num}
                  onClick={() => {
                    const current = parseInt(tradeSharesInput, 10) || 0;
                    setTradeSharesInput((current + num).toString());
                  }}
                  className="bg-[#23273a] hover:bg-[#2f344e] text-amber-300 font-black text-xs py-2 rounded-xl border border-black shadow-[0_2px_0_#000] active:translate-y-0.5 cursor-pointer text-center transition-all"
                >
                  +{num}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-4 gap-1.5">
          {[
            { label: t('positions.p25'), ratio: 0.25 },
            { label: t('positions.p50'), ratio: 0.5 },
            { label: t('positions.p75'), ratio: 0.75 },
            { label: t('positions.p100'), ratio: 1 },
          ].map((pos) => (
            <button
              key={pos.label}
              onClick={() => {
                const maxBase = orderType === 'buy' ? maxBuyShares : maxSellShares;
                const targetShares = Math.max(0, Math.floor(maxBase * pos.ratio));
                setTradeSharesInput(targetShares.toString());
              }}
              className="bg-[#10121d] hover:bg-amber-400/20 hover:border-amber-400 text-amber-300 font-black text-xs py-1.5 rounded-xl border border-black shadow-[0_1px_0_#000] active:translate-y-0.5 cursor-pointer text-center transition-all"
            >
              {pos.label}
            </button>
          ))}
        </div>

        <div className="bg-[#10121d] p-3 rounded-xl border border-black space-y-1.5 text-xs font-mono">
          <div className="flex justify-between text-gray-300 font-bold font-sans">
            <span>{t('orderPrice')}</span>
            <span className="text-white font-black">
              {stock.price.toFixed(2)} {CURRENCY.symbol}
            </span>
          </div>
          <div className="flex justify-between text-gray-300 font-bold font-sans">
            <span>{orderType === 'buy' ? t('estimatedCost') : t('estimatedRevenue')}</span>
            <span className="text-amber-400 font-black text-sm">
              {totalEstimated.toLocaleString()} {CURRENCY.symbol}
            </span>
          </div>

          <button
            onClick={() => {
              if (orderType === 'buy') {
                onBuy(stock, count);
              } else {
                onSell(stock, count);
              }
            }}
            disabled={!canExecute}
            className={`w-full font-black text-xs py-3 rounded-xl border-2 border-black shadow-[0_3px_0_#000] active:translate-y-0.5 flex items-center justify-center gap-1.5 transition-all cursor-pointer mt-2 ${
              !canExecute
                ? 'bg-gray-700 text-gray-400 border-gray-600 cursor-not-allowed opacity-60'
                : orderType === 'buy'
                ? 'bg-red-500 hover:bg-red-400 text-black'
                : 'bg-emerald-500 hover:bg-emerald-400 text-black'
            }`}
          >
            {orderType === 'buy' ? <ArrowUpRight size={16} /> : <ArrowDownRight size={16} />}
            <span>
              {t(orderType === 'buy' ? 'confirmBuy' : 'confirmSell', {
                amount: totalEstimated.toLocaleString(),
                symbol: CURRENCY.symbol,
              })}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
