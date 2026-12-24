import React, { useEffect, useRef, useState } from 'react';
import { addLifeLog } from '../lib/lifeLog';
import type { DiseaseInfo } from '../lib/disease';
import { MAINTENANCE_COST, MAINTENANCE_CHANCE } from '../lib/traits';
import { VACCINE_SUCCESS, RECOVERY_IMMUNITY, ANTIBODY_INHERIT, diseaseLabel } from '../lib/disease';
import {
  ChevronLeft,
  Hospital,
  Heart,
  Pill,
  Stethoscope,
  Zap,
  CheckCircle2,
  History,
  Building2,
  RefreshCw,
  ChevronRight,
} from 'lucide-react';
import { CurrencyIcon } from './CurrencyIcon';
import { CURRENCY } from '../data/seasons';
import { useTranslation } from 'react-i18next';
import {
  HOSPITALS,
  HOSPITAL_LOGS_KEY,
  PHARMACY_ITEMS,
  type HospitalInfo,
  type MedicalLog,
  hospitalText,
  loadMedicalLogs,
  medicalLogDisplay,
  pharmacyText,
  treatmentText,
} from '../lib/hospital';

export type { HospitalInfo } from '../lib/hospital';

export interface HospitalModalProps {
  onClose: () => void;
  coins: number;
  setCoins: React.Dispatch<React.SetStateAction<number>>;
  health: number;
  setHealth: React.Dispatch<React.SetStateAction<number>>;
  /** 未满 18 岁：医疗费用由父母承担（免费） */
  parentsPay?: boolean;
  /** 当前所患疾病 */
  disease?: DiseaseInfo | null;
  onCureDisease?: () => void;
  /** 保养（第 50 题）：返回提示文字 */
  onMaintenance?: (target: 'self' | 'spouse') => string;
  hasSpouse?: boolean;
  /** 生育年龄说明 */
  fertilityText?: string;
  /** 已问世的疫苗（第 53 题） */
  vaccines?: Array<{ id: string; name: string; cost: number; owned: boolean }>;
  antibodyText?: string;
  onVaccinate?: (diseaseId: string, target: 'self' | 'children') => string;
}

export const HospitalModal: React.FC<HospitalModalProps> = ({
  onClose,
  coins,
  setCoins,
  health,
  setHealth,
  parentsPay = false,
  disease = null,
  onCureDisease,
  onMaintenance,
  hasSpouse = false,
  fertilityText = '',
  vaccines = [],
  antibodyText,
  onVaccinate,
}) => {
  const { t } = useTranslation('hospital');
  const [selectedHospitalId, setSelectedHospitalId] = useState<string>('h1');
  const [isSelectingHospital, setIsSelectingHospital] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<'treatments' | 'pharmacy' | 'history'>('treatments');
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const [logs, setLogs] = useState<MedicalLog[]>(() => loadMedicalLogs());

  const currentHospital: HospitalInfo = HOSPITALS.find((h) => h.id === selectedHospitalId) || HOSPITALS[0];
  const hospText = hospitalText;
  const currentHospitalText = hospText(currentHospital);
  // 未满 18 岁由父母承担医疗费
  const costOf = (baseCost: number) => (parentsPay ? 0 : Math.round(baseCost * currentHospital.discount));

  const showToast = (msg: string) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast(msg);
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 2500);
  };

  const handleTreatment = (rawTitle: string, displayTitle: string, baseCost: number, baseRecover: number, meta?: { treatmentId?: string; pharmacyId?: string }) => {
    const finalCost = costOf(baseCost);
    const finalRecover = Math.min(100, baseRecover + currentHospital.bonusRecover);

    if (coins < finalCost) {
      showToast(t('toast.noMoney', { cost: finalCost.toLocaleString(), coins: coins.toLocaleString(), symbol: CURRENCY.symbol }));
      return;
    }
    if (health >= 100 && finalRecover > 0) {
      showToast(t('toast.full'));
      return;
    }

    setCoins((prev) => prev - finalCost);
    setHealth((prev) => Math.min(100, prev + finalRecover));

    const newLog: MedicalLog = {
      id: Date.now().toString(),
      hospitalId: currentHospital.id,
      hospitalName: currentHospital.name,
      kind: meta?.pharmacyId ? 'pharmacy' : meta?.treatmentId ? 'treatment' : undefined,
      ...(meta?.treatmentId ? { treatmentId: meta.treatmentId } : {}),
      ...(meta?.pharmacyId ? { pharmacyId: meta.pharmacyId } : {}),
      title: rawTitle,
      cost: finalCost,
      healthAdded: finalRecover,
      time: '刚才',
      timeKey: 'justNow',
    };
    const updatedLogs = [newLog, ...logs];
    setLogs(updatedLogs);
    try {
      localStorage.setItem(HOSPITAL_LOGS_KEY, JSON.stringify(updatedLogs));
    } catch (err) {
      console.warn('[医院] 保存就诊记录失败', err);
    }

    // 只记录从危急状态（健康 < 30）恢复的就诊
    if (health < 30) {
      addLifeLog(
        '健康',
        '转危为安',
        `在${currentHospital.name}接受「${rawTitle}」，健康 ${health} → ${Math.min(100, health + finalRecover)}。`,
        undefined,
        {
          key: 'hospitalRecovery',
          params: {
            hospitalId: currentHospital.id,
            hospital: currentHospital.name,
            treatment: rawTitle,
            ...(meta?.treatmentId ? { treatmentId: meta.treatmentId } : {}),
            ...(meta?.pharmacyId ? { pharmacyId: meta.pharmacyId } : {}),
            from: health,
            to: Math.min(100, health + finalRecover),
          },
        },
      );
    }
    showToast(t('toast.treated', { hospital: currentHospitalText.name, title: displayTitle, recover: finalRecover, payment: parentsPay ? t('parentsPay') : t('spent', { cost: finalCost.toLocaleString(), symbol: CURRENCY.symbol }) }));
  };

  const getHealthStatus = (h: number) => {
    if (h >= 90) return { text: t('status.excellent'), color: 'text-emerald-400' };
    if (h >= 70) return { text: t('status.good'), color: 'text-sky-400' };
    if (h >= 40) return { text: t('status.fair'), color: 'text-amber-400' };
    return { text: t('status.poor'), color: 'text-rose-400' };
  };

  const status = getHealthStatus(health);

  const PHARMACY = PHARMACY_ITEMS.map((item) => ({
    ...item,
    icon: item.icon === 'zap' ? Zap : Pill,
  }));

  return (
    <div className="absolute inset-0 bg-[#161822] flex flex-col z-50 animate-in slide-in-from-bottom-4 duration-200 overflow-hidden font-sans text-white">
      {/* Toast Notification */}
      {toast && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-50 bg-black/95 text-rose-300 border-2 border-rose-500 text-xs font-black px-4 py-2 rounded-xl shadow-[0_4px_12px_rgba(0,0,0,0.8)] animate-in fade-in slide-in-from-top-2 duration-200 text-center max-w-[85%]">
          {toast}
        </div>
      )}

      {/* Clean Header Bar */}
      <div className="relative w-full h-16 bg-[#1f2230] border-b-2 border-black shadow-[0_4px_10px_rgba(0,0,0,0.5)] z-20 flex items-center justify-between px-3 flex-shrink-0">
        <button
          onClick={isSelectingHospital ? () => setIsSelectingHospital(false) : onClose}
          className="p-2 bg-[#2d3042] hover:bg-[#393d54] border-2 border-black rounded-xl active:translate-y-0.5 shadow-[0_2px_0_#000] cursor-pointer text-white flex items-center justify-center transition-all z-10"
        >
          <ChevronLeft size={20} className="text-white" strokeWidth={3} />
        </button>

        <div className="flex-1 flex items-center justify-center pointer-events-none px-2">
          <div className="bg-[#2a2d3e] border-2 border-rose-500/80 px-5 py-1.5 rounded-xl shadow-[0_3px_0_#000] flex items-center gap-2">
            <Heart size={18} className="text-rose-400 fill-rose-500/30 flex-shrink-0" />
            <span className="text-rose-300 text-sm font-black tracking-widest">
              {isSelectingHospital ? t('chooseHospital') : t('title')}
            </span>
          </div>
        </div>

        <div className="flex items-center bg-[#151722] rounded-full px-2.5 py-1 border border-black text-xs font-mono font-black z-10">
          <CurrencyIcon size={14} className="text-yellow-400 mr-1" />
          <span>{coins.toLocaleString()} {CURRENCY.symbol}</span>
        </div>
      </div>

      {/* Main Container */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar">
        {parentsPay && (
          <div className="bg-emerald-950/80 border-2 border-emerald-500/60 text-emerald-200 text-xs font-black px-3 py-2 rounded-xl shadow-[0_2px_0_#000]">
            {t('minorNotice')}
          </div>
        )}
        {disease && (
          <div className="bg-red-950/80 border-2 border-red-500/70 rounded-2xl p-3 shadow-[0_3px_0_#000] space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-red-200 font-black text-sm">{t('disease.current', { name: diseaseLabel(disease.id) })}</div>
                <div className="text-red-300/80 text-[11px] font-bold">
                  {t('disease.damage', { damage: disease.monthlyDamage })}{disease.selfHealMonths === null ? t('disease.noSelfHeal') : t('disease.selfHeal', { months: disease.selfHealMonths })}
                </div>
              </div>
              <button
                onClick={() => {
                  const cost = costOf(disease.cost);
                  const localizedDisease = diseaseLabel(disease.id);
                  if (coins < cost) {
                    showToast(t('toast.cureNoMoney', { disease: localizedDisease, cost: cost.toLocaleString(), symbol: CURRENCY.symbol }));
                    return;
                  }
                  setCoins((prev) => prev - cost);
                  onCureDisease?.();
                  addLifeLog('健康', `治愈${disease.name}`, `在${currentHospital.name}就医痊愈。`, undefined, {
                    key: 'diseaseCured',
                    params: { disease: disease.name, diseaseId: disease.id, hospitalId: currentHospital.id, hospital: currentHospital.name },
                  });
                  showToast(t('toast.cured', { hospital: currentHospitalText.name, disease: localizedDisease, payment: parentsPay ? t('parentsPay') : t('spent', { cost: cost.toLocaleString(), symbol: CURRENCY.symbol }) }));
                }}
                className="bg-red-400 hover:bg-red-300 text-black text-xs font-black px-3 py-2 rounded-xl border-2 border-black shadow-[0_2px_0_#000] cursor-pointer shrink-0"
              >
                {t('disease.cure', { cost: costOf(disease.cost).toLocaleString(), symbol: CURRENCY.symbol })}
              </button>
            </div>
          </div>
        )}
        {onVaccinate && (
          <div className="bg-sky-950/70 border-2 border-sky-500/60 rounded-2xl p-3 shadow-[0_3px_0_#000] space-y-2">
            <div className="text-sky-200 font-black text-sm">{t('vaccine.title')}</div>
            <p className="text-sky-200/80 text-[11px] font-bold leading-relaxed">
              {t('vaccine.rules', { success: Math.round(VACCINE_SUCCESS * 100), recovery: Math.round(RECOVERY_IMMUNITY * 100), inherit: Math.round(ANTIBODY_INHERIT * 100), antibodies: antibodyText ?? t('vaccine.none') })}
            </p>
            {vaccines.length === 0 ? (
              <p className="text-sky-200/70 text-[11px] font-bold">{t('vaccine.notYet')}</p>
            ) : (
              <div className="space-y-1.5">
                {vaccines.map((v) => (
                  <div key={v.id} className="flex items-center gap-2 bg-black/20 rounded-xl px-2 py-1.5">
                    <span className="text-white text-xs font-black flex-1">
                      {t('vaccine.name', { name: v.name })} <span className="text-sky-300/80 font-bold">{t('vaccine.price', { cost: v.cost.toLocaleString(), symbol: CURRENCY.symbol })}</span>
                    </span>
                    <button
                      onClick={() => showToast(onVaccinate(v.id, 'self'))}
                      disabled={v.owned}
                      className="bg-sky-400 hover:bg-sky-300 text-black text-[10px] font-black px-2 py-1 rounded-lg border-2 border-black cursor-pointer disabled:opacity-40"
                    >
                      {v.owned ? t('vaccine.owned') : t('vaccine.self')}
                    </button>
                    <button
                      onClick={() => showToast(onVaccinate(v.id, 'children'))}
                      className="bg-sky-400 hover:bg-sky-300 text-black text-[10px] font-black px-2 py-1 rounded-lg border-2 border-black cursor-pointer"
                    >
                      {t('vaccine.children')}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
        {onMaintenance && (
          <div className="bg-violet-950/70 border-2 border-violet-500/60 rounded-2xl p-3 shadow-[0_3px_0_#000] space-y-2">
            <div className="text-violet-200 font-black text-sm">{t('maintenance.title', { cost: MAINTENANCE_COST.toLocaleString(), symbol: CURRENCY.symbol })}</div>
            <p className="text-violet-200/80 text-[11px] font-bold leading-relaxed">
              {t('maintenance.rules', { pct: Math.round(MAINTENANCE_CHANCE * 100) })}{fertilityText}
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => showToast(onMaintenance('self'))}
                className="bg-violet-400 hover:bg-violet-300 text-black text-xs font-black py-2 rounded-xl border-2 border-black shadow-[0_2px_0_#000] cursor-pointer"
              >
                {t('maintenance.self')}
              </button>
              <button
                onClick={() => showToast(onMaintenance('spouse'))}
                disabled={!hasSpouse}
                className="bg-violet-400 hover:bg-violet-300 text-black text-xs font-black py-2 rounded-xl border-2 border-black shadow-[0_2px_0_#000] cursor-pointer disabled:opacity-40"
              >
                {t('maintenance.spouse')}
              </button>
            </div>
          </div>
        )}
        {/* Health Dashboard Card */}
        <div className="bg-[#232635] border-2 border-black rounded-2xl p-4 shadow-[0_4px_0_#000] space-y-3 relative overflow-hidden">
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-2.5">
              <div className="p-2.5 bg-rose-500/20 rounded-xl border border-rose-500/50">
                <Heart size={22} className="text-rose-400 fill-rose-500/40" />
              </div>
              <div>
                <h3 className="text-white font-black text-sm">{t('healthIndex')}</h3>
                <span className={`text-[10px] font-bold ${status.color}`}>{status.text}</span>
              </div>
            </div>
            <div className="text-right">
              <span className="text-2xl font-black font-mono text-rose-400">{health}</span>
              <span className="text-xs text-gray-400 font-bold ml-0.5">%</span>
            </div>
          </div>

          {/* Health Bar */}
          <div className="w-full h-4 bg-[#151722] rounded-full border-2 border-black overflow-hidden p-0.5 shadow-inner">
            <div
              className="h-full rounded-full transition-all duration-500 bg-gradient-to-r from-rose-500 via-amber-400 to-emerald-400"
              style={{ width: `${Math.min(100, Math.max(0, health))}%` }}
            />
          </div>
        </div>

        {/* MODE A: HOSPITAL SELECTION UNIFIED DARK RETRO STYLE */}
        {isSelectingHospital ? (
          <div className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <div className="text-xs font-black text-gray-300 flex items-center gap-1.5">
                <Building2 size={15} className="text-rose-400" />
                <span>{t('hospitalList', { count: HOSPITALS.length })}</span>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3">
              {HOSPITALS.map((hosp) => {
                const isSelected = hosp.id === selectedHospitalId;
                const ht = hospText(hosp);

                return (
                  <div
                    key={hosp.id}
                    onClick={() => {
                      setSelectedHospitalId(hosp.id);
                      setIsSelectingHospital(false);
                      showToast(t('toast.switched', { name: ht.name }));
                    }}
                    className={`bg-[#232635] border-2 rounded-2xl p-3.5 shadow-[0_4px_0_#000] cursor-pointer transition-all hover:bg-[#2a2d3e] active:translate-y-0.5 relative overflow-hidden ${
                      isSelected
                        ? 'border-rose-500 bg-[#2b2736]'
                        : 'border-black'
                    }`}
                  >
                    <div className="flex justify-between items-start gap-3">
                      <div className="flex items-start gap-3 flex-1 min-w-0">
                        {/* Unified dark retro icon badge */}
                        <div
                          className={`p-2.5 rounded-xl border-2 flex-shrink-0 flex items-center justify-center ${
                            isSelected
                              ? 'bg-rose-500 text-white border-black shadow-[0_2px_0_#000]'
                              : 'bg-[#181a24] text-rose-400 border-rose-500/30'
                          }`}
                        >
                          <Hospital size={20} />
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="text-white font-black text-sm">{ht.name}</h3>
                            <span className="bg-rose-500/20 text-rose-300 border border-rose-500/40 text-[9px] font-black px-1.5 py-0.2 rounded">
                              {ht.badge}
                            </span>
                            <span className="bg-[#181a24] text-gray-400 border border-black text-[9px] font-bold px-1.5 py-0.2 rounded">
                              {ht.type}
                            </span>
                          </div>
                          <p className="text-gray-400 text-[11px] font-bold mt-1 leading-relaxed">
                            {ht.tagline}
                          </p>
                        </div>
                      </div>

                      <div className="flex-shrink-0 pt-0.5">
                        {isSelected ? (
                          <span className="bg-emerald-500 text-black font-black text-[10px] px-2.5 py-1 rounded-xl border-2 border-black shadow-[0_2px_0_#000] flex items-center gap-1">
                            <CheckCircle2 size={12} />
                            {t('visiting')}
                          </span>
                        ) : (
                          <button className="bg-rose-500 hover:bg-rose-400 text-white font-black text-xs px-3 py-1.5 rounded-xl border-2 border-black shadow-[0_2px_0_#000] active:translate-y-0.5 flex items-center gap-1 transition-all">
                            <span>{t('go')}</span>
                            <ChevronRight size={13} />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="mt-2.5 pt-2 border-t border-gray-700/60 flex items-center justify-between text-[10px] font-mono font-bold text-gray-400">
                      <span>{t('discount', { pct: (hosp.discount * 100).toFixed(0) })}</span>
                      {hosp.bonusRecover > 0 ? (
                        <span className="text-emerald-400">{t('bonus', { pct: hosp.bonusRecover })}</span>
                      ) : (
                        <span>{t('regular')}</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          /* MODE B: SELECTED HOSPITAL SERVICES VIEW */
          <div className="space-y-4">
            {/* Selected Hospital Info Header Banner */}
            <div className="bg-[#232635] border-2 border-rose-500/80 rounded-2xl p-3.5 shadow-[0_4px_0_#000] flex justify-between items-center gap-3 relative">
              <div className="flex items-center gap-3 overflow-hidden">
                <div className="p-2.5 bg-rose-500 text-white rounded-xl border-2 border-black shadow-[0_2px_0_#000] flex-shrink-0">
                  <Hospital size={22} />
                </div>
                <div className="overflow-hidden">
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-rose-300 font-bold block">{t('currentHospital')}</span>
                    <span className="bg-rose-500/30 text-rose-200 border border-rose-400/40 text-[9px] font-black px-1.5 rounded">
                      {currentHospitalText.badge}
                    </span>
                  </div>
                  <h2 className="text-white font-black text-sm sm:text-base truncate mt-0.5">
                    {currentHospitalText.name}
                  </h2>
                  <p className="text-gray-400 text-[10px] font-bold truncate mt-0.5">
                    {currentHospitalText.tagline}
                  </p>
                </div>
              </div>

              <button
                onClick={() => setIsSelectingHospital(true)}
                className="bg-rose-500 hover:bg-rose-400 text-white text-xs font-black px-3 py-2 rounded-xl border-2 border-black shadow-[0_2px_0_#000] active:translate-y-0.5 cursor-pointer flex-shrink-0 whitespace-nowrap flex items-center gap-1 transition-all"
              >
                <RefreshCw size={12} className="shrink-0" />
                <span>{t('switchHospital')}</span>
              </button>
            </div>

            {/* Sub Nav Tabs */}
            <div className="grid grid-cols-3 bg-[#1c1f2b] p-1.5 rounded-xl border-2 border-black gap-1 shadow-[0_2px_0_#000]">
              <button
                onClick={() => setActiveTab('treatments')}
                className={`py-2 px-1.5 text-[11px] sm:text-xs font-black rounded-lg border transition-all cursor-pointer leading-tight flex items-center justify-center gap-1 ${
                  activeTab === 'treatments'
                    ? 'bg-rose-500 text-white border-black shadow-[0_2px_0_#000]'
                    : 'text-gray-400 border-transparent hover:text-white'
                }`}
              >
                <Stethoscope size={13} className="shrink-0" />
                <span>{t('tabs.treatments')}</span>
              </button>
              <button
                onClick={() => setActiveTab('pharmacy')}
                className={`py-2 px-1.5 text-[11px] sm:text-xs font-black rounded-lg border transition-all cursor-pointer leading-tight flex items-center justify-center gap-1 ${
                  activeTab === 'pharmacy'
                    ? 'bg-rose-500 text-white border-black shadow-[0_2px_0_#000]'
                    : 'text-gray-400 border-transparent hover:text-white'
                }`}
              >
                <Pill size={13} className="shrink-0" />
                <span>{t('tabs.pharmacy')}</span>
              </button>
              <button
                onClick={() => setActiveTab('history')}
                className={`py-2 px-1.5 text-[11px] sm:text-xs font-black rounded-lg border transition-all cursor-pointer leading-tight flex items-center justify-center gap-1 ${
                  activeTab === 'history'
                    ? 'bg-rose-500 text-white border-black shadow-[0_2px_0_#000]'
                    : 'text-gray-400 border-transparent hover:text-white'
                }`}
              >
                <History size={13} className="shrink-0" />
                <span>{t('tabs.logs')}</span>
              </button>
            </div>

            {/* TAB 1: Treatments for current hospital */}
            {activeTab === 'treatments' && (
              <div className="space-y-3">
                {currentHospital.treatments.map((item) => {
                  const finalCost = costOf(item.baseCost);
                  const finalRecover = Math.min(100, item.baseRecover + currentHospital.bonusRecover);
                  const tt = treatmentText(currentHospital, item);

                  return (
                    <div
                      key={item.id}
                      className="bg-[#232635] border-2 border-black rounded-2xl p-3.5 shadow-[0_4px_0_#000] flex flex-col gap-2 relative overflow-hidden"
                    >
                      <div className="flex justify-between items-start">
                        <div className="flex items-center gap-2.5">
                          <div className="p-2 bg-rose-500/20 border border-rose-500/50 rounded-xl text-rose-400">
                            <Stethoscope size={20} />
                          </div>
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className="text-white font-black text-sm">{tt.title}</span>
                              <span className="bg-rose-500/30 text-rose-300 text-[9px] font-black px-1.5 py-0.2 rounded border border-rose-500/50">
                                {tt.tag}
                              </span>
                            </div>
                            <p className="text-gray-400 text-[11px] font-bold mt-0.5">{tt.desc}</p>
                          </div>
                        </div>
                      </div>

                      <div className="flex justify-between items-center pt-2 border-t border-gray-700/80">
                        <div className="flex items-center gap-2">
                          <span className="text-emerald-400 text-xs font-black font-mono">
                            {t('recover', { pct: finalRecover })}
                          </span>
                          <span className="text-gray-500 text-[10px]">|</span>
                          <span className="text-yellow-400 font-mono font-black text-xs">
                            {finalCost.toLocaleString()} {CURRENCY.symbol}
                          </span>
                        </div>

                        <button
                          onClick={() => handleTreatment(item.title, tt.title, item.baseCost, item.baseRecover, { treatmentId: item.id })}
                          className="bg-rose-500 hover:bg-rose-400 active:translate-y-0.5 text-white text-xs font-black px-3 py-1.5 rounded-xl border-2 border-black shadow-[0_2px_0_#000] cursor-pointer transition-all shrink-0 whitespace-nowrap"
                        >
                          {t('treat')}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* TAB 2: Pharmacy for current hospital */}
            {activeTab === 'pharmacy' && (
              <div className="space-y-3">
                {PHARMACY.map((item) => {
                  const finalCost = costOf(item.baseCost);
                  const finalRecover = Math.min(100, item.baseRecover + currentHospital.bonusRecover);
                  const pt = pharmacyText(item);

                  return (
                    <div
                      key={item.id}
                      className="bg-[#232635] border-2 border-black rounded-2xl p-3.5 shadow-[0_4px_0_#000] flex justify-between items-center gap-3"
                    >
                      <div className="flex items-center gap-2.5">
                        <div className="p-2.5 bg-amber-500/20 border border-amber-500/50 rounded-xl text-amber-400 flex-shrink-0">
                          <item.icon size={20} />
                        </div>
                        <div>
                          <h4 className="text-white font-black text-xs sm:text-sm">{pt.title}</h4>
                          <p className="text-gray-400 text-[10px] font-bold mt-0.5">{pt.desc}</p>
                          <div className="text-emerald-400 font-mono font-black text-[11px] mt-1">
                            {t('effect', { pct: finalRecover })}
                          </div>
                        </div>
                      </div>

                      <button
                        onClick={() =>
                          handleTreatment(
                            `处方药品: ${item.title}`,
                            t('logDefaults.prescriptionPrefix', { title: pt.title }),
                            item.baseCost,
                            item.baseRecover,
                            { pharmacyId: item.id },
                          )
                        }
                        className="bg-amber-400 hover:bg-amber-300 text-black text-xs font-black px-3 py-1.5 rounded-xl border-2 border-black shadow-[0_2px_0_#000] active:translate-y-0.5 cursor-pointer flex-shrink-0 whitespace-nowrap"
                      >
                        {finalCost.toLocaleString()} {CURRENCY.symbol}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {/* TAB 3: History Logs */}
            {activeTab === 'history' && (
              <div className="bg-[#232635] border-2 border-black rounded-2xl p-3.5 shadow-[0_4px_0_#000] space-y-3">
                <div className="flex justify-between items-center border-b border-gray-700 pb-2">
                  <span className="text-white font-black text-xs">{t('logsTitle')}</span>
                  <span className="text-gray-400 text-[10px]">{t('logsCount', { count: logs.length })}</span>
                </div>

                {logs.length === 0 ? (
                  <div className="py-8 text-center text-gray-500 text-xs font-bold">{t('noLogs')}</div>
                ) : (
                  <div className="space-y-2 max-h-80 overflow-y-auto pr-1 custom-scrollbar">
                    {logs.map((log) => {
                      const dl = medicalLogDisplay(log);
                      return (
                      <div
                        key={log.id}
                        className="bg-[#181a24] border border-black rounded-xl p-2.5 flex justify-between items-center"
                      >
                        <div>
                          <div className="text-white font-black text-xs flex items-center gap-1.5">
                            <CheckCircle2 size={13} className="text-emerald-400 flex-shrink-0" />
                            <span>{dl.title}</span>
                          </div>
                          <div className="text-rose-300/80 text-[10px] font-bold mt-0.5">
                            {dl.hospitalName} · {dl.time}
                          </div>
                        </div>

                        <div className="text-right flex-shrink-0">
                          {log.healthAdded > 0 && (
                            <div className="text-emerald-400 text-xs font-mono font-black">
                              {t('logHealth', { pct: log.healthAdded })}
                            </div>
                          )}
                          <div className="text-gray-400 text-[10px] font-mono">
                            -{log.cost.toLocaleString()} {CURRENCY.symbol}
                          </div>
                        </div>
                      </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
