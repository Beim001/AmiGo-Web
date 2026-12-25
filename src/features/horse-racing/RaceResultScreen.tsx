/**
 * 赛马赛后成绩与奖励结算界面。
 */

import React from 'react';
import { useTranslation } from 'react-i18next';
import { Award, RotateCcw, Trophy } from 'lucide-react';
import { CURRENCY } from '../../data/seasons';
import type { HorseRaceResult } from './horseRaceTypes';

export interface RaceResultScreenProps {
  result: HorseRaceResult;
  betOutcomeText?: string | null;
  onPracticeAgain?: () => void;
  onBack: () => void;
}

export const RaceResultScreen: React.FC<RaceResultScreenProps> = ({
  result,
  betOutcomeText,
  onPracticeAgain,
  onBack,
}) => {
  const { t } = useTranslation('horseracing');
  const money = (n: number) => `${n.toLocaleString()} ${CURRENCY.symbol}`;
  const isWin = result.placement === 1;
  const isPodium = result.placement <= 3;

  return (
    <div className="flex flex-col h-full bg-[#161822] text-white p-4 overflow-y-auto space-y-3">
      {/* 顶部名次横幅 */}
      <div
        className={`rounded-2xl border-2 border-black p-4 shadow-[0_3px_0_#000] text-center space-y-1.5 ${
          isWin
            ? 'bg-gradient-to-b from-amber-500/30 to-[#21232e]'
            : isPodium
              ? 'bg-gradient-to-b from-emerald-500/20 to-[#21232e]'
              : 'bg-[#21232e]'
        }`}
      >
        <div className="flex items-center justify-center gap-2">
          {isWin ? <Trophy size={22} className="text-amber-300" /> : <Award size={20} className="text-sky-300" />}
          <span className="text-lg font-black text-amber-200">
            {t('result.placementTitle', { place: result.placement, total: result.participantCount })}
          </span>
        </div>
        <div className="text-xs font-bold text-gray-300">
          {result.horseName} · {t(`races.${result.raceId}.name`)} · {result.finishSeconds.toFixed(2)}s
        </div>
        {result.mode === 'practice' && (
          <div className="inline-block text-[10px] font-black bg-sky-500/20 text-sky-300 border border-sky-400/50 px-2.5 py-0.5 rounded-full">
            {t('result.practiceNotice')}
          </div>
        )}
        {betOutcomeText && (
          <div className="text-xs font-black text-amber-300 pt-1">{betOutcomeText}</div>
        )}
      </div>

      {/* 正式赛收益明细 */}
      {result.mode === 'rewarded' && (
        <div className="bg-[#21232e] border-2 border-black rounded-2xl p-3.5 shadow-[0_2px_0_#000] space-y-2">
          <div className="text-xs font-black text-amber-300">{t('result.rewardBreakdown')}</div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="bg-[#181a24] rounded-xl p-2 border border-black">
              <div className="text-[10px] text-gray-400 font-bold">{t('result.purse')}</div>
              <div className="font-mono font-black text-emerald-300">+{money(result.finalReward)}</div>
              <div className="text-[10px] text-gray-400">
                {t('result.multiplierNote', {
                  attempts: result.attemptsSpent,
                  pct: Math.round(result.modeMultiplier * 100),
                })}
              </div>
            </div>
            <div className="bg-[#181a24] rounded-xl p-2 border border-black">
              <div className="text-[10px] text-gray-400 font-bold">{t('result.netCoins')}</div>
              <div className={`font-mono font-black ${result.netCoins >= 0 ? 'text-amber-300' : 'text-rose-300'}`}>
                {result.netCoins >= 0 ? '+' : ''}
                {money(result.netCoins)}
              </div>
              <div className="text-[10px] text-gray-400">
                {t('result.entryFeePaid', { fee: money(result.entryFee) })}
              </div>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 text-[11px] font-black pt-1">
            <span className="bg-[#2d3042] px-2.5 py-1 rounded-lg border border-black text-sky-300">
              {t('result.score', { score: result.score })}
            </span>
            <span className="bg-[#2d3042] px-2.5 py-1 rounded-lg border border-black text-emerald-300">
              {t('result.xp', { xp: result.trainingExperience })}
            </span>
            <span className="bg-[#2d3042] px-2.5 py-1 rounded-lg border border-black text-pink-300">
              {t('result.affection', { delta: `+${result.affectionDelta}` })}
            </span>
            <span className="bg-[#2d3042] px-2.5 py-1 rounded-lg border border-black text-orange-300">
              {t('result.condition', { delta: result.conditionDelta })}
            </span>
            {result.reputationDelta > 0 && (
              <span className="bg-[#2d3042] px-2.5 py-1 rounded-lg border border-black text-amber-300">
                {t('result.reputation', { delta: `+${result.reputationDelta}` })}
              </span>
            )}
          </div>
          {result.injuryOccurred === 'strain' && (
            <div className="bg-orange-500/20 border border-orange-400/70 rounded-xl px-3 py-2 text-[11px] font-black text-orange-200">
              {t('result.injuryStrain')}
            </div>
          )}
          {result.injuryOccurred === 'fracture' && (
            <div className="bg-rose-900/60 border border-rose-500 rounded-xl px-3 py-2 text-[11px] font-black text-rose-200">
              {t('result.injuryFracture')}
            </div>
          )}
        </div>
      )}

      {/* 全员名次表 */}
      <div className="bg-[#21232e] border-2 border-black rounded-2xl p-3 shadow-[0_2px_0_#000] space-y-1.5">
        <div className="text-xs font-black text-gray-300 pb-1">{t('result.standings')}</div>
        {result.standings.map((row) => (
          <div
            key={row.runnerId}
            className={`flex items-center justify-between px-2.5 py-1.5 rounded-xl border text-xs ${
              row.isPlayer
                ? 'bg-amber-400/20 border-amber-400 font-black text-amber-200'
                : 'bg-[#181a24] border-black/70 font-bold text-gray-200'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-5 text-center font-mono font-black">#{row.placement}</span>
              <span
                className="w-3 h-3 rounded-full border border-black shrink-0"
                style={{ backgroundColor: row.coat.body }}
              />
              <span className="truncate">{row.name}</span>
              {row.isPlayer && (
                <span className="text-[10px] bg-amber-400 text-black px-1.5 rounded font-black">
                  {result.mode === 'spectate_bet' ? t('result.yourPick') : t('result.yours')}
                </span>
              )}
            </div>
            <div className="font-mono text-[11px] shrink-0">
              {row.finishSeconds.toFixed(2)}s
              {row.gapSeconds > 0 && <span className="text-gray-400 ml-1">+{row.gapSeconds.toFixed(2)}s</span>}
            </div>
          </div>
        ))}
      </div>

      {/* 底部返回按钮 */}
      <div className="flex gap-2 pt-1">
        {onPracticeAgain && result.mode === 'practice' && (
          <button
            onClick={onPracticeAgain}
            className="flex-1 bg-[#2b2f42] hover:bg-[#383e57] text-white text-xs font-black py-2.5 rounded-xl border-2 border-black shadow-[0_2px_0_#000] cursor-pointer flex items-center justify-center gap-1.5"
          >
            <RotateCcw size={14} />
            <span>{t('result.practiceAgain')}</span>
          </button>
        )}
        <button
          onClick={onBack}
          className="flex-1 bg-gradient-to-b from-[#ffe56c] to-[#f5b822] text-black text-xs font-black py-2.5 rounded-xl border-2 border-black shadow-[0_2px_0_#000] cursor-pointer"
        >
          {t('result.backToHall')}
        </button>
      </div>
    </div>
  );
};
