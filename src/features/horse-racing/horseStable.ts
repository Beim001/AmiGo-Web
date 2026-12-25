/**
 * 马厩养成、马匹买卖、训练照料、繁育后代、月度结算与家族传承规则。
 * 全部核心变更保持纯函数，读写 localStorage 的封装集中在文件顶部。
 */

import i18n from '../../i18n';
import { seededRng } from '../../lib/appearance';
import { loadStored, saveStored } from '../../lib/storage';
import type { VehicleId } from '../../lib/vehicles';
import type { LifeLogI18n } from '../../lib/lifeLog';
import {
  ALL_STYLES,
  ALL_TRAITS,
  COAT_PALETTES,
  FALLBACK_HORSE_NAMES,
  breedById,
  coatById,
  normalizeBreedId,
} from './horseData';
import type {
  CareAction,
  ExternalStudOffer,
  Horse,
  HorseBreedId,
  HorseGender,
  HorseRaceResult,
  HorseStats,
  HorseTraitId,
  MarketHorseOffer,
  RunningStyle,
  StableState,
  TrainingAction,
} from './horseRaceTypes';

export const HORSE_STABLE_KEY = 'amigo_horse_stable';
export const MAX_SAVED_ATTEMPTS = 3;
export const BASE_STABLE_CAPACITY = 3;
export const RANCH_BONUS_CAPACITY = 2;
export const MAX_STABLE_LEVEL = 3;
export const MIN_RACE_AGE_MONTHS = 12;
export const MIN_BREED_AGE_MONTHS = 36;
export const BREED_COOLDOWN_MONTHS = 6;
export const MIN_BREED_AFFECTION = 30;
export const BREED_FEE = 3_500;
export const RANCH_BREED_FEE = 2_000;
export const FRACTURE_MIN_TREATMENT_COST = 200_000;
export const FRACTURE_CURE_CHANCE = 0.15;
export const MAX_STUD_SALES_PER_YEAR = 3;
export const STUD_SALE_COOLDOWN_MONTHS = 2;
export const MIN_STUD_SALE_CONDITION = 30;
export const MAX_STUD_FEE = 80_000;
export const STABLE_EXPAND_COSTS: Record<number, number> = {
  1: 12_000,
  2: 35_000,
};

export const TRAINING_COST: Record<TrainingAction, number> = {
  speed: 600,
  stamina: 600,
  acceleration: 600,
  handling: 600,
  rest: 150,
};

export const CARE_COST: Record<CareAction, number> = {
  feed: 150,
  groom: 250,
  walk: 400,
};

const clamp = (val: number, min: number, max: number): number => Math.min(max, Math.max(min, val));

export const monthOrdinal = (year: number, month: number): number => year * 12 + month;

export const createInitialStableState = (): StableState => ({
  horses: [],
  selectedHorseId: null,
  savedAttempts: 1,
  maxAttempts: MAX_SAVED_ATTEMPTS,
  stableLevel: 1,
  raceHistory: [],
  marketSeedMonth: 0,
  marketOffers: [],
  studMarketSeedMonth: 0,
  studOffers: [],
  syncedVehicles: [],
  records: {
    totalRaces: 0,
    totalWins: 0,
    bestScore: 0,
    totalEarnings: 0,
  },
});

const isValidHorse = (raw: unknown): raw is Horse => {
  if (!raw || typeof raw !== 'object') {
    return false;
  }
  const h = raw as Partial<Horse>;
  return (
    typeof h.id === 'string' &&
    typeof h.name === 'string' &&
    typeof h.breed === 'string' &&
    !!h.stats &&
    typeof h.stats.speed === 'number'
  );
};

const isValidMarketOffer = (raw: unknown): raw is MarketHorseOffer => {
  if (!raw || typeof raw !== 'object') {
    return false;
  }
  const o = raw as Partial<MarketHorseOffer>;
  return typeof o.offerId === 'string' && typeof o.price === 'number' && Number.isFinite(o.price) && isValidHorse(o.horse);
};

const isValidExternalStudOffer = (raw: unknown): raw is ExternalStudOffer => {
  if (!raw || typeof raw !== 'object') {
    return false;
  }
  const o = raw as Partial<ExternalStudOffer>;
  return (
    typeof o.offerId === 'string' &&
    typeof o.ranchKey === 'string' &&
    typeof o.fee === 'number' &&
    Number.isFinite(o.fee) &&
    isValidHorse(o.stallion)
  );
};

const sanitizeHorse = (h: Horse): Horse => ({
  ...h,
  breed: normalizeBreedId(h.breed),
  injury: h.injury === 'strain' || h.injury === 'fracture' ? h.injury : null,
});

/** 从本地存档读取马厩数据，字段缺失时自动补全默认值，并平滑迁移旧品种键 */
export const loadStableState = (): StableState => {
  const raw = loadStored<unknown>(HORSE_STABLE_KEY, null);
  if (!raw || typeof raw !== 'object') {
    return createInitialStableState();
  }
  const parsed = raw as Partial<StableState>;
  const horses = Array.isArray(parsed.horses) ? parsed.horses.filter(isValidHorse).map(sanitizeHorse) : [];
  const selectedHorseId =
    typeof parsed.selectedHorseId === 'string' && horses.some((h) => h.id === parsed.selectedHorseId && !h.deceased)
      ? parsed.selectedHorseId
      : horses.find((h) => !h.deceased && !h.retired)?.id ?? horses.find((h) => !h.deceased)?.id ?? null;

  return {
    horses,
    selectedHorseId,
    savedAttempts:
      typeof parsed.savedAttempts === 'number' && Number.isFinite(parsed.savedAttempts)
        ? clamp(Math.floor(parsed.savedAttempts), 0, MAX_SAVED_ATTEMPTS)
        : 1,
    maxAttempts: MAX_SAVED_ATTEMPTS,
    stableLevel:
      typeof parsed.stableLevel === 'number' && Number.isFinite(parsed.stableLevel)
        ? clamp(Math.floor(parsed.stableLevel), 1, MAX_STABLE_LEVEL)
        : 1,
    raceHistory: Array.isArray(parsed.raceHistory) ? parsed.raceHistory.slice(0, 30) : [],
    marketSeedMonth: typeof parsed.marketSeedMonth === 'number' ? parsed.marketSeedMonth : 0,
    marketOffers: Array.isArray(parsed.marketOffers)
      ? parsed.marketOffers.filter(isValidMarketOffer).map((o) => ({ ...o, horse: sanitizeHorse(o.horse) }))
      : [],
    studMarketSeedMonth: typeof parsed.studMarketSeedMonth === 'number' ? parsed.studMarketSeedMonth : 0,
    studOffers: Array.isArray(parsed.studOffers)
      ? parsed.studOffers.filter(isValidExternalStudOffer).map((o) => ({ ...o, stallion: sanitizeHorse(o.stallion) }))
      : [],
    syncedVehicles: Array.isArray(parsed.syncedVehicles) ? parsed.syncedVehicles.filter((x): x is string => typeof x === 'string') : [],
    records: {
      totalRaces: parsed.records?.totalRaces ?? 0,
      totalWins: parsed.records?.totalWins ?? 0,
      bestScore: parsed.records?.bestScore ?? 0,
      totalEarnings: parsed.records?.totalEarnings ?? 0,
    },
  };
};

export const saveStableState = (state: StableState): void => {
  saveStored(HORSE_STABLE_KEY, state);
};

/** 获取当前语言下的随机马名池 */
export const localizedHorseNames = (): string[] => {
  const list = i18n.t('horseracing:horseNames', { returnObjects: true }) as unknown;
  if (Array.isArray(list) && list.length >= 6) {
    return list.filter((x): x is string => typeof x === 'string');
  }
  return FALLBACK_HORSE_NAMES;
};

const pickOne = <T,>(items: readonly T[], rng: () => number): T => items[Math.floor(rng() * items.length) % items.length];

const rollBetween = (min: number, max: number, rng: () => number): number =>
  Math.round(min + rng() * (max - min));

/** 生成一匹指定品种的新马 */
export const generateHorse = (params: {
  id: string;
  breed: HorseBreedId;
  year: number;
  month: number;
  name?: string;
  gender?: HorseGender;
  ageMonths?: number;
  sourceVehicle?: 'riding_horse' | 'thoroughbred';
  rng?: () => number;
}): Horse => {
  const rng = params.rng ?? Math.random;
  const def = breedById(params.breed);
  const names = localizedHorseNames();
  const gender: HorseGender = params.gender ?? (rng() < 0.5 ? 'stallion' : 'mare');
  const coatId = pickOne(def.preferredCoatIds, rng);
  const coat = coatById(coatId);
  const style: RunningStyle = rng() < 0.72 ? pickOne(def.preferredStyles, rng) : pickOne(ALL_STYLES, rng);
  const potential = rollBetween(def.potentialMin, def.potentialMax, rng);
  const rollStat = (bias = 0) => clamp(rollBetween(def.minStat, def.maxStat, rng) + bias, 15, potential);
  const stats: HorseStats = {
    speed: rollStat(def.statBias.speed ?? 0),
    stamina: rollStat(def.statBias.stamina ?? 0),
    acceleration: rollStat(def.statBias.acceleration ?? 0),
    handling: rollStat(def.statBias.handling ?? 0),
  };

  const traits: HorseTraitId[] = [];
  const traitCount = def.tier >= 3 ? (rng() < 0.7 ? 2 : 1) : rng() < 0.6 ? 1 : 0;
  if (traitCount > 0 && def.signatureTraits.length > 0 && rng() < 0.75) {
    traits.push(pickOne(def.signatureTraits, rng));
  }
  const traitPool = ALL_TRAITS.filter((tr) => !traits.includes(tr));
  while (traits.length < traitCount && traitPool.length > 0) {
    const idx = Math.floor(rng() * traitPool.length);
    traits.push(traitPool.splice(idx, 1)[0]);
  }
  if (def.id === 'imperial_stud' && !traits.includes('noble_blood')) {
    traits[0] = 'noble_blood';
  }

  const defaultAgeMin = Math.max(def.minRaceAgeMonths, def.peakAgeStartMonths - 12);
  const defaultAgeMax = Math.min(def.peakAgeEndMonths, def.peakAgeStartMonths + 24);
  const ageMonths = params.ageMonths ?? rollBetween(defaultAgeMin, defaultAgeMax, rng);
  const maxAgeMonths = rollBetween(def.lifespanYearsMin * 12, def.lifespanYearsMax * 12, rng);
  const qualityScale = (stats.speed + stats.stamina + stats.acceleration + stats.handling) / (4 * ((def.minStat + def.maxStat) / 2));
  const price = Math.round((def.basePrice * clamp(qualityScale, 0.82, 1.28)) / 100) * 100;

  return {
    id: params.id,
    name: params.name ?? pickOne(names, rng),
    breed: def.id,
    gender,
    coat,
    birthYear: params.year - Math.floor(ageMonths / 12),
    birthMonth: params.month,
    ageMonths,
    maxAgeMonths,
    stats,
    potential,
    condition: rollBetween(76, 94, rng),
    affection: params.sourceVehicle ? 55 : rollBetween(32, 48, rng),
    style,
    traits,
    generation: 1,
    price,
    upkeep: def.monthlyUpkeep,
    races: 0,
    wins: 0,
    podiums: 0,
    bestScore: 0,
    experience: 0,
    retired: false,
    deceased: false,
    inheritedCount: 0,
    sourceVehicle: params.sourceVehicle,
  };
};

/** 马厩当前最大可容纳在世马匹数量（拥有马场产业额外 +2 栏位） */
export const stableCapacity = (state: StableState, hasRanch: boolean): number =>
  BASE_STABLE_CAPACITY + (state.stableLevel - 1) * 2 + (hasRanch ? RANCH_BONUS_CAPACITY : 0);

export const livingHorsesOf = (state: StableState): Horse[] => state.horses.filter((h) => !h.deceased);

export const raceableHorsesOf = (state: StableState): Horse[] =>
  state.horses.filter(
    (h) => !h.deceased && !h.retired && !h.injury && h.ageMonths >= breedById(h.breed).minRaceAgeMonths,
  );

/** 计算单匹马的转售估值，同时用于家族资产净值统计 */
export const horseResaleValue = (horse: Horse): number => {
  if (horse.deceased) {
    return 0;
  }
  const avg = (horse.stats.speed + horse.stats.stamina + horse.stats.acceleration + horse.stats.handling) / 4;
  const ageRatio = clamp(1 - horse.ageMonths / Math.max(1, horse.maxAgeMonths), 0.15, 1);
  const winFactor = 1 + Math.min(0.6, horse.wins * 0.08);
  const retireFactor = horse.retired ? 0.55 : 1;
  return Math.max(500, Math.round(horse.price * (0.45 + (avg / 100) * 0.35) * ageRatio * winFactor * retireFactor));
};

/** 家族马厩中全部在世马匹的总估值（计入家族排行财力） */
export const stableValue = (state: StableState): number =>
  livingHorsesOf(state).reduce((sum, h) => sum + horseResaleValue(h), 0);

/** 透明拆解马匹综合战力评分，避免黑盒总分 */
export const horseQualityBreakdown = (horse: Horse): {
  overall: number;
  baseQuality: number;
  conditionScore: number;
  affectionScore: number;
} => {
  const baseQuality = Math.round(
    horse.stats.speed * 0.32 +
      horse.stats.stamina * 0.28 +
      horse.stats.acceleration * 0.22 +
      horse.stats.handling * 0.18,
  );
  const conditionScore = Math.round(horse.condition);
  const affectionScore = Math.round(horse.affection);
  const overall = Math.round(baseQuality * 0.72 + conditionScore * 0.16 + affectionScore * 0.12);
  return { overall, baseQuality, conditionScore, affectionScore };
};

/** 把车马市场里已购买的骑乘马与名驹同步为马厩中的独立马匹（每种仅自动导入一次） */
export const syncVehiclesToStable = (
  state: StableState,
  vehicles: VehicleId[],
  year: number,
  month: number,
): StableState => {
  let next = state;
  const pairs: Array<{ vehicleId: 'riding_horse' | 'thoroughbred'; breed: HorseBreedId }> = [
    { vehicleId: 'riding_horse', breed: 'karabair' },
    { vehicleId: 'thoroughbred', breed: 'akhal_teke' },
  ];

  for (const { vehicleId, breed } of pairs) {
    if (vehicles.includes(vehicleId) && !next.syncedVehicles.includes(vehicleId)) {
      const rng = seededRng(`sync_vehicle_${vehicleId}_${year}_${month}`);
      const horse = generateHorse({
        id: `horse_veh_${vehicleId}_${year}_${month}`,
        breed,
        year,
        month,
        ageMonths: Math.max(48, breedById(breed).minRaceAgeMonths),
        sourceVehicle: vehicleId,
        rng,
      });
      next = {
        ...next,
        horses: [...next.horses, horse],
        selectedHorseId: next.selectedHorseId ?? horse.id,
        syncedVehicles: [...next.syncedVehicles, vehicleId],
      };
    }
  }
  return next;
};

/** 按当前年月刷新本月马市挂牌马匹（同月内固定） */
export const ensureMonthlyMarket = (state: StableState, year: number, month: number): StableState => {
  const m = monthOrdinal(year, month);
  if (state.marketSeedMonth === m && state.marketOffers.length > 0) {
    return state;
  }
  const rng = seededRng(`horse_market_${year}_${month}`);
  const midTierPool: HorseBreedId[] = ['kazakh', 'karabair'];
  const imperialPool: HorseBreedId[] = ['don', 'orlov_trotter', 'budyonny'];
  const pickImperialA = imperialPool[Math.floor(rng() * imperialPool.length)];
  const restImperial = imperialPool.filter((b) => b !== pickImperialA);
  const pickImperialB = restImperial[Math.floor(rng() * restImperial.length)];
  const tiers: HorseBreedId[] = [
    'mongolian',
    midTierPool[Math.floor(rng() * midTierPool.length)],
    pickImperialA,
    pickImperialB,
    rng() < 0.35 ? 'imperial_stud' : 'akhal_teke',
  ];
  const names = [...localizedHorseNames()];
  const offers: MarketHorseOffer[] = tiers.map((breed, idx) => {
    const pickedName = names.length > 0 ? names.splice(Math.floor(rng() * names.length), 1)[0] : undefined;
    const horse = generateHorse({
      id: `horse_${year}_${month}_${idx}`,
      breed,
      year,
      month,
      name: pickedName,
      rng,
    });
    return {
      offerId: `offer_${year}_${month}_${idx}`,
      horse,
      price: horse.price,
    };
  });
  return {
    ...state,
    marketSeedMonth: m,
    marketOffers: offers,
  };
};

/** 马厩操作统一返回结构，承载状态变更、资金变动与多语言提示键 */
export interface StableActionOutcome {
  ok: boolean;
  errorKey?: string;
  errorParams?: Record<string, string | number>;
  state: StableState;
  coinsDelta: number;
  noteKey?: string;
  noteParams?: Record<string, string | number>;
  createdHorse?: Horse;
}

/** 购买马市挂牌马匹 */
export const buyMarketHorse = (
  state: StableState,
  offerId: string,
  coins: number,
  hasRanch: boolean,
): StableActionOutcome => {
  const offer = state.marketOffers.find((o) => o.offerId === offerId);
  if (!offer) {
    return { ok: false, errorKey: 'errors.offerGone', state, coinsDelta: 0 };
  }
  const cap = stableCapacity(state, hasRanch);
  if (livingHorsesOf(state).length >= cap) {
    return { ok: false, errorKey: 'errors.stableFull', errorParams: { cap }, state, coinsDelta: 0 };
  }
  if (coins < offer.price) {
    return { ok: false, errorKey: 'errors.noMoney', errorParams: { cost: offer.price.toLocaleString() }, state, coinsDelta: 0 };
  }
  const bought: Horse = { ...offer.horse, id: `${offer.horse.id}_${Date.now()}` };
  return {
    ok: true,
    coinsDelta: -offer.price,
    createdHorse: bought,
    noteKey: 'toast.boughtHorse',
    noteParams: { name: bought.name },
    state: {
      ...state,
      horses: [...state.horses, bought],
      selectedHorseId: state.selectedHorseId ?? bought.id,
      marketOffers: state.marketOffers.filter((o) => o.offerId !== offerId),
    },
  };
};

/** 扩建马厩 */
export const expandStable = (state: StableState, coins: number): StableActionOutcome => {
  if (state.stableLevel >= MAX_STABLE_LEVEL) {
    return { ok: false, errorKey: 'errors.stableMax', state, coinsDelta: 0 };
  }
  const cost = STABLE_EXPAND_COSTS[state.stableLevel] ?? 35_000;
  if (coins < cost) {
    return { ok: false, errorKey: 'errors.noMoney', errorParams: { cost: cost.toLocaleString() }, state, coinsDelta: 0 };
  }
  return {
    ok: true,
    coinsDelta: -cost,
    noteKey: 'toast.stableExpanded',
    noteParams: { level: state.stableLevel + 1 },
    state: { ...state, stableLevel: state.stableLevel + 1 },
  };
};

/** 出售在世马匹 */
export const sellHorse = (state: StableState, horseId: string): StableActionOutcome => {
  const horse = state.horses.find((h) => h.id === horseId && !h.deceased);
  if (!horse) {
    return { ok: false, errorKey: 'errors.horseNotFound', state, coinsDelta: 0 };
  }
  const value = horseResaleValue(horse);
  const remaining = state.horses.filter((h) => h.id !== horseId);
  const nextSelected =
    state.selectedHorseId === horseId
      ? remaining.find((h) => !h.deceased && !h.retired)?.id ?? remaining.find((h) => !h.deceased)?.id ?? null
      : state.selectedHorseId;
  return {
    ok: true,
    coinsDelta: value,
    noteKey: 'toast.soldHorse',
    noteParams: { name: horse.name, amount: value.toLocaleString() },
    state: { ...state, horses: remaining, selectedHorseId: nextSelected },
  };
};

/** 让马匹退役（保留繁育与观摩资格，维护费减半） */
export const retireHorse = (state: StableState, horseId: string): StableActionOutcome => {
  const horse = state.horses.find((h) => h.id === horseId && !h.deceased);
  if (!horse) {
    return { ok: false, errorKey: 'errors.horseNotFound', state, coinsDelta: 0 };
  }
  if (horse.retired) {
    return { ok: false, errorKey: 'errors.alreadyRetired', state, coinsDelta: 0 };
  }
  const horses = state.horses.map((h) => (h.id === horseId ? { ...h, retired: true } : h));
  const nextSelected =
    state.selectedHorseId === horseId
      ? horses.find((h) => !h.deceased && !h.retired)?.id ?? null
      : state.selectedHorseId;
  return {
    ok: true,
    coinsDelta: 0,
    noteKey: 'toast.retiredHorse',
    noteParams: { name: horse.name },
    state: { ...state, horses, selectedHorseId: nextSelected },
  };
};

/** 重命名马匹 */
export const renameHorse = (state: StableState, horseId: string, rawName: string): StableActionOutcome => {
  const trimmed = rawName.trim().slice(0, 12);
  if (!trimmed) {
    return { ok: false, errorKey: 'errors.emptyName', state, coinsDelta: 0 };
  }
  const horses = state.horses.map((h) => (h.id === horseId ? { ...h, name: trimmed } : h));
  return { ok: true, coinsDelta: 0, state: { ...state, horses }, noteKey: 'toast.renamed', noteParams: { name: trimmed } };
};

/** 月度训练或休养（每匹马每月一次） */
export const trainHorse = (
  state: StableState,
  horseId: string,
  action: TrainingAction,
  coins: number,
  year: number,
  month: number,
  rng: () => number = Math.random,
): StableActionOutcome => {
  const horse = state.horses.find((h) => h.id === horseId && !h.deceased);
  if (!horse) {
    return { ok: false, errorKey: 'errors.horseNotFound', state, coinsDelta: 0 };
  }
  const curMonth = monthOrdinal(year, month);
  if (horse.lastTrainedMonth === curMonth) {
    return { ok: false, errorKey: 'errors.trainedThisMonth', state, coinsDelta: 0 };
  }
  if (horse.injury === 'fracture') {
    return { ok: false, errorKey: 'errors.fracturedBlocked', state, coinsDelta: 0 };
  }
  if (horse.injury === 'strain' && action !== 'rest') {
    return { ok: false, errorKey: 'errors.strainedMustRest', state, coinsDelta: 0 };
  }
  if (horse.retired && action !== 'rest') {
    return { ok: false, errorKey: 'errors.retiredCannotTrain', state, coinsDelta: 0 };
  }
  const cost = TRAINING_COST[action];
  if (coins < cost) {
    return { ok: false, errorKey: 'errors.noMoney', errorParams: { cost: cost.toLocaleString() }, state, coinsDelta: 0 };
  }

  let updated: Horse;
  let noteKey = 'toast.trained';
  let noteParams: Record<string, string | number> = { name: horse.name };

  if (action === 'rest') {
    updated = {
      ...horse,
      condition: clamp(horse.condition + 24, 0, 100),
      affection: clamp(horse.affection + 3, 0, 100),
      lastTrainedMonth: curMonth,
    };
    noteKey = 'toast.rested';
  } else {
    const currentVal = horse.stats[action];
    if (currentVal >= horse.potential) {
      return { ok: false, errorKey: 'errors.statAtPotential', state, coinsDelta: 0 };
    }
    const tiredPenalty = horse.condition < 35 && rng() < 0.28;
    const gain = tiredPenalty ? 0 : currentVal < horse.potential - 12 ? rollBetween(2, 4, rng) : rollBetween(1, 2, rng);
    const nextVal = clamp(currentVal + gain, 1, horse.potential);
    updated = {
      ...horse,
      stats: { ...horse.stats, [action]: nextVal },
      condition: clamp(horse.condition - (tiredPenalty ? 20 : 12), 5, 100),
      affection: clamp(horse.affection + (tiredPenalty ? -2 : 2), 0, 100),
      lastTrainedMonth: curMonth,
    };
    noteKey = tiredPenalty ? 'toast.trainStrain' : 'toast.trainedStat';
    noteParams = { name: horse.name, gain: nextVal - currentVal };
  }

  return {
    ok: true,
    coinsDelta: -cost,
    noteKey,
    noteParams,
    state: {
      ...state,
      horses: state.horses.map((h) => (h.id === horseId ? updated : h)),
    },
  };
};

/** 日常照料互动（喂食、刷毛、遛马，每匹马每月一次，提升好感度与状态） */
export const careHorse = (
  state: StableState,
  horseId: string,
  action: CareAction,
  coins: number,
  year: number,
  month: number,
): StableActionOutcome => {
  const horse = state.horses.find((h) => h.id === horseId && !h.deceased);
  if (!horse) {
    return { ok: false, errorKey: 'errors.horseNotFound', state, coinsDelta: 0 };
  }
  const curMonth = monthOrdinal(year, month);
  if (horse.lastCaredMonth === curMonth) {
    return { ok: false, errorKey: 'errors.caredThisMonth', state, coinsDelta: 0 };
  }
  const cost = CARE_COST[action];
  if (coins < cost) {
    return { ok: false, errorKey: 'errors.noMoney', errorParams: { cost: cost.toLocaleString() }, state, coinsDelta: 0 };
  }
  const baseAff = action === 'feed' ? 6 : action === 'groom' ? 10 : 14;
  const affGain = horse.traits.includes('gentle') ? Math.round(baseAff * 1.35) : baseAff;
  const condGain = action === 'feed' ? 5 : action === 'groom' ? 6 : 8;
  const updated: Horse = {
    ...horse,
    affection: clamp(horse.affection + affGain, 0, 100),
    condition: clamp(horse.condition + condGain, 0, 100),
    lastCaredMonth: curMonth,
  };
  return {
    ok: true,
    coinsDelta: -cost,
    noteKey: 'toast.cared',
    noteParams: { name: horse.name, affection: affGain, condition: condGain },
    state: {
      ...state,
      horses: state.horses.map((h) => (h.id === horseId ? updated : h)),
    },
  };
};

/** 计算骨折兽医救治费用：最低 200,000，或按马匹身价 30% 取高 */
export const fractureTreatmentCost = (horse: Pick<Horse, 'price'>): number =>
  Math.max(FRACTURE_MIN_TREATMENT_COST, Math.round(horse.price * 0.3));

/** 为骨折马匹请兽医救治：15% 概率痊愈转退役休养，85% 概率救治失败转为安乐死 */
export const treatHorseFracture = (
  state: StableState,
  horseId: string,
  coins: number,
  rng: () => number = Math.random,
): StableActionOutcome & { cured?: boolean; horseName?: string } => {
  const horse = state.horses.find((h) => h.id === horseId && !h.deceased);
  if (!horse) {
    return { ok: false, errorKey: 'errors.horseNotFound', state, coinsDelta: 0 };
  }
  if (horse.injury !== 'fracture') {
    return { ok: false, errorKey: 'errors.notFractured', state, coinsDelta: 0 };
  }
  const cost = fractureTreatmentCost(horse);
  if (coins < cost) {
    return { ok: false, errorKey: 'errors.noMoney', errorParams: { cost: cost.toLocaleString() }, state, coinsDelta: 0 };
  }

  const cured = rng() < FRACTURE_CURE_CHANCE;
  const horses = state.horses.map((h) => {
    if (h.id !== horseId) {
      return h;
    }
    if (cured) {
      return {
        ...h,
        injury: null,
        injuryMonthsLeft: 0,
        retired: true,
        condition: 30,
      };
    }
    return {
      ...h,
      injury: null,
      injuryMonthsLeft: 0,
      retired: true,
      deceased: true,
      condition: 0,
    };
  });

  const nextSelected =
    state.selectedHorseId === horseId
      ? horses.find((h) => !h.deceased && !h.retired && !h.injury)?.id ?? null
      : state.selectedHorseId;

  return {
    ok: true,
    cured,
    horseName: horse.name,
    coinsDelta: -cost,
    noteKey: cured ? 'toast.fractureCured' : 'toast.fractureFailed',
    noteParams: { name: horse.name },
    state: { ...state, horses, selectedHorseId: nextSelected },
  };
};

/** 对骨折爱马直接执行安乐死，标记已故并保留在纪念堂 */
export const euthanizeHorse = (
  state: StableState,
  horseId: string,
): StableActionOutcome & { horseName?: string } => {
  const horse = state.horses.find((h) => h.id === horseId && !h.deceased);
  if (!horse) {
    return { ok: false, errorKey: 'errors.horseNotFound', state, coinsDelta: 0 };
  }
  if (horse.injury !== 'fracture') {
    return { ok: false, errorKey: 'errors.notFractured', state, coinsDelta: 0 };
  }
  const horses = state.horses.map((h) =>
    h.id === horseId
      ? {
          ...h,
          injury: null,
          injuryMonthsLeft: 0,
          retired: true,
          deceased: true,
          condition: 0,
        }
      : h,
  );
  const nextSelected =
    state.selectedHorseId === horseId
      ? horses.find((h) => !h.deceased && !h.retired && !h.injury)?.id ?? null
      : state.selectedHorseId;

  return {
    ok: true,
    horseName: horse.name,
    coinsDelta: 0,
    noteKey: 'toast.euthanized',
    noteParams: { name: horse.name },
    state: { ...state, horses, selectedHorseId: nextSelected },
  };
};

/** 估算自家公马对外出售一次配种权的合理价格 */
export const studFeeFor = (horse: Horse): number => {
  const winFactor = Math.min(0.18, horse.wins * 0.015);
  const nobleBonus = horse.traits.includes('noble_blood') ? 0.03 : 0;
  const qualityFactor = 0.72 + horseQualityBreakdown(horse).overall / 150;
  const raw = Math.round((horse.price * (0.06 + winFactor + nobleBonus) * qualityFactor) / 50) * 50;
  return clamp(raw, 800, MAX_STUD_FEE);
};

/** 校验公马是否可对外出售一次配种权，可行返回 null */
export const sellStudBlocked = (
  horse: Horse,
  year: number,
  month: number,
): { key: string; params?: Record<string, string | number> } | null => {
  if (horse.deceased) {
    return { key: 'errors.horseNotFound' };
  }
  if (horse.gender !== 'stallion') {
    return { key: 'errors.studOnlyStallion' };
  }
  if (horse.injury === 'fracture') {
    return { key: 'errors.fracturedBlocked' };
  }
  if (horse.ageMonths < MIN_BREED_AGE_MONTHS) {
    return { key: 'errors.studMinAge' };
  }
  if (horse.condition < MIN_STUD_SALE_CONDITION) {
    return { key: 'errors.studLowCondition', params: { min: MIN_STUD_SALE_CONDITION } };
  }
  const soldThisYear = horse.studSalesYear === year ? (horse.studSalesCount ?? 0) : 0;
  if (soldThisYear >= MAX_STUD_SALES_PER_YEAR) {
    return { key: 'errors.studYearlyLimit', params: { max: MAX_STUD_SALES_PER_YEAR } };
  }
  const curMonth = monthOrdinal(year, month);
  if (horse.lastStudSaleMonth !== undefined && curMonth - horse.lastStudSaleMonth < STUD_SALE_COOLDOWN_MONTHS) {
    return { key: 'errors.studCooldown', params: { months: STUD_SALE_COOLDOWN_MONTHS } };
  }
  return null;
};

/** 对外出售自家公马一次配种权（退役公马同样可售），消耗状态并获得配种费收益 */
export const sellStallionStud = (
  state: StableState,
  horseId: string,
  year: number,
  month: number,
): StableActionOutcome & { horseName?: string; fee?: number } => {
  const horse = state.horses.find((h) => h.id === horseId && !h.deceased);
  if (!horse) {
    return { ok: false, errorKey: 'errors.horseNotFound', state, coinsDelta: 0 };
  }
  const blocked = sellStudBlocked(horse, year, month);
  if (blocked) {
    return { ok: false, errorKey: blocked.key, errorParams: blocked.params, state, coinsDelta: 0 };
  }
  const fee = studFeeFor(horse);
  const soldThisYear = horse.studSalesYear === year ? (horse.studSalesCount ?? 0) : 0;
  const curMonth = monthOrdinal(year, month);

  const horses = state.horses.map((h) =>
    h.id === horseId
      ? {
          ...h,
          condition: clamp(h.condition - 8, 10, 100),
          studSalesYear: year,
          studSalesCount: soldThisYear + 1,
          lastStudSaleMonth: curMonth,
        }
      : h,
  );

  return {
    ok: true,
    horseName: horse.name,
    fee,
    coinsDelta: fee,
    noteKey: 'toast.studSold',
    noteParams: { name: horse.name, amount: fee.toLocaleString() },
    state: {
      ...state,
      horses,
      records: {
        ...state.records,
        totalEarnings: state.records.totalEarnings + fee,
      },
    },
  };
};

const EXTERNAL_STUD_RANCHES: Array<{ ranchKey: string; breeds: HorseBreedId[]; feeRate: number }> = [
  { ranchKey: 'steppe_ranch', breeds: ['kazakh', 'karabair'], feeRate: 0.16 },
  { ranchKey: 'don_cossack_stud', breeds: ['don', 'budyonny'], feeRate: 0.19 },
  { ranchKey: 'orlov_estate', breeds: ['orlov_trotter', 'budyonny'], feeRate: 0.21 },
  { ranchKey: 'imperial_stud_farm', breeds: ['akhal_teke', 'imperial_stud'], feeRate: 0.24 },
];

/** 刷新本月外场知名马场的公马配种挂牌（同月固定种子） */
export const ensureMonthlyStudMarket = (state: StableState, year: number, month: number): StableState => {
  const m = monthOrdinal(year, month);
  if (state.studMarketSeedMonth === m && state.studOffers.length > 0) {
    return state;
  }
  const rng = seededRng(`external_stud_${year}_${month}`);
  const names = [...localizedHorseNames()];
  const studOffers: ExternalStudOffer[] = EXTERNAL_STUD_RANCHES.map((slot, idx) => {
    const breed = pickOne(slot.breeds, rng);
    const pickedName = names.length > 0 ? names.splice(Math.floor(rng() * names.length), 1)[0] : undefined;
    const stallion = generateHorse({
      id: `ext_stud_${year}_${month}_${idx}`,
      breed,
      gender: 'stallion',
      year,
      month,
      name: pickedName,
      ageMonths: Math.max(MIN_BREED_AGE_MONTHS + 12, breedById(breed).peakAgeStartMonths),
      rng,
    });
    const fee = Math.max(1_800, Math.round((stallion.price * slot.feeRate) / 100) * 100);
    return {
      offerId: `stud_offer_${year}_${month}_${idx}`,
      ranchKey: slot.ranchKey,
      stallion: { ...stallion, affection: 75 },
      fee,
    };
  });
  return {
    ...state,
    studMarketSeedMonth: m,
    studOffers,
  };
};

/** 校验两匹马是否可繁育后代，可行返回 null，否则返回错误键 */
export const breedBlocked = (
  state: StableState,
  sireId: string,
  damId: string,
  coins: number,
  year: number,
  month: number,
  hasRanch: boolean,
): { key: string; params?: Record<string, string | number> } | null => {
  const sire = state.horses.find((h) => h.id === sireId && !h.deceased);
  const dam = state.horses.find((h) => h.id === damId && !h.deceased);
  if (!sire || !dam || sire.id === dam.id) {
    return { key: 'errors.breedNeedPair' };
  }
  if (sire.gender !== 'stallion' || dam.gender !== 'mare') {
    return { key: 'errors.breedGender' };
  }
  if (sire.injury === 'fracture' || dam.injury === 'fracture') {
    return { key: 'errors.fracturedBlocked' };
  }
  if (sire.ageMonths < MIN_BREED_AGE_MONTHS || dam.ageMonths < MIN_BREED_AGE_MONTHS) {
    return { key: 'errors.breedAge' };
  }
  if (sire.affection < MIN_BREED_AFFECTION || dam.affection < MIN_BREED_AFFECTION) {
    return { key: 'errors.breedAffection', params: { min: MIN_BREED_AFFECTION } };
  }
  const curMonth = monthOrdinal(year, month);
  if (
    (sire.lastBredMonth !== undefined && curMonth - sire.lastBredMonth < BREED_COOLDOWN_MONTHS) ||
    (dam.lastBredMonth !== undefined && curMonth - dam.lastBredMonth < BREED_COOLDOWN_MONTHS)
  ) {
    return { key: 'errors.breedCooldown', params: { months: BREED_COOLDOWN_MONTHS } };
  }
  const cap = stableCapacity(state, hasRanch);
  if (livingHorsesOf(state).length >= cap) {
    return { key: 'errors.stableFull', params: { cap } };
  }
  const fee = hasRanch ? RANCH_BREED_FEE : BREED_FEE;
  if (coins < fee) {
    return { key: 'errors.noMoney', params: { cost: fee.toLocaleString() } };
  }
  return null;
};

/** 预测繁育后代的潜力区间，供界面预览与实际繁育逻辑共用 */
export const estimateBreedingPotentialRange = (
  sire: Horse,
  dam: Horse,
  hasRanch: boolean,
): { min: number; max: number } => {
  const baseAvg = Math.round((sire.potential + dam.potential) / 2);
  const ranchBonus = hasRanch ? 3 : 0;
  const nobleBonus = sire.traits.includes('noble_blood') || dam.traits.includes('noble_blood') ? 3 : 0;
  return {
    min: clamp(baseAvg + 1 + ranchBonus + nobleBonus, 60, 100),
    max: clamp(baseAvg + 5 + ranchBonus + nobleBonus, 60, 100),
  };
};

/** 繁育新一代马驹，继承父母属性、潜力、特质与毛色 */
export const breedHorses = (
  state: StableState,
  sireId: string,
  damId: string,
  foalNameRaw: string,
  coins: number,
  year: number,
  month: number,
  hasRanch: boolean,
  rng: () => number = Math.random,
): StableActionOutcome => {
  const blocked = breedBlocked(state, sireId, damId, coins, year, month, hasRanch);
  if (blocked) {
    return { ok: false, errorKey: blocked.key, errorParams: blocked.params, state, coinsDelta: 0 };
  }
  const sire = state.horses.find((h) => h.id === sireId)!;
  const dam = state.horses.find((h) => h.id === damId)!;
  const fee = hasRanch ? RANCH_BREED_FEE : BREED_FEE;
  const curMonth = monthOrdinal(year, month);

  const sireBreed = breedById(sire.breed);
  const damBreed = breedById(dam.breed);
  const higherBreed = sireBreed.tier >= damBreed.tier ? sireBreed : damBreed;

  const affectionBonus = Math.round(((sire.affection + dam.affection) / 200) * 5);
  const potRange = estimateBreedingPotentialRange(sire, dam, hasRanch);
  const potential = rollBetween(potRange.min, potRange.max, rng);

  const inheritStat = (a: number, b: number) =>
    clamp(Math.round((a + b) / 2) + rollBetween(-3, 5, rng) + affectionBonus, 24, potential);

  const stats: HorseStats = {
    speed: inheritStat(sire.stats.speed, dam.stats.speed),
    stamina: inheritStat(sire.stats.stamina, dam.stats.stamina),
    acceleration: inheritStat(sire.stats.acceleration, dam.stats.acceleration),
    handling: inheritStat(sire.stats.handling, dam.stats.handling),
  };

  const parentTraits = Array.from(new Set([...sire.traits, ...dam.traits]));
  const traits: HorseTraitId[] = [];
  for (const tr of parentTraits) {
    if (traits.length < 2 && rng() < 0.6) {
      traits.push(tr);
    }
  }
  if (traits.length === 0) {
    traits.push(pickOne(ALL_TRAITS, rng));
  }

  const coat = rng() < 0.45 ? sire.coat : rng() < 0.9 ? dam.coat : pickOne(COAT_PALETTES, rng);
  const style = rng() < 0.5 ? sire.style : dam.style;
  const gender: HorseGender = rng() < 0.5 ? 'stallion' : 'mare';
  const generation = Math.max(sire.generation, dam.generation) + 1;
  const fallbackName = pickOne(localizedHorseNames(), rng);
  const name = foalNameRaw.trim().slice(0, 12) || fallbackName;
  const maxAgeMonths = Math.round((sire.maxAgeMonths + dam.maxAgeMonths) / 2) + rollBetween(-6, 12, rng);

  const foalStartAge = higherBreed.minRaceAgeMonths;
  const foal: Horse = {
    id: `horse_foal_${year}_${month}_${Math.floor(rng() * 1e6)}`,
    name,
    breed: higherBreed.id,
    gender,
    coat,
    birthYear: year - Math.floor(foalStartAge / 12),
    birthMonth: month,
    ageMonths: foalStartAge,
    maxAgeMonths: clamp(maxAgeMonths, 192, 300),
    stats,
    potential,
    condition: 88,
    affection: clamp(45 + Math.round((sire.affection + dam.affection) / 8), 45, 78),
    style,
    traits,
    generation,
    sireName: sire.name,
    damName: dam.name,
    price: Math.round((higherBreed.basePrice * (0.9 + potential / 250)) / 100) * 100,
    upkeep: higherBreed.monthlyUpkeep,
    races: 0,
    wins: 0,
    podiums: 0,
    bestScore: 0,
    experience: 0,
    retired: false,
    deceased: false,
    inheritedCount: 0,
  };

  const horses = state.horses
    .map((h) => {
      if (h.id === sire.id || h.id === dam.id) {
        return {
          ...h,
          lastBredMonth: curMonth,
          condition: clamp(h.condition - 10, 10, 100),
        };
      }
      return h;
    })
    .concat(foal);

  return {
    ok: true,
    coinsDelta: -fee,
    createdHorse: foal,
    noteKey: 'toast.foalBorn',
    noteParams: { name: foal.name, gen: foal.generation },
    state: { ...state, horses },
  };
};

/** 校验使用外场马场公马为自家母马配种是否可行 */
export const breedWithExternalStudBlocked = (
  state: StableState,
  offerId: string,
  damId: string,
  coins: number,
  year: number,
  month: number,
  hasRanch: boolean,
): { key: string; params?: Record<string, string | number> } | null => {
  const offer = state.studOffers.find((o) => o.offerId === offerId);
  const dam = state.horses.find((h) => h.id === damId && !h.deceased);
  if (!offer || !dam) {
    return { key: 'errors.breedNeedExternalPair' };
  }
  if (dam.gender !== 'mare') {
    return { key: 'errors.breedGender' };
  }
  if (dam.injury === 'fracture') {
    return { key: 'errors.fracturedBlocked' };
  }
  if (dam.ageMonths < MIN_BREED_AGE_MONTHS) {
    return { key: 'errors.breedAge' };
  }
  if (dam.affection < MIN_BREED_AFFECTION) {
    return { key: 'errors.breedAffection', params: { min: MIN_BREED_AFFECTION } };
  }
  const curMonth = monthOrdinal(year, month);
  if (dam.lastBredMonth !== undefined && curMonth - dam.lastBredMonth < BREED_COOLDOWN_MONTHS) {
    return { key: 'errors.breedCooldown', params: { months: BREED_COOLDOWN_MONTHS } };
  }
  const cap = stableCapacity(state, hasRanch);
  if (livingHorsesOf(state).length >= cap) {
    return { key: 'errors.stableFull', params: { cap } };
  }
  if (coins < offer.fee) {
    return { key: 'errors.noMoney', params: { cost: offer.fee.toLocaleString() } };
  }
  return null;
};

/** 购买外场知名马场公马配种权并与自家母马繁育后代 */
export const breedWithExternalStud = (
  state: StableState,
  offerId: string,
  damId: string,
  foalNameRaw: string,
  ranchDisplayName: string,
  coins: number,
  year: number,
  month: number,
  hasRanch: boolean,
  rng: () => number = Math.random,
): StableActionOutcome => {
  const blocked = breedWithExternalStudBlocked(state, offerId, damId, coins, year, month, hasRanch);
  if (blocked) {
    return { ok: false, errorKey: blocked.key, errorParams: blocked.params, state, coinsDelta: 0 };
  }
  const offer = state.studOffers.find((o) => o.offerId === offerId)!;
  const sire = offer.stallion;
  const dam = state.horses.find((h) => h.id === damId)!;
  const curMonth = monthOrdinal(year, month);

  const sireBreed = breedById(sire.breed);
  const damBreed = breedById(dam.breed);
  const higherBreed = sireBreed.tier >= damBreed.tier ? sireBreed : damBreed;

  const affectionBonus = Math.round(((sire.affection + dam.affection) / 200) * 5);
  const potRange = estimateBreedingPotentialRange(sire, dam, hasRanch);
  const potential = rollBetween(potRange.min, potRange.max, rng);

  const inheritStat = (a: number, b: number) =>
    clamp(Math.round((a + b) / 2) + rollBetween(-3, 5, rng) + affectionBonus, 24, potential);

  const stats: HorseStats = {
    speed: inheritStat(sire.stats.speed, dam.stats.speed),
    stamina: inheritStat(sire.stats.stamina, dam.stats.stamina),
    acceleration: inheritStat(sire.stats.acceleration, dam.stats.acceleration),
    handling: inheritStat(sire.stats.handling, dam.stats.handling),
  };

  const parentTraits = Array.from(new Set([...sire.traits, ...dam.traits]));
  const traits: HorseTraitId[] = [];
  for (const tr of parentTraits) {
    if (traits.length < 2 && rng() < 0.6) {
      traits.push(tr);
    }
  }
  if (traits.length === 0) {
    traits.push(pickOne(ALL_TRAITS, rng));
  }

  const coat = rng() < 0.45 ? sire.coat : rng() < 0.9 ? dam.coat : pickOne(COAT_PALETTES, rng);
  const style = rng() < 0.5 ? sire.style : dam.style;
  const gender: HorseGender = rng() < 0.5 ? 'stallion' : 'mare';
  const generation = Math.max(sire.generation, dam.generation) + 1;
  const fallbackName = pickOne(localizedHorseNames(), rng);
  const name = foalNameRaw.trim().slice(0, 12) || fallbackName;
  const maxAgeMonths = Math.round((sire.maxAgeMonths + dam.maxAgeMonths) / 2) + rollBetween(-6, 12, rng);
  const foalStartAge = higherBreed.minRaceAgeMonths;

  const foal: Horse = {
    id: `horse_foal_${year}_${month}_${Math.floor(rng() * 1e6)}`,
    name,
    breed: higherBreed.id,
    gender,
    coat,
    birthYear: year - Math.floor(foalStartAge / 12),
    birthMonth: month,
    ageMonths: foalStartAge,
    maxAgeMonths: clamp(maxAgeMonths, 192, 300),
    stats,
    potential,
    condition: 88,
    affection: clamp(45 + Math.round(dam.affection / 4), 45, 78),
    style,
    traits,
    generation,
    sireName: `${sire.name}（${ranchDisplayName}）`,
    damName: dam.name,
    price: Math.round((higherBreed.basePrice * (0.9 + potential / 250)) / 100) * 100,
    upkeep: higherBreed.monthlyUpkeep,
    races: 0,
    wins: 0,
    podiums: 0,
    bestScore: 0,
    experience: 0,
    retired: false,
    deceased: false,
    inheritedCount: 0,
    injury: null,
  };

  const horses = state.horses
    .map((h) =>
      h.id === dam.id
        ? {
            ...h,
            lastBredMonth: curMonth,
            condition: clamp(h.condition - 10, 10, 100),
          }
        : h,
    )
    .concat(foal);

  return {
    ok: true,
    coinsDelta: -offer.fee,
    createdHorse: foal,
    noteKey: 'toast.foalBorn',
    noteParams: { name: foal.name, gen: foal.generation },
    state: { ...state, horses },
  };
};

/** 把正式赛或练习赛结果写回马厩状态 */
export const applyRaceResultToStable = (
  state: StableState,
  result: HorseRaceResult,
  year: number,
  month: number,
  rng: () => number = Math.random,
): StableState => {
  if (result.mode !== 'rewarded') {
    return state;
  }
  const nextAttempts = Math.max(0, state.savedAttempts - result.attemptsSpent);
  const horses = state.horses.map((h) => {
    if (h.id !== result.horseId) {
      return h;
    }
    const nextExp = h.experience + result.trainingExperience;
    const prevLevel = Math.floor(h.experience / 40);
    const nextLevel = Math.floor(nextExp / 40);
    let stats = h.stats;
    if (nextLevel > prevLevel) {
      const keys: Array<keyof HorseStats> = ['speed', 'stamina', 'acceleration', 'handling'];
      const growable = keys.filter((k) => stats[k] < h.potential);
      if (growable.length > 0) {
        const chosen = growable[Math.floor(rng() * growable.length)];
        stats = { ...stats, [chosen]: clamp(stats[chosen] + 1, 1, h.potential) };
      }
    }
    const injury = result.injuryOccurred ?? h.injury ?? null;
    const injuryMonthsLeft =
      result.injuryOccurred === 'strain'
        ? 2
        : result.injuryOccurred === 'fracture'
          ? undefined
          : h.injuryMonthsLeft;
    return {
      ...h,
      stats,
      races: h.races + 1,
      wins: h.wins + (result.placement === 1 ? 1 : 0),
      podiums: h.podiums + (result.placement <= 3 ? 1 : 0),
      bestScore: Math.max(h.bestScore, result.score),
      experience: nextExp,
      condition: clamp(h.condition + result.conditionDelta, 8, 100),
      affection: clamp(h.affection + result.affectionDelta, 0, 100),
      injury,
      injuryMonthsLeft,
    };
  });

  const record = {
    id: `race_${year}_${month}_${Date.now()}`,
    year,
    month,
    raceId: result.raceId,
    horseId: result.horseId,
    horseName: result.horseName,
    mode: 'rewarded' as const,
    placement: result.placement,
    participantCount: result.participantCount,
    score: result.score,
    attemptsSpent: result.attemptsSpent,
    finalReward: result.finalReward,
    finishSeconds: result.finishSeconds,
  };

  return {
    ...state,
    horses,
    savedAttempts: nextAttempts,
    raceHistory: [record, ...state.raceHistory].slice(0, 30),
    records: {
      totalRaces: state.records.totalRaces + 1,
      totalWins: state.records.totalWins + (result.placement === 1 ? 1 : 0),
      bestScore: Math.max(state.records.bestScore, result.score),
      totalEarnings: state.records.totalEarnings + result.finalReward,
    },
  };
};

/** 马厩月度结算输入快照 */
export interface StableMonthInput {
  state: StableState;
  isRegistered: boolean;
  hasRanch: boolean;
  cash: number;
  nextYear: number;
  nextMonth: number;
}

/** 马厩月度结算输出（新马厩状态、草料实付额、提示与寿终日志） */
export interface StableMonthSettlement {
  state: StableState;
  paid: number;
  unpaid: boolean;
  notes: string[];
  logs: Array<[string, string, LifeLogI18n?]>;
}

/** 马厩月度结算（纯函数，由 monthTick.ts 统一调用）：发放正式赛次数、马匹成长衰老与草料维护 */
export const settleStableMonth = (input: StableMonthInput): StableMonthSettlement => {
  const { state, isRegistered, hasRanch, cash, nextYear, nextMonth } = input;
  const notes: string[] = [];
  const logs: Array<[string, string, LifeLogI18n?]> = [];
  const nextAttempts = isRegistered
    ? Math.min(state.maxAttempts, state.savedAttempts + 1)
    : state.savedAttempts;

  const living = state.horses.filter((h) => !h.deceased);
  if (living.length === 0) {
    return {
      state: nextAttempts === state.savedAttempts ? state : { ...state, savedAttempts: nextAttempts },
      paid: 0,
      unpaid: false,
      notes,
      logs,
    };
  }

  const upkeepTotal = living.reduce((sum, h) => {
    const retireFactor = h.retired ? 0.5 : 1;
    const ranchFactor = hasRanch ? 0.5 : 1;
    return sum + Math.round(h.upkeep * retireFactor * ranchFactor);
  }, 0);

  let paid = 0;
  let unpaid = false;
  if (upkeepTotal > 0) {
    if (cash >= upkeepTotal) {
      paid = upkeepTotal;
      notes.push(i18n.t('game:monthNotes.stableUpkeep', { amount: upkeepTotal.toLocaleString() }));
    } else {
      unpaid = true;
      notes.push(i18n.t('game:monthNotes.stableUnpaid'));
    }
  }

  const curMonth = monthOrdinal(nextYear, nextMonth);
  const horses = state.horses.map((h) => {
    if (h.deceased) {
      return h;
    }
    const nextAge = h.ageMonths + 1;
    if (nextAge >= h.maxAgeMonths) {
      const yearsOld = Math.floor(nextAge / 12);
      notes.push(i18n.t('game:monthNotes.horsePassed', { name: h.name, age: yearsOld }));
      logs.push([
        `爱马「${h.name}」寿终`,
        `陪伴家族多年的赛马「${h.name}」以 ${yearsOld} 岁高龄安详离世，生涯出战 ${h.races} 场，夺冠 ${h.wins} 次。`,
        { key: 'horsePassed', params: { name: h.name, age: yearsOld, races: h.races, wins: h.wins } },
      ]);
      return {
        ...h,
        ageMonths: nextAge,
        deceased: true,
        retired: true,
        condition: 0,
      };
    }

    const lastCareRef = h.lastCaredMonth ?? monthOrdinal(h.birthYear, h.birthMonth) + h.ageMonths - 1;
    const neglected = curMonth - lastCareRef > 4;
    const condDelta = unpaid ? -10 : h.injury === 'fracture' ? 0 : h.retired ? 8 : 5;
    const affDelta = unpaid ? -5 : neglected ? -1 : 0;

    // 拉伤随月份自动恢复；骨折不会自愈，须兽医救治或安乐死
    let nextInjury = h.injury ?? null;
    let nextInjuryMonths = h.injuryMonthsLeft;
    if (nextInjury === 'strain') {
      const remain = (nextInjuryMonths ?? 1) - 1;
      if (remain <= 0) {
        nextInjury = null;
        nextInjuryMonths = 0;
      } else {
        nextInjuryMonths = remain;
      }
    }

    return {
      ...h,
      ageMonths: nextAge,
      condition: clamp(h.condition + condDelta, 10, 100),
      affection: clamp(h.affection + affDelta, 0, 100),
      injury: nextInjury,
      injuryMonthsLeft: nextInjuryMonths,
    };
  });

  const selectedAlive = horses.some(
    (h) => !h.deceased && !h.retired && !h.injury && h.id === state.selectedHorseId,
  );
  const selectedHorseId = selectedAlive
    ? state.selectedHorseId
    : horses.find((h) => !h.deceased && !h.retired && !h.injury)?.id ?? horses.find((h) => !h.deceased)?.id ?? null;

  return {
    state: {
      ...state,
      horses,
      selectedHorseId,
      savedAttempts: nextAttempts,
    },
    paid,
    unpaid,
    notes,
    logs,
  };
};

/** 家族传承时调用：清空上代剩余正式赛次数，将在世马匹完整传给继承人并累计传承代数 */
export const inheritStableOnSuccession = (
  state: StableState,
): { state: StableState; inheritedNames: string[] } => {
  const inheritedNames: string[] = [];
  const horses = state.horses.map((h) => {
    if (h.deceased) {
      return h;
    }
    inheritedNames.push(h.name);
    return {
      ...h,
      inheritedCount: h.inheritedCount + 1,
      affection: Math.max(30, Math.round(h.affection * 0.85)),
    };
  });
  return {
    inheritedNames,
    state: {
      ...state,
      horses,
      savedAttempts: 0,
    },
  };
};
