import React from 'react';
import { Building2, CheckCircle2, Coins, FileCheck, Home, Info, Key, Sparkles } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { CURRENCY } from '../../data/seasons';
import {
  CurrentRental,
  OwnedProperty,
  PropertyItem,
  RENT_DEPOSIT_MONTHS,
  calculateAnnualYield,
  calculateUnitPrice,
  propertyText,
} from '../../lib/housing';

/** 房源详情视图属性 */
export interface PropertyDetailViewProps {
  property: PropertyItem;
  ownedProperties: OwnedProperty[];
  currentRental: CurrentRental | null;
  isRegistered: boolean;
  coins: number;
  onBack: () => void;
  onGoManageOwned: () => void;
  onRent: (item: PropertyItem) => void;
  onBuy: (item: PropertyItem) => void;
}

/** 房源详情页：展示价格指标、建筑参数、设施亮点与租购操作栏 */
export const PropertyDetailView: React.FC<PropertyDetailViewProps> = ({
  property,
  ownedProperties,
  currentRental,
  isRegistered,
  coins,
  onBack,
  onGoManageOwned,
  onRent,
  onBuy,
}) => {
  const { t } = useTranslation('housing');
  const pt = propertyText(property);
  const isOwned = ownedProperties.some((p) => p.propertyId === property.id);
  const unitPrice = calculateUnitPrice(property);
  const annualYield = calculateAnnualYield(property);
  const isCurrentRenting = currentRental && currentRental.propertyId === property.id;

  return (
    <div className="space-y-4 max-w-2xl mx-auto pb-6">
      <div className="bg-[#202331] border-2 border-black rounded-2xl p-4 sm:p-5 shadow-[0_3px_0_#000] space-y-4">
        <div className="flex items-start justify-between gap-3 border-b border-black/60 pb-3">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] font-medium px-2.5 py-0.5 rounded-md bg-[#2b2f42] text-gray-200 border border-black/40">
                {pt.category}
              </span>
              <span className="text-[10px] font-mono font-medium px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-300 border border-amber-500/40">
                {pt.district}
              </span>
              {isOwned ? (
                <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-emerald-950/60 text-emerald-300 border border-emerald-500/30 flex items-center gap-1">
                  <CheckCircle2 size={12} />
                  <span>{t('badge.owned')}</span>
                </span>
              ) : isCurrentRenting ? (
                <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-blue-950/60 text-blue-300 border border-blue-500/30 flex items-center gap-1">
                  <Key size={12} />
                  <span>{t('badge.renting')}</span>
                </span>
              ) : (
                <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-emerald-950/60 text-emerald-300 border border-emerald-500/30">
                  {t('badge.onSale')}
                </span>
              )}
            </div>
            <h2 className="text-white font-black text-lg sm:text-xl tracking-wide">{pt.title}</h2>
          </div>
        </div>

        <div className="bg-[#161823] p-4 rounded-2xl border border-black grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono shadow-inner">
          <div className="space-y-0.5">
            <div className="text-gray-400 text-[10px] font-sans">{t('detail.totalPrice')}</div>
            <div className="text-amber-300 font-black text-base sm:text-lg truncate">
              {property.price.toLocaleString()} {CURRENCY.symbol}
            </div>
          </div>
          <div className="space-y-0.5">
            <div className="text-gray-400 text-[10px] font-sans">{t('detail.unitPrice')}</div>
            <div className="text-gray-200 font-bold text-sm sm:text-base">
              {unitPrice.toLocaleString()} {CURRENCY.symbol}/㎡
            </div>
          </div>
          <div className="space-y-0.5">
            <div className="text-gray-400 text-[10px] font-sans">{t('detail.baseRent')}</div>
            <div className="text-emerald-400 font-bold text-sm sm:text-base">
              {t('perMonth', { amount: property.rentPerMonth.toLocaleString(), symbol: CURRENCY.symbol })}
            </div>
          </div>
          <div className="space-y-0.5">
            <div className="text-gray-400 text-[10px] font-sans">{t('detail.yield')}</div>
            <div className="text-purple-300 font-bold text-sm sm:text-base">~{annualYield}%</div>
          </div>
        </div>
      </div>

      <div className="bg-[#202331] border-2 border-black rounded-2xl p-4 sm:p-5 shadow-[0_3px_0_#000] space-y-3">
        <div className="flex items-center gap-2 text-xs font-black text-white border-b border-black/60 pb-2.5">
          <Building2 size={16} className="text-amber-400" />
          <span>{t('detail.specs')}</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs font-sans">
          <div className="bg-[#161823] p-2.5 rounded-xl border border-black space-y-0.5">
            <span className="text-gray-400 text-[10px]">{t('detail.area')}</span>
            <div className="font-mono font-bold text-white text-sm">{property.area} ㎡</div>
          </div>
          <div className="bg-[#161823] p-2.5 rounded-xl border border-black space-y-0.5">
            <span className="text-gray-400 text-[10px]">{t('detail.layout')}</span>
            <div className="font-bold text-white text-sm">{pt.layout}</div>
          </div>
          <div className="bg-[#161823] p-2.5 rounded-xl border border-black space-y-0.5">
            <span className="text-gray-400 text-[10px]">{t('detail.orientation')}</span>
            <div className="font-bold text-white text-sm">{pt.orientation}</div>
          </div>
          <div className="bg-[#161823] p-2.5 rounded-xl border border-black space-y-0.5">
            <span className="text-gray-400 text-[10px]">{t('detail.floor')}</span>
            <div className="font-bold text-white text-sm">{pt.floor}</div>
          </div>
          <div className="bg-[#161823] p-2.5 rounded-xl border border-black space-y-0.5">
            <span className="text-gray-400 text-[10px]">{t('detail.comfort')}</span>
            <div className="font-bold text-blue-300 text-sm">{t('detail.comfortValue', { bonus: property.comfortBonus })}</div>
          </div>
          <div className="bg-[#161823] p-2.5 rounded-xl border border-black space-y-0.5">
            <span className="text-gray-400 text-[10px]">{t('detail.ownership')}</span>
            <div className="font-bold text-amber-300 text-sm">{t('freehold')}</div>
          </div>
        </div>
      </div>

      <div className="bg-[#202331] border-2 border-black rounded-2xl p-4 sm:p-5 shadow-[0_3px_0_#000] space-y-2.5 text-xs">
        <div className="flex items-center gap-2 font-black text-white border-b border-black/60 pb-2">
          <FileCheck size={16} className="text-emerald-400" />
          <span>{t('detail.description')}</span>
        </div>
        <p className="text-gray-300 bg-[#161823] p-3.5 rounded-2xl border border-black/60 leading-relaxed font-sans">{pt.description}</p>
      </div>

      <div className="bg-[#202331] border-2 border-black rounded-2xl p-4 sm:p-5 shadow-[0_3px_0_#000] space-y-3 text-xs">
        <div className="flex items-center gap-2 font-black text-white border-b border-black/60 pb-2">
          <Sparkles size={16} className="text-amber-400" />
          <span>{t('detail.features')}</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {pt.features.map((feat, i) => (
            <div key={i} className="bg-[#161823] p-2.5 rounded-xl border border-black flex items-center gap-2 text-gray-200">
              <CheckCircle2 size={14} className="text-emerald-400 flex-shrink-0" />
              <span className="text-xs font-medium">{feat}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-[#202331] border-2 border-black rounded-2xl p-4 sm:p-5 shadow-[0_3px_0_#000] space-y-2 text-xs">
        <div className="text-gray-400 font-bold flex items-center gap-1.5">
          <Info size={14} className="text-amber-400" />
          <span>{t('detail.rulesTitle')}</span>
        </div>
        <ul className="list-disc list-inside space-y-1 text-gray-300 leading-relaxed font-sans text-[11px]">
          <li>{t('detail.rule1')}</li>
          <li>{t('detail.rule2')}</li>
          <li>{t('detail.rule3')}</li>
        </ul>
      </div>

      <div className="bg-[#1a1d28] border-2 border-black rounded-2xl p-3 sm:p-4 shadow-[0_4px_0_#000] flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 sticky bottom-2 z-30">
        <button
          type="button"
          onClick={onBack}
          className="px-3 py-2 bg-[#262939] hover:bg-[#32364a] text-gray-200 border-2 border-black rounded-xl text-xs font-black shadow-[0_2px_0_#000] active:translate-y-0.5 cursor-pointer transition-all shrink-0"
        >
          {t('detail.backToList')}
        </button>

        <div className="flex flex-wrap items-center gap-2 flex-1 justify-end">
          {isOwned ? (
            <button
              type="button"
              onClick={onGoManageOwned}
              className="py-2 px-3.5 bg-emerald-500 hover:bg-emerald-400 text-black border-2 border-black rounded-xl text-xs font-black shadow-[0_2px_0_#000] active:translate-y-0.5 cursor-pointer transition-all flex items-center gap-1.5"
            >
              <Home size={14} className="shrink-0" />
              <span>{t('detail.goManage')}</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => onRent(property)}
                disabled={!isRegistered}
                className={`py-2 px-3 rounded-xl border-2 border-black text-[11px] sm:text-xs font-black shadow-[0_2px_0_#000] active:translate-y-0.5 transition-all flex items-center gap-1 ${
                  !isRegistered
                    ? 'bg-gray-700 text-gray-400 border-gray-600 cursor-not-allowed opacity-60'
                    : 'bg-[#2b2f42] hover:bg-[#363c55] text-white cursor-pointer'
                }`}
              >
                <Key size={13} className="shrink-0" />
                <span>{t('detail.rentNow', { amount: (property.rentPerMonth * RENT_DEPOSIT_MONTHS).toLocaleString(), symbol: CURRENCY.symbol })}</span>
              </button>

              <button
                type="button"
                onClick={() => onBuy(property)}
                disabled={!isRegistered || coins < property.price}
                className={`py-2 px-3 rounded-xl border-2 border-black text-[11px] sm:text-xs font-black shadow-[0_2px_0_#000] active:translate-y-0.5 transition-all flex items-center gap-1 ${
                  !isRegistered || coins < property.price
                    ? 'bg-gray-700 text-gray-400 border-gray-600 cursor-not-allowed opacity-60'
                    : 'bg-amber-400 hover:bg-amber-300 text-black cursor-pointer'
                }`}
              >
                <Coins size={13} className="shrink-0" />
                <span>{t('detail.buyNow', { amount: property.price.toLocaleString(), symbol: CURRENCY.symbol })}</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
