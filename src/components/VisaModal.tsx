import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Award,
  BadgeAlert,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  Compass,
  Globe,
  Info,
  Plane,
  Stamp,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { CURRENCY } from '../data/seasons';
import { addLifeLog } from '../lib/lifeLog';
import { isInPrison, prisonBlockText } from '../lib/prison';
import {
  CountryVisaGroup,
  HISTORICAL_VISAS,
  IssuedVisa,
  PASSPORT_FEE,
  PassportData,
  TRAVEL_EXPENSE,
  TravelLog,
  VISA_KEYS,
  VisaItem,
  VisaSortOption,
  checkVisaApplication,
  consumeVisaEntry,
  createIssuedVisa,
  filterAndSortCountryVisas,
  filterCountryVisaGroups,
  groupVisasByCountry,
  migrateTravelLogs,
  resolveTravelOutcome,
  visaText,
} from '../lib/visa';
import { CurrencyIcon } from './CurrencyIcon';
import { VisaHallTab } from './visa/VisaHallTab';
import { MyVisasTab } from './visa/MyVisasTab';
import { VisaTravelTab } from './visa/VisaTravelTab';
import { PassportTab } from './visa/PassportTab';
import { CustomsLogTab } from './visa/CustomsLogTab';
import {
  TravelResultPopup,
  VisaCertificatePopup,
  VisaDetailPopup,
  VisaReviewOverlay,
} from './visa/VisaPopups';

export type { VisaItem, IssuedVisa, TravelLog, PassportData, CountryVisaGroup } from '../lib/visa';

/** 护照与签证弹窗属性 */
export interface VisaModalProps {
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

/** 护照、签证申办、出境游历与海关记录主弹窗 */
export const VisaModal: React.FC<VisaModalProps> = ({
  onClose,
  coins,
  setCoins,
  gameYear,
  gameMonth,
  isRegistered,
  playerName,
  setHealth,
}) => {
  const { t, i18n } = useTranslation('visa');
  const [activeTab, setActiveTab] = useState<'hall' | 'my_visas' | 'passport' | 'travel' | 'customs'>('hall');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [sortBy, setSortBy] = useState<VisaSortOption>('default');
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const [selectedVisaDetail, setSelectedVisaDetail] = useState<VisaItem | null>(null);
  const [selectedCountryGroup, setSelectedCountryGroup] = useState<CountryVisaGroup | null>(null);
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    return () => {
      timersRef.current.forEach((id) => window.clearTimeout(id));
      timersRef.current = [];
    };
  }, []);

  const schedule = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timersRef.current = timersRef.current.filter((timerId) => timerId !== id);
      fn();
    }, ms);
    timersRef.current.push(id);
  };

  const [passport, setPassport] = useState<PassportData>(() => {
    try {
      const saved = localStorage.getItem(VISA_KEYS.passport) || localStorage.getItem(VISA_KEYS.passportLegacy);
      if (saved) {
        return JSON.parse(saved);
      }
    } catch (err) {
      console.warn('[签证] 读取护照存档失败', err);
    }
    return {
      passportNumber: `AAC-${Math.floor(10000 + Math.random() * 90000)}-${gameYear}`,
      issued: false,
      issueYear: gameYear,
      issueMonth: gameMonth,
      holderName: playerName || '帝国公民',
      creditScore: 880,
      tier: 'Standard',
    };
  });

  const [issuedVisas, setIssuedVisas] = useState<IssuedVisa[]>(() => {
    try {
      const saved = localStorage.getItem(VISA_KEYS.issuedVisas) || localStorage.getItem(VISA_KEYS.issuedVisasLegacy);
      if (saved) {
        return JSON.parse(saved);
      }
    } catch (err) {
      console.warn('[签证] 读取签证存档失败', err);
    }
    return [];
  });

  const [travelLogs, setTravelLogs] = useState<TravelLog[]>(() => {
    try {
      const saved = localStorage.getItem(VISA_KEYS.travelLogs) || localStorage.getItem(VISA_KEYS.travelLogsLegacy);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return migrateTravelLogs(parsed as TravelLog[]).logs;
        }
      }
    } catch (err) {
      console.warn('[签证] 读取游历存档失败', err);
    }
    return [];
  });

  const [isApplying, setIsApplying] = useState(false);
  const [applyingStep, setApplyingStep] = useState<number>(0);
  const [applyingVisaInfo, setApplyingVisaInfo] = useState<{ visa: VisaItem; isExpedited: boolean } | null>(null);
  const [awardedVisaCertificate, setAwardedVisaCertificate] = useState<{ visa: VisaItem; issuedVisa: IssuedVisa } | null>(null);
  const [isTravelling, setIsTravelling] = useState(false);
  const [toastMsg, setToastMsg] = useState<{ text: string; type: 'success' | 'error' | 'info' } | null>(null);
  const [travelResultModal, setTravelResultModal] = useState<TravelLog | null>(null);

  const showToast = (text: string, type: 'success' | 'error' | 'info' = 'info') => {
    setToastMsg({ text, type });
    schedule(() => {
      setToastMsg((prev) => (prev?.text === text ? null : prev));
    }, 2800);
  };

  useEffect(() => {
    try {
      localStorage.setItem(VISA_KEYS.passport, JSON.stringify(passport));
    } catch (err) {
      console.warn('[签证] 保存护照存档失败', err);
    }
  }, [passport]);

  useEffect(() => {
    try {
      localStorage.setItem(VISA_KEYS.issuedVisas, JSON.stringify(issuedVisas));
    } catch (err) {
      console.warn('[签证] 保存签证存档失败', err);
    }
  }, [issuedVisas]);

  useEffect(() => {
    try {
      localStorage.setItem(VISA_KEYS.travelLogs, JSON.stringify(travelLogs));
    } catch (err) {
      console.warn('[签证] 保存游历存档失败', err);
    }
  }, [travelLogs]);

  useEffect(() => {
    if (playerName && passport.holderName !== playerName) {
      setPassport((prev) => ({ ...prev, holderName: playerName }));
    }
  }, [playerName, passport.holderName]);

  const countryVisaGroups = useMemo(() => groupVisasByCountry(HISTORICAL_VISAS), []);
  const currentLang = i18n.language;
  const filteredCountryGroups = useMemo(
    () => (currentLang ? filterCountryVisaGroups(countryVisaGroups, searchQuery) : []),
    [countryVisaGroups, searchQuery, currentLang],
  );
  const currentGroupVisas = useMemo(
    () => (selectedCountryGroup ? filterAndSortCountryVisas(selectedCountryGroup.visas, selectedCategory, sortBy) : []),
    [selectedCountryGroup, selectedCategory, sortBy],
  );

  const handleApplyPassport = () => {
    if (passport.issued) {
      return;
    }
    if (!isRegistered) {
      showToast(t('toast.notRegistered'), 'error');
      return;
    }
    if (coins < PASSPORT_FEE) {
      showToast(t('toast.passportNoMoney', { fee: PASSPORT_FEE, symbol: CURRENCY.symbol }), 'error');
      return;
    }

    setCoins((prev) => prev - PASSPORT_FEE);
    const newPassport: PassportData = {
      passportNumber: `AAC-${Math.floor(10000 + Math.random() * 90000)}-${gameYear}`,
      issued: true,
      issueYear: gameYear,
      issueMonth: gameMonth,
      holderName: playerName,
      creditScore: 890,
      tier: 'Standard',
    };
    setPassport(newPassport);
    addLifeLog('出行', '申领护照', `护照编号 ${newPassport.passportNumber}。`, undefined, {
      key: 'passportIssued',
      params: { passportNo: newPassport.passportNumber },
    });
    showToast(t('toast.passportIssued'), 'success');
  };

  const handleApplyVisa = (visa: VisaItem, isExpedited = false) => {
    if (isApplying) {
      return;
    }
    const vt = visaText(visa);
    const check = checkVisaApplication(visa, {
      passportIssued: passport.issued,
      issuedVisas,
      coins,
      isExpedited,
    });
    if (!check.ok) {
      if (check.reason === 'no_passport') {
        showToast(t('toast.needPassport'), 'error');
        setActiveTab('passport');
      } else if (check.reason === 'already_held') {
        showToast(t('toast.alreadyHeld', { country: vt.country, entries: check.existing.entriesRemaining }), 'info');
      } else if (check.reason === 'insufficient_cost') {
        showToast(
          t('toast.visaNoMoney', {
            total: check.totalCost,
            cost: visa.cost,
            expedite: check.expediteFee,
            symbol: CURRENCY.symbol,
          }),
          'error',
        );
      } else {
        showToast(t('toast.assetsShort', { amount: check.minAssets.toLocaleString(), symbol: CURRENCY.symbol }), 'error');
      }
      return;
    }

    setCoins((prev) => prev - check.totalCost);
    setIsApplying(true);
    setApplyingVisaInfo({ visa, isExpedited });
    setApplyingStep(1);

    schedule(() => setApplyingStep(2), 700);
    schedule(() => setApplyingStep(3), 1400);
    schedule(() => {
      const id = `visa_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
      const newVisa = createIssuedVisa(visa, gameYear, gameMonth, id);
      setIssuedVisas((prev) => [newVisa, ...prev]);
      setIsApplying(false);
      setApplyingStep(0);
      setApplyingVisaInfo(null);

      if (selectedVisaDetail?.id === visa.id) {
        setSelectedVisaDetail(null);
      }

      addLifeLog('出行', `获得${visa.country}签证`, `${visa.visaType}，有效期至 ${newVisa.expireYear}.${newVisa.expireMonth}。`, undefined, {
        key: 'visaGranted',
        params: {
          visaCountryCode: visa.countryCode,
          visaId: visa.id,
          country: visa.country,
          visaType: visa.visaType,
          expire: `${newVisa.expireYear}.${newVisa.expireMonth}`,
        },
      });
      setAwardedVisaCertificate({ visa, issuedVisa: newVisa });
      showToast(t('toast.approved', { country: vt.country, type: vt.visaType }), 'success');
    }, 2200);
  };

  const handleDepartTravel = (issued: IssuedVisa) => {
    if (isTravelling) {
      return;
    }
    if (isInPrison()) {
      showToast(`⛓️ ${prisonBlockText()}`, 'error');
      return;
    }
    if (issued.status !== 'valid' || issued.entriesRemaining <= 0) {
      showToast(t('toast.invalid'), 'error');
      return;
    }
    if (coins < TRAVEL_EXPENSE) {
      showToast(t('toast.travelNoMoney', { fee: TRAVEL_EXPENSE, symbol: CURRENCY.symbol }), 'error');
      return;
    }

    setIsTravelling(true);
    schedule(() => {
      setCoins((prev) => prev - TRAVEL_EXPENSE);
      setIssuedVisas((prev) => consumeVisaEntry(prev, issued.id));

      const outcome = resolveTravelOutcome(issued, gameYear, gameMonth, `log_${Date.now()}`);
      if (outcome.gainCoins > 0) {
        setCoins((prev) => prev + outcome.gainCoins);
      }
      if (outcome.gainHealth > 0) {
        setHealth((prev) => Math.min(100, prev + outcome.gainHealth));
      }

      setTravelLogs((prev) => [outcome.log, ...prev]);
      addLifeLog('出行', `出访${issued.country}`, outcome.log.story, undefined, {
        key: 'travelAbroad',
        params: {
          visaCountryCode: issued.countryCode,
          storyCode: outcome.storyCode,
          storyIdx: outcome.storyIdx,
          country: issued.country,
          story: outcome.log.story,
        },
      });
      setIsTravelling(false);
      setTravelResultModal(outcome.log);
    }, 800);
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#14161f] flex flex-col overflow-hidden animate-in fade-in duration-200">
      <div className="relative w-full h-16 bg-[#1b1e2a] border-b-2 border-black shadow-[0_4px_10px_rgba(0,0,0,0.5)] z-20 flex items-center justify-between px-3 flex-shrink-0">
        <button
          onClick={onClose}
          className="p-2 bg-[#282c3c] hover:bg-[#34394e] border-2 border-black rounded-xl active:translate-y-0.5 shadow-[0_2px_0_#000] cursor-pointer text-white flex items-center justify-center transition-all z-10"
        >
          <ChevronLeft size={20} className="text-white" strokeWidth={3} />
        </button>

        <div className="flex-1 flex items-center justify-center pointer-events-none px-2">
          <div className="bg-[#242839] border-2 border-sky-500/80 px-4 py-1.5 rounded-xl shadow-[0_3px_0_#000] flex items-center gap-2">
            <Plane size={17} className="text-sky-400 flex-shrink-0" />
            <span className="text-sky-300 text-sm font-black tracking-wider">{t('title')}</span>
          </div>
        </div>

        <div className="flex items-center bg-[#11131c] rounded-full px-2.5 py-1 border border-black text-xs font-mono font-black z-10 shadow-[0_2px_0_#000]">
          <CurrencyIcon size={14} className="text-yellow-400 mr-1" />
          <span className="text-amber-300">
            {coins.toLocaleString()} {CURRENCY.symbol}
          </span>
        </div>
      </div>

      <div className="bg-[#181a24] border-b-2 border-black px-2 py-2 flex items-center justify-between gap-1.5 flex-shrink-0 overflow-x-auto no-scrollbar">
        {[
          { id: 'hall' as const, label: t('tabs.hall'), icon: Globe },
          { id: 'my_visas' as const, label: t('tabs.myVisas', { count: issuedVisas.filter((v) => v.status === 'valid').length }), icon: Stamp },
          { id: 'travel' as const, label: t('tabs.travel'), icon: Compass },
          { id: 'passport' as const, label: t('tabs.passport'), icon: BookOpen },
          { id: 'customs' as const, label: t('tabs.customs'), icon: Award },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => {
                setActiveTab(tab.id);
                if (tab.id === 'hall') {
                  setSelectedCountryGroup(null);
                }
              }}
              className={`flex-1 shrink-0 py-1.5 px-2 rounded-xl text-[11px] sm:text-xs font-black leading-tight flex items-center justify-center gap-1 transition-all border-2 border-black shadow-[0_2px_0_#000] active:translate-y-0.5 cursor-pointer whitespace-nowrap ${
                isActive ? 'bg-sky-500 text-black border-black font-black' : 'bg-[#222534] text-gray-400 hover:text-white hover:bg-[#2c3042]'
              }`}
            >
              <Icon size={13} className={`shrink-0 ${isActive ? 'text-black' : 'text-gray-400'}`} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      <div className="flex-1 overflow-y-auto p-3.5 sm:p-5 space-y-4 custom-scrollbar bg-[#14161f]">
        {!passport.issued && (
          <div className="bg-[#241c14] border-2 border-amber-500/80 rounded-2xl p-3.5 shadow-[0_3px_0_#000] flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-500/50 flex items-center justify-center text-amber-400 flex-shrink-0">
                <BadgeAlert size={22} />
              </div>
              <div className="min-w-0">
                <div className="text-white font-black text-xs">{t('noPassport.title')}</div>
                <div className="text-gray-300 text-[11px] mt-0.5 leading-snug">{t('noPassport.desc')}</div>
              </div>
            </div>
            <button
              onClick={() => setActiveTab('passport')}
              className="bg-amber-500 hover:bg-amber-400 text-black text-xs font-black py-1.5 px-3 rounded-xl border-2 border-black active:translate-y-0.5 cursor-pointer flex-shrink-0 whitespace-nowrap shadow-[0_2px_0_#000] flex items-center gap-1"
            >
              <span>{t('noPassport.go')}</span>
              <ArrowRight size={13} className="shrink-0" />
            </button>
          </div>
        )}

        {activeTab === 'hall' && (
          <VisaHallTab
            selectedCountryGroup={selectedCountryGroup}
            onSelectCountryGroup={setSelectedCountryGroup}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            filteredCountryGroups={filteredCountryGroups}
            currentGroupVisas={currentGroupVisas}
            selectedCategory={selectedCategory}
            onCategoryChange={setSelectedCategory}
            sortBy={sortBy}
            onSortByChange={setSortBy}
            viewMode={viewMode}
            onViewModeChange={setViewMode}
            issuedVisas={issuedVisas}
            isApplying={isApplying}
            onSelectVisaDetail={setSelectedVisaDetail}
            onApplyVisa={handleApplyVisa}
          />
        )}

        {activeTab === 'my_visas' && (
          <MyVisasTab issuedVisas={issuedVisas} onGoHall={() => setActiveTab('hall')} onGoTravel={() => setActiveTab('travel')} />
        )}

        {activeTab === 'travel' && (
          <VisaTravelTab
            issuedVisas={issuedVisas}
            isTravelling={isTravelling}
            onGoHall={() => setActiveTab('hall')}
            onDepart={handleDepartTravel}
          />
        )}

        {activeTab === 'passport' && (
          <PassportTab passport={passport} playerName={playerName} gameYear={gameYear} onApplyPassport={handleApplyPassport} />
        )}

        {activeTab === 'customs' && <CustomsLogTab travelLogs={travelLogs} />}
      </div>

      {selectedVisaDetail && (
        <VisaDetailPopup
          visa={selectedVisaDetail}
          isHeld={issuedVisas.some((v) => v.visaId === selectedVisaDetail.id && v.status === 'valid')}
          isApplying={isApplying}
          onClose={() => setSelectedVisaDetail(null)}
          onApply={handleApplyVisa}
        />
      )}

      {isApplying && applyingVisaInfo && (
        <VisaReviewOverlay visa={applyingVisaInfo.visa} isExpedited={applyingVisaInfo.isExpedited} step={applyingStep} />
      )}

      {awardedVisaCertificate && (
        <VisaCertificatePopup
          visa={awardedVisaCertificate.visa}
          issuedVisa={awardedVisaCertificate.issuedVisa}
          passport={passport}
          gameYear={gameYear}
          onClose={() => setAwardedVisaCertificate(null)}
          onGoTravel={() => {
            setAwardedVisaCertificate(null);
            setActiveTab('travel');
          }}
        />
      )}

      {travelResultModal && <TravelResultPopup log={travelResultModal} onClose={() => setTravelResultModal(null)} />}

      {toastMsg && (
        <div
          className={`fixed bottom-16 left-1/2 -translate-x-1/2 z-50 text-xs px-4 py-2.5 rounded-xl border-2 border-black shadow-[0_4px_12px_rgba(0,0,0,0.8)] animate-in fade-in slide-in-from-bottom-2 flex items-center gap-2 font-bold pointer-events-none ${
            toastMsg.type === 'error'
              ? 'bg-red-950 text-red-200 border-red-500'
              : toastMsg.type === 'success'
              ? 'bg-emerald-950 text-emerald-200 border-emerald-500'
              : 'bg-[#181d2a] text-sky-200 border-sky-500'
          }`}
        >
          {toastMsg.type === 'error' ? (
            <AlertCircle size={15} className="text-red-400 flex-shrink-0" />
          ) : toastMsg.type === 'success' ? (
            <CheckCircle2 size={15} className="text-emerald-400 flex-shrink-0" />
          ) : (
            <Info size={15} className="text-sky-400 flex-shrink-0" />
          )}
          <span>{toastMsg.text}</span>
        </div>
      )}
    </div>
  );
};
