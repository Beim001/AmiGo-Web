/**
 * 赛马品种（中亚与沙俄体系 8 品种）、毛色、特质与赛道赛事静态目录。
 * 名称与文案通过 horseracing 命名空间实现多语言本地化。
 */

import type {
  CoatPalette,
  HorseBreedId,
  HorseStats,
  HorseTraitId,
  RaceDef,
  RunningStyle,
} from './horseRaceTypes';

/** 3D 马匹模型品种体型与质感参数，保证 2D 立绘与 3D 展示外观一致 */
export interface BreedModelProfile {
  /** 马体宽度缩放倍率 */
  scaleX: number;
  /** 马体高度缩放倍率 */
  scaleY: number;
  /** 马体前后长度缩放倍率 */
  scaleZ: number;
  /** 颈部相对长度倍率 */
  neckLength: number;
  /** 毛色金属光泽度（0–1，阿哈尔捷金马显著偏高） */
  metalness: number;
  /** 毛色表面粗糙度（0–1） */
  roughness: number;
}

/** 品种配置，决定基础属性区间、潜力上限、寿命、维持费用与 3D 体型参数 */
export interface HorseBreedDef {
  id: HorseBreedId;
  /** 品种档次（1 初阶至 4 顶级） */
  tier: 1 | 2 | 3 | 4;
  minStat: number;
  maxStat: number;
  /** 品种天生属性偏向加成 */
  statBias: Partial<HorseStats>;
  potentialMin: number;
  potentialMax: number;
  lifespanYearsMin: number;
  lifespanYearsMax: number;
  /** 最低允许参赛的月龄 */
  minRaceAgeMonths: number;
  /** 黄金巅峰期起始月龄（含） */
  peakAgeStartMonths: number;
  /** 黄金巅峰期结束月龄（含） */
  peakAgeEndMonths: number;
  /** 建议退役月龄（超过该月龄继续参赛会触发衰退与更高受伤/骨折风险） */
  retireAgeMonths: number;
  basePrice: number;
  monthlyUpkeep: number;
  /** 该品种夺冠时额外提供的声望加成 */
  repBonusOnWin: number;
  preferredCoatIds: string[];
  preferredStyles: RunningStyle[];
  /** 该品种优先抽取的标志性特质 */
  signatureTraits: HorseTraitId[];
  modelProfile: BreedModelProfile;
}

export const COAT_PALETTES: CoatPalette[] = [
  {
    id: 'bay',
    body: '#8b4513',
    shade: '#5c2c0a',
    mane: '#1b1410',
    marking: '#f2e8d5',
    silkPrimary: '#d97706',
    silkSecondary: '#fef3c7',
  },
  {
    id: 'dun',
    body: '#9c7344',
    shade: '#6c4d2a',
    mane: '#241b13',
    marking: '#ede2cd',
    silkPrimary: '#b45309',
    silkSecondary: '#fef3c7',
  },
  {
    id: 'chestnut',
    body: '#a84a28',
    shade: '#6e2c15',
    mane: '#592312',
    marking: '#f5e1c8',
    silkPrimary: '#dc2626',
    silkSecondary: '#fee2e2',
  },
  {
    id: 'red_chestnut',
    body: '#9e331f',
    shade: '#631d10',
    mane: '#45150c',
    marking: '#fde8d7',
    silkPrimary: '#b91c1c',
    silkSecondary: '#fef2f2',
  },
  {
    id: 'golden_chestnut',
    body: '#bd6d2d',
    shade: '#824617',
    mane: '#5c3110',
    marking: '#fef3c7',
    silkPrimary: '#ea580c',
    silkSecondary: '#ffedd5',
  },
  {
    id: 'black',
    body: '#2a2d34',
    shade: '#15171c',
    mane: '#0d0e11',
    marking: '#d6d3d1',
    silkPrimary: '#6366f1',
    silkSecondary: '#e0e7ff',
  },
  {
    id: 'dapple_grey',
    body: '#b4bac4',
    shade: '#7c8594',
    mane: '#e2e8f0',
    marking: '#f8fafc',
    silkPrimary: '#0284c7',
    silkSecondary: '#e0f2fe',
  },
  {
    id: 'palomino',
    body: '#c89b4b',
    shade: '#8f6927',
    mane: '#f7efd8',
    marking: '#fffbeb',
    silkPrimary: '#059669',
    silkSecondary: '#d1fae5',
  },
  {
    id: 'white',
    body: '#eceae6',
    shade: '#bab6b0',
    mane: '#f8fafc',
    marking: '#ffffff',
    silkPrimary: '#9333ea',
    silkSecondary: '#f3e8ff',
  },
  {
    id: 'golden_akhal',
    body: '#d9a73e',
    shade: '#99701b',
    mane: '#7a5614',
    marking: '#fef9c3',
    silkPrimary: '#e11d48',
    silkSecondary: '#ffe4e6',
  },
];

export const HORSE_BREEDS: HorseBreedDef[] = [
  {
    id: 'mongolian',
    tier: 1,
    minStat: 28,
    maxStat: 44,
    statBias: { stamina: 6, handling: 5 },
    potentialMin: 60,
    potentialMax: 72,
    lifespanYearsMin: 20,
    lifespanYearsMax: 26,
    minRaceAgeMonths: 48,
    peakAgeStartMonths: 84,
    peakAgeEndMonths: 156,
    retireAgeMonths: 204,
    basePrice: 3_500,
    monthlyUpkeep: 150,
    repBonusOnWin: 0,
    preferredCoatIds: ['dun', 'bay', 'chestnut'],
    preferredStyles: ['balanced', 'mid'],
    signatureTraits: ['mudlark', 'iron_lungs'],
    modelProfile: { scaleX: 1.08, scaleY: 0.9, scaleZ: 0.94, neckLength: 0.92, metalness: 0.08, roughness: 0.78 },
  },
  {
    id: 'kazakh',
    tier: 2,
    minStat: 40,
    maxStat: 56,
    statBias: { stamina: 9, speed: 2 },
    potentialMin: 72,
    potentialMax: 84,
    lifespanYearsMin: 19,
    lifespanYearsMax: 24,
    minRaceAgeMonths: 36,
    peakAgeStartMonths: 72,
    peakAgeEndMonths: 144,
    retireAgeMonths: 180,
    basePrice: 10_000,
    monthlyUpkeep: 290,
    repBonusOnWin: 0,
    preferredCoatIds: ['chestnut', 'bay', 'dun', 'dapple_grey'],
    preferredStyles: ['closer', 'balanced'],
    signatureTraits: ['iron_lungs', 'calm'],
    modelProfile: { scaleX: 0.96, scaleY: 0.96, scaleZ: 1.02, neckLength: 1, metalness: 0.12, roughness: 0.68 },
  },
  {
    id: 'karabair',
    tier: 2,
    minStat: 42,
    maxStat: 58,
    statBias: { acceleration: 7, handling: 7 },
    potentialMin: 74,
    potentialMax: 85,
    lifespanYearsMin: 18,
    lifespanYearsMax: 23,
    minRaceAgeMonths: 48,
    peakAgeStartMonths: 84,
    peakAgeEndMonths: 156,
    retireAgeMonths: 192,
    basePrice: 15_000,
    monthlyUpkeep: 360,
    repBonusOnWin: 0,
    preferredCoatIds: ['bay', 'dapple_grey', 'chestnut', 'black'],
    preferredStyles: ['mid', 'balanced', 'front'],
    signatureTraits: ['calm', 'gentle'],
    modelProfile: { scaleX: 1, scaleY: 1, scaleZ: 1, neckLength: 1.02, metalness: 0.16, roughness: 0.6 },
  },
  {
    id: 'don',
    tier: 3,
    minStat: 52,
    maxStat: 69,
    statBias: { speed: 6, stamina: 5 },
    potentialMin: 82,
    potentialMax: 92,
    lifespanYearsMin: 18,
    lifespanYearsMax: 23,
    minRaceAgeMonths: 36,
    peakAgeStartMonths: 72,
    peakAgeEndMonths: 144,
    retireAgeMonths: 180,
    basePrice: 28_000,
    monthlyUpkeep: 580,
    repBonusOnWin: 0,
    preferredCoatIds: ['golden_chestnut', 'chestnut', 'palomino'],
    preferredStyles: ['front', 'mid'],
    signatureTraits: ['fierce_heart', 'sprinter'],
    modelProfile: { scaleX: 1.04, scaleY: 1.04, scaleZ: 1.04, neckLength: 1.04, metalness: 0.28, roughness: 0.46 },
  },
  {
    id: 'orlov_trotter',
    tier: 3,
    minStat: 54,
    maxStat: 71,
    statBias: { handling: 9, stamina: 4 },
    potentialMin: 83,
    potentialMax: 93,
    lifespanYearsMin: 17,
    lifespanYearsMax: 22,
    minRaceAgeMonths: 48,
    peakAgeStartMonths: 72,
    peakAgeEndMonths: 144,
    retireAgeMonths: 192,
    basePrice: 38_000,
    monthlyUpkeep: 760,
    repBonusOnWin: 1,
    preferredCoatIds: ['dapple_grey', 'white', 'black'],
    preferredStyles: ['mid', 'balanced'],
    signatureTraits: ['calm', 'noble_blood'],
    modelProfile: { scaleX: 1.01, scaleY: 1.08, scaleZ: 1.05, neckLength: 1.1, metalness: 0.18, roughness: 0.5 },
  },
  {
    id: 'budyonny',
    tier: 3,
    minStat: 58,
    maxStat: 75,
    statBias: { speed: 7, stamina: 6 },
    potentialMin: 86,
    potentialMax: 95,
    lifespanYearsMin: 17,
    lifespanYearsMax: 22,
    minRaceAgeMonths: 48,
    peakAgeStartMonths: 72,
    peakAgeEndMonths: 144,
    retireAgeMonths: 180,
    basePrice: 46_000,
    monthlyUpkeep: 880,
    repBonusOnWin: 0,
    preferredCoatIds: ['red_chestnut', 'golden_chestnut', 'bay'],
    preferredStyles: ['mid', 'closer', 'front'],
    signatureTraits: ['fierce_heart', 'iron_lungs'],
    modelProfile: { scaleX: 1.01, scaleY: 1.07, scaleZ: 1.07, neckLength: 1.06, metalness: 0.24, roughness: 0.46 },
  },
  {
    id: 'akhal_teke',
    tier: 4,
    minStat: 66,
    maxStat: 83,
    statBias: { speed: 9, acceleration: 8 },
    potentialMin: 91,
    potentialMax: 99,
    lifespanYearsMin: 17,
    lifespanYearsMax: 22,
    minRaceAgeMonths: 12,
    peakAgeStartMonths: 36,
    peakAgeEndMonths: 60,
    retireAgeMonths: 72,
    basePrice: 72_000,
    monthlyUpkeep: 1_250,
    repBonusOnWin: 1,
    preferredCoatIds: ['golden_akhal', 'palomino', 'white', 'black'],
    preferredStyles: ['front', 'closer'],
    signatureTraits: ['sprinter', 'lucky_stride'],
    modelProfile: { scaleX: 0.88, scaleY: 1.09, scaleZ: 1.12, neckLength: 1.18, metalness: 0.52, roughness: 0.28 },
  },
  {
    id: 'imperial_stud',
    tier: 4,
    minStat: 70,
    maxStat: 86,
    statBias: { speed: 6, stamina: 6, acceleration: 5, handling: 5 },
    potentialMin: 94,
    potentialMax: 100,
    lifespanYearsMin: 18,
    lifespanYearsMax: 23,
    minRaceAgeMonths: 12,
    peakAgeStartMonths: 36,
    peakAgeEndMonths: 60,
    retireAgeMonths: 84,
    basePrice: 115_000,
    monthlyUpkeep: 1_700,
    repBonusOnWin: 1,
    preferredCoatIds: ['white', 'golden_akhal', 'dapple_grey', 'black'],
    preferredStyles: ['balanced', 'front', 'closer'],
    signatureTraits: ['noble_blood', 'sprinter'],
    modelProfile: { scaleX: 1.04, scaleY: 1.12, scaleZ: 1.1, neckLength: 1.12, metalness: 0.3, roughness: 0.34 },
  },
];

/** 旧版存档品种键平滑迁移表，防止历史存档读取失败 */
const LEGACY_BREED_MAP: Record<string, HorseBreedId> = {
  workhorse: 'mongolian',
  riding: 'karabair',
  steppe: 'kazakh',
  caronian_warmblood: 'don',
};

/** 归一化品种编号，将旧品种映射为中亚/沙俄 8 品种体系 */
export const normalizeBreedId = (raw: unknown): HorseBreedId => {
  if (typeof raw !== 'string') {
    return 'karabair';
  }
  if (HORSE_BREEDS.some((b) => b.id === raw)) {
    return raw as HorseBreedId;
  }
  return LEGACY_BREED_MAP[raw] ?? 'karabair';
};

/** 返回对应品种 2D 博物志透明底立绘路径 */
export const horsePortraitUrl = (breed: HorseBreedId): string =>
  `${import.meta.env.BASE_URL}images/horses/${breed}.webp`;

export const ALL_TRAITS: HorseTraitId[] = [
  'sprinter',
  'iron_lungs',
  'mudlark',
  'calm',
  'fierce_heart',
  'gentle',
  'noble_blood',
  'lucky_stride',
];

export const ALL_STYLES: RunningStyle[] = ['front', 'mid', 'closer', 'balanced'];

export const HORSE_RACES: RaceDef[] = [
  {
    id: 'imperial_sprint',
    distance: 1000,
    entryFee: 500,
    participantCount: 6,
    track: 'turf_firm',
    weather: 'clear',
    preferredStyles: ['front', 'balanced'],
    minRating: 0,
    rewards: [3_000, 1_600, 900, 400, 200, 100],
    repBonus: [1, 0, 0, 0, 0, 0],
    durationSec: 28,
    rivalBaseStat: 44,
  },
  {
    id: 'kokpar_festival',
    distance: 1200,
    entryFee: 800,
    participantCount: 6,
    track: 'dirt',
    weather: 'breeze',
    preferredStyles: ['balanced', 'mid'],
    allowedBreeds: ['kazakh', 'karabair'],
    minRating: 35,
    rewards: [5_000, 2_800, 1_500, 600, 300, 150],
    repBonus: [2, 1, 0, 0, 0, 0],
    durationSec: 34,
    rivalBaseStat: 54,
  },
  {
    id: 'spring_open',
    distance: 1400,
    entryFee: 1_000,
    participantCount: 6,
    track: 'turf_firm',
    weather: 'breeze',
    preferredStyles: ['mid', 'balanced'],
    minRating: 40,
    rewards: [6_000, 3_200, 1_800, 800, 400, 200],
    repBonus: [2, 1, 0, 0, 0, 0],
    durationSec: 36,
    rivalBaseStat: 56,
  },
  {
    id: 'harbor_dirt',
    distance: 1600,
    entryFee: 1_500,
    participantCount: 6,
    track: 'muddy',
    weather: 'rain',
    preferredStyles: ['mid', 'closer'],
    minRating: 50,
    rewards: [9_500, 5_000, 2_800, 1_200, 600, 300],
    repBonus: [2, 1, 0, 0, 0, 0],
    durationSec: 40,
    rivalBaseStat: 65,
  },
  {
    id: 'steppe_endurance',
    distance: 2400,
    entryFee: 2_500,
    participantCount: 6,
    track: 'turf_soft',
    weather: 'breeze',
    preferredStyles: ['closer', 'balanced'],
    minRating: 60,
    rewards: [16_000, 8_500, 4_800, 2_000, 1_000, 500],
    repBonus: [3, 1, 1, 0, 0, 0],
    durationSec: 48,
    rivalBaseStat: 74,
  },
  {
    id: 'caronian_derby',
    distance: 2000,
    entryFee: 5_000,
    participantCount: 6,
    track: 'turf_firm',
    weather: 'clear',
    preferredStyles: ['front', 'mid', 'closer'],
    minRating: 70,
    rewards: [30_000, 16_000, 9_000, 4_000, 2_000, 1_000],
    repBonus: [4, 2, 1, 0, 0, 0],
    durationSec: 46,
    rivalBaseStat: 82,
  },
];

/** 观赛押注专用赛道定义 */
export const SPECTATE_BET_RACE: RaceDef = {
  id: 'imperial_sprint',
  distance: 1000,
  entryFee: 0,
  participantCount: 4,
  track: 'turf_firm',
  weather: 'clear',
  preferredStyles: ['balanced'],
  minRating: 0,
  rewards: [0, 0, 0, 0],
  repBonus: [0, 0, 0, 0],
  durationSec: 22,
  rivalBaseStat: 60,
};

export const breedById = (id: HorseBreedId): HorseBreedDef => {
  const normalized = normalizeBreedId(id);
  const found = HORSE_BREEDS.find((b) => b.id === normalized);
  return found ?? HORSE_BREEDS[2];
};

export const coatById = (id: string): CoatPalette => {
  const found = COAT_PALETTES.find((c) => c.id === id);
  return found ?? COAT_PALETTES[0];
};

export const raceById = (id: string): RaceDef => {
  const found = HORSE_RACES.find((r) => r.id === id);
  return found ?? HORSE_RACES[0];
};

/** 备用默认赛马名称（未加载 i18n 列表时使用） */
export const FALLBACK_HORSE_NAMES = [
  '追风',
  '赤焰',
  '雪蹄',
  '黑旋风',
  '金鬃',
  '踏云',
  '飞霜',
  '夜照',
  '北境星',
  '白桦箭',
  '琥珀光',
  '松花驹',
  '铁蹄王',
  '银月影',
  '远东疾',
  '霜刃',
];

export const RIVAL_SILK_PAIRS: Array<[string, string]> = [
  ['#dc2626', '#fee2e2'],
  ['#2563eb', '#dbeafe'],
  ['#16a34a', '#dcfce7'],
  ['#9333ea', '#f3e8ff'],
  ['#ea580c', '#ffedd5'],
  ['#0891b2', '#cffafe'],
];
