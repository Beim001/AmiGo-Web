/**
 * 赛马与养马系统的核心领域类型定义。
 * 供马厩养成、赛事模拟引擎、跑场渲染与界面组件共用。
 */

export type RaceId =
  | 'imperial_sprint'
  | 'kokpar_festival'
  | 'spring_open'
  | 'harbor_dirt'
  | 'steppe_endurance'
  | 'caronian_derby';

/** 马匹伤病类型（拉伤可随月份休养恢复，骨折需高额兽医救治或安乐死） */
export type HorseInjury = 'strain' | 'fracture' | null;

/** 马匹竞赛生涯阶段（按品种起步年龄、巅峰期与建议退役年龄动态计算） */
export type HorseCareerStage = 'foal' | 'rising' | 'peak' | 'declining' | 'overage';

export type MilestoneOptionId =
  | 'inner_rail'
  | 'mid_pack'
  | 'outer_save'
  | 'draft_slipstream'
  | 'steady_breathe'
  | 'pressure_pack'
  | 'surge_outside'
  | 'rail_hug'
  | 'all_out_sprint'
  | 'controlled_kick'
  | 'save_for_wire'
  | 'whip_outer';

export type HorseBreedId =
  | 'mongolian'
  | 'kazakh'
  | 'karabair'
  | 'don'
  | 'orlov_trotter'
  | 'budyonny'
  | 'akhal_teke'
  | 'imperial_stud';

export type RunningStyle = 'front' | 'mid' | 'closer' | 'balanced';

export type HorseTraitId =
  | 'sprinter'
  | 'iron_lungs'
  | 'mudlark'
  | 'calm'
  | 'fierce_heart'
  | 'gentle'
  | 'noble_blood'
  | 'lucky_stride';

export type HorseGender = 'stallion' | 'mare';

export type RaceTrackType = 'turf_firm' | 'turf_soft' | 'dirt' | 'muddy';

export type RaceWeather = 'clear' | 'breeze' | 'rain';

export type PaceCommand = 'conserve' | 'hold' | 'push' | 'sprint';

export type AutoStrategy = 'balanced' | 'front' | 'conserve' | 'closer';

export type CameraPerspective = 'third_person' | 'first_person';

export type HorseRaceMode = 'practice' | 'rewarded' | 'spectate_bet';

export type TrainingAction = 'speed' | 'stamina' | 'acceleration' | 'handling' | 'rest';

export type CareAction = 'feed' | 'groom' | 'walk';

export type MilestoneId = 'early_position' | 'mid_rhythm' | 'final_push';

/** 马匹毛色与骑师丝绸配色，用于马厩卡片与跑场 3D 透视渲染 */
export interface CoatPalette {
  id: string;
  body: string;
  shade: string;
  mane: string;
  marking: string;
  silkPrimary: string;
  silkSecondary: string;
}

/** 马匹四项核心竞速属性（1–100） */
export interface HorseStats {
  speed: number;
  stamina: number;
  acceleration: number;
  handling: number;
}

/** 马厩中一匹独立赛马的完整状态（支持养成、老去、繁育与家族传承） */
export interface Horse {
  id: string;
  name: string;
  breed: HorseBreedId;
  gender: HorseGender;
  coat: CoatPalette;
  birthYear: number;
  birthMonth: number;
  ageMonths: number;
  maxAgeMonths: number;
  stats: HorseStats;
  potential: number;
  condition: number;
  affection: number;
  style: RunningStyle;
  traits: HorseTraitId[];
  generation: number;
  sireName?: string;
  damName?: string;
  price: number;
  upkeep: number;
  races: number;
  wins: number;
  podiums: number;
  bestScore: number;
  experience: number;
  retired: boolean;
  deceased: boolean;
  inheritedCount: number;
  sourceVehicle?: 'riding_horse' | 'thoroughbred';
  /** 当前伤病状态（null 或未定义表示健康） */
  injury?: HorseInjury;
  /** 拉伤剩余恢复月数 */
  injuryMonthsLeft?: number;
  /** 当年已对外出售配种的记录年份 */
  studSalesYear?: number;
  /** 当年已对外出售配种的次数（每年最多 3 次） */
  studSalesCount?: number;
  /** 最近一次出售配种的月份序号 */
  lastStudSaleMonth?: number;
  lastTrainedMonth?: number;
  lastCaredMonth?: number;
  lastBredMonth?: number;
}

/** 外场知名马场本月开放配种的公马挂牌 */
export interface ExternalStudOffer {
  offerId: string;
  /** 马场名称本地化键（对应 horseracing:studRanches.<ranchKey>） */
  ranchKey: string;
  stallion: Horse;
  fee: number;
}

/** 马市单月挂牌出售的马匹 */
export interface MarketHorseOffer {
  offerId: string;
  horse: Horse;
  price: number;
}

/** 单场正式或练习赛的历史记录 */
export interface HorseRaceRecord {
  id: string;
  year: number;
  month: number;
  raceId: string;
  horseId: string;
  horseName: string;
  mode: 'practice' | 'rewarded';
  placement: number;
  participantCount: number;
  score: number;
  attemptsSpent: number;
  finalReward: number;
  finishSeconds: number;
}

/** 家族马厩持久化存档（随家族传承保留在世马匹，重置人生时清空） */
export interface StableState {
  horses: Horse[];
  selectedHorseId: string | null;
  savedAttempts: number;
  maxAttempts: number;
  stableLevel: number;
  raceHistory: HorseRaceRecord[];
  marketSeedMonth: number;
  marketOffers: MarketHorseOffer[];
  /** 外场配种市场最近刷新的月份序号 */
  studMarketSeedMonth: number;
  /** 本月外场马场开放的种马配种挂牌 */
  studOffers: ExternalStudOffer[];
  syncedVehicles: string[];
  records: {
    totalRaces: number;
    totalWins: number;
    bestScore: number;
    totalEarnings: number;
  };
}

/** 赛事定义 */
export interface RaceDef {
  id: RaceId;
  distance: number;
  entryFee: number;
  participantCount: number;
  track: RaceTrackType;
  weather: RaceWeather;
  preferredStyles: RunningStyle[];
  /** 限定参赛品种（缺省表示不限品种；如叼羊礼限定本土马） */
  allowedBreeds?: HorseBreedId[];
  minRating: number;
  rewards: number[];
  repBonus: number[];
  durationSec: number;
  rivalBaseStat: number;
}

/** 比赛中单匹赛马的实时状态 */
export interface RaceRunner {
  id: string;
  name: string;
  breed: HorseBreedId;
  lane: number;
  isPlayer: boolean;
  isBetPick: boolean;
  coat: CoatPalette;
  style: RunningStyle;
  traits: HorseTraitId[];
  stats: HorseStats;
  condition: number;
  affection: number;
  distance: number;
  speed: number;
  stamina: number;
  maxStamina: number;
  pace: PaceCommand;
  stridePhase: number;
  lateralOffset: number;
  targetLane: number;
  finished: boolean;
  finishTime: number | null;
  surgeActive: boolean;
  fatiguePenalty: number;
  tacticalSpeedMod: number;
  tacticalTimer: number;
  aiBias: number;
  scriptedTargetBonus: number;
}

/** 比赛关键里程节点弹出的策略选项 */
export interface MilestoneOption {
  id: MilestoneOptionId;
  pace: PaceCommand;
  speedBoost: number;
  staminaDelta: number;
  laneShift: number;
  durationSec: number;
}

/** 正在等待玩家抉择的里程节点 */
export interface ActiveMilestone {
  id: MilestoneId;
  triggerDistance: number;
  totalRealSec: number;
  remainingRealSec: number;
  options: MilestoneOption[];
}

/** 单场比赛完整模拟帧状态 */
export interface HorseRaceState {
  mode: HorseRaceMode;
  race: RaceDef;
  elapsedSeconds: number;
  runners: RaceRunner[];
  playerRunnerId: string;
  activeMilestone: ActiveMilestone | null;
  triggeredMilestones: MilestoneId[];
  /** 首位赛马冲过终点线的时刻，用于触发终点烟花与冲线带断裂 */
  firstCrossedAt: number | null;
  /** 已冲过终点线的赛马数量（达到第 3 名时完赛） */
  finishedCount: number;
  finished: boolean;
  commentaryKey: string;
  commentaryParams: Record<string, string | number>;
  seedState: number;
}

/** 赛后结算数据，用于展示成绩并回写人生模拟器状态 */
export interface HorseRaceResult {
  mode: HorseRaceMode;
  horseId: string;
  horseName: string;
  raceId: RaceId;
  placement: number;
  participantCount: number;
  finishSeconds: number;
  score: number;
  attemptsSpent: number;
  isAutoPlay: boolean;
  modeMultiplier: number;
  entryFee: number;
  baseReward: number;
  finalReward: number;
  netCoins: number;
  reputationDelta: number;
  trainingExperience: number;
  affectionDelta: number;
  conditionDelta: number;
  /** 本场赛后新增的伤病（拉伤或骨折），练习与观赛为 null */
  injuryOccurred?: HorseInjury;
  standings: Array<{
    runnerId: string;
    name: string;
    isPlayer: boolean;
    isBetPick: boolean;
    coat: CoatPalette;
    placement: number;
    finishSeconds: number;
    gapSeconds: number;
  }>;
}
