/**
 * 皇家御马场赛马小游戏主弹窗。
 * 从文娱休闲「赛马」入口进入，整合出赛（正式赛/自由练习/手玩/自动）、赛前购票押注观赛、马厩养马与马市繁育。
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronLeft, CircleDot, Eye, Flag, Heart, ShoppingBag, Ticket, Trophy } from 'lucide-react';
import { CurrencyIcon } from '../../components/CurrencyIcon';
import { CURRENCY } from '../../data/seasons';
import {
  BET_MIN_AGE,
  MIN_BET,
  betBlocked,
  contendersFor,
  maxBet,
  resolveBet,
  visitedThisMonth,
  type LeisureRecord,
} from '../../lib/leisure';
import type { VehicleId } from '../../lib/vehicles';
import { unlockAchievement } from '../../lib/achievements';
import { addLifeLog } from '../../lib/lifeLog';
import { HORSE_RACES } from './horseData';
import { HorsePortrait } from './HorsePortrait';
import {
  createPlayerRaceState,
  createSpectateBetRaceState,
  horseCareerStageOf,
  rollPostRaceInjury,
} from './horseRaceEngine';
import {
  applyRaceResultToStable,
  breedHorses,
  breedWithExternalStud,
  buyMarketHorse,
  careHorse,
  ensureMonthlyMarket,
  ensureMonthlyStudMarket,
  euthanizeHorse,
  expandStable,
  horseQualityBreakdown,
  loadStableState,
  localizedHorseNames,
  raceableHorsesOf,
  renameHorse,
  retireHorse,
  saveStableState,
  sellHorse,
  sellStallionStud,
  syncVehiclesToStable,
  trainHorse,
  treatHorseFracture,
} from './horseStable';
import { HorseRaceView } from './HorseRaceView';
import { RaceResultScreen } from './RaceResultScreen';
import { StablePanel } from './StablePanel';
import { MarketBreedPanel } from './MarketBreedPanel';
import type {
  AutoStrategy,
  CameraPerspective,
  CareAction,
  Horse,
  HorseRaceResult,
  HorseRaceState,
  RaceDef,
  StableState,
  TrainingAction,
} from './horseRaceTypes';

export interface HorseRacingModalProps {
  onClose: () => void;
  coins: number;
  setCoins: React.Dispatch<React.SetStateAction<number>>;
  changeReputation: (delta: number) => void;
  isRegistered: boolean;
  age: number;
  gameYear: number;
  gameMonth: number;
  vehicles: VehicleId[];
  leisureRecord: LeisureRecord;
  onMarkHorseRaceBetVisit: () => string;
  onGrantElegantRep: () => void;
}

type ModalTab = 'race' | 'bet' | 'stable' | 'market';

interface ActiveRaceSession {
  initialState: HorseRaceState;
  attemptsSpent: number;
  isAutoPlay: boolean;
  autoStrategy: AutoStrategy;
  raceDef: RaceDef;
  activeHorse?: Horse;
  betContext?: {
    pickName: string;
    winnerName: string;
    stake: number;
    payout: number;
  };
}

export const HorseRacingModal: React.FC<HorseRacingModalProps> = ({
  onClose,
  coins,
  setCoins,
  changeReputation,
  isRegistered,
  age,
  gameYear,
  gameMonth,
  vehicles,
  leisureRecord,
  onMarkHorseRaceBetVisit,
  onGrantElegantRep,
}) => {
  const { t } = useTranslation('horseracing');
  const tDyn = t as unknown as (key: string, opts?: Record<string, unknown>) => string;
  const { t: tLeisure } = useTranslation('leisure');
  const hasRanch = vehicles.includes('ranch');

  const [stable, setStable] = useState<StableState>(() => {
    const loaded = loadStableState();
    const synced = syncVehiclesToStable(loaded, vehicles, gameYear, gameMonth);
    const withMarket = ensureMonthlyMarket(synced, gameYear, gameMonth);
    return ensureMonthlyStudMarket(withMarket, gameYear, gameMonth);
  });

  useEffect(() => {
    setStable((prev) => {
      const synced = syncVehiclesToStable(prev, vehicles, gameYear, gameMonth);
      const withMarket = ensureMonthlyMarket(synced, gameYear, gameMonth);
      return ensureMonthlyStudMarket(withMarket, gameYear, gameMonth);
    });
  }, [vehicles, gameYear, gameMonth]);

  useEffect(() => {
    saveStableState(stable);
  }, [stable]);

  const commitStable = useCallback((next: StableState) => {
    setStable(next);
  }, []);

  const [tab, setTab] = useState<ModalTab>('race');
  const [raceMode, setRaceMode] = useState<'rewarded' | 'practice'>('rewarded');
  const [attemptsToSpend, setAttemptsToSpend] = useState<number>(1);
  const [useAutoPlay, setUseAutoPlay] = useState(false);
  const [autoStrategy, setAutoStrategy] = useState<AutoStrategy>('balanced');
  const [perspective, setPerspective] = useState<CameraPerspective>('third_person');
  const [showApproachRing, setShowApproachRing] = useState<boolean>(() => {
    try {
      return localStorage.getItem('horse_race_approach_ring') !== 'false';
    } catch {
      return true;
    }
  });
  const toggleApproachRing = useCallback(() => {
    setShowApproachRing((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('horse_race_approach_ring', String(next));
      } catch {
        // 忽略本机存储不可用
      }
      return next;
    });
  }, []);
  const [betInput, setBetInput] = useState(String(MIN_BET * 10));
  const [toast, setToast] = useState<string | null>(null);
  const [session, setSession] = useState<ActiveRaceSession | null>(null);
  const [finishedResult, setFinishedResult] = useState<{
    result: HorseRaceResult;
    betText: string | null;
    practiceRace?: RaceDef;
  } | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 2600);
  }, []);

  const money = (n: number) => `${n.toLocaleString()} ${CURRENCY.symbol}`;
  const raceableHorses = useMemo(() => raceableHorsesOf(stable), [stable]);
  const activeHorse = useMemo(
    () => raceableHorses.find((h) => h.id === stable.selectedHorseId) ?? raceableHorses[0] ?? null,
    [raceableHorses, stable.selectedHorseId],
  );

  const contenders = useMemo(
    () => contendersFor('horse_race', gameYear, gameMonth),
    [gameYear, gameMonth],
  );
  const betVisited = visitedThisMonth(leisureRecord, 'horse_race', gameYear, gameMonth);
  const betAmount = Math.floor(Number(betInput));

  const effectiveAttempts = Math.min(Math.max(1, attemptsToSpend), Math.max(1, stable.savedAttempts));

  const startPlayerRace = (raceDef: RaceDef, forcedMode?: 'practice' | 'rewarded') => {
    const mode = forcedMode ?? raceMode;
    if (!isRegistered) {
      showToast(t('errors.notRegistered'));
      return;
    }
    if (!activeHorse) {
      showToast(t('errors.needRaceHorse'));
      setTab('market');
      return;
    }
    if (raceDef.allowedBreeds && !raceDef.allowedBreeds.includes(activeHorse.breed)) {
      const allowedNames = raceDef.allowedBreeds.map((b) => t(`breeds.${b}`)).join(' / ');
      showToast(t('errors.breedNotAllowed', { breeds: allowedNames }));
      return;
    }
    if (mode === 'rewarded') {
      if (age < BET_MIN_AGE) {
        showToast(t('errors.minAge', { age: BET_MIN_AGE }));
        return;
      }
      if (stable.savedAttempts < 1) {
        showToast(t('errors.noAttempts'));
        return;
      }
      const totalEntry = raceDef.entryFee * effectiveAttempts;
      if (coins < totalEntry) {
        showToast(t('errors.noMoney', { cost: money(totalEntry) }));
        return;
      }
      if (activeHorse.condition < 20) {
        showToast(t('errors.tooTired'));
        return;
      }
      const curRating = horseQualityBreakdown(activeHorse).overall;
      if (curRating < raceDef.minRating) {
        showToast(t('errors.ratingTooLow', { min: raceDef.minRating, cur: curRating }));
        return;
      }
    }

    const pool = localizedHorseNames().filter((n) => n !== activeHorse.name);
    const rivalNames = Array.from({ length: raceDef.participantCount - 1 }, (_, idx) => pool[idx % pool.length]);
    const initialState = createPlayerRaceState({
      mode,
      horse: activeHorse,
      race: raceDef,
      rivalNames,
    });
    setFinishedResult(null);
    setSession({
      initialState,
      attemptsSpent: mode === 'rewarded' ? effectiveAttempts : 0,
      isAutoPlay: useAutoPlay,
      autoStrategy,
      raceDef,
      activeHorse,
    });
  };

  const startBetRace = (pickIndex: number) => {
    const blocked = betBlocked({ isRegistered, age, coins, amount: betAmount });
    if (blocked) {
      showToast(blocked);
      return;
    }
    if (betVisited) {
      showToast(t('errors.betVisited'));
      return;
    }
    const rolled = resolveBet(contenders, pickIndex, betAmount);
    const initialState = createSpectateBetRaceState({
      contenders,
      pickIndex,
      winnerIndex: rolled.winner,
    });
    setFinishedResult(null);
    setSession({
      initialState,
      attemptsSpent: 0,
      isAutoPlay: true,
      autoStrategy: 'balanced',
      raceDef: initialState.race,
      betContext: {
        pickName: contenders[pickIndex].name,
        winnerName: contenders[rolled.winner].name,
        stake: betAmount,
        payout: rolled.payout,
      },
    });
  };

  const handleRaceComplete = useCallback(
    (result: HorseRaceResult) => {
      const currentSession = session;
      setSession(null);

      if (result.mode === 'spectate_bet' && currentSession?.betContext) {
        const { pickName, winnerName, stake, payout } = currentSession.betContext;
        setCoins((prev) => Math.max(0, prev - stake + payout));
        const repText = onMarkHorseRaceBetVisit();
        const betText =
          payout > 0
            ? tLeisure('result.betWon', { pick: pickName, payout: money(payout), rep: repText })
            : tLeisure('result.betLost', { pick: pickName, winner: winnerName, amount: money(stake), rep: repText });
        if (stake >= 10_000) {
          addLifeLog(
            '财富',
            `赛马：${betText.split(/[，,]/)[0]}`,
            betText,
            undefined,
            payout > 0
              ? { key: 'leisureBetWon', params: { leisureId: 'horse_race', venue: '赛马', pick: pickName, payout: money(payout) } }
              : { key: 'leisureBetLost', params: { leisureId: 'horse_race', venue: '赛马', pick: pickName, winner: winnerName, amount: money(stake) } },
          );
        }
        setFinishedResult({ result, betText });
        return;
      }

      if (result.mode === 'rewarded') {
        const racedHorse = currentSession?.activeHorse;
        const stage = racedHorse ? horseCareerStageOf(racedHorse) : 'peak';
        const extraDrain = stage === 'overage' ? 10 : stage === 'declining' ? 4 : stage === 'rising' ? 3 : 0;
        const injuryOccurred = racedHorse ? rollPostRaceInjury(racedHorse) : null;
        const enrichedResult: HorseRaceResult = {
          ...result,
          conditionDelta: result.conditionDelta - extraDrain,
          injuryOccurred,
        };
        setCoins((prev) => Math.max(0, prev + enrichedResult.netCoins));
        if (enrichedResult.reputationDelta > 0) {
          changeReputation(enrichedResult.reputationDelta);
        }
        onGrantElegantRep();
        if (enrichedResult.placement === 1) {
          unlockAchievement('leisure_champion');
          addLifeLog(
            '财富',
            `赛马夺冠：${enrichedResult.horseName}`,
            `携爱马「${enrichedResult.horseName}」出战并夺得头名，赢得奖金 ${money(enrichedResult.finalReward)}。`,
            undefined,
            {
              key: 'horseRaceWon',
              params: { horse: enrichedResult.horseName, prize: money(enrichedResult.finalReward), raceId: enrichedResult.raceId },
            },
          );
        }
        if (injuryOccurred === 'fracture') {
          addLifeLog(
            '健康',
            `爱马「${enrichedResult.horseName}」赛场骨折`,
            `「${enrichedResult.horseName}」在赛场上不幸严重骨折，需尽快在马厩决定是否高价救治或安乐死。`,
            undefined,
            { key: 'horseFractured', params: { name: enrichedResult.horseName } },
          );
        }
        setStable((prev) => applyRaceResultToStable(prev, enrichedResult, gameYear, gameMonth));
        setFinishedResult({ result: enrichedResult, betText: null });
        return;
      }

      setFinishedResult({ result, betText: null, practiceRace: currentSession?.raceDef });
    },
    [session, setCoins, changeReputation, onMarkHorseRaceBetVisit, onGrantElegantRep, gameYear, gameMonth, tLeisure],
  );

  const applyOutcome = (outcome: ReturnType<typeof buyMarketHorse>, logFoal = false) => {
    if (!outcome.ok) {
      if (outcome.errorKey) {
        showToast(tDyn(outcome.errorKey, outcome.errorParams));
      }
      return;
    }
    if (outcome.coinsDelta !== 0) {
      setCoins((prev) => Math.max(0, prev + outcome.coinsDelta));
    }
    commitStable(outcome.state);
    if (logFoal && outcome.createdHorse) {
      addLifeLog(
        '成长',
        `繁育骏马「${outcome.createdHorse.name}」`,
        `马厩诞下第 ${outcome.createdHorse.generation} 代良驹「${outcome.createdHorse.name}」，潜力高达 ${outcome.createdHorse.potential}。`,
        undefined,
        {
          key: 'horseBred',
          params: {
            name: outcome.createdHorse.name,
            gen: outcome.createdHorse.generation,
            potential: outcome.createdHorse.potential,
          },
        },
      );
    }
    if (outcome.noteKey) {
      showToast(tDyn(outcome.noteKey, outcome.noteParams));
    }
  };

  if (session) {
    return (
      <div className="absolute inset-0 z-[60] bg-[#161822]">
        <HorseRaceView
          initialState={session.initialState}
          initialPerspective={perspective}
          attemptsSpent={session.attemptsSpent}
          initialAutoPlay={session.isAutoPlay}
          autoStrategy={session.autoStrategy}
          showApproachRing={showApproachRing}
          onToggleApproachRing={toggleApproachRing}
          onComplete={handleRaceComplete}
          onAbort={() => setSession(null)}
        />
      </div>
    );
  }

  if (finishedResult) {
    return (
      <div className="absolute inset-0 z-[60] bg-[#161822]">
        <RaceResultScreen
          result={finishedResult.result}
          betOutcomeText={finishedResult.betText}
          onPracticeAgain={
            finishedResult.practiceRace
              ? () => startPlayerRace(finishedResult.practiceRace!, 'practice')
              : undefined
          }
          onBack={() => setFinishedResult(null)}
        />
      </div>
    );
  }

  return (
    <div className="absolute inset-0 bg-[#161822] flex flex-col z-[60] overflow-hidden font-sans text-white">
      {toast && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-50 bg-black/95 text-amber-300 border-2 border-amber-500 text-xs font-black px-4 py-2 rounded-xl shadow-[0_4px_12px_rgba(0,0,0,0.8)] text-center max-w-[85%]">
          {toast}
        </div>
      )}

      {/* 顶部栏 */}
      <div className="relative w-full h-16 bg-[#1f2230] border-b-2 border-black shadow-[0_4px_10px_rgba(0,0,0,0.5)] z-20 flex items-center justify-between px-3 shrink-0">
        <button
          onClick={onClose}
          className="p-2 bg-[#2d3042] hover:bg-[#393d54] border-2 border-black rounded-xl active:translate-y-0.5 shadow-[0_2px_0_#000] cursor-pointer text-white flex items-center justify-center"
        >
          <ChevronLeft size={20} strokeWidth={3} />
        </button>
        <div className="flex-1 flex items-center justify-center pointer-events-none px-2">
          <div className="bg-[#2a2d3e] border-2 border-amber-400/80 px-4 py-1.5 rounded-xl shadow-[0_3px_0_#000] flex items-center gap-2">
            <Trophy size={16} className="text-amber-300 shrink-0" />
            <span className="text-amber-100 text-sm font-black tracking-wider truncate">{t('title')}</span>
          </div>
        </div>
        <div className="flex items-center bg-[#151722] rounded-full px-2.5 py-1 border border-black text-xs font-mono font-black">
          <CurrencyIcon size={14} className="text-yellow-400 mr-1" />
          <span>{money(coins)}</span>
        </div>
      </div>

      {/* 四个子标签页 */}
      <div className="grid grid-cols-4 gap-1.5 px-3 pt-2.5 pb-2 bg-[#1a1c28] border-b-2 border-black shrink-0">
        {(
          [
            { id: 'race', icon: Flag, label: t('tabs.race') },
            { id: 'bet', icon: Ticket, label: t('tabs.bet') },
            { id: 'stable', icon: Heart, label: t('tabs.stable') },
            { id: 'market', icon: ShoppingBag, label: t('tabs.market') },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={`py-2 px-1 rounded-xl border-2 border-black text-[11px] font-black flex items-center justify-center gap-1 cursor-pointer shadow-[0_2px_0_#000] ${
                active ? 'bg-gradient-to-b from-[#ffe56c] to-[#f5b822] text-black' : 'bg-[#252838] text-gray-300'
              }`}
            >
              <Icon size={13} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* 内容区 */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
        {tab === 'race' && (
          <>
            {/* 次数、模式、操作与视角配置卡 */}
            <div className="bg-[#21232e] border-2 border-black rounded-2xl p-3 shadow-[0_2px_0_#000] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-black text-amber-300">
                  {t('hall.attempts', { cur: stable.savedAttempts, max: stable.maxAttempts })}
                </div>
                <div className="text-[10px] text-gray-400 font-bold">{t('hall.attemptHint')}</div>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <button
                  onClick={() => setRaceMode('rewarded')}
                  className={`py-1.5 rounded-xl border-2 border-black text-xs font-black cursor-pointer ${
                    raceMode === 'rewarded' ? 'bg-amber-400 text-black' : 'bg-[#2b2f42] text-gray-300'
                  }`}
                >
                  {t('mode.rewarded')}
                </button>
                <button
                  onClick={() => setRaceMode('practice')}
                  className={`py-1.5 rounded-xl border-2 border-black text-xs font-black cursor-pointer ${
                    raceMode === 'practice' ? 'bg-sky-400 text-black' : 'bg-[#2b2f42] text-gray-300'
                  }`}
                >
                  {t('mode.practiceFree')}
                </button>
              </div>

              {raceMode === 'rewarded' && (
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-gray-300 font-bold">{t('hall.spendAttempts')}</span>
                  <div className="flex gap-1.5">
                    {[1, 2, 3].map((n) => (
                      <button
                        key={n}
                        disabled={stable.savedAttempts < n}
                        onClick={() => setAttemptsToSpend(n)}
                        className={`px-2.5 py-1 rounded-lg border-2 border-black text-xs font-black cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                          effectiveAttempts === n && stable.savedAttempts >= n
                            ? 'bg-amber-400 text-black'
                            : 'bg-[#2b2f42] text-gray-200'
                        }`}
                      >
                        {n}×
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-black/50 text-[11px]">
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => setUseAutoPlay(false)}
                    className={`px-2.5 py-1 rounded-lg border border-black font-black cursor-pointer ${
                      !useAutoPlay ? 'bg-emerald-500 text-black' : 'bg-[#2b2f42] text-gray-300'
                    }`}
                  >
                    {t('hall.manual')}
                  </button>
                  <button
                    onClick={() => setUseAutoPlay(true)}
                    className={`px-2.5 py-1 rounded-lg border border-black font-black cursor-pointer ${
                      useAutoPlay ? 'bg-amber-400 text-black' : 'bg-[#2b2f42] text-gray-300'
                    }`}
                  >
                    {t('hall.auto')}
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={toggleApproachRing}
                    className={`px-2.5 py-1 rounded-lg border border-black font-black cursor-pointer flex items-center gap-1 ${
                      showApproachRing ? 'bg-[#2b2f42] text-amber-200' : 'bg-[#1c1f2c] text-gray-400'
                    }`}
                  >
                    <CircleDot size={12} />
                    <span>{showApproachRing ? t('hud.ringOn') : t('hud.ringOff')}</span>
                  </button>
                  <button
                    onClick={() => setPerspective((p) => (p === 'third_person' ? 'first_person' : 'third_person'))}
                    className="bg-[#2b2f42] hover:bg-[#373d55] text-amber-200 px-2.5 py-1 rounded-lg border border-black font-black cursor-pointer flex items-center gap-1"
                  >
                    <Eye size={12} />
                    <span>{perspective === 'third_person' ? t('hud.thirdPerson') : t('hud.firstPerson')}</span>
                  </button>
                </div>
              </div>

              {useAutoPlay && (
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="text-gray-400 font-bold">{t('hall.autoStrategy')}</span>
                  <div className="flex gap-1">
                    {(['balanced', 'front', 'conserve', 'closer'] as AutoStrategy[]).map((s) => (
                      <button
                        key={s}
                        onClick={() => setAutoStrategy(s)}
                        className={`px-2 py-0.5 rounded border border-black font-black cursor-pointer ${
                          autoStrategy === s ? 'bg-amber-400 text-black' : 'bg-[#2b2f42] text-gray-300'
                        }`}
                      >
                        {t(`autoStrategies.${s}`)}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* 当前出战马快捷卡 */}
            <div className="bg-[#21232e] border-2 border-black rounded-2xl p-3 shadow-[0_2px_0_#000] flex items-center justify-between gap-2">
              {activeHorse ? (
                <>
                  <div className="flex items-center gap-2.5 min-w-0">
                    <HorsePortrait
                      breed={activeHorse.breed}
                      coat={activeHorse.coat}
                      alt={activeHorse.name}
                      className="w-14 h-10 rounded-xl border-2 border-black shrink-0 bg-[#1a1c28]"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-black shrink-0"
                          style={{ backgroundColor: activeHorse.coat.body }}
                        />
                        <span className="text-sm font-black truncate">{activeHorse.name}</span>
                        <span className="text-[10px] bg-amber-400/20 text-amber-300 px-1.5 py-0.5 rounded font-black shrink-0">
                          {t(`styles.${activeHorse.style}`)}
                        </span>
                      </div>
                      <div className="text-[10px] text-gray-400 font-bold mt-0.5">
                        {t(`breeds.${activeHorse.breed}`)} · {t('stable.overall')}{' '}
                        {horseQualityBreakdown(activeHorse).overall} · {t('stable.condition')} {activeHorse.condition}%
                        {' · '}
                        {t('stable.affection')} {activeHorse.affection}%
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={() => setTab('stable')}
                    className="bg-[#2b2f42] hover:bg-[#383e56] text-gray-200 text-[11px] font-black px-2.5 py-1.5 rounded-xl border-2 border-black cursor-pointer shrink-0"
                  >
                    {t('hall.changeHorse')}
                  </button>
                </>
              ) : (
                <div className="flex-1 flex items-center justify-between gap-2">
                  <div className="text-xs text-rose-300 font-bold">{t('hall.noHorseYet')}</div>
                  <button
                    onClick={() => setTab('market')}
                    className="bg-gradient-to-b from-[#ffe56c] to-[#f5b822] text-black text-xs font-black px-3 py-1.5 rounded-xl border-2 border-black cursor-pointer shrink-0"
                  >
                    {t('stable.goMarket')}
                  </button>
                </div>
              )}
            </div>

            {/* 赛事列表 */}
            <div className="space-y-2.5">
              {HORSE_RACES.map((race) => {
                const entryCost = raceMode === 'rewarded' ? race.entryFee * effectiveAttempts : 0;
                const topPurse = Math.round(
                  race.rewards[0] * (raceMode === 'rewarded' ? effectiveAttempts : 1) * (useAutoPlay ? 0.8 : 1),
                );
                return (
                  <div
                    key={race.id}
                    className="bg-[#21232e] border-2 border-black rounded-2xl p-3 shadow-[0_2px_0_#000] space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-black text-white flex items-center gap-1.5 flex-wrap">
                          <span>{t(`races.${race.id}.name`)}</span>
                          <span className="text-[10px] font-mono bg-[#2d3042] text-amber-200 px-1.5 py-0.5 rounded border border-black">
                            {race.distance}m
                          </span>
                          {race.minRating > 0 && (
                            <span className="text-[10px] bg-sky-500/20 text-sky-200 border border-sky-400/40 px-1.5 py-0.5 rounded font-bold">
                              {t('hall.minRating', { min: race.minRating })}
                            </span>
                          )}
                          {race.allowedBreeds && (
                            <span className="text-[10px] bg-amber-500/20 text-amber-200 border border-amber-400/50 px-1.5 py-0.5 rounded font-black">
                              {t('hall.allowedBreeds', {
                                breeds: race.allowedBreeds.map((b) => t(`breeds.${b}`)).join(' / '),
                              })}
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-gray-400 font-bold mt-0.5">
                          {t(`tracks.${race.track}`)} · {t(`weather.${race.weather}`)} ·{' '}
                          {t('hall.recommendStyle', {
                            styles: race.preferredStyles.map((s) => t(`styles.${s}`)).join(' / '),
                          })}
                        </div>
                      </div>
                      <button
                        onClick={() => startPlayerRace(race)}
                        className="bg-gradient-to-b from-[#ffe56c] to-[#f5b822] text-black text-xs font-black px-3.5 py-1.5 rounded-xl border-2 border-black shadow-[0_2px_0_#000] cursor-pointer shrink-0"
                      >
                        {raceMode === 'practice' ? t('hall.startPractice') : t('hall.startRace')}
                      </button>
                    </div>
                    <div className="flex items-center justify-between text-[11px] font-bold bg-[#181a24] px-2.5 py-1.5 rounded-xl border border-black">
                      <span className="text-gray-300">
                        {raceMode === 'practice'
                          ? t('hall.freeEntry')
                          : t('hall.entryFee', { fee: money(entryCost) })}
                      </span>
                      <span className="text-emerald-300 font-mono font-black">
                        {raceMode === 'practice'
                          ? t('hall.practiceNoReward')
                          : t('hall.topPrize', { prize: money(topPurse) })}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {tab === 'bet' && (
          <div className="space-y-3">
            <div className="bg-[#21232e] border-2 border-black rounded-2xl p-3.5 shadow-[0_2px_0_#000] space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="text-xs font-black text-amber-300">{t('betting.title')}</div>
                {betVisited && (
                  <span className="text-[10px] bg-[#2d3042] text-gray-300 px-2 py-0.5 rounded font-black">
                    {t('betting.visitedThisMonth')}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-gray-300 font-bold">
                {t('betting.desc', { min: MIN_BET.toLocaleString(), age: BET_MIN_AGE })}
              </p>

              <div className="flex items-center gap-2">
                <span className="text-[11px] text-gray-400 font-bold shrink-0">{tLeisure('stake')}</span>
                <input
                  value={betInput}
                  onChange={(e) => setBetInput(e.target.value.replace(/[^0-9]/g, ''))}
                  inputMode="numeric"
                  className="flex-1 min-w-0 bg-[#151722] text-white font-black text-xs px-3 py-1.5 rounded-xl border-2 border-black focus:border-yellow-400 focus:outline-none"
                />
                <button
                  onClick={() => setBetInput(String(maxBet(coins)))}
                  className="bg-[#2b2f42] hover:bg-[#363b53] text-gray-200 text-xs font-black px-3 py-1.5 rounded-xl border-2 border-black cursor-pointer"
                >
                  {tLeisure('max')}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2">
              {contenders.map((c, idx) => (
                <div
                  key={c.name}
                  className="bg-[#21232e] border-2 border-black rounded-2xl p-3 shadow-[0_2px_0_#000] flex items-center justify-between gap-2"
                >
                  <div>
                    <div className="text-sm font-black text-white">{c.name}</div>
                    <div className="text-[11px] text-gray-400 font-bold">
                      {t('betting.oddsLabel', { odds: c.odds.toFixed(2), pct: Math.round(c.chance * 100) })}
                    </div>
                  </div>
                  <button
                    disabled={betVisited}
                    onClick={() => startBetRace(idx)}
                    className="bg-gradient-to-b from-[#ffe56c] to-[#f5b822] disabled:opacity-40 disabled:cursor-not-allowed text-black text-xs font-black px-3.5 py-1.5 rounded-xl border-2 border-black shadow-[0_2px_0_#000] cursor-pointer"
                  >
                    {t('betting.buyTicket')}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'stable' && (
          <StablePanel
            stable={stable}
            coins={coins}
            hasRanch={hasRanch}
            gameYear={gameYear}
            gameMonth={gameMonth}
            onSelectActive={(id) => {
              commitStable({ ...stable, selectedHorseId: id });
              showToast(t('toast.selectedActive'));
            }}
            onTrain={(horseId: string, action: TrainingAction) =>
              applyOutcome(trainHorse(stable, horseId, action, coins, gameYear, gameMonth))
            }
            onCare={(horseId: string, action: CareAction) =>
              applyOutcome(careHorse(stable, horseId, action, coins, gameYear, gameMonth))
            }
            onRetire={(horseId) => applyOutcome(retireHorse(stable, horseId))}
            onSell={(horseId) => applyOutcome(sellHorse(stable, horseId))}
            onRename={(horseId, name) => applyOutcome(renameHorse(stable, horseId, name))}
            onTreatFracture={(horseId) => {
              const out = treatHorseFracture(stable, horseId, coins);
              applyOutcome(out);
              if (out.ok && out.horseName) {
                addLifeLog(
                  '健康',
                  out.cured ? `爱马「${out.horseName}」骨折痊愈` : `爱马「${out.horseName}」救治未果`,
                  out.cured
                    ? `花费重金请来名医救治，「${out.horseName}」奇迹般脱离险境并转入退役休养。`
                    : `虽斥重金请兽医全力抢救，爱马「${out.horseName}」仍因伤势过重安乐离世。`,
                  undefined,
                  {
                    key: out.cured ? 'horseFractureCured' : 'horseEuthanized',
                    params: { name: out.horseName },
                  },
                );
              }
            }}
            onEuthanize={(horseId) => {
              const out = euthanizeHorse(stable, horseId);
              applyOutcome(out);
              if (out.ok && out.horseName) {
                addLifeLog(
                  '健康',
                  `忍痛安乐爱马「${out.horseName}」`,
                  `因骨折难以承受痛苦，为爱马「${out.horseName}」施行安乐死，铭记于马厩纪念堂。`,
                  undefined,
                  { key: 'horseEuthanized', params: { name: out.horseName } },
                );
              }
            }}
            onSellStud={(horseId) => {
              const out = sellStallionStud(stable, horseId, gameYear, gameMonth);
              applyOutcome(out);
              if (out.ok && out.horseName && out.fee) {
                addLifeLog(
                  '财富',
                  `种马配种收入：${out.horseName}`,
                  `对外出售公马「${out.horseName}」一次配种权，获得配种费 ${money(out.fee)}。`,
                  undefined,
                  { key: 'horseStudSold', params: { name: out.horseName, fee: money(out.fee) } },
                );
              }
            }}
            onExpandStable={() => applyOutcome(expandStable(stable, coins))}
            onGoMarket={() => setTab('market')}
          />
        )}

        {tab === 'market' && (
          <MarketBreedPanel
            stable={stable}
            coins={coins}
            hasRanch={hasRanch}
            gameYear={gameYear}
            gameMonth={gameMonth}
            onBuyOffer={(offerId) => applyOutcome(buyMarketHorse(stable, offerId, coins, hasRanch))}
            onBreed={(sireId, damId, foalName) =>
              applyOutcome(breedHorses(stable, sireId, damId, foalName, coins, gameYear, gameMonth, hasRanch), true)
            }
            onBreedExternal={(offerId, damId, foalName, ranchDisplayName) =>
              applyOutcome(
                breedWithExternalStud(
                  stable,
                  offerId,
                  damId,
                  foalName,
                  ranchDisplayName,
                  coins,
                  gameYear,
                  gameMonth,
                  hasRanch,
                ),
                true,
              )
            }
          />
        )}
      </div>
    </div>
  );
};
