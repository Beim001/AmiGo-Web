import React from 'react';
import { MapPin } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { CURRENCY } from '../../data/seasons';
import { CurrentRental, HOUSING_MARKET_PROPERTIES, PropertyItem, propertyText } from '../../lib/housing';

/** 租房中心标签页属性 */
export interface HousingRentTabProps {
  currentRental: CurrentRental | null;
  isRegistered: boolean;
  onTerminateLease: () => void;
  onSignLease: (item: PropertyItem) => void;
}

/** 租房中心标签页：展示当前租约与可租赁房源 */
export const HousingRentTab: React.FC<HousingRentTabProps> = ({
  currentRental,
  isRegistered,
  onTerminateLease,
  onSignLease,
}) => {
  const { t } = useTranslation('housing');
  const currentRentalText = currentRental
    ? propertyText({ id: currentRental.propertyId, title: currentRental.title, district: currentRental.district })
    : null;

  return (
    <div className="space-y-4">
      {currentRental ? (
        <div className="bg-[#202331] border-2 border-black rounded-2xl p-4 sm:p-5 shadow-[0_3px_0_#000] space-y-3.5">
          <div className="flex items-start justify-between border-b border-black/60 pb-3">
            <div>
              <span className="bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[10px] font-bold px-2 py-0.5 rounded-md">
                {t('rent.active')}
              </span>
              <h3 className="text-white font-black text-sm sm:text-base mt-1.5">{currentRentalText?.title ?? currentRental.title}</h3>
              <div className="flex items-center gap-1.5 text-gray-400 text-xs mt-1">
                <MapPin size={13} className="text-amber-400" />
                <span>{currentRentalText?.district ?? currentRental.district}</span>
              </div>
            </div>

            <div className="text-right flex-shrink-0">
              <div className="text-amber-300 font-mono font-black text-sm sm:text-base">
                {t('perMonth', { amount: currentRental.monthlyRent, symbol: CURRENCY.symbol })}
              </div>
              <div className="text-gray-400 text-[10px] font-mono mt-0.5">
                {t('rent.deposit', { amount: currentRental.depositPaid, symbol: CURRENCY.symbol })}
              </div>
            </div>
          </div>

          <div className="bg-[#161823] p-3 rounded-xl border border-black space-y-2 text-xs font-sans shadow-inner">
            <div className="flex justify-between text-gray-300">
              <span>{t('rent.signedAt')}</span>
              <span className="font-mono font-bold text-white">
                {t('rent.date', { year: currentRental.startYear, month: currentRental.startMonth })}
              </span>
            </div>
            <div className="flex justify-between text-gray-300">
              <span>{t('rent.comfort')}</span>
              <span className="text-emerald-400 font-bold">{t('rent.comfortValue', { bonus: currentRental.comfortBonus })}</span>
            </div>
            <div className="flex justify-between text-gray-300">
              <span>{t('rent.settle')}</span>
              <span className="text-gray-400 font-mono">{t('rent.settleValue')}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={onTerminateLease}
            className="w-full bg-rose-600/30 hover:bg-rose-600/40 text-rose-300 border-2 border-rose-500/50 py-2.5 rounded-xl font-bold text-xs shadow-[0_2px_0_#000] active:translate-y-0.5 cursor-pointer transition-all mt-1"
          >
            {t('rent.moveOut')}
          </button>
        </div>
      ) : (
        <div className="bg-[#202331] border-2 border-black rounded-2xl p-4 sm:p-5 text-center space-y-2 shadow-[0_3px_0_#000]">
          <div className="text-white font-black text-xs sm:text-sm">{t('rent.noneTitle')}</div>
          <p className="text-gray-400 text-xs max-w-xs mx-auto leading-relaxed">{t('rent.noneDesc')}</p>
        </div>
      )}

      <div className="space-y-3">
        <div className="text-xs font-bold text-gray-300 px-1">{t('rent.listTitle')}</div>
        {HOUSING_MARKET_PROPERTIES.slice(0, 4).map((item) => {
          const pt = propertyText(item);
          const isCurrent = currentRental?.propertyId === item.id;
          return (
            <div
              key={item.id}
              className="bg-[#202331] border-2 border-black rounded-2xl p-3.5 sm:p-4 shadow-[0_2px_0_#000] flex items-center justify-between gap-3.5"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-white font-bold text-xs sm:text-sm truncate">{pt.title}</span>
                  <span className="text-[10px] text-gray-400 bg-[#161823] px-2 py-0.5 rounded border border-black/40">
                    {pt.unitType}
                  </span>
                </div>
                <div className="text-gray-400 text-[10px] font-mono mt-1 truncate">
                  {pt.district} · {item.area}㎡ · {pt.orientation}
                </div>
              </div>

              <div className="flex items-center gap-3 flex-shrink-0">
                <div className="text-right">
                  <div className="text-amber-300 font-mono font-black text-xs sm:text-sm">
                    {t('perMonth', { amount: item.rentPerMonth, symbol: CURRENCY.symbol })}
                  </div>
                  <div className="text-gray-400 text-[9px] mt-0.5">{t('rent.depositRule')}</div>
                </div>

                <button
                  type="button"
                  onClick={() => onSignLease(item)}
                  disabled={!isRegistered || isCurrent}
                  className={`px-3.5 py-1.5 rounded-xl border-2 border-black text-xs font-bold shadow-[0_2px_0_#000] active:translate-y-0.5 ${
                    !isRegistered || isCurrent
                      ? 'bg-gray-700 text-gray-400 border-gray-600 cursor-not-allowed opacity-60'
                      : 'bg-amber-400 hover:bg-amber-300 text-black cursor-pointer'
                  }`}
                >
                  {isCurrent ? t('rent.renting') : t('rent.rentThis')}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
