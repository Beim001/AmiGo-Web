/**
 * 赛马核心物理与策略模拟引擎（纯函数、可传入种子复现）。
 * 负责推进每匹马的速度、体力、配速策略、里程节点决策与名次结算，与 React 渲染解耦。
 */

import type { Contender } from '../../lib/leisure';
import { COAT_PALETTES, HORSE_BREEDS, RIVAL_SILK_PAIRS, SPECTATE_BET_RACE, breedById } from './horseData';
import type {
  ActiveMilestone,
  AutoStrategy,
  Horse,
  HorseCareerStage,
  HorseInjury,
  HorseRaceMode,
  HorseRaceResult,
  HorseRaceState,
  HorseStats,
  HorseTraitId,
  MilestoneId,
  MilestoneOption,
  PaceCommand,
  RaceDef,
  RaceRunner,
  RunningStyle,
} from './horseRaceTypes';

export const AUTO_REWARD_MULTIPLIER = 0.8;
export const MANUAL_REWARD_MULTIPLIER = 1;

const PLACEMENT_SCORES = [100, 75, 55, 40, 28, 18];
const PLACEMENT_XP = [26, 17, 11, 7, 5, 3];

const PACE_SPEED_MOD: Record<PaceCommand, number> = {
  conserve: 0.87,
  hold: 1,
  push: 1.09,
  sprint: 1.2,
};

const PACE_STAMINA_DRAIN: Record<PaceCommand, number> = {
  conserve: -2.4,
  hold: 1.55,
  push: 3.15,
  sprint: 6.2,
};

/** 简单可复现线性同余随机数，避免模拟帧内依赖全局 Math.random */
export const nextSeed = (state: number): { value: number; next: number } => {
  const next = (Math.imul(state, 1664525) + 1013904223) >>> 0;
  return { value: next / 4294967296, next };
};

const clamp = (val: number, min: number, max: number): number => Math.min(max, Math.max(min, val));

const buildMilestoneOptions = (id: MilestoneId): MilestoneOption[] => {
  if (id === 'early_position') {
    return [
      { id: 'inner_rail', pace: 'push', speedBoost: 1.09, staminaDelta: -6, laneShift: -1, durationSec: 4.5 },
      { id: 'draft_slipstream', pace: 'hold', speedBoost: 1.04, staminaDelta: 3, laneShift: -0.5, durationSec: 4.5 },
      { id: 'mid_pack', pace: 'hold', speedBoost: 1.02, staminaDelta: 6, laneShift: 0, durationSec: 4.5 },
      { id: 'outer_save', pace: 'conserve', speedBoost: 0.96, staminaDelta: 12, laneShift: 1, durationSec: 4.5 },
    ];
  }
  if (id === 'mid_rhythm') {
    return [
      { id: 'pressure_pack', pace: 'push', speedBoost: 1.09, staminaDelta: -6, laneShift: -0.5, durationSec: 4.5 },
      { id: 'rail_hug', pace: 'hold', speedBoost: 1.05, staminaDelta: 2, laneShift: -1, durationSec: 4.5 },
      { id: 'steady_breathe', pace: 'conserve', speedBoost: 0.97, staminaDelta: 13, laneShift: 0, durationSec: 4.5 },
      { id: 'surge_outside', pace: 'push', speedBoost: 1.13, staminaDelta: -10, laneShift: 1, durationSec: 4.5 },
    ];
  }
  return [
    { id: 'all_out_sprint', pace: 'sprint', speedBoost: 1.16, staminaDelta: -12, laneShift: 0, durationSec: 5.5 },
    { id: 'whip_outer', pace: 'sprint', speedBoost: 1.14, staminaDelta: -9, laneShift: 1, durationSec: 5.5 },
    { id: 'controlled_kick', pace: 'push', speedBoost: 1.09, staminaDelta: -4, laneShift: 0, durationSec: 5.5 },
    { id: 'save_for_wire', pace: 'hold', speedBoost: 1.04, staminaDelta: 6, laneShift: 0, durationSec: 5.5 },
  ];
};

const MILESTONE_SCHEDULE: Array<{ id: MilestoneId; ratio: number }> = [
  { id: 'early_position', ratio: 0.28 },
  { id: 'mid_rhythm', ratio: 0.6 },
  { id: 'final_push', ratio: 0.82 },
];

const createRivalRunner = (
  index: number,
  name: string,
  race: RaceDef,
  seedInit: number,
): { runner: RaceRunner; seed: number } => {
  let seed = seedInit;
  const roll = () => {
    const step = nextSeed(seed);
    seed = step.next;
    return step.value;
  };
  const variance = () => Math.round((roll() - 0.5) * 18);
  const base = race.rivalBaseStat;
  const stats: HorseStats = {
    speed: clamp(base + variance(), 25, 96),
    stamina: clamp(base + variance(), 25, 96),
    acceleration: clamp(base + variance(), 25, 96),
    handling: clamp(base + variance(), 25, 96),
  };
  const styles: RunningStyle[] = ['front', 'mid', 'closer', 'balanced'];
  const style = styles[Math.floor(roll() * styles.length)];
  const paletteBase = COAT_PALETTES[(index + Math.floor(roll() * COAT_PALETTES.length)) % COAT_PALETTES.length];
  const [silkPrimary, silkSecondary] = RIVAL_SILK_PAIRS[index % RIVAL_SILK_PAIRS.length];
  const traits: HorseTraitId[] = [];
  if (roll() < 0.35) {
    const pool: HorseTraitId[] = ['sprinter', 'iron_lungs', 'mudlark', 'calm', 'fierce_heart'];
    traits.push(pool[Math.floor(roll() * pool.length)]);
  }
  const breedDef = HORSE_BREEDS[Math.floor(roll() * HORSE_BREEDS.length)];
  const maxStamina = 80 + stats.stamina * 0.55;
  return {
    seed,
    runner: {
      id: `rival_${index}`,
      name,
      breed: breedDef.id,
      lane: index,
      isPlayer: false,
      isBetPick: false,
      coat: { ...paletteBase, silkPrimary, silkSecondary },
      style,
      traits,
      stats,
      condition: clamp(68 + Math.round(roll() * 24), 55, 95),
      affection: 50 + Math.round(roll() * 35),
      distance: 0,
      speed: 0,
      stamina: maxStamina,
      maxStamina,
      pace: style === 'front' ? 'push' : 'hold',
      stridePhase: roll() * Math.PI * 2,
      lateralOffset: index,
      targetLane: index,
      finished: false,
      finishTime: null,
      surgeActive: false,
      fatiguePenalty: 1,
      tacticalSpeedMod: 1,
      tacticalTimer: 0,
      aiBias: 0.96 + roll() * 0.08,
      scriptedTargetBonus: 0,
    },
  };
};

/** 按品种竞赛周期判断马匹当前生涯阶段 */
export const horseCareerStageOf = (horse: Pick<Horse, 'breed' | 'ageMonths'>): HorseCareerStage => {
  const def = breedById(horse.breed);
  if (horse.ageMonths < def.minRaceAgeMonths) {
    return 'foal';
  }
  if (horse.ageMonths < def.peakAgeStartMonths) {
    return 'rising';
  }
  if (horse.ageMonths <= def.peakAgeEndMonths) {
    return 'peak';
  }
  if (horse.ageMonths < def.retireAgeMonths) {
    return 'declining';
  }
  return 'overage';
};

/** 生涯年龄对应的竞赛属性发挥倍率（幼驹微折减，巅峰满分，超龄硬撑逐年衰减） */
export const careerStatMultiplier = (horse: Pick<Horse, 'breed' | 'ageMonths'>): number => {
  const def = breedById(horse.breed);
  if (horse.ageMonths < def.peakAgeStartMonths) {
    const span = Math.max(1, def.peakAgeStartMonths - def.minRaceAgeMonths);
    const progress = clamp((horse.ageMonths - def.minRaceAgeMonths) / span, 0, 1);
    return Number((0.88 + progress * 0.08).toFixed(3));
  }
  if (horse.ageMonths <= def.peakAgeEndMonths) {
    return 1;
  }
  if (horse.ageMonths < def.retireAgeMonths) {
    return 0.93;
  }
  const yearsOver = (horse.ageMonths - def.retireAgeMonths) / 12;
  return Number(clamp(0.86 - yearsOver * 0.055, 0.65, 0.86).toFixed(3));
};

/** 计算正式赛赛后拉伤与骨折概率（超龄硬撑随超龄年数快速攀升，低龄幼驹与低状态也会提高拉伤风险） */
export const rollPostRaceInjury = (
  horse: Pick<Horse, 'breed' | 'ageMonths' | 'condition'>,
  rng: () => number = Math.random,
): HorseInjury => {
  const def = breedById(horse.breed);
  const stage = horseCareerStageOf(horse);
  const lowCondFactor = horse.condition < 40 ? (40 - horse.condition) * 0.004 : 0;

  let fractureChance = 0;
  let strainChance = 0.02 + lowCondFactor;

  if (stage === 'rising' && horse.ageMonths < 30) {
    strainChance += 0.07;
  } else if (stage === 'declining') {
    strainChance += 0.06;
    fractureChance += 0.015;
  } else if (stage === 'overage') {
    const yearsOver = Math.max(0, (horse.ageMonths - def.retireAgeMonths) / 12);
    fractureChance = clamp(0.06 + yearsOver * 0.055 + lowCondFactor * 0.5, 0.06, 0.48);
    strainChance = clamp(0.16 + yearsOver * 0.07 + lowCondFactor, 0.16, 0.55);
  }

  const r = rng();
  if (r < fractureChance) {
    return 'fracture';
  }
  if (r < fractureChance + strainChance) {
    return 'strain';
  }
  return null;
};

/** 创建玩家亲自下场或自由练习的初始比赛状态 */
export const createPlayerRaceState = (params: {
  mode: 'practice' | 'rewarded';
  horse: Horse;
  race: RaceDef;
  rivalNames: string[];
  seed?: number;
}): HorseRaceState => {
  let seed = (params.seed ?? Date.now()) >>> 0;
  const playerLane = Math.floor(params.race.participantCount / 2);
  const ageScale = careerStatMultiplier(params.horse);
  const scaledStats: HorseStats = {
    speed: clamp(Math.round(params.horse.stats.speed * ageScale), 10, 100),
    stamina: clamp(Math.round(params.horse.stats.stamina * ageScale), 10, 100),
    acceleration: clamp(Math.round(params.horse.stats.acceleration * ageScale), 10, 100),
    handling: clamp(Math.round(params.horse.stats.handling * ageScale), 10, 100),
  };
  const maxStamina = 80 + scaledStats.stamina * 0.55;
  const playerRunner: RaceRunner = {
    id: params.horse.id,
    name: params.horse.name,
    breed: params.horse.breed,
    lane: playerLane,
    isPlayer: true,
    isBetPick: false,
    coat: params.horse.coat,
    style: params.horse.style,
    traits: params.horse.traits,
    stats: scaledStats,
    condition: params.horse.condition,
    affection: params.horse.affection,
    distance: 0,
    speed: 0,
    stamina: maxStamina,
    maxStamina,
    pace: 'hold',
    stridePhase: 0,
    lateralOffset: playerLane,
    targetLane: playerLane,
    finished: false,
    finishTime: null,
    surgeActive: false,
    fatiguePenalty: 1,
    tacticalSpeedMod: 1,
    tacticalTimer: 0,
    aiBias: 1,
    scriptedTargetBonus: 0,
  };

  const runners: RaceRunner[] = [];
  let rivalCursor = 0;
  for (let lane = 0; lane < params.race.participantCount; lane++) {
    if (lane === playerLane) {
      runners.push(playerRunner);
    } else {
      const name = params.rivalNames[rivalCursor] ?? `Rival ${rivalCursor + 1}`;
      const built = createRivalRunner(lane, name, params.race, seed);
      seed = built.seed;
      runners.push(built.runner);
      rivalCursor += 1;
    }
  }

  return {
    mode: params.mode,
    race: params.race,
    elapsedSeconds: 0,
    runners,
    playerRunnerId: playerRunner.id,
    activeMilestone: null,
    triggeredMilestones: [],
    firstCrossedAt: null,
    finishedCount: 0,
    finished: false,
    commentaryKey: 'commentary.gateOpen',
    commentaryParams: {},
    seedState: seed,
  };
};

/** 创建赛前购票押注的观赛动画状态（严格遵守外部已掷出的合法获胜者，保证 90% 期望回报不被破坏） */
export const createSpectateBetRaceState = (params: {
  contenders: Contender[];
  pickIndex: number;
  winnerIndex: number;
  seed?: number;
}): HorseRaceState => {
  let seed = (params.seed ?? Date.now()) >>> 0;
  const race: RaceDef = {
    ...SPECTATE_BET_RACE,
    participantCount: params.contenders.length,
  };

  const runners: RaceRunner[] = params.contenders.map((contender, idx) => {
    const built = createRivalRunner(idx, contender.name, race, seed);
    seed = built.seed;
    const isWinner = idx === params.winnerIndex;
    const isPick = idx === params.pickIndex;
    const baseBoost = Math.round(contender.chance * 16);
    const runner: RaceRunner = {
      ...built.runner,
      id: `bet_${idx}`,
      isPlayer: isPick,
      isBetPick: isPick,
      style: 'balanced',
      traits: [],
      condition: 82,
      affection: 60,
      stats: {
        speed: clamp(64 + baseBoost * 0.4 + (isWinner ? 14 : -2), 50, 95),
        stamina: clamp(72 + (isWinner ? 12 : 0), 60, 95),
        acceleration: clamp(66 + (isWinner ? 6 : 0), 50, 95),
        handling: 70,
      },
      aiBias: isWinner ? 1.1 : 0.96 + (idx % 2) * 0.02,
      scriptedTargetBonus: isWinner ? 0.24 : -0.05,
    };
    return runner;
  });

  return {
    mode: 'spectate_bet',
    race,
    elapsedSeconds: 0,
    runners,
    playerRunnerId: runners[params.pickIndex]?.id ?? runners[0].id,
    activeMilestone: null,
    triggeredMilestones: ['early_position', 'mid_rhythm', 'final_push'],
    firstCrossedAt: null,
    finishedCount: 0,
    finished: false,
    commentaryKey: 'commentary.betRaceStart',
    commentaryParams: { pick: params.contenders[params.pickIndex]?.name ?? '' },
    seedState: seed,
  };
};

/** 为 AI 或自动托管模式决策当前配速 */
export const chooseAutoPace = (
  runner: RaceRunner,
  progress: number,
  strategy: AutoStrategy,
): PaceCommand => {
  const staminaRatio = runner.stamina / Math.max(1, runner.maxStamina);
  if (staminaRatio < 0.14) {
    return 'conserve';
  }
  if (progress >= 0.8 && staminaRatio > 0.2) {
    return 'sprint';
  }
  switch (strategy) {
    case 'front':
      if (progress < 0.45 && staminaRatio > 0.38) {
        return 'push';
      }
      if (progress < 0.72) {
        return staminaRatio > 0.5 ? 'hold' : 'conserve';
      }
      return staminaRatio > 0.26 ? 'sprint' : 'push';
    case 'conserve':
      if (progress < 0.65) {
        return staminaRatio < 0.75 ? 'conserve' : 'hold';
      }
      return staminaRatio > 0.35 ? 'push' : 'hold';
    case 'closer':
      if (progress < 0.52) {
        return 'conserve';
      }
      if (progress < 0.76) {
        return 'hold';
      }
      return staminaRatio > 0.18 ? 'sprint' : 'push';
    default:
      if (progress < 0.35) {
        return 'hold';
      }
      if (progress < 0.75) {
        return staminaRatio > 0.55 ? 'push' : 'hold';
      }
      return staminaRatio > 0.22 ? 'sprint' : 'push';
  }
};

const styleToAutoStrategy = (style: RunningStyle): AutoStrategy => {
  if (style === 'front') {
    return 'front';
  }
  if (style === 'closer') {
    return 'closer';
  }
  if (style === 'mid') {
    return 'balanced';
  }
  return 'balanced';
};

const stylePhaseMultiplier = (style: RunningStyle, progress: number): number => {
  if (style === 'front') {
    return progress < 0.4 ? 1.055 : progress > 0.8 ? 0.975 : 1;
  }
  if (style === 'mid') {
    return progress >= 0.3 && progress <= 0.75 ? 1.04 : 0.995;
  }
  if (style === 'closer') {
    return progress < 0.45 ? 0.965 : progress > 0.72 ? 1.075 : 1.01;
  }
  return 1.015;
};

const trackPenaltyMultiplier = (runner: RaceRunner, race: RaceDef): number => {
  const isRough = race.track === 'muddy' || race.track === 'turf_soft' || race.weather === 'rain';
  if (!isRough) {
    return 1;
  }
  if (runner.traits.includes('mudlark')) {
    return 1.03;
  }
  const handlingRelief = runner.stats.handling / 100;
  const severity = race.track === 'muddy' ? 0.08 : 0.045;
  return 1 - severity * (1 - handlingRelief * 0.75);
};

/** 响应玩家在关键里程节点的战术选择 */
export const applyMilestoneChoice = (
  state: HorseRaceState,
  optionId: string,
): HorseRaceState => {
  if (!state.activeMilestone) {
    return state;
  }
  const option = state.activeMilestone.options.find((o) => o.id === optionId) ?? state.activeMilestone.options[0];
  const runners = state.runners.map((r) => {
    if (r.id !== state.playerRunnerId) {
      return r;
    }
    const maxLane = Math.max(0, state.race.participantCount - 1);
    return {
      ...r,
      pace: option.pace,
      stamina: clamp(r.stamina + option.staminaDelta, 0, r.maxStamina),
      targetLane: clamp(Math.round(r.targetLane + option.laneShift), 0, maxLane),
      tacticalSpeedMod: option.speedBoost,
      tacticalTimer: option.durationSec,
    };
  });
  return {
    ...state,
    runners,
    activeMilestone: null,
    commentaryKey: `commentary.choice_${option.id}`,
    commentaryParams: {},
  };
};

/** 更新玩家当前实时配速指令 */
export const setPlayerPace = (state: HorseRaceState, pace: PaceCommand): HorseRaceState => {
  const runners = state.runners.map((r) => (r.id === state.playerRunnerId ? { ...r, pace } : r));
  return { ...state, runners };
};

/**
 * 推进一步比赛模拟。
 * @param state 当前比赛状态
 * @param dtSeconds 本步真实经过的秒数（会自动裁剪防止切后台跳帧）
 * @param options 自动策略与是否启用自动模式
 */
export const advanceHorseRace = (
  state: HorseRaceState,
  dtSeconds: number,
  options?: { isAutoPlay?: boolean; autoStrategy?: AutoStrategy },
): HorseRaceState => {
  if (state.finished) {
    return state;
  }
  const clampedDt = clamp(dtSeconds, 0.005, 0.1);
  const isAuto = options?.isAutoPlay === true || state.mode === 'spectate_bet';
  const autoStrategy = options?.autoStrategy ?? 'balanced';

  let activeMilestone = state.activeMilestone;
  let workingState = state;

  // 节点决策倒计时：全程保持实时推进不时停，超时自动执行居中策略
  if (activeMilestone) {
    if (isAuto) {
      const autoPick =
        autoStrategy === 'front'
          ? activeMilestone.options[0].id
          : autoStrategy === 'conserve'
            ? activeMilestone.options[activeMilestone.options.length - 1].id
            : activeMilestone.options[Math.min(2, activeMilestone.options.length - 1)].id;
      workingState = applyMilestoneChoice(workingState, autoPick);
      activeMilestone = null;
    } else {
      const remain = activeMilestone.remainingRealSec - clampedDt;
      if (remain <= 0) {
        workingState = applyMilestoneChoice(workingState, activeMilestone.options[2]?.id ?? activeMilestone.options[0].id);
        activeMilestone = null;
      } else {
        activeMilestone = { ...activeMilestone, remainingRealSec: remain };
      }
    }
  }

  const simDt = clampedDt;
  const nextElapsed = workingState.elapsedSeconds + simDt;
  const race = workingState.race;
  const baseTrackSpeed = race.distance / race.durationSec;

  let seed = workingState.seedState;
  const roll = () => {
    const step = nextSeed(seed);
    seed = step.next;
    return step.value;
  };

  const leaderDist = workingState.runners.reduce((m, r) => Math.max(m, r.distance), 0);

  const nextRunners: RaceRunner[] = workingState.runners.map((runner) => {
    // 过线后的马匹继续向前惯性缓跑，直至第三名冲线
    if (runner.finished) {
      const cruiseSpeed = Math.max(baseTrackSpeed * 0.55, runner.speed * (1 - simDt * 0.45));
      const strideRate = 8 + (cruiseSpeed / Math.max(1, baseTrackSpeed)) * 6;
      return {
        ...runner,
        speed: cruiseSpeed,
        distance: runner.distance + cruiseSpeed * simDt,
        stridePhase: runner.stridePhase + strideRate * simDt,
        surgeActive: false,
      };
    }

    const progress = clamp(runner.distance / race.distance, 0, 1);

    let pace = runner.pace;
    if (!runner.isPlayer || isAuto) {
      const strat = runner.isPlayer ? autoStrategy : styleToAutoStrategy(runner.style);
      pace = chooseAutoPace(runner, progress, strat);
    }

    const statSpeedFactor = 0.84 + (runner.stats.speed / 100) * 0.28;
    const conditionFactor = 0.9 + (runner.condition / 100) * 0.14;
    const affectionRatio = runner.affection / 100;
    const affectionBonus = 1 + affectionRatio * (runner.traits.includes('gentle') ? 0.06 : 0.04);
    const styleBonus = stylePhaseMultiplier(runner.style, progress);
    const trackBonus = trackPenaltyMultiplier(runner, race);

    let traitBonus = 1;
    if (runner.traits.includes('sprinter') && progress >= 0.78) {
      traitBonus *= 1.11;
    }
    if (runner.traits.includes('fierce_heart') && progress >= 0.65 && runner.distance < leaderDist - 4) {
      traitBonus *= 1.075;
    }
    if (runner.traits.includes('lucky_stride')) {
      traitBonus *= 0.99 + roll() * 0.045;
    }

    // 最终 250 米好感度触发人马合一爆发
    const finalStretch = race.distance - runner.distance <= 250;
    const surgeActive = finalStretch && (pace === 'sprint' || pace === 'push') && runner.stamina > 12 && runner.affection >= 45;
    const surgeBonus = surgeActive ? 1.045 + affectionRatio * 0.04 : 1;

    // 观赛押注模式下，最后 35% 距离平滑兑现既定获胜者结果，保证过程紧张且结果严格一致
    let scriptedMod = 1;
    if (workingState.mode === 'spectate_bet' && progress >= 0.55) {
      scriptedMod = 1 + runner.scriptedTargetBonus * ((progress - 0.55) / 0.45);
    }

    const staminaDrainBase = PACE_STAMINA_DRAIN[pace];
    const ironLungsFactor = runner.traits.includes('iron_lungs') ? 0.85 : 1;
    const calmFactor = runner.traits.includes('calm') ? 0.92 : 1;
    const enduranceFactor = 1.15 - (runner.stats.stamina / 100) * 0.35;
    const drainScale = staminaDrainBase > 0 ? ironLungsFactor * calmFactor * enduranceFactor : 1;
    const nextStamina = clamp(runner.stamina - staminaDrainBase * drainScale * simDt, 0, runner.maxStamina);

    const depleted = nextStamina <= 1;
    const fatiguePenalty = depleted ? 0.74 : nextStamina < runner.maxStamina * 0.18 ? 0.9 : 1;

    const tacticalTimer = Math.max(0, runner.tacticalTimer - simDt);
    const tacticalSpeedMod = tacticalTimer > 0 ? runner.tacticalSpeedMod : 1;

    const microNoise = 0.985 + roll() * 0.03;
    const targetSpeed =
      baseTrackSpeed *
      statSpeedFactor *
      conditionFactor *
      affectionBonus *
      styleBonus *
      trackBonus *
      traitBonus *
      surgeBonus *
      scriptedMod *
      PACE_SPEED_MOD[pace] *
      fatiguePenalty *
      tacticalSpeedMod *
      runner.aiBias *
      microNoise;

    const accelRate = (1.6 + (runner.stats.acceleration / 100) * 2.2) * (1 + affectionRatio * 0.2);
    const nextSpeed = runner.speed + (targetSpeed - runner.speed) * clamp(accelRate * simDt, 0.05, 1);
    let nextDistance = runner.distance + nextSpeed * simDt;

    // 观赛押注模式下禁止非既定胜者抢先冲线，确保动画名次与外部派奖严格一致
    if (workingState.mode === 'spectate_bet' && runner.scriptedTargetBonus <= 0) {
      const scriptedWinner = workingState.runners.find((r) => r.scriptedTargetBonus > 0);
      if (scriptedWinner && !scriptedWinner.finished && nextDistance >= race.distance - 0.5) {
        nextDistance = Math.min(nextDistance, race.distance - 0.5);
      }
    }

    const lateralStep = (runner.targetLane - runner.lateralOffset) * clamp(simDt * 3.5, 0, 1);
    const nextLateral = runner.lateralOffset + lateralStep;

    const strideRate = 9 + (nextSpeed / Math.max(1, baseTrackSpeed)) * 7.5;
    const finished = nextDistance >= race.distance;
    const finishTime = finished
      ? workingState.elapsedSeconds + (race.distance - runner.distance) / Math.max(0.1, nextSpeed)
      : null;

    return {
      ...runner,
      pace,
      distance: nextDistance,
      speed: nextSpeed,
      stamina: nextStamina,
      stridePhase: runner.stridePhase + strideRate * simDt,
      lateralOffset: nextLateral,
      finished,
      finishTime,
      surgeActive,
      fatiguePenalty,
      tacticalTimer,
      tacticalSpeedMod,
    };
  });

  // 检查是否触发新的关键里程决策节点
  const triggeredMilestones = [...workingState.triggeredMilestones];
  const playerRunner = nextRunners.find((r) => r.id === workingState.playerRunnerId);
  if (!activeMilestone && !isAuto && playerRunner && !playerRunner.finished) {
    for (const item of MILESTONE_SCHEDULE) {
      if (!triggeredMilestones.includes(item.id) && playerRunner.distance >= race.distance * item.ratio) {
        triggeredMilestones.push(item.id);
        activeMilestone = {
          id: item.id,
          triggerDistance: Math.round(race.distance * item.ratio),
          totalRealSec: 4.5,
          remainingRealSec: 4.5,
          options: buildMilestoneOptions(item.id),
        };
        break;
      }
    }
  }

  // 统计过线名次：首匹过线触发烟花，第 3 名过线（或全员不足 3 匹时全员过线）结束比赛
  const finishedCount = nextRunners.filter((r) => r.finished).length;
  const targetFinishers = Math.min(3, nextRunners.length);
  const raceEnded = finishedCount >= targetFinishers;
  const firstCrossedAt =
    workingState.firstCrossedAt ?? (finishedCount > 0 ? nextElapsed : null);

  // 生成即时解说文案
  let commentaryKey = workingState.commentaryKey;
  let commentaryParams = workingState.commentaryParams;
  const sorted = [...nextRunners].sort((a, b) => {
    if (a.finished && b.finished) {
      return (a.finishTime ?? 999) - (b.finishTime ?? 999);
    }
    if (a.finished) {
      return -1;
    }
    if (b.finished) {
      return 1;
    }
    return b.distance - a.distance;
  });
  const leader = sorted[0];
  if (raceEnded) {
    commentaryKey = 'commentary.finished';
    commentaryParams = { winner: leader.name };
  } else if (finishedCount > 0) {
    commentaryKey = 'commentary.winnerCrossed';
    commentaryParams = { winner: leader.name, count: finishedCount };
  } else if (playerRunner && race.distance - playerRunner.distance <= 220 && !playerRunner.finished) {
    commentaryKey = playerRunner.surgeActive ? 'commentary.bondSurge' : 'commentary.finalStretch';
    commentaryParams = { horse: playerRunner.name, leader: leader.name };
  } else if (Math.floor(nextElapsed / 4) !== Math.floor(workingState.elapsedSeconds / 4)) {
    const playerRank = sorted.findIndex((r) => r.id === workingState.playerRunnerId) + 1;
    if (playerRank === 1 && playerRunner) {
      commentaryKey = 'commentary.playerLeading';
      commentaryParams = { horse: playerRunner.name };
    } else if (leader) {
      commentaryKey = 'commentary.packChase';
      commentaryParams = { leader: leader.name, rank: playerRank };
    }
  }

  return {
    ...workingState,
    elapsedSeconds: nextElapsed,
    runners: nextRunners,
    activeMilestone: raceEnded ? null : activeMilestone,
    triggeredMilestones,
    firstCrossedAt,
    finishedCount,
    finished: raceEnded,
    commentaryKey,
    commentaryParams,
    seedState: seed,
  };
};

/** 第三名冲线后的短时庆祝巡航帧推进，让马匹继续缓跑同时播放终点烟花 */
export const advanceCelebrationCoast = (state: HorseRaceState, dtSeconds: number): HorseRaceState => {
  const simDt = clamp(dtSeconds, 0.005, 0.1);
  const baseTrackSpeed = state.race.distance / Math.max(1, state.race.durationSec);
  const runners = state.runners.map((r) => {
    const cruise = Math.max(baseTrackSpeed * 0.48, r.speed * (1 - simDt * 0.5));
    const strideRate = 8 + (cruise / Math.max(1, baseTrackSpeed)) * 6;
    return {
      ...r,
      speed: cruise,
      distance: r.distance + cruise * simDt,
      stridePhase: r.stridePhase + strideRate * simDt,
      surgeActive: false,
    };
  });
  return {
    ...state,
    elapsedSeconds: state.elapsedSeconds + simDt,
    runners,
  };
};

/** 立即快进跑完剩余赛程（用于自动播放跳过动画或单元测试） */
export const runRaceToCompletion = (
  initial: HorseRaceState,
  options?: { isAutoPlay?: boolean; autoStrategy?: AutoStrategy },
): HorseRaceState => {
  let state = initial;
  let guard = 0;
  while (!state.finished && guard < 4000) {
    state = advanceHorseRace(state, 0.05, options);
    guard += 1;
  }
  return state;
};

/** 按赛后状态计算完整名次、奖金、声望与养成收益 */
export const buildRaceResult = (params: {
  state: HorseRaceState;
  attemptsSpent: number;
  isAutoPlay: boolean;
  horse?: Pick<Horse, 'breed' | 'ageMonths' | 'condition'>;
  rng?: () => number;
}): HorseRaceResult => {
  const { state, attemptsSpent, isAutoPlay, horse, rng } = params;
  const sorted = [...state.runners].sort((a, b) => {
    const ta = a.finishTime ?? state.elapsedSeconds + (state.race.distance - a.distance) / Math.max(1, a.speed);
    const tb = b.finishTime ?? state.elapsedSeconds + (state.race.distance - b.distance) / Math.max(1, b.speed);
    return ta - tb;
  });
  const bestTime = sorted[0]?.finishTime ?? state.elapsedSeconds;
  const standings = sorted.map((runner, idx) => {
    const finishSeconds = Number((runner.finishTime ?? state.elapsedSeconds).toFixed(2));
    return {
      runnerId: runner.id,
      name: runner.name,
      isPlayer: runner.isPlayer,
      isBetPick: runner.isBetPick,
      coat: runner.coat,
      placement: idx + 1,
      finishSeconds,
      gapSeconds: Number(Math.max(0, finishSeconds - bestTime).toFixed(2)),
    };
  });

  const playerEntry = standings.find((s) => s.runnerId === state.playerRunnerId) ?? standings[0];
  const playerRunner = state.runners.find((r) => r.id === state.playerRunnerId) ?? state.runners[0];
  const placement = playerEntry.placement;
  const score = PLACEMENT_SCORES[placement - 1] ?? 12;

  if (state.mode !== 'rewarded') {
    return {
      mode: state.mode,
      horseId: playerRunner.id,
      horseName: playerRunner.name,
      raceId: state.race.id,
      placement,
      participantCount: state.runners.length,
      finishSeconds: playerEntry.finishSeconds,
      score,
      attemptsSpent: 0,
      isAutoPlay,
      modeMultiplier: isAutoPlay ? AUTO_REWARD_MULTIPLIER : MANUAL_REWARD_MULTIPLIER,
      entryFee: 0,
      baseReward: 0,
      finalReward: 0,
      netCoins: 0,
      reputationDelta: 0,
      trainingExperience: 0,
      affectionDelta: 0,
      conditionDelta: 0,
      standings,
    };
  }

  const clampedAttempts = clamp(Math.floor(attemptsSpent), 1, 3);
  const modeMultiplier = isAutoPlay ? AUTO_REWARD_MULTIPLIER : MANUAL_REWARD_MULTIPLIER;
  const baseReward = state.race.rewards[placement - 1] ?? 0;
  const finalReward = Math.round(baseReward * clampedAttempts * modeMultiplier);
  const entryFee = state.race.entryFee * clampedAttempts;
  const nobleExtra = placement === 1 && playerRunner.traits.includes('noble_blood') ? 1 : 0;
  const breedRepExtra = placement === 1 ? breedById(playerRunner.breed).repBonusOnWin : 0;
  const reputationDelta = (state.race.repBonus[placement - 1] ?? 0) + nobleExtra + breedRepExtra;
  const trainingExperience = PLACEMENT_XP[placement - 1] ?? 3;
  const affectionDelta = placement === 1 ? 5 : placement <= 3 ? 3 : 1;
  const stage = horse ? horseCareerStageOf(horse) : 'peak';
  const ageDrainExtra = stage === 'overage' ? 10 : stage === 'declining' ? 4 : stage === 'rising' ? 3 : 0;
  const conditionDelta = -Math.round(12 + state.race.distance / 280 + ageDrainExtra);
  const injuryOccurred = horse ? rollPostRaceInjury(horse, rng) : null;

  return {
    mode: 'rewarded',
    horseId: playerRunner.id,
    horseName: playerRunner.name,
    raceId: state.race.id,
    placement,
    participantCount: state.runners.length,
    finishSeconds: playerEntry.finishSeconds,
    score,
    attemptsSpent: clampedAttempts,
    isAutoPlay,
    modeMultiplier,
    entryFee,
    baseReward,
    finalReward,
    netCoins: finalReward - entryFee,
    reputationDelta,
    trainingExperience,
    affectionDelta,
    conditionDelta,
    injuryOccurred,
    standings,
  };
};
