import React from 'react';
import { CheckCircle2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { CURRENCY } from '../../data/seasons';
import {
  HOUSING_CATEGORIES,
  HOUSING_CATEGORY_ALL,
  HousingSortOption,
  OwnedProperty,
  PropertyItem,
  calculateAnnualYield,
  calculateUnitPrice,
  propertyCategoryLabel,
  propertyText,
} from '../../lib/housing';

/** 房产市场标签页属性 */
export interface HousingMarketTabProps {
  properties: PropertyItem[];
  ownedProperties: OwnedProperty[];
  categoryFilter: string;
  onCategoryChange: (cat: string) => void;
  sortBy: HousingSortOption;
  onSortByChange: (sortBy: HousingSortOption) => void;
  isRegistered: boolean;
  coins: number;
  onSelectDetail: (item: PropertyItem) => void;
  onRent: (item: PropertyItem) => void;
  onBuy: (item: PropertyItem) => void;
}

/** 房产市场浏览与筛选列表 */
export const HousingMarketTab: React.FC<HousingMarketTabProps> = ({
  properties,
  ownedProperties,
  categoryFilter,
  onCategoryChange,
  sortBy,
  onSortByChange,
  isRegistered,
  coins,
  onSelectDetail,
  onRent,
  onBuy,
}) => {
  const { t } = useTranslation('housing');

  return (
    <div className="space-y-3.5">
      <div className="space-y-2.5">
        <div className="flex items-center gap-2 overflow-x-auto pb-1.5 no-scrollbar text-xs font-bold">
          {HOUSING_CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => onCategoryChange(cat)}
              className={`px-3.5 py-1.5 rounded-xl border-2 border-black transition-all cursor-pointer whitespace-nowrap shadow-[0_2px_0_#000] active:translate-y-0.5 text-xs ${
                categoryFilter === cat ? 'bg-amber-400 text-black font-black' : 'bg-[#222534] text-gray-400 hover:text-white'
              }`}
            >
              {cat === HOUSING_CATEGORY_ALL ? t('all') : propertyCategoryLabel(cat)}
            </button>
          ))}
        </div>

        <div className="flex items-center justify-between text-xs px-1 text-gray-400">
          <span className="font-mono text-xs">{t('list.count', { count: properties.length })}</span>
          <div className="flex items-center gap-1.5">
            <span className="text-xs">{t('list.sort')}</span>
            <select
              value={sortBy}
              onChange={(e) => onSortByChange(e.target.value as HousingSortOption)}
              aria-label={t('list.sortLabel')}
              className="bg-[#222534] border border-black rounded-xl px-2.5 py-1 text-gray-200 text-xs font-medium cursor-pointer focus:outline-none focus:border-amber-400"
            >
              <option value="default">{t('list.sorts.default')}</option>
              <option value="price_asc">{t('list.sorts.price_asc')}</option>
              <option value="price_desc">{t('list.sorts.price_desc')}</option>
              <option value="yield_desc">{t('list.sorts.yield_desc')}</option>
              <option value="unit_price_asc">{t('list.sorts.unit_price_asc')}</option>
            </select>
          </div>
        </div>
      </div>

      <div className="space-y-3.5">
        {properties.map((item) => {
          const pt = propertyText(item);
          const isOwned = ownedProperties.some((p) => p.propertyId === item.id);
          const unitPrice = calculateUnitPrice(item);
          const annualYield = calculateAnnualYield(item);

          return (
            <div
              key={item.id}
              className="bg-[#202331] border-2 border-black rounded-2xl p-4 sm:p-4.5 shadow-[0_3px_0_#000] space-y-3.5 transition-all hover:border-amber-400/70"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-white font-black text-sm sm:text-base tracking-wide truncate">{pt.title}</h3>
                    <span className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-[#2b2f42] text-gray-300 border border-black/40">
                      {pt.category}
                    </span>
                    <span className="text-[10px] font-mono font-medium px-1.5 py-0.5 rounded-md bg-emerald-950/60 text-emerald-300 border border-emerald-500/30">
                      {t('list.onSale')}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 text-xs text-gray-400 font-mono mt-1.5 flex-wrap">
                    <span className="text-gray-200 font-bold">{pt.layout}</span>
                    <span className="text-gray-500">|</span>
                    <span className="text-gray-200 font-bold">{item.area} ㎡</span>
                    <span className="text-gray-500">|</span>
                    <span>{pt.orientation}</span>
                    <span className="text-gray-500">|</span>
                    <span>{pt.district}</span>
                    <span className="text-gray-500">|</span>
                    <span>{pt.floor}</span>
                  </div>
                </div>

                <div className="text-right flex-shrink-0">
                  <div className="text-amber-300 font-mono font-black text-base sm:text-lg">
                    {item.price.toLocaleString()} {CURRENCY.symbol}
                  </div>
                  <div className="text-gray-400 text-[10px] font-mono mt-0.5">
                    {t('list.unitPrice', { price: unitPrice.toLocaleString(), symbol: CURRENCY.symbol })}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5 text-[10px]">
                {pt.tags.map((tag, i) => (
                  <span key={i} className="bg-[#171924] text-gray-300 px-2.5 py-1 rounded-lg border border-black/60 font-medium">
                    {tag}
                  </span>
                ))}
                <span className="bg-[#171924] text-emerald-300 px-2.5 py-1 rounded-lg border border-black/60 font-mono">
                  {t('list.yield', { yield: annualYield })}
                </span>
              </div>

              <div className="bg-[#161823] p-3 rounded-xl border border-black/60 grid grid-cols-2 gap-3 text-xs font-mono">
                <div>
                  <span className="text-gray-400 text-[10px]">{t('list.baseRent')}</span>
                  <span className="text-emerald-400 font-bold ml-1">
                    {t('perMonth', { amount: item.rentPerMonth.toLocaleString(), symbol: CURRENCY.symbol })}
                  </span>
                </div>
                <div>
                  <span className="text-gray-400 text-[10px]">{t('list.comfort')}</span>
                  <span className="text-blue-300 font-bold ml-1">{t('list.comfortValue', { bonus: item.comfortBonus })}</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between pt-2.5 border-t border-black/40 gap-2">
                <div className="text-xs text-gray-400 font-mono">
                  {isOwned ? (
                    <span className="text-emerald-400 font-bold flex items-center gap-1.5">
                      <CheckCircle2 size={14} />
                      <span>{t('list.owned')}</span>
                    </span>
                  ) : (
                    <span className="text-gray-400 text-xs">{t('freehold')}</span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5 ml-auto">
                  <button
                    type="button"
                    onClick={() => onSelectDetail(item)}
                    className="px-2.5 py-1.5 rounded-xl border border-black bg-[#2c3044] hover:bg-[#383d57] text-gray-200 text-[11px] sm:text-xs font-bold shadow-[0_2px_0_#000] active:translate-y-0.5 cursor-pointer whitespace-nowrap"
                  >
                    {t('list.detail')}
                  </button>

                  <button
                    type="button"
                    onClick={() => onRent(item)}
                    disabled={!isRegistered || isOwned}
                    className={`px-2.5 py-1.5 rounded-xl border-2 border-black text-[11px] sm:text-xs font-bold shadow-[0_2px_0_#000] active:translate-y-0.5 transition-all whitespace-nowrap ${
                      !isRegistered || isOwned
                        ? 'bg-gray-700 text-gray-400 border-gray-600 cursor-not-allowed opacity-60'
                        : 'bg-[#2b2f42] hover:bg-[#363c55] text-white cursor-pointer'
                    }`}
                  >
                    {t('list.rent', { amount: item.rentPerMonth, symbol: CURRENCY.symbol })}
                  </button>

                  <button
                    type="button"
                    onClick={() => onBuy(item)}
                    disabled={!isRegistered || coins < item.price}
                    className={`px-3 py-1.5 rounded-xl border-2 border-black text-[11px] sm:text-xs font-black shadow-[0_2px_0_#000] active:translate-y-0.5 transition-all flex items-center gap-1 whitespace-nowrap ${
                      !isRegistered || coins < item.price
                        ? 'bg-gray-700 text-gray-400 border-gray-600 cursor-not-allowed opacity-60'
                        : 'bg-amber-400 hover:bg-amber-300 text-black cursor-pointer'
                    }`}
                  >
                    <span>{t('list.buy')}</span>
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
