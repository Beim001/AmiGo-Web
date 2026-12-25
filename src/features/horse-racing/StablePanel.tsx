/**
 * 马厩与养马管理面板：展示每匹马的独立属性、潜力、寿命、好感、状态、家族传承代数，提供月度训练、照料、改名、退役与出售操作。
 */

import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, Coins, Crown, Heart, Plus, Shield, Sparkles, Stethoscope } from 'lucide-react';
import { CURRENCY } from '../../data/seasons';
import { breedById } from './horseData';
import { horseCareerStageOf } from './horseRaceEngine';
import { HorsePortrait } from './HorsePortrait';
import { Horse3DPreview } from './Horse3DPreview';
import {
  CARE_COST,
  MAX_STABLE_LEVEL,
  MAX_STUD_SALES_PER_YEAR,
  STABLE_EXPAND_COSTS,
  TRAINING_COST,
  fractureTreatmentCost,
  horseQualityBreakdown,
  horseResaleValue,
  livingHorsesOf,
  monthOrdinal,
  sellStudBlocked,
  stableCapacity,
  studFeeFor,
} from './horseStable';
import type { CareAction, Horse, HorseCareerStage, StableState, TrainingAction } from './horseRaceTypes';

/** 马厩与养马管理面板属性 */
export interface StablePanelProps {
  stable: StableState;
  coins: number;
  hasRanch: boolean;
  gameYear: number;
  gameMonth: number;
  onSelectActive: (horseId: string) => void;
  onTrain: (horseId: string, action: TrainingAction) => void;
  onCare: (horseId: string, action: CareAction) => void;
  onRetire: (horseId: string) => void;
  onSell: (horseId: string) => void;
  onRename: (horseId: string, name: string) => void;
  onTreatFracture: (horseId: string) => void;
  onEuthanize: (horseId: string) => void;
  onSellStud: (horseId: string) => void;
  onExpandStable: () => void;
  onGoMarket: () => void;
}

const STAGE_BADGE_CLASS: Record<HorseCareerStage, string> = {
  foal: 'bg-sky-500/20 text-sky-200 border-sky-400/50',
  rising: 'bg-teal-500/20 text-teal-200 border-teal-400/50',
  peak: 'bg-emerald-500/25 text-emerald-200 border-emerald-400/60',
  declining: 'bg-orange-500/20 text-orange-200 border-orange-400/50',
  overage: 'bg-rose-600/30 text-rose-200 border-rose-400/70',
};

const StatBar: React.FC<{ label: string; value: number; potential: number }> = ({ label, value, potential }) => (
  <div className="space-y-0.5">
    <div className="flex justify-between text-[10px] font-bold">
      <span className="text-gray-300">{label}</span>
      <span className="font-mono text-amber-200">
        {value} <span className="text-gray-500">/ {potential}</span>
      </span>
    </div>
    <div className="h-2 bg-[#141620] rounded-full border border-black overflow-hidden relative">
      <div
        style={{ width: `${Math.min(100, potential)}%` }}
        className="absolute inset-y-0 left-0 bg-white/10"
      />
      <div
        style={{ width: `${Math.min(100, value)}%` }}
        className="h-full bg-gradient-to-r from-amber-400 to-yellow-300 relative z-10"
      />
    </div>
  </div>
);

export const StablePanel: React.FC<StablePanelProps> = ({
  stable,
  coins,
  hasRanch,
  gameYear,
  gameMonth,
  onSelectActive,
  onTrain,
  onCare,
  onRetire,
  onSell,
  onRename,
  onTreatFracture,
  onEuthanize,
  onSellStud,
  onExpandStable,
  onGoMarket,
}) => {
  const { t } = useTranslation('horseracing');
  const tDyn = t as unknown as (key: string, opts?: Record<string, unknown>) => string;
  const [inspectId, setInspectId] = useState<string | null>(stable.selectedHorseId);
  const [showMemorial, setShowMemorial] = useState(false);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');

  const money = (n: number) => `${n.toLocaleString()} ${CURRENCY.symbol}`;
  const living = livingHorsesOf(stable);
  const deceased = stable.horses.filter((h) => h.deceased);
  const cap = stableCapacity(stable, hasRanch);
  const curMonth = monthOrdinal(gameYear, gameMonth);

  const inspected: Horse | undefined =
    living.find((h) => h.id === inspectId) ??
    living.find((h) => h.id === stable.selectedHorseId) ??
    living[0];

  const expandCost = STABLE_EXPAND_COSTS[stable.stableLevel];

  return (
    <div className="space-y-3">
      {/* 马厩容量与扩建 */}
      <div className="bg-[#21232e] border-2 border-black rounded-2xl p-3 shadow-[0_2px_0_#000] flex items-center justify-between gap-2">
        <div>
          <div className="text-xs font-black text-white">
            {t('stable.capacity', { used: living.length, cap })}
            <span className="text-[10px] text-amber-300 ml-2">Lv.{stable.stableLevel}</span>
          </div>
          <div className="text-[10px] text-gray-400 font-bold">
            {hasRanch ? t('stable.ranchBonusActive') : t('stable.ranchBonusHint')}
          </div>
        </div>
        {stable.stableLevel < MAX_STABLE_LEVEL && expandCost && (
          <button
            onClick={onExpandStable}
            className="bg-[#2d3042] hover:bg-[#3a3f57] text-amber-200 text-[11px] font-black px-2.5 py-1.5 rounded-xl border-2 border-black shadow-[0_2px_0_#000] cursor-pointer shrink-0 flex items-center gap-1"
          >
            <Plus size={12} />
            <span>{t('stable.expand', { cost: money(expandCost) })}</span>
          </button>
        )}
      </div>

      {living.length === 0 ? (
        <div className="bg-[#21232e] border-2 border-black rounded-2xl p-6 text-center space-y-2.5">
          <div className="text-sm font-black text-gray-200">{t('stable.emptyTitle')}</div>
          <p className="text-xs text-gray-400 font-bold">{t('stable.emptyDesc')}</p>
          <button
            onClick={onGoMarket}
            className="bg-gradient-to-b from-[#ffe56c] to-[#f5b822] text-black text-xs font-black px-4 py-2 rounded-xl border-2 border-black shadow-[0_2px_0_#000] cursor-pointer"
          >
            {t('stable.goMarket')}
          </button>
        </div>
      ) : (
        <>
          {/* 马匹列表切换条 */}
          <div className="grid grid-cols-2 gap-2">
            {living.map((h) => {
              const rating = horseQualityBreakdown(h);
              const isSelected = h.id === stable.selectedHorseId;
              const isInspected = inspected?.id === h.id;
              return (
                <button
                  key={h.id}
                  onClick={() => setInspectId(h.id)}
                  className={`text-left p-2 rounded-xl border-2 border-black shadow-[0_2px_0_#000] cursor-pointer transition-colors flex items-center gap-2 ${
                    isInspected ? 'bg-[#2f3347] ring-2 ring-amber-400' : 'bg-[#21232e] hover:bg-[#282b3b]'
                  }`}
                >
                  <HorsePortrait
                    breed={h.breed}
                    coat={h.coat}
                    alt={h.name}
                    className="w-12 h-9 rounded-lg border border-black shrink-0 bg-[#1a1c28]"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <div className="flex items-center gap-1 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full border border-black shrink-0"
                          style={{ backgroundColor: h.coat.body }}
                        />
                        <span className="text-xs font-black truncate">{h.name}</span>
                      </div>
                      <span className="text-[10px] font-mono font-black text-amber-300 shrink-0">
                        {rating.overall}
                      </span>
                    </div>
                    <div className="text-[10px] text-gray-400 font-bold mt-0.5 flex items-center justify-between gap-1">
                      <span className="truncate">
                        {t(`breeds.${h.breed}`)} · {Math.floor(h.ageMonths / 12)}/{Math.floor(h.maxAgeMonths / 12)}
                        {t('stable.ageUnit')}
                      </span>
                      {h.injury === 'fracture' ? (
                        <span className="text-rose-400 font-black shrink-0">{t('injury.fractureShort')}</span>
                      ) : h.injury === 'strain' ? (
                        <span className="text-orange-300 font-black shrink-0">{t('injury.strainShort')}</span>
                      ) : isSelected && !h.retired ? (
                        <span className="text-emerald-300 font-black shrink-0">{t('stable.activeBadge')}</span>
                      ) : h.retired ? (
                        <span className="text-gray-300 font-black shrink-0">{t('stable.retiredBadge')}</span>
                      ) : null}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* 选中马匹详细档案与养成操作 */}
          {inspected && (
            <div className="bg-[#21232e] border-2 border-black rounded-2xl p-3.5 shadow-[0_2px_0_#000] space-y-3">
              {/* 单 WebGL 实例 360° 3D 展示框 */}
              <Horse3DPreview horse={inspected} />

              {/* 头部名片 */}
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className="w-5 h-5 rounded-full border-2 border-black shrink-0"
                      style={{ backgroundColor: inspected.coat.body }}
                    />
                    {renamingId === inspected.id ? (
                      <div className="flex items-center gap-1">
                        <input
                          value={renameDraft}
                          onChange={(e) => setRenameDraft(e.target.value)}
                          maxLength={12}
                          className="bg-[#151722] border border-amber-400 rounded-lg px-2 py-0.5 text-xs font-black text-white w-28"
                        />
                        <button
                          onClick={() => {
                            onRename(inspected.id, renameDraft);
                            setRenamingId(null);
                          }}
                          className="bg-amber-400 text-black text-[10px] font-black px-2 py-0.5 rounded-lg cursor-pointer"
                        >
                          {t('stable.saveName')}
                        </button>
                      </div>
                    ) : (
                      <span className="text-sm font-black">{inspected.name}</span>
                    )}
                    <span className="text-[10px] bg-[#2d3042] px-1.5 py-0.5 rounded border border-black font-bold text-gray-200">
                      {t(`gender.${inspected.gender}`)}
                    </span>
                    <span className="text-[10px] bg-amber-400/20 text-amber-300 px-1.5 py-0.5 rounded border border-amber-400/40 font-black">
                      {t(`styles.${inspected.style}`)}
                    </span>
                    {(() => {
                      const stage = horseCareerStageOf(inspected);
                      return (
                        <span
                          className={`text-[10px] px-1.5 py-0.5 rounded border font-black ${STAGE_BADGE_CLASS[stage]}`}
                        >
                          {t(`stages.${stage}`)}
                        </span>
                      );
                    })()}
                    {inspected.generation > 1 && (
                      <span className="text-[10px] bg-purple-500/20 text-purple-200 px-1.5 py-0.5 rounded border border-purple-400/40 font-black">
                        {t('stable.generation', { gen: inspected.generation })}
                      </span>
                    )}
                    {inspected.inheritedCount > 0 && (
                      <span className="text-[10px] bg-emerald-500/20 text-emerald-200 px-1.5 py-0.5 rounded border border-emerald-400/40 font-black flex items-center gap-0.5">
                        <Crown size={10} />
                        {t('stable.inherited', { count: inspected.inheritedCount })}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-gray-400 font-bold">
                    {t(`breeds.${inspected.breed}`)} · {t('stable.ageDetail', { age: (inspected.ageMonths / 12).toFixed(1), max: Math.floor(inspected.maxAgeMonths / 12) })}
                    {' · '}
                    {t('stable.upkeep', { cost: money(Math.round(inspected.upkeep * (inspected.retired ? 0.5 : 1) * (hasRanch ? 0.5 : 1))) })}
                  </div>
                  <div className="text-[10px] text-amber-200/80 font-bold">{t(`breedsDesc.${inspected.breed}`)}</div>
                  {(() => {
                    const def = breedById(inspected.breed);
                    return (
                      <div className="text-[10px] text-gray-400 font-bold">
                        {t('stable.careerWindow', {
                          min: Math.floor(def.minRaceAgeMonths / 12),
                          pStart: Math.floor(def.peakAgeStartMonths / 12),
                          pEnd: Math.floor(def.peakAgeEndMonths / 12),
                          retire: Math.floor(def.retireAgeMonths / 12),
                        })}
                      </div>
                    );
                  })()}
                  {(inspected.sireName || inspected.damName) && (
                    <div className="text-[10px] text-purple-200 font-bold">
                      {t('stable.lineage', { sire: inspected.sireName ?? '?', dam: inspected.damName ?? '?' })}
                    </div>
                  )}
                </div>

                {!inspected.retired && !inspected.injury && stable.selectedHorseId !== inspected.id && (
                  <button
                    onClick={() => onSelectActive(inspected.id)}
                    className="bg-gradient-to-b from-[#ffe56c] to-[#f5b822] text-black text-[11px] font-black px-2.5 py-1.5 rounded-xl border-2 border-black shadow-[0_2px_0_#000] cursor-pointer shrink-0"
                  >
                    {t('stable.setActive')}
                  </button>
                )}
              </div>

              {/* 伤病状态提示与骨折兽医处置 */}
              {inspected.injury === 'strain' && (
                <div className="bg-orange-500/15 border-2 border-orange-400/70 rounded-xl p-2.5 text-xs space-y-1">
                  <div className="font-black text-orange-200 flex items-center gap-1.5">
                    <AlertTriangle size={14} />
                    <span>{t('injury.strainTitle', { months: inspected.injuryMonthsLeft ?? 1 })}</span>
                  </div>
                  <p className="text-[11px] text-orange-100/80 font-bold">{t('injury.strainDesc')}</p>
                </div>
              )}

              {inspected.injury === 'fracture' && (() => {
                const treatCost = fractureTreatmentCost(inspected);
                return (
                  <div className="bg-rose-950/75 border-2 border-rose-500 rounded-xl p-3 space-y-2">
                    <div className="text-xs font-black text-rose-200 flex items-center gap-1.5">
                      <AlertTriangle size={15} />
                      <span>{t('injury.fractureTitle')}</span>
                    </div>
                    <p className="text-[11px] text-rose-100/85 font-bold">
                      {t('injury.fractureDesc', { cost: money(treatCost) })}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        disabled={coins < treatCost}
                        onClick={() => onTreatFracture(inspected.id)}
                        className="bg-gradient-to-b from-amber-300 to-amber-500 disabled:opacity-40 disabled:cursor-not-allowed text-black text-[11px] font-black px-3 py-1.5 rounded-xl border-2 border-black shadow-[0_2px_0_#000] cursor-pointer flex items-center gap-1"
                      >
                        <Stethoscope size={13} />
                        <span>{t('injury.treatBtn', { cost: money(treatCost) })}</span>
                      </button>
                      <button
                        onClick={() => onEuthanize(inspected.id)}
                        className="bg-rose-800 hover:bg-rose-700 text-white text-[11px] font-black px-3 py-1.5 rounded-xl border-2 border-black shadow-[0_2px_0_#000] cursor-pointer"
                      >
                        {t('injury.euthanizeBtn')}
                      </button>
                    </div>
                  </div>
                );
              })()}

              {/* 透明评分与四维属性 */}
              {(() => {
                const q = horseQualityBreakdown(inspected);
                return (
                  <div className="space-y-2">
                    <div className="flex flex-wrap gap-2 text-[10px] font-black">
                      <span className="bg-[#181a24] px-2 py-1 rounded-lg border border-black text-amber-300">
                        {t('stable.overall')}: {q.overall}
                      </span>
                      <span className="bg-[#181a24] px-2 py-1 rounded-lg border border-black text-emerald-300 flex items-center gap-1">
                        <Shield size={10} />
                        {t('stable.condition')}: {inspected.condition}%
                      </span>
                      <span className="bg-[#181a24] px-2 py-1 rounded-lg border border-black text-pink-300 flex items-center gap-1">
                        <Heart size={10} />
                        {t('stable.affection')}: {inspected.affection}%
                      </span>
                      <span className="bg-[#181a24] px-2 py-1 rounded-lg border border-black text-sky-300">
                        {t('stable.record', { races: inspected.races, wins: inspected.wins })}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <StatBar label={t('stats.speed')} value={inspected.stats.speed} potential={inspected.potential} />
                      <StatBar label={t('stats.stamina')} value={inspected.stats.stamina} potential={inspected.potential} />
                      <StatBar label={t('stats.acceleration')} value={inspected.stats.acceleration} potential={inspected.potential} />
                      <StatBar label={t('stats.handling')} value={inspected.stats.handling} potential={inspected.potential} />
                    </div>
                  </div>
                );
              })()}

              {/* 特质列表 */}
              {inspected.traits.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {inspected.traits.map((tr) => (
                    <span
                      key={tr}
                      title={t(`traits.${tr}.desc`)}
                      className="text-[10px] bg-indigo-500/20 text-indigo-200 border border-indigo-400/40 px-2 py-0.5 rounded-lg font-bold flex items-center gap-1"
                    >
                      <Sparkles size={10} />
                      {t(`traits.${tr}.name`)} · {t(`traits.${tr}.desc`)}
                    </span>
                  ))}
                </div>
              )}

              {/* 月度训练（1次/月） */}
              <div className="border-t border-black/50 pt-2.5 space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-black">
                  <span className="text-amber-200">{t('stable.trainingTitle')}</span>
                  {inspected.lastTrainedMonth === curMonth && (
                    <span className="text-[10px] text-gray-400">{t('stable.doneThisMonth')}</span>
                  )}
                </div>
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                  {(['speed', 'stamina', 'acceleration', 'handling', 'rest'] as TrainingAction[]).map((act) => (
                    <button
                      key={act}
                      disabled={
                        inspected.lastTrainedMonth === curMonth ||
                        inspected.injury === 'fracture' ||
                        ((inspected.retired || inspected.injury === 'strain') && act !== 'rest')
                      }
                      onClick={() => onTrain(inspected.id, act)}
                      className="bg-[#2b2f42] hover:bg-[#383e56] disabled:opacity-40 disabled:cursor-not-allowed text-white text-[10px] font-black py-1.5 px-2 rounded-xl border-2 border-black shadow-[0_2px_0_#000] cursor-pointer"
                    >
                      <div>{t(`training.${act}`)}</div>
                      <div className="text-amber-300 font-mono">{money(TRAINING_COST[act])}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* 日常照料好感（1次/月） */}
              <div className="border-t border-black/50 pt-2.5 space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-black">
                  <span className="text-pink-200">{t('stable.careTitle')}</span>
                  {inspected.lastCaredMonth === curMonth && (
                    <span className="text-[10px] text-gray-400">{t('stable.doneThisMonth')}</span>
                  )}
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['feed', 'groom', 'walk'] as CareAction[]).map((act) => (
                    <button
                      key={act}
                      disabled={inspected.lastCaredMonth === curMonth}
                      onClick={() => onCare(inspected.id, act)}
                      className="bg-[#2b2f42] hover:bg-[#383e56] disabled:opacity-40 disabled:cursor-not-allowed text-white text-[10px] font-black py-1.5 px-2 rounded-xl border-2 border-black shadow-[0_2px_0_#000] cursor-pointer"
                    >
                      <div>{t(`care.${act}`)}</div>
                      <div className="text-pink-300 font-mono">{money(CARE_COST[act])}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* 公马对外出售配种次数（含退役冠军种马） */}
              {inspected.gender === 'stallion' && (() => {
                const fee = studFeeFor(inspected);
                const soldYear = inspected.studSalesYear === gameYear ? (inspected.studSalesCount ?? 0) : 0;
                const blocked = sellStudBlocked(inspected, gameYear, gameMonth);
                return (
                  <div className="border-t border-black/50 pt-2.5 space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] font-black">
                      <span className="text-amber-200 flex items-center gap-1">
                        <Coins size={13} />
                        <span>{t('stud.ownTitle')}</span>
                      </span>
                      <span className="text-[10px] text-gray-300 font-mono">
                        {t('stud.yearlyQuota', { used: soldYear, max: MAX_STUD_SALES_PER_YEAR })}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] text-gray-400 font-bold">{t('stud.ownDesc')}</span>
                      <button
                        disabled={!!blocked}
                        onClick={() => onSellStud(inspected.id)}
                        className="bg-gradient-to-b from-amber-300 to-amber-500 disabled:opacity-40 disabled:cursor-not-allowed text-black text-[11px] font-black px-3 py-1.5 rounded-xl border-2 border-black shadow-[0_2px_0_#000] cursor-pointer shrink-0"
                      >
                        {t('stud.sellBtn', { fee: money(fee) })}
                      </button>
                    </div>
                    {blocked && (
                      <div className="text-[10px] text-rose-300 font-bold">
                        {tDyn(blocked.key, blocked.params)}
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* 改名、退役与出售 */}
              <div className="border-t border-black/50 pt-2.5 flex flex-wrap gap-1.5">
                <button
                  onClick={() => {
                    setRenamingId(inspected.id);
                    setRenameDraft(inspected.name);
                  }}
                  className="bg-[#2b2f42] hover:bg-[#363b53] text-gray-200 text-[11px] font-black px-3 py-1.5 rounded-xl border-2 border-black cursor-pointer"
                >
                  {t('stable.rename')}
                </button>
                {!inspected.retired && (
                  <button
                    onClick={() => onRetire(inspected.id)}
                    className="bg-[#2b2f42] hover:bg-[#363b53] text-amber-200 text-[11px] font-black px-3 py-1.5 rounded-xl border-2 border-black cursor-pointer"
                  >
                    {t('stable.retire')}
                  </button>
                )}
                <button
                  onClick={() => onSell(inspected.id)}
                  className="bg-rose-950/70 hover:bg-rose-900/70 text-rose-200 text-[11px] font-black px-3 py-1.5 rounded-xl border-2 border-black cursor-pointer ml-auto"
                >
                  {t('stable.sell', { price: money(horseResaleValue(inspected)) })}
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* 已故爱马纪念栏 */}
      {deceased.length > 0 && (
        <div className="bg-[#1b1d27] border-2 border-black rounded-2xl p-3 space-y-2">
          <button
            onClick={() => setShowMemorial((s) => !s)}
            className="w-full flex items-center justify-between text-xs font-black text-gray-300 cursor-pointer"
          >
            <span>{t('stable.memorialTitle', { count: deceased.length })}</span>
            <span className="text-[10px] text-gray-400">{showMemorial ? '▲' : '▼'}</span>
          </button>
          {showMemorial && (
            <div className="space-y-1.5">
              {deceased.map((h) => (
                <div key={h.id} className="text-[11px] text-gray-400 bg-[#141620] px-2.5 py-1.5 rounded-xl border border-black flex justify-between">
                  <span>
                    {h.name} ({t(`breeds.${h.breed}`)}, {Math.floor(h.ageMonths / 12)}
                    {t('stable.ageUnit')})
                  </span>
                  <span className="font-mono">{t('stable.record', { races: h.races, wins: h.wins })}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
