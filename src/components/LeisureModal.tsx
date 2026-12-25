import React, { Suspense, lazy, useCallback, useState } from 'react';
import { ChevronLeft, Gamepad2 } from 'lucide-react';
import { CurrencyIcon } from './CurrencyIcon';
import { CURRENCY } from '../data/seasons';
import {
  ELEGANT_REP,
  LEISURES,
  LeisureDef,
  LeisureId,
  LeisureRecord,
  THEATER_COST,
  THEATER_HEALTH,
  MIN_BET,
  FIGHTING_COCK_PRICE,
  BET_MIN_AGE,
  betBlocked,
  compete,
  competeBlocked,
  contendersFor,
  leisureText,
  loadFightingCock,
  loadLeisureRecord,
  maxBet,
  monthIndex,
  resolveBet,
  saveFightingCock,
  saveLeisureRecord,
  visitLeisure,
  visitedThisMonth,
  RACE_ENTRY_FEE,
  COCKFIGHT_ENTRY_FEE,
} from '../lib/leisure';
import { loadVehicles } from '../lib/vehicles';
import { unlockAchievement } from '../lib/achievements';
import { addLifeLog, type LifeLogI18n } from '../lib/lifeLog';
import { isInPrison, prisonBlockText, RAID_CHANCE } from '../lib/prison';
import { useTranslation } from 'react-i18next';
import { livingHorsesOf, loadStableState, syncVehiclesToStable } from '../features/horse-racing/horseStable';

const HorseRacingModal = lazy(() =>
  import('../features/horse-racing/HorseRacingModal').then((m) => ({ default: m.HorseRacingModal })),
);

// 文娱休闲（第 67.10 题）：剧院、赌场、赛马、斗鸡、斗牛、摔跤，每项每月一次；观赛下注或亲自上场

export interface LeisureModalProps {
  onClose: () => void;
  coins: number;
  setCoins: React.Dispatch<React.SetStateAction<number>>;
  health: number;
  setHealth: React.Dispatch<React.SetStateAction<number>>;
  /** 声望变化（自动限制在 0–100） */
  changeReputation: (delta: number) => void;
  isRegistered: boolean;
  age: number;
  gameYear: number;
  gameMonth: number;
  /** 入狱（第 67.7 题），返回提示文字 */
  onJail: (crime: string, months: number) => string;
}

// 活动格调：[翻译键, 文字颜色]
const TASTE_LABEL = {
  elegant: ['taste.elegant', 'text-emerald-300'],
  vulgar: ['taste.vulgar', 'text-rose-300'],
  neutral: ['taste.neutral', 'text-gray-400'],
} as const satisfies Record<LeisureDef['taste'], readonly [string, string]>;

/** 下注项目可亲自上场的说明 */
const COMPETE_HINT = {
  horse_race: 'compete.horse_race',
  cockfight: 'compete.cockfight',
  bullfight: 'compete.bullfight',
  wrestling: 'compete.wrestling',
} as const satisfies Partial<Record<LeisureId, string>>;
const COMPETE_FEE: Partial<Record<LeisureId, number>> = { horse_race: RACE_ENTRY_FEE, cockfight: COCKFIGHT_ENTRY_FEE };

export const LeisureModal: React.FC<LeisureModalProps> = ({ onClose, coins, setCoins, health, setHealth, changeReputation, isRegistered, age, gameYear, gameMonth, onJail }) => {
  const { t } = useTranslation('leisure');
  const [record, setRecord] = useState<LeisureRecord>(loadLeisureRecord);
  const [hasCock, setHasCock] = useState(loadFightingCock);
  const [betInput, setBetInput] = useState(String(MIN_BET * 10));
  const [result, setResult] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [showHorseRacing, setShowHorseRacing] = useState(false);
  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 2500);
  };
  const money = (n: number) => `${n.toLocaleString()} ${CURRENCY.symbol}`;
  const amount = Math.floor(Number(betInput));
  const vehicles = loadVehicles();
  const stablePreview = syncVehiclesToStable(loadStableState(), vehicles, gameYear, gameMonth);

  /** 记下本月已参加，并结算雅俗声望；返回声望变化的说明 */
  const markVisit = useCallback(
    (id: LeisureId): string => {
      let repDelta = 0;
      setRecord((prev) => {
        const v = visitLeisure(prev, id, gameYear, gameMonth);
        repDelta = v.rep;
        saveLeisureRecord(v.record);
        return v.record;
      });
      if (repDelta) {
        changeReputation(repDelta);
      }
      return repDelta ? t('result.repDelta', { delta: `${repDelta > 0 ? '+' : ''}${repDelta}` }) : '';
    },
    [changeReputation, gameMonth, gameYear, t],
  );

  const handleMarkHorseRaceBetVisit = useCallback(() => markVisit('horse_race'), [markVisit]);

  /** 赛马正式赛只结算每月一次的雅事声望，不封锁同月购票押注 */
  const handleGrantElegantRep = useCallback(() => {
    const m = monthIndex(gameYear, gameMonth);
    let granted = false;
    setRecord((prev) => {
      if (prev.elegantRep === m) {
        return prev;
      }
      granted = true;
      const next: LeisureRecord = { ...prev, elegantRep: m };
      saveLeisureRecord(next);
      return next;
    });
    if (granted) {
      changeReputation(ELEGANT_REP);
    }
  }, [changeReputation, gameMonth, gameYear]);

  /** 狱中不能去文娱场所（第 67.7 题） */
  const jailed = () => {
    if (!isInPrison()) {
      return false;
    }
    showToast(`⛓️ ${prisonBlockText()}`);
    return true;
  };

  /** 赌场、斗鸡场遇上巡捕查抄：赌注没收，拘留 1 个月（第 67.7 题） */
  const raided = (def: LeisureDef, stake: number) => {
    if ((def.id !== 'casino' && def.id !== 'cockfight') || Math.random() >= RAID_CHANCE) {
      return false;
    }
    if (stake > 0) {
      setCoins((prev) => prev - stake);
    }
    markVisit(def.id);
    const msg = onJail('聚众赌博', 1);
    const lt = leisureText(def);
    const jailMsg = msg.replace('⛓️ ', '');
    finish(
      def,
      stake > 0
        ? t('result.raidedStake', { venue: lt.venue, stake: money(stake), jail: jailMsg })
        : t('result.raided', { venue: lt.venue, jail: jailMsg }),
      false,
    );
    showToast(msg);
    return true;
  };

  const finish = (def: LeisureDef, text: string, log: boolean, i18nMeta?: LifeLogI18n) => {
    const lt = leisureText(def);
    setResult(t('result.banner', { name: lt.name, text }));
    if (log) {
      addLifeLog('财富', `${def.name}：${text.split(/[，,]/)[0]}`, text, undefined, i18nMeta);
    }
  };

  const watchTheater = (def: LeisureDef) => {
    if (jailed()) {
      return;
    }
    if (!isRegistered) {
      return showToast(t('toast.notRegistered'));
    }
    if (coins < THEATER_COST) {
      return showToast(t('toast.noMoney', { cost: money(THEATER_COST) }));
    }
    setCoins((prev) => prev - THEATER_COST);
    setHealth((h) => Math.min(100, h + THEATER_HEALTH));
    const lt = leisureText(def);
    finish(def, t('result.theaterDone', { venue: lt.venue, health: THEATER_HEALTH, rep: markVisit(def.id) }), false);
  };

  const bet = (def: LeisureDef, pick: number) => {
    if (jailed()) {
      return;
    }
    const blocked = betBlocked({ isRegistered, age, coins, amount });
    if (blocked) {
      return showToast(blocked);
    }
    if (raided(def, amount)) {
      return;
    }
    const contenders = contendersFor(def.id, gameYear, gameMonth);
    const r = resolveBet(contenders, pick, amount);
    setCoins((prev) => prev - amount + r.payout);
    const repText = markVisit(def.id);
    const outcome =
      r.payout > 0
        ? t('result.betWon', { pick: contenders[pick].name, payout: money(r.payout), rep: repText })
        : t('result.betLost', { pick: contenders[pick].name, winner: contenders[r.winner].name, amount: money(amount), rep: repText });
    finish(
      def,
      outcome,
      amount >= 10_000,
      r.payout > 0
        ? { key: 'leisureBetWon', params: { leisureId: def.id, venue: def.name, pick: contenders[pick].name, payout: money(r.payout) } }
        : { key: 'leisureBetLost', params: { leisureId: def.id, venue: def.name, pick: contenders[pick].name, winner: contenders[r.winner].name, amount: money(amount) } },
    );
  };

  const enter = (def: LeisureDef) => {
    const ctx = { isRegistered, age, health, coins, vehicles, hasCock };
    if (jailed()) {
      return;
    }
    const blocked = competeBlocked(def.id, ctx);
    if (blocked) {
      return showToast(blocked);
    }
    if (raided(def, 0)) {
      return;
    }
    const r = compete(def.id, ctx);
    if (r.won) {
      unlockAchievement('leisure_champion');
    }
    if (r.coins) {
      setCoins((prev) => prev + r.coins);
    }
    if (r.health) {
      setHealth((h) => Math.max(0, Math.min(100, h + r.health)));
    }
    if (r.rep) {
      changeReputation(r.rep);
    }
    if (r.lostCock) {
      setHasCock(false);
      saveFightingCock(false);
    }
    const repText = markVisit(def.id);
    const sep = t('listSeparator', { ns: 'common' });
    const extra = [
      r.health ? t('result.healthDelta', { delta: r.health }) : '',
      r.rep ? t('result.repGain', { rep: r.rep }) : '',
    ]
      .filter(Boolean)
      .join(sep);
    const fullText = `${r.text}${extra ? `${sep}${extra}` : ''}${repText}`;
    finish(def, fullText, true, { key: 'leisureCompete', params: { leisureId: def.id, venue: def.name, headline: fullText.split(/[，,]/)[0], text: fullText } });
  };

  const buyCock = () => {
    if (!isRegistered) return showToast(t('toast.notRegistered'));
    if (coins < FIGHTING_COCK_PRICE) return showToast(t('toast.noMoney', { cost: money(FIGHTING_COCK_PRICE) }));
    setCoins((prev) => prev - FIGHTING_COCK_PRICE);
    setHasCock(true);
    saveFightingCock(true);
    showToast(t('toast.boughtCock'));
  };

  const btn =
    'bg-gradient-to-b from-[#ffe56c] to-[#f5b822] text-black text-xs font-black px-3 py-1.5 rounded-xl border-2 border-black shadow-[0_2px_0_#000] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed';
  const grayBtn =
    'bg-[#2b2f42] hover:bg-[#363b53] text-gray-200 text-xs font-black px-3 py-1.5 rounded-xl border-2 border-black shadow-[0_2px_0_#000] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed';

  return (
    <div className="absolute inset-0 bg-[#161822] flex flex-col z-50 animate-in slide-in-from-bottom-4 duration-200 overflow-hidden font-sans text-white">
      {showHorseRacing && (
        <Suspense fallback={null}>
          <HorseRacingModal
            onClose={() => setShowHorseRacing(false)}
            coins={coins}
            setCoins={setCoins}
            changeReputation={changeReputation}
            isRegistered={isRegistered}
            age={age}
            gameYear={gameYear}
            gameMonth={gameMonth}
            vehicles={vehicles}
            leisureRecord={record}
            onMarkHorseRaceBetVisit={handleMarkHorseRaceBetVisit}
            onGrantElegantRep={handleGrantElegantRep}
          />
        </Suspense>
      )}
      {toast && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-50 bg-black/95 text-amber-300 border-2 border-amber-500 text-xs font-black px-4 py-2 rounded-xl shadow-[0_4px_12px_rgba(0,0,0,0.8)] text-center max-w-[85%]">
          {toast}
        </div>
      )}

      <div className="relative w-full h-16 bg-[#1f2230] border-b-2 border-black shadow-[0_4px_10px_rgba(0,0,0,0.5)] z-20 flex items-center justify-between px-3 flex-shrink-0">
        <button
          onClick={onClose}
          className="p-2 bg-[#2d3042] hover:bg-[#393d54] border-2 border-black rounded-xl active:translate-y-0.5 shadow-[0_2px_0_#000] cursor-pointer text-white flex items-center justify-center"
        >
          <ChevronLeft size={20} className="text-white" strokeWidth={3} />
        </button>
        <div className="flex-1 flex items-center justify-center pointer-events-none px-2">
          <div className="bg-[#2a2d3e] border-2 border-purple-400/80 px-5 py-1.5 rounded-xl shadow-[0_3px_0_#000] flex items-center gap-2">
            <Gamepad2 size={18} className="text-purple-200 flex-shrink-0" />
            <span className="text-purple-100 text-sm font-black tracking-widest">{t('title')}</span>
          </div>
        </div>
        <div className="flex items-center bg-[#151722] rounded-full px-2.5 py-1 border border-black text-xs font-mono font-black">
          <CurrencyIcon size={14} className="text-yellow-400 mr-1" />
          <span>{money(coins)}</span>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        <div className="bg-[#2d2f3d] border-2 border-black rounded-2xl p-3 shadow-[0_3px_0_#000] space-y-2">
          <p className="text-[11px] text-gray-300 font-bold">
            {t('rules', { min: MIN_BET.toLocaleString(), age: BET_MIN_AGE })}
          </p>
          <div className="flex items-center gap-2">
            <span className="text-[11px] text-gray-400 font-bold shrink-0">{t('stake')}</span>
            <input
              value={betInput}
              onChange={(e) => setBetInput(e.target.value.replace(/[^0-9]/g, ''))}
              inputMode="numeric"
              className="flex-1 min-w-0 bg-[#21232e] text-white font-black text-xs px-3 py-1.5 rounded-xl border-2 border-black focus:border-yellow-400 focus:outline-none"
            />
            <button onClick={() => setBetInput(String(maxBet(coins)))} className={grayBtn}>
              {t('max')}
            </button>
          </div>
          {result && <div className="text-[11px] font-black text-amber-300">{result}</div>}
        </div>

        {LEISURES.map((def) => {
          const lt = leisureText(def);
          const visited = visitedThisMonth(record, def.id, gameYear, gameMonth);
          const [tasteKey, tasteColor] = TASTE_LABEL[def.taste];
          const tasteText = t(tasteKey);
          const competeHint = def.id in COMPETE_HINT ? t(COMPETE_HINT[def.id as keyof typeof COMPETE_HINT], { fee: COMPETE_FEE[def.id]?.toLocaleString() }) : '';
          const contenders = def.id === 'theater' || def.id === 'horse_race' ? [] : contendersFor(def.id, gameYear, gameMonth);
          const canCompete = def.id !== 'theater' && def.id !== 'casino' && def.id !== 'horse_race';
          const competeReason = canCompete ? competeBlocked(def.id, { isRegistered, age, health, coins, vehicles, hasCock }) : null;
          return (
            <div key={def.id} className={`bg-[#21232e] border-2 border-black rounded-xl p-3 shadow-[0_2px_0_#000] space-y-2 ${visited && def.id !== 'horse_race' ? 'opacity-60' : ''}`}>
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="text-white font-black text-sm">
                    {lt.name} <span className="text-[10px] text-gray-400 font-bold">· {lt.venue}</span>
                  </div>
                  {visited && def.id !== 'horse_race' && <span className="text-[10px] text-gray-300 font-black shrink-0">{t('visited')}</span>}
                </div>
                <div className="text-[10px] text-gray-400 font-bold mt-0.5">{lt.desc}</div>
                <div className={`text-[10px] font-black mt-0.5 ${tasteColor}`}>{tasteText}</div>
              </div>

              {def.id === 'horse_race' ? (
                <div className="space-y-2 pt-1">
                  <div className="text-[10px] text-amber-200 font-bold bg-[#181a24] px-2.5 py-1.5 rounded-xl border border-black">
                    {t('horseRacingSummary', {
                      horses: livingHorsesOf(stablePreview).length,
                      attempts: stablePreview.savedAttempts,
                      max: stablePreview.maxAttempts,
                    })}
                  </div>
                  <button
                    onClick={() => {
                      if (jailed()) {
                        return;
                      }
                      setShowHorseRacing(true);
                    }}
                    className={btn}
                  >
                    {t('enterHorseRacing')}
                  </button>
                </div>
              ) : def.id === 'theater' ? (
                <button onClick={() => watchTheater(def)} disabled={visited} className={btn}>
                  {t('theater', { cost: money(THEATER_COST), health: THEATER_HEALTH })}
                </button>
              ) : (
                <div className="grid grid-cols-2 gap-1.5">
                  {contenders.map((c, i) => (
                    <button key={c.name} onClick={() => bet(def, i)} disabled={visited} className={`${grayBtn} text-left`}>
                      {t('bet', { name: c.name })}<span className="text-amber-300 ml-1">×{c.odds.toFixed(2)}</span>
                    </button>
                  ))}
                </div>
              )}

              {canCompete && (
                <div className="border-t border-black/40 pt-2 space-y-1">
                  <div className="text-[10px] text-gray-400 font-bold">{t('competeLabel')}{competeHint}</div>
                  {competeReason && <div className="text-[10px] text-rose-300 font-bold">{competeReason}</div>}
                  <div className="flex gap-1.5">
                    <button onClick={() => enter(def)} disabled={visited || !!competeReason} className={btn}>
                      {t('competeButton')}
                    </button>
                    {def.id === 'cockfight' && !hasCock && (
                      <button onClick={buyCock} className={grayBtn}>
                        {t('buyCock', { cost: money(FIGHTING_COCK_PRICE) })}
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
