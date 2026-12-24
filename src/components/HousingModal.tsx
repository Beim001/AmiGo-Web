import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, Building2, ChevronLeft, Home, Key, Sparkles, TrendingUp } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { CURRENCY } from '../data/seasons';
import { addLifeLog } from '../lib/lifeLog';
import {
  CurrentRental,
  HOUSING_CATEGORY_ALL,
  HOUSING_KEYS,
  HOUSING_MARKET_PROPERTIES,
  HousingSortOption,
  LEASE_TERMINATE_REFUND_RATE,
  OwnedProperty,
  PropertyItem,
  RENOVATION_TIER_KEYS,
  RENT_DEPOSIT_MONTHS,
  buyPropertyState,
  calculateRenovationUpgrade,
  calculateSellProceeds,
  filterAndSortProperties,
  payArrearsState,
  propertyText,
  sellPropertyState,
  setPrimaryResidenceState,
  summarizeHousingPortfolio,
  toggleRentOutState,
  upgradeRenovationState,
} from '../lib/housing';
import { CurrencyIcon } from './CurrencyIcon';
import { PropertyDetailView } from './housing/PropertyDetailView';
import { HousingMarketTab } from './housing/HousingMarketTab';
import { OwnedPropertiesTab } from './housing/OwnedPropertiesTab';
import { HousingRentTab } from './housing/HousingRentTab';
import { HousingStatsTab } from './housing/HousingStatsTab';

export type { PropertyItem, OwnedProperty, CurrentRental, HousingSortOption } from '../lib/housing';
export { HOUSING_MARKET_PROPERTIES, propertyCategoryLabel, propertyText } from '../lib/housing';

/** 住房地产弹窗属性 */
export interface HousingModalProps {
  onClose: () => void;
  coins: number;
  setCoins: React.Dispatch<React.SetStateAction<number>>;
  gameYear: number;
  gameMonth: number;
  isRegistered: boolean;
  playerName: string;
  health: number;
  setHealth: React.Dispatch<React.SetStateAction<number>>;
  onOpenBirth?: () => void;
}

/** 住房地产弹窗：协调市场交易、名下房产管理、租赁中心与行情统计 */
export const HousingModal: React.FC<HousingModalProps> = ({
  onClose,
  coins,
  setCoins,
  gameYear,
  gameMonth,
  isRegistered,
  onOpenBirth,
}) => {
  const { t } = useTranslation('housing');
  const [activeTab, setActiveTab] = useState<'market' | 'owned' | 'rent' | 'stats'>('market');
  const [categoryFilter, setCategoryFilter] = useState<string>(HOUSING_CATEGORY_ALL);
  const [sortBy, setSortBy] = useState<HousingSortOption>('default');
  const [selectedPropDetail, setSelectedPropDetail] = useState<PropertyItem | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const [ownedProperties, setOwnedProperties] = useState<OwnedProperty[]>(() => {
    try {
      const saved = localStorage.getItem(HOUSING_KEYS.ownedProperties);
      if (saved) {
        return JSON.parse(saved);
      }
    } catch (err) {
      console.warn('[房产] 读取名下房产存档失败', err);
    }
    return [];
  });

  const [currentRental, setCurrentRental] = useState<CurrentRental | null>(() => {
    try {
      const saved = localStorage.getItem(HOUSING_KEYS.currentRental);
      if (saved) {
        return JSON.parse(saved);
      }
    } catch (err) {
      console.warn('[房产] 读取租房存档失败', err);
    }
    return null;
  });

  useEffect(() => {
    try {
      localStorage.setItem(HOUSING_KEYS.ownedProperties, JSON.stringify(ownedProperties));
    } catch (err) {
      console.warn('[房产] 保存名下房产存档失败', err);
    }
  }, [ownedProperties]);

  useEffect(() => {
    try {
      if (currentRental) {
        localStorage.setItem(HOUSING_KEYS.currentRental, JSON.stringify(currentRental));
      } else {
        localStorage.removeItem(HOUSING_KEYS.currentRental);
      }
    } catch (err) {
      console.warn('[房产] 保存租房存档失败', err);
    }
  }, [currentRental]);

  const showToast = (msg: string) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToastMsg(msg);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMsg(null);
      toastTimerRef.current = null;
    }, 2600);
  };

  const { totalPropertyValue, totalMonthlyRentalIncome, totalRentCollectedAllTime } =
    summarizeHousingPortfolio(ownedProperties);

  const primaryOwned = ownedProperties.find((p) => p.isPrimaryResidence);
  const primaryText = primaryOwned
    ? propertyText({ id: primaryOwned.propertyId, title: primaryOwned.title, district: primaryOwned.district })
    : null;
  const currentRentalText = currentRental
    ? propertyText({ id: currentRental.propertyId, title: currentRental.title, district: currentRental.district })
    : null;
  const currentResidenceName = primaryText
    ? `${primaryText.title} (${primaryText.district})`
    : currentRentalText
    ? t('residenceRenting', { title: currentRentalText.title })
    : t('noResidence');

  const handleBuyProperty = (item: PropertyItem) => {
    if (!isRegistered) {
      showToast(t('toast.registerToBuy'));
      return;
    }
    if (coins < item.price) {
      showToast(t('toast.buyNoMoney', { price: item.price.toLocaleString(), coins: coins.toLocaleString(), symbol: CURRENCY.symbol }));
      return;
    }

    setCoins((prev) => prev - item.price);
    const instanceId = `owned_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    const wasEmpty = ownedProperties.length === 0;
    setOwnedProperties((prev) => buyPropertyState(prev, item, gameYear, gameMonth, instanceId).nextList);

    if (wasEmpty && currentRental) {
      setCurrentRental(null);
    }

    const pt = propertyText(item);
    addLifeLog('财富', `购入房产「${item.title}」`, `位于${item.district}，花费 ${item.price.toLocaleString()} ${CURRENCY.symbol}。`, undefined, {
      key: 'propertyBought',
      params: { propertyId: item.id, title: item.title, district: item.district, price: item.price.toLocaleString(), symbol: CURRENCY.symbol },
    });
    showToast(t('toast.bought', { title: pt.title }));
    setSelectedPropDetail(null);
    setActiveTab('owned');
  };

  const handleSellProperty = (owned: OwnedProperty) => {
    const pt = propertyText({ id: owned.propertyId, title: owned.title, district: owned.district });
    const { arrears, refund } = calculateSellProceeds(owned);
    setCoins((prev) => prev + refund);
    setOwnedProperties((prev) => sellPropertyState(prev, owned));

    const arrearsText = arrears > 0 ? `并结清欠费 ${arrears.toLocaleString()} ${CURRENCY.symbol}` : '';
    addLifeLog(
      '财富',
      `出售房产「${owned.title}」`,
      `扣除交易税费${arrearsText}后到账 ${refund.toLocaleString()} ${CURRENCY.symbol}。`,
      undefined,
      arrears > 0
        ? {
            key: 'propertySoldWithArrears',
            params: {
              propertyId: owned.propertyId,
              title: owned.title,
              arrears: arrears.toLocaleString(),
              refund: refund.toLocaleString(),
              symbol: CURRENCY.symbol,
            },
          }
        : {
            key: 'propertySold',
            params: { propertyId: owned.propertyId, title: owned.title, refund: refund.toLocaleString(), symbol: CURRENCY.symbol },
          },
    );
    showToast(
      arrears > 0
        ? t('toast.soldWithArrears', {
            title: pt.title,
            arrears: arrears.toLocaleString(),
            refund: refund.toLocaleString(),
            symbol: CURRENCY.symbol,
          })
        : t('toast.sold', { title: pt.title, refund: refund.toLocaleString(), symbol: CURRENCY.symbol }),
    );
  };

  const handlePayArrears = (owned: OwnedProperty) => {
    const pt = propertyText({ id: owned.propertyId, title: owned.title, district: owned.district });
    const arrears = owned.upkeepArrears || 0;
    if (arrears <= 0) {
      return;
    }
    if (coins < arrears) {
      showToast(t('toast.arrearsNoMoney', { arrears: arrears.toLocaleString(), coins: coins.toLocaleString(), symbol: CURRENCY.symbol }));
      return;
    }
    setCoins((prev) => prev - arrears);
    setOwnedProperties((prev) => payArrearsState(prev, owned.id));
    addLifeLog('财富', `结清「${owned.title}」的欠费`, `补交居家开销 ${arrears.toLocaleString()} ${CURRENCY.symbol}。`, undefined, {
      key: 'propertyArrearsPaid',
      params: { propertyId: owned.propertyId, title: owned.title, arrears: arrears.toLocaleString(), symbol: CURRENCY.symbol },
    });
    showToast(t('toast.arrearsPaid', { title: pt.title, arrears: arrears.toLocaleString(), symbol: CURRENCY.symbol }));
  };

  const handleToggleRentOut = (owned: OwnedProperty) => {
    const pt = propertyText({ id: owned.propertyId, title: owned.title, district: owned.district });
    if (owned.isPrimaryResidence && !owned.isRentedOut) {
      showToast(t('toast.primaryCannotRent'));
      return;
    }
    setOwnedProperties((prev) => toggleRentOutState(prev, owned) ?? prev);
    showToast(
      owned.isRentedOut
        ? t('toast.rentStopped', { title: pt.title })
        : t('toast.rentListed', { title: pt.title, rent: owned.rentPerMonth.toLocaleString(), symbol: CURRENCY.symbol }),
    );
  };

  const handleSetPrimary = (owned: OwnedProperty) => {
    const pt = propertyText({ id: owned.propertyId, title: owned.title, district: owned.district });
    if (owned.isRentedOut) {
      showToast(t('toast.rentedCannotLive'));
      return;
    }
    setOwnedProperties((prev) => setPrimaryResidenceState(prev, owned) ?? prev);
    if (currentRental) {
      setCurrentRental(null);
    }
    showToast(t('toast.movedIn', { title: pt.title }));
  };

  const handleUpgradeRenovation = (owned: OwnedProperty) => {
    const pt = propertyText({ id: owned.propertyId, title: owned.title, district: owned.district });
    const upgrade = calculateRenovationUpgrade(owned);
    if (!upgrade) {
      showToast(t('toast.maxRenovation'));
      return;
    }
    if (coins < upgrade.cost) {
      showToast(
        t('toast.renovateNoMoney', {
          tier: t(RENOVATION_TIER_KEYS[upgrade.nextTier]),
          cost: upgrade.cost.toLocaleString(),
          symbol: CURRENCY.symbol,
        }),
      );
      return;
    }
    setCoins((prev) => prev - upgrade.cost);
    setOwnedProperties((prev) => upgradeRenovationState(prev, owned));
    showToast(t('toast.renovated', { title: pt.title, tier: t(RENOVATION_TIER_KEYS[upgrade.nextTier]) }));
  };

  const handleSignRentalLease = (item: PropertyItem) => {
    const pt = propertyText(item);
    if (!isRegistered) {
      showToast(t('toast.registerToRent'));
      return;
    }
    const deposit = item.rentPerMonth * RENT_DEPOSIT_MONTHS;
    if (coins < deposit) {
      showToast(t('toast.rentNoMoney', { deposit: deposit.toLocaleString(), symbol: CURRENCY.symbol }));
      return;
    }

    setCoins((prev) => prev - deposit);
    setCurrentRental({
      propertyId: item.id,
      title: item.title,
      district: item.district,
      monthlyRent: item.rentPerMonth,
      depositPaid: deposit,
      startYear: gameYear,
      startMonth: gameMonth,
      comfortBonus: item.comfortBonus,
    });
    setOwnedProperties((prev) => prev.map((p) => ({ ...p, isPrimaryResidence: false })));

    addLifeLog('财富', `租住「${item.title}」`, `位于${item.district}，月租 ${item.rentPerMonth.toLocaleString()} ${CURRENCY.symbol}。`, undefined, {
      key: 'propertyRented',
      params: { propertyId: item.id, title: item.title, district: item.district, rent: item.rentPerMonth.toLocaleString(), symbol: CURRENCY.symbol },
    });
    showToast(t('toast.rented', { title: pt.title, deposit: deposit.toLocaleString(), symbol: CURRENCY.symbol }));
    setActiveTab('rent');
  };

  const handleTerminateLease = () => {
    if (!currentRental) {
      return;
    }
    const refund = Math.floor(currentRental.depositPaid * LEASE_TERMINATE_REFUND_RATE);
    setCoins((prev) => prev + refund);
    showToast(t('toast.moveOut', { refund: refund.toLocaleString(), symbol: CURRENCY.symbol }));
    setCurrentRental(null);
  };

  const filteredAndSortedProperties = filterAndSortProperties(HOUSING_MARKET_PROPERTIES, categoryFilter, sortBy);

  return (
    <div className="absolute inset-0 bg-[#12141c] flex flex-col z-50 animate-in slide-in-from-bottom-4 duration-200 overflow-hidden font-sans">
      {toastMsg && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-50 bg-amber-400 text-black font-black text-xs px-4 py-2 rounded-xl border-2 border-black shadow-[0_3px_0_#000] animate-in fade-in slide-in-from-top-2 duration-200 text-center max-w-[90%] truncate">
          {toastMsg}
        </div>
      )}

      <div className="relative w-full h-15 bg-[#1a1d28] border-b-2 border-black shadow-[0_4px_10px_rgba(0,0,0,0.5)] z-20 flex items-center justify-between px-4 flex-shrink-0">
        <button
          onClick={() => {
            if (selectedPropDetail) {
              setSelectedPropDetail(null);
            } else {
              onClose();
            }
          }}
          className="p-2 bg-[#262939] hover:bg-[#32364a] border-2 border-black rounded-xl active:translate-y-0.5 shadow-[0_2px_0_#000] cursor-pointer text-white flex items-center justify-center transition-all z-10 gap-1 text-xs font-bold"
        >
          <ChevronLeft size={20} className="text-white" strokeWidth={3} />
          {selectedPropDetail && <span className="hidden sm:inline">{t('back')}</span>}
        </button>

        <div className="flex-1 flex items-center justify-center pointer-events-none px-2">
          <div className="bg-[#242738] border-2 border-amber-500/80 px-4 py-1.5 rounded-xl shadow-[0_2px_0_#000] flex items-center gap-2 max-w-[220px]">
            <Building2 size={16} className="text-amber-400 flex-shrink-0" />
            <span className="text-amber-300 text-sm font-black tracking-wider truncate">
              {selectedPropDetail ? t('detailTitle', { title: propertyText(selectedPropDetail).title }) : t('title')}
            </span>
          </div>
        </div>

        <div className="flex items-center bg-[#141622] rounded-xl px-3.5 py-1.5 border-2 border-black text-xs font-mono font-black z-10 shadow-[0_2px_0_#000] gap-1.5">
          <CurrencyIcon size={15} className="text-yellow-400" />
          <span className="text-amber-300">
            {coins.toLocaleString()} {CURRENCY.symbol}
          </span>
        </div>
      </div>

      {!selectedPropDetail && (
        <div className="bg-[#181a24] border-b-2 border-black px-2.5 py-2 grid grid-cols-4 gap-1.5 flex-shrink-0">
          {[
            { id: 'market' as const, label: t('tabs.market'), icon: Building2, count: HOUSING_MARKET_PROPERTIES.length },
            { id: 'owned' as const, label: t('tabs.owned'), icon: Home, count: ownedProperties.length },
            { id: 'rent' as const, label: t('tabs.rent'), icon: Key, count: currentRental ? 1 : 0 },
            { id: 'stats' as const, label: t('tabs.stats'), icon: TrendingUp },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => {
                  setActiveTab(tab.id);
                  setSelectedPropDetail(null);
                }}
                className={`py-2 px-1.5 rounded-xl text-[10px] sm:text-xs font-black leading-tight flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 transition-all border-2 border-black shadow-[0_2px_0_#000] active:translate-y-0.5 cursor-pointer ${
                  isActive
                    ? 'bg-amber-400 text-black border-black font-black'
                    : 'bg-[#222533] text-gray-400 hover:text-white hover:bg-[#2a2e3f]'
                }`}
              >
                <Icon size={14} className={`shrink-0 ${isActive ? 'text-black' : 'text-gray-400'}`} />
                <span className="truncate max-w-full">{tab.label}</span>
                {typeof tab.count === 'number' && tab.count > 0 && (
                  <span
                    className={`hidden sm:inline text-[10px] px-1.5 py-0.5 rounded-full font-mono font-bold ${
                      isActive ? 'bg-black text-amber-300' : 'bg-black/50 text-gray-300'
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 custom-scrollbar bg-[#141620]">
        {selectedPropDetail ? (
          <PropertyDetailView
            property={selectedPropDetail}
            ownedProperties={ownedProperties}
            currentRental={currentRental}
            isRegistered={isRegistered}
            coins={coins}
            onBack={() => setSelectedPropDetail(null)}
            onGoManageOwned={() => {
              setSelectedPropDetail(null);
              setActiveTab('owned');
            }}
            onRent={handleSignRentalLease}
            onBuy={handleBuyProperty}
          />
        ) : (
          <>
            {!isRegistered && (
              <div className="bg-[#222534] border-2 border-black rounded-2xl p-4 text-center space-y-2.5 shadow-[0_3px_0_#000]">
                <div className="flex items-center justify-center gap-1.5 text-amber-400 font-black text-xs">
                  <AlertCircle size={16} />
                  <span>{t('unregistered.title')}</span>
                </div>
                <p className="text-gray-300 text-xs leading-relaxed max-w-md mx-auto">{t('unregistered.desc')}</p>
                {onOpenBirth && (
                  <button
                    onClick={() => {
                      onClose();
                      onOpenBirth();
                    }}
                    className="bg-amber-400 hover:bg-amber-300 text-black font-black text-xs py-2 px-4 rounded-xl border-2 border-black shadow-[0_2px_0_#000] active:translate-y-0.5 cursor-pointer inline-flex items-center gap-1.5 mt-1"
                  >
                    <Sparkles size={14} />
                    <span>{t('unregistered.go')}</span>
                  </button>
                )}
              </div>
            )}

            {activeTab === 'market' && (
              <HousingMarketTab
                properties={filteredAndSortedProperties}
                ownedProperties={ownedProperties}
                categoryFilter={categoryFilter}
                onCategoryChange={setCategoryFilter}
                sortBy={sortBy}
                onSortByChange={setSortBy}
                isRegistered={isRegistered}
                coins={coins}
                onSelectDetail={setSelectedPropDetail}
                onRent={handleSignRentalLease}
                onBuy={handleBuyProperty}
              />
            )}

            {activeTab === 'owned' && (
              <OwnedPropertiesTab
                ownedProperties={ownedProperties}
                totalPropertyValue={totalPropertyValue}
                totalMonthlyRentalIncome={totalMonthlyRentalIncome}
                currentResidenceName={currentResidenceName}
                gameYear={gameYear}
                onGoMarket={() => setActiveTab('market')}
                onPayArrears={handlePayArrears}
                onSetPrimary={handleSetPrimary}
                onToggleRentOut={handleToggleRentOut}
                onUpgradeRenovation={handleUpgradeRenovation}
                onSell={handleSellProperty}
              />
            )}

            {activeTab === 'rent' && (
              <HousingRentTab
                currentRental={currentRental}
                isRegistered={isRegistered}
                onTerminateLease={handleTerminateLease}
                onSignLease={handleSignRentalLease}
              />
            )}

            {activeTab === 'stats' && (
              <HousingStatsTab ownedCount={ownedProperties.length} totalRentCollectedAllTime={totalRentCollectedAllTime} />
            )}
          </>
        )}
      </div>
    </div>
  );
};
