import React from 'react';
import {
  AlertTriangle,
  CalendarClock,
  ChevronLeft,
  Crown,
  Flag,
  Flame,
  KeyRound,
  Landmark,
  Megaphone,
  Scroll,
  Shield,
  Sparkles,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { CURRENCY } from '../data/seasons';
import { classLabel } from '../lib/lineage';
import type { SimEventInstance } from '../lib/simEvents';
import {
  HISTORICAL_EVENTS,
  HistoricalEventIcon,
  HistoricalEventRecord,
  MilitaryServiceState,
  WW1_SERVICE_HEALTH_LOSS,
  WW1_SERVICE_REWARD_COINS,
  WW1_SERVICE_REWARD_REP,
  eraLabel,
  historicalEventById,
  historicalEventText,
  historicalNewsText,
  historicalOptionLabelById,
  historicalResultText,
  isHistoricalEventId,
  isSovietEra,
  nextUpcomingHistoricalEvent,
} from '../lib/historicalEvents';

const HIST_ICONS: Record<HistoricalEventIcon, React.ElementType> = {
  megaphone: Megaphone,
  flame: Flame,
  flag: Flag,
  shield: Shield,
  scroll: Scroll,
  landmark: Landmark,
  crown: Crown,
};

/** 公民运动与历史大事件总览弹窗属性 */
export interface MovementModalProps {
  onClose: () => void;
  isRegistered: boolean;
  gameYear: number;
  gameMonth: number;
  records: HistoricalEventRecord[];
  pendingEvents: SimEventInstance[];
  militaryService: MilitaryServiceState | null;
  secretSocietyInvited: boolean;
  onGoToSim?: () => void;
}

const padMonth = (month: number): string => (month < 10 ? `0${month}` : `${month}`);

/**
 * 公民运动弹窗：展示卡罗尼亚帝国至阿米诺斯苏维埃时期的历史大事件时间线、
 * 历代当家人的历史抉择、服役与结社资格状态，以及下一历史节点年份预告。
 */
export const MovementModal: React.FC<MovementModalProps> = ({
  onClose,
  isRegistered,
  gameYear,
  gameMonth,
  records,
  pendingEvents,
  militaryService,
  secretSocietyInvited,
  onGoToSim,
}) => {
  const { t } = useTranslation('movement');
  const soviet = isSovietEra(gameYear, gameMonth);
  const pendingHistorical = pendingEvents.filter((e) => isHistoricalEventId(e.defId));
  const nextEvent = nextUpcomingHistoricalEvent(
    gameYear,
    gameMonth,
    records,
    pendingHistorical.map((e) => e.defId),
  );

  const resolveRecordCopy = (record: HistoricalEventRecord): { choiceLabel: string | null; detail: string } => {
    const def = historicalEventById(record.eventId);
    if (!def) {
      return { choiceLabel: null, detail: record.summary };
    }
    if (record.mode === 'resolved' && record.optionId && record.outcomeVariant) {
      const choiceLabel = historicalOptionLabelById(def, record.optionId, record.outcomeVariant, CURRENCY.symbol);
      const detail = historicalResultText(
        def,
        record.optionId,
        record.outcomeVariant,
        record.summary,
        record.extraAmount,
      );
      return { choiceLabel, detail };
    }
    if (record.mode === 'regime_change') {
      const parts: string[] = [historicalEventText(def).summary];
      if (record.demotedFromClassId) {
        parts.push(
          t('reform.demoted', {
            fromClass: classLabel(record.demotedFromClassId),
          }),
        );
      }
      if ((record.liquidatedDeposit ?? 0) > 0) {
        parts.push(
          t('reform.depositLiquidated', {
            amount: (record.liquidatedDeposit ?? 0).toLocaleString(),
            symbol: CURRENCY.symbol,
          }),
        );
      }
      if ((record.liquidatedLoan ?? 0) > 0) {
        parts.push(
          t('reform.loanLiquidated', {
            amount: (record.liquidatedLoan ?? 0).toLocaleString(),
            symbol: CURRENCY.symbol,
          }),
        );
      }
      return { choiceLabel: null, detail: parts.join(' ') };
    }
    const reason = (record.outcomeVariant as 'news' | 'underage' | 'in_prison' | 'not_conscripted' | 'already_serving' | 'regime_change') || 'news';
    return { choiceLabel: null, detail: historicalNewsText(def, reason) };
  };

  return (
    <div className="absolute inset-0 bg-[#161822] flex flex-col z-50 animate-in slide-in-from-bottom-4 duration-200 overflow-hidden font-sans text-white">
      <div className="bg-[#7c2d12] border-b-2 border-black px-3 py-3 flex items-center justify-between shadow-md flex-shrink-0">
        <button
          onClick={onClose}
          className="p-2 bg-[#232533] hover:bg-[#313447] border-2 border-black rounded-xl active:translate-y-0.5 shadow-[0_2px_0_#000] cursor-pointer"
        >
          <ChevronLeft size={20} strokeWidth={3} />
        </button>

        <div className="flex items-center gap-2 min-w-0 px-2">
          <Megaphone size={18} className="text-amber-300 shrink-0" />
          <span className="font-black text-sm sm:text-base tracking-wider truncate">{t('title')}</span>
        </div>

        <span
          className={`text-[10px] font-black px-2 py-1 rounded-lg border-2 border-black shrink-0 ${
            soviet ? 'bg-red-700 text-amber-100' : 'bg-[#232533] text-amber-300'
          }`}
        >
          {eraLabel(gameYear, gameMonth)}
        </span>
      </div>

      <div className="flex-1 overflow-y-auto p-3.5 space-y-3 custom-scrollbar">
        {!isRegistered ? (
          <div className="bg-[#252736] border-2 border-black rounded-2xl p-6 text-center space-y-2 shadow-[0_4px_0_#000]">
            <Scroll size={32} className="mx-auto text-amber-400" />
            <div className="font-black text-sm">{t('unregisteredTitle')}</div>
            <p className="text-xs text-gray-300 leading-relaxed">{t('unregisteredDesc')}</p>
          </div>
        ) : (
          <>
            {/* 时代概览卡片 */}
            <div className="bg-[#252736] border-2 border-black rounded-2xl p-3.5 shadow-[0_4px_0_#000] space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-black text-amber-300">{eraLabel(gameYear, gameMonth)}</span>
                <span className="text-[11px] font-mono font-black bg-[#191b26] px-2.5 py-0.5 rounded-full border border-black text-gray-200">
                  {gameYear}.{padMonth(gameMonth)} · {t('progress', { done: records.length, total: HISTORICAL_EVENTS.length })}
                </span>
              </div>
              <p className="text-xs text-gray-300 leading-relaxed">
                {soviet ? t('eraDesc.soviet') : t('eraDesc.empire')}
              </p>
            </div>

            {/* 待处理的历史大事件提示 */}
            {pendingHistorical.length > 0 && (
              <div className="bg-red-950/80 border-2 border-red-500 rounded-2xl p-3.5 shadow-[0_4px_0_#000] space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-black text-red-200">
                  <AlertTriangle size={15} className="text-red-400 shrink-0" />
                  <span>{t('pendingBanner', { count: pendingHistorical.length })}</span>
                </div>
                <div className="space-y-1">
                  {pendingHistorical.map((inst) => {
                    const def = historicalEventById(inst.defId);
                    if (!def) {
                      return null;
                    }
                    const text = historicalEventText(def);
                    return (
                      <div key={inst.uid} className="text-xs font-bold text-red-100 flex items-center justify-between">
                        <span>
                          {inst.year}.{padMonth(inst.month)} · {text.title}
                        </span>
                        {def.mandatory && (
                          <span className="text-[10px] font-black bg-red-600 text-white px-1.5 py-0.5 rounded border border-black">
                            {t('mandatoryBadge')}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
                {onGoToSim && (
                  <button
                    onClick={onGoToSim}
                    className="w-full bg-amber-400 hover:bg-amber-300 text-black font-black text-xs py-2 rounded-xl border-2 border-black shadow-[0_2px_0_#000] active:translate-y-0.5 cursor-pointer"
                  >
                    {t('goToSim')}
                  </button>
                )}
              </div>
            )}

            {/* 当前兵役状态 */}
            {militaryService && (
              <div className="bg-[#2b2419] border-2 border-amber-500/80 rounded-2xl p-3.5 shadow-[0_4px_0_#000] space-y-1.5">
                <div className="flex items-center justify-between text-xs font-black text-amber-300">
                  <span className="flex items-center gap-1.5">
                    <Shield size={15} /> {t('military.cardTitle')}
                  </span>
                  <span className="font-mono bg-black/50 px-2 py-0.5 rounded border border-amber-500/50">
                    {t('military.remaining', { left: militaryService.monthsLeft, total: militaryService.totalMonths })}
                  </span>
                </div>
                <p className="text-[11px] text-amber-100/90 leading-relaxed">
                  {t('military.cardDesc', {
                    healthLoss: WW1_SERVICE_HEALTH_LOSS,
                    coins: WW1_SERVICE_REWARD_COINS.toLocaleString(),
                    rep: WW1_SERVICE_REWARD_REP,
                    symbol: CURRENCY.symbol,
                  })}
                </p>
              </div>
            )}

            {/* 秘密结社引荐资格 */}
            {secretSocietyInvited && (
              <div className="bg-[#231f33] border-2 border-purple-500/70 rounded-2xl p-3 shadow-[0_4px_0_#000] flex items-start gap-2.5">
                <KeyRound size={16} className="text-purple-300 shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <div className="text-xs font-black text-purple-200">{t('secretSociety.title')}</div>
                  <p className="text-[11px] text-purple-100/80 leading-relaxed">{t('secretSociety.desc')}</p>
                </div>
              </div>
            )}

            {/* 下一件历史节点年份预告（仅显示年份，不剧透具体事件名） */}
            <div className="bg-[#1e2130] border-2 border-black rounded-2xl p-3.5 shadow-[0_4px_0_#000] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-amber-500/15 border-2 border-amber-500/50 flex items-center justify-center shrink-0">
                  {nextEvent ? <CalendarClock size={18} className="text-amber-300" /> : <Sparkles size={18} className="text-emerald-300" />}
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">{t('upcoming.label')}</div>
                  <div className="text-xs font-black text-white mt-0.5">
                    {nextEvent ? t('upcoming.yearPreview', { year: nextEvent.year }) : t('upcoming.allDone')}
                  </div>
                </div>
              </div>
              {nextEvent && (
                <span className="font-mono text-sm font-black text-amber-300 bg-[#141621] px-2.5 py-1 rounded-xl border border-black shrink-0">
                  {nextEvent.year}
                </span>
              )}
            </div>

            {/* 历史大事件时间线 */}
            <div className="space-y-2.5">
              <div className="text-xs font-black text-gray-300 px-1">{t('timelineTitle')}</div>
              {records.length === 0 ? (
                <div className="bg-[#252736] border-2 border-black rounded-2xl p-5 text-center space-y-1.5 shadow-[0_4px_0_#000]">
                  <Scroll size={26} className="mx-auto text-gray-400" />
                  <div className="text-xs font-black text-gray-200">{t('emptyTitle')}</div>
                  <p className="text-[11px] text-gray-400 leading-relaxed">{t('emptyDesc')}</p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {records.map((rec) => {
                    const def = historicalEventById(rec.eventId);
                    const Icon = def ? HIST_ICONS[def.icon] : Scroll;
                    const eventText = def ? historicalEventText(def) : { title: rec.eventId, headline: rec.eventId, desc: '', summary: rec.summary };
                    const copy = resolveRecordCopy(rec);
                    const modeTag =
                      rec.mode === 'resolved'
                        ? t('mode.resolved')
                        : rec.mode === 'regime_change'
                          ? t('mode.regimeChange')
                          : t('mode.news');
                    const modeStyle =
                      rec.mode === 'resolved'
                        ? 'bg-amber-400 text-black'
                        : rec.mode === 'regime_change'
                          ? 'bg-red-600 text-white'
                          : 'bg-slate-600 text-white';

                    return (
                      <div
                        key={rec.eventId}
                        className="bg-[#252736] border-2 border-black rounded-2xl p-3.5 shadow-[0_4px_0_#000] space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <div className="w-8 h-8 rounded-xl bg-[#191b26] border-2 border-black flex items-center justify-center shrink-0 text-amber-300">
                              <Icon size={16} />
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs font-black text-white truncate">{eventText.title}</div>
                              <div className="text-[10px] font-mono text-gray-400">
                                {rec.year}.{padMonth(rec.month)} · {t('witnessMeta', { name: rec.playerName, age: rec.age })}
                              </div>
                            </div>
                          </div>
                          <span className={`text-[10px] font-black px-2 py-0.5 rounded border border-black shrink-0 ${modeStyle}`}>
                            {modeTag}
                          </span>
                        </div>

                        <p className="text-[11px] text-gray-300 leading-relaxed">{eventText.summary}</p>

                        <div className="bg-[#191b26] border border-black rounded-xl p-2.5 space-y-1">
                          {copy.choiceLabel && (
                            <div className="text-[11px] font-black text-amber-300">
                              {t('yourChoice', { choice: copy.choiceLabel })}
                            </div>
                          )}
                          <p className="text-[11px] text-gray-200 leading-relaxed">{copy.detail}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
