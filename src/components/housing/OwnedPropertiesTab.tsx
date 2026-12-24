import React from 'react';
import { Building2, Crown, Hammer, Home } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { CURRENCY } from '../../data/seasons';
import { livesIn, propertyUpkeep, REPOSSESS_AFTER_MONTHS } from '../../lib/homeUpkeep';
import {
  OwnedProperty,
  RENOVATION_TIER_KEYS,
  calculateRenovationUpgrade,
  propertyText,
} from '../../lib/housing';

/** 我的房产标签页属性 */
export interface OwnedPropertiesTabProps {
  ownedProperties: OwnedProperty[];
  totalPropertyValue: number;
  totalMonthlyRentalIncome: number;
  currentResidenceName: string;
  gameYear: number;
  onGoMarket: () => void;
  onPayArrears: (owned: OwnedProperty) => void;
  onSetPrimary: (owned: OwnedProperty) => void;
  onToggleRentOut: (owned: OwnedProperty) => void;
  onUpgradeRenovation: (owned: OwnedProperty) => void;
  onSell: (owned: OwnedProperty) => void;
}

/** 持有房产管理标签页：估值概览、居家开销欠费处理、出租切换、翻新与出售 */
export const OwnedPropertiesTab: React.FC<OwnedPropertiesTabProps> = ({
  ownedProperties,
  totalPropertyValue,
  totalMonthlyRentalIncome,
  currentResidenceName,
  gameYear,
  onGoMarket,
  onPayArrears,
  onSetPrimary,
  onToggleRentOut,
  onUpgradeRenovation,
  onSell,
}) => {
  const { t } = useTranslation('housing');

  return (
    <div className="space-y-4">
      <div className="bg-[#202331] border-2 border-black rounded-2xl p-4 sm:p-5 shadow-[0_3px_0_#000] space-y-3.5">
        <div className="flex items-center justify-between border-b border-black/60 pb-3">
          <div className="flex items-center gap-2">
            <Building2 size={18} className="text-amber-400" />
            <span className="text-white font-black text-sm sm:text-base">{t('owned.overview')}</span>
          </div>
          <span className="text-xs font-mono font-bold text-amber-300 bg-amber-950/60 px-2.5 py-0.5 rounded-full border border-amber-500/40">
            {t('owned.count', { count: ownedProperties.length })}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3 font-mono">
          <div className="bg-[#161823] p-3 rounded-xl border border-black shadow-inner space-y-0.5">
            <div className="text-gray-400 text-[10px] font-sans">{t('owned.totalValue')}</div>
            <div className="text-amber-300 font-black text-base">
              {totalPropertyValue.toLocaleString()} {CURRENCY.symbol}
            </div>
          </div>

          <div className="bg-[#161823] p-3 rounded-xl border border-black shadow-inner space-y-0.5">
            <div className="text-gray-400 text-[10px] font-sans">{t('owned.monthlyRent')}</div>
            <div className="text-emerald-400 font-black text-base">
              {t('owned.incomeValue', { amount: totalMonthlyRentalIncome.toLocaleString(), symbol: CURRENCY.symbol })}
            </div>
          </div>
        </div>

        <div className="bg-[#161823] p-3 rounded-xl border border-black text-xs flex items-center justify-between font-sans shadow-inner">
          <span className="text-gray-400 font-bold">{t('owned.primaryLabel')}</span>
          <span className="text-white font-bold truncate max-w-[220px]">{currentResidenceName}</span>
        </div>
      </div>

      {ownedProperties.length === 0 ? (
        <div className="bg-[#202331] border-2 border-black rounded-2xl p-8 sm:p-10 text-center space-y-3.5 shadow-[0_3px_0_#000]">
          <div className="w-12 h-12 rounded-2xl bg-[#161823] border border-black flex items-center justify-center mx-auto text-gray-500 shadow-inner">
            <Home size={22} className="text-gray-500" />
          </div>
          <div className="space-y-1.5">
            <h3 className="text-white font-black text-sm sm:text-base">{t('owned.emptyTitle')}</h3>
            <p className="text-gray-400 text-xs leading-relaxed max-w-xs mx-auto">{t('owned.emptyDesc')}</p>
          </div>
          <button
            type="button"
            onClick={onGoMarket}
            className="bg-amber-400 hover:bg-amber-300 text-black font-black text-xs py-2 px-4 rounded-xl border-2 border-black shadow-[0_2px_0_#000] active:translate-y-0.5 cursor-pointer inline-flex items-center gap-1.5 mt-1"
          >
            <Building2 size={15} />
            <span>{t('owned.goBuy')}</span>
          </button>
        </div>
      ) : (
        <div className="space-y-3.5">
          {ownedProperties.map((owned) => {
            const pt = propertyText({ id: owned.propertyId, title: owned.title, district: owned.district });
            const upgrade = calculateRenovationUpgrade(owned);

            return (
              <div key={owned.id} className="bg-[#202331] border-2 border-black rounded-2xl p-4 sm:p-4.5 shadow-[0_3px_0_#000] space-y-3.5">
                <div className="flex items-start justify-between gap-3 border-b border-black/60 pb-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-white font-black text-sm sm:text-base">{pt.title}</span>
                      {owned.isPrimaryResidence && (
                        <span className="bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[10px] font-bold px-2 py-0.5 rounded-md flex items-center gap-1">
                          <Crown size={11} />
                          <span>{t('owned.primary')}</span>
                        </span>
                      )}
                      {owned.isRentedOut && (
                        <span className="bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[10px] font-bold px-2 py-0.5 rounded-md">
                          {t('owned.rentedOut')}
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-gray-400 font-mono mt-1">
                      {pt.district} · {pt.layout || t('owned.defaultLayout')} · {t(RENOVATION_TIER_KEYS[owned.renovationTier])}
                    </div>
                  </div>

                  <div className="text-right flex-shrink-0">
                    <div className="text-amber-300 font-mono font-black text-sm sm:text-base">
                      {owned.currentValue.toLocaleString()} {CURRENCY.symbol}
                    </div>
                    <div className="text-gray-400 text-[10px] font-mono mt-0.5">
                      {t('owned.purchasePrice', { amount: owned.purchasePrice.toLocaleString(), symbol: CURRENCY.symbol })}
                    </div>
                    <div className="text-rose-300/80 text-[10px] font-mono mt-0.5">
                      {t(livesIn(owned) ? 'owned.upkeepHome' : 'owned.upkeepRepair', {
                        amount: propertyUpkeep(owned, gameYear).toLocaleString(),
                        symbol: CURRENCY.symbol,
                      })}
                    </div>
                    {(owned.upkeepArrears || 0) > 0 && (
                      <div className="text-rose-400 text-[10px] font-black mt-0.5">
                        {t('owned.arrears', {
                          amount: (owned.upkeepArrears || 0).toLocaleString(),
                          months: owned.upkeepArrearsMonths || 0,
                          limit: REPOSSESS_AFTER_MONTHS,
                          symbol: CURRENCY.symbol,
                        })}
                      </div>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2.5 text-xs font-mono text-center">
                  <div className="bg-[#161823] p-2.5 rounded-xl border border-black shadow-inner space-y-0.5">
                    <div className="text-gray-400 text-[10px] font-sans">{t('owned.rent')}</div>
                    <div className="text-emerald-400 font-bold">
                      {owned.rentPerMonth.toLocaleString()} {CURRENCY.symbol}
                    </div>
                  </div>
                  <div className="bg-[#161823] p-2.5 rounded-xl border border-black shadow-inner space-y-0.5">
                    <div className="text-gray-400 text-[10px] font-sans">{t('owned.tier')}</div>
                    <div className="text-purple-300 font-bold">{t(RENOVATION_TIER_KEYS[owned.renovationTier])}</div>
                  </div>
                  <div className="bg-[#161823] p-2.5 rounded-xl border border-black shadow-inner space-y-0.5">
                    <div className="text-gray-400 text-[10px] font-sans">{t('owned.purchasedAt')}</div>
                    <div className="text-gray-300 font-bold">
                      {owned.purchaseYear}.{owned.purchaseMonth}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2.5 border-t border-black/40">
                  <div className="flex items-center gap-2 flex-wrap">
                    {(owned.upkeepArrears || 0) > 0 && (
                      <button
                        type="button"
                        onClick={() => onPayArrears(owned)}
                        className="px-3 py-1.5 bg-rose-600/30 hover:bg-rose-600/40 text-rose-300 rounded-xl border border-rose-500/50 text-xs font-bold shadow-[0_2px_0_#000] active:translate-y-0.5 cursor-pointer"
                      >
                        {t('owned.payArrears')}
                      </button>
                    )}
                    {!owned.isPrimaryResidence && (
                      <button
                        type="button"
                        onClick={() => onSetPrimary(owned)}
                        className="px-3 py-1.5 bg-[#2b2f42] hover:bg-[#363b53] text-gray-200 rounded-xl border border-black text-xs font-bold shadow-[0_2px_0_#000] active:translate-y-0.5 cursor-pointer"
                      >
                        {t('owned.setPrimary')}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onToggleRentOut(owned)}
                      className={`px-3 py-1.5 rounded-xl border border-black text-xs font-bold shadow-[0_2px_0_#000] active:translate-y-0.5 cursor-pointer ${
                        owned.isRentedOut
                          ? 'bg-amber-600/30 text-amber-300 border-amber-500/50'
                          : 'bg-emerald-600/30 text-emerald-300 border-emerald-500/50'
                      }`}
                    >
                      {owned.isRentedOut ? t('owned.stopRent') : t('owned.listRent')}
                    </button>

                    {upgrade && (
                      <button
                        type="button"
                        onClick={() => onUpgradeRenovation(owned)}
                        className="px-3 py-1.5 bg-purple-600/30 hover:bg-purple-600/40 text-purple-300 rounded-xl border border-purple-500/50 text-xs font-bold shadow-[0_2px_0_#000] active:translate-y-0.5 cursor-pointer flex items-center gap-1.5"
                      >
                        <Hammer size={13} />
                        <span>{t('owned.renovate', { amount: upgrade.cost.toLocaleString(), symbol: CURRENCY.symbol })}</span>
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => onSell(owned)}
                    className="px-3.5 py-1.5 bg-rose-600/20 hover:bg-rose-600/30 text-rose-300 rounded-xl border border-rose-500/50 text-xs font-bold shadow-[0_2px_0_#000] active:translate-y-0.5 cursor-pointer"
                  >
                    {t('owned.sell')}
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
