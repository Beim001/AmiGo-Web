// 文娱休闲（第 67.10 题，用户 2026-11-18 确认）：剧院、赌场、赛马、斗鸡、斗牛、摔跤，每项每个游戏月一次。
// - 剧院：花钱看戏，健康恢复。
// - 赌场：押大小。赛马、斗鸡、斗牛、摔跤：观赛下注，或亲自上场赢奖金与声望（输了可能受伤或失去斗鸡）。
// - 下注由庄家抽水：每注期望回报 HOUSE_RETURN（90%），赔率 = 期望回报 ÷ 胜率，单注最多翻 MAX_ODDS 倍，每注上限为现金的一半。
// - 声望分雅俗：剧院、赛马是上流社交，去了声望 +1（每月合计最多 +1）；赌场、斗鸡是市井消遣，去了声望 -1；
//   斗牛、摔跤只有亲自上场获胜才加声望。

import { loadStored, saveStored } from './storage';
import { seededRng } from './appearance';
import { randomGivenName } from './names';
import { vehicleById, vehicleText, type VehicleId } from './vehicles';
import i18n from '../i18n';

export type LeisureId = 'theater' | 'casino' | 'horse_race' | 'cockfight' | 'bullfight' | 'wrestling';
export type LeisureTaste = 'elegant' | 'vulgar' | 'neutral';

export interface LeisureDef {
  id: LeisureId;
  name: string;
  venue: string;
  desc: string;
  taste: LeisureTaste;
}

export const LEISURES: LeisureDef[] = [
  { id: 'theater', name: '剧院', venue: '北城大剧院', desc: '上演俄国歌剧与本地史诗说唱，散场后神清气爽。', taste: 'elegant' },
  { id: 'casino', name: '赌场', venue: '码头赌坊', desc: '骰盅押大小，庄家抽一成水。', taste: 'vulgar' },
  { id: 'horse_race', name: '赛马', venue: '皇家御马场赛马会', desc: '权贵云集的赛马会，可押注，也可牵自家的马下场。', taste: 'elegant' },
  { id: 'cockfight', name: '斗鸡', venue: '集市斗鸡场', desc: '市井最热闹的赌局，可押注，也可养一只斗鸡上场。', taste: 'vulgar' },
  { id: 'bullfight', name: '斗牛', venue: '城郊斗牛场', desc: '斗牛士与公牛生死相搏，敢上场的人能一夜成名。', taste: 'neutral' },
  { id: 'wrestling', name: '摔跤', venue: '节庆摔跤场', desc: '传统摔跤比赛，按年龄与体魄定胜负。', taste: 'neutral' },
];

export const leisureById = (id: string): LeisureDef | undefined => LEISURES.find((l) => l.id === id);

/** 返回当前语言下的文娱场所名称、地点与简介 */
export const leisureText = (def: Pick<LeisureDef, 'id' | 'name' | 'venue' | 'desc'>): { name: string; venue: string; desc: string } => {
  const translate = i18n.t.bind(i18n) as unknown as (key: string, opts?: Record<string, unknown>) => string;
  return {
    name: translate(`leisure:venues.${def.id}.name`, { defaultValue: def.name }),
    venue: translate(`leisure:venues.${def.id}.venue`, { defaultValue: def.venue }),
    desc: translate(`leisure:venues.${def.id}.desc`, { defaultValue: def.desc }),
  };
};

export const THEATER_COST = 500;
export const THEATER_HEALTH = 5;
/** 观赛下注与赌场的最低年龄 */
export const BET_MIN_AGE = 16;
export const MIN_BET = 100;
/** 每注期望回报（庄家抽水 10%） */
export const HOUSE_RETURN = 0.9;
export const MAX_ODDS = 5;
export const ELEGANT_REP = 1;
export const VULGAR_REP = -1;

/** 亲自上场的规则 */
export const RACE_ENTRY_FEE = 1_000;
export const RACE_PRIZE = 10_000;
export const RACE_WIN_REP = 2;
/** 名驹与骑乘马的夺冠概率 */
export const RACE_WIN_CHANCE: Partial<Record<VehicleId, number>> = { thoroughbred: 0.45, riding_horse: 0.15 };

export const FIGHTING_COCK_PRICE = 500;
export const COCKFIGHT_ENTRY_FEE = 200;
export const COCKFIGHT_PRIZE = 1_500;
export const COCKFIGHT_WIN_CHANCE = 0.5;

export const BULLFIGHT_MIN_AGE = 18;
export const BULLFIGHT_MAX_AGE = 40;
export const BULLFIGHT_MIN_HEALTH = 60;
export const BULLFIGHT_PRIZE = 15_000;
export const BULLFIGHT_WIN_REP = 3;
export const BULLFIGHT_INJURY = 25;

export const WRESTLING_MIN_AGE = 16;
export const WRESTLING_MAX_AGE = 45;
export const WRESTLING_PRIZE = 5_000;
export const WRESTLING_WIN_REP = 2;
export const WRESTLING_INJURY = 8;

// ---------- 存档：每项每月一次 ----------

/** 各项活动最近一次参加的月份（年 × 12 + 月），以及雅事声望最近一次加分的月份 */
export const LEISURE_RECORD_KEY = 'amigo_leisure_record';
/** 是否养着一只斗鸡 */
export const FIGHTING_COCK_KEY = 'amigo_fighting_cock';

export type LeisureRecord = Partial<Record<LeisureId | 'elegantRep', number>>;
export const monthIndex = (year: number, month: number) => year * 12 + month;

export const loadLeisureRecord = (): LeisureRecord => {
  const raw = loadStored<unknown>(LEISURE_RECORD_KEY, {});
  return raw && typeof raw === 'object' ? (raw as LeisureRecord) : {};
};
export const saveLeisureRecord = (r: LeisureRecord) => saveStored(LEISURE_RECORD_KEY, r);
export const loadFightingCock = () => loadStored<unknown>(FIGHTING_COCK_KEY, false) === true;
export const saveFightingCock = (has: boolean) => saveStored(FIGHTING_COCK_KEY, has);

export const visitedThisMonth = (record: LeisureRecord, id: LeisureId, year: number, month: number) =>
  record[id] === monthIndex(year, month);

/** 本次活动带来的雅俗声望变化（雅事每月合计最多 +1），以及更新后的记录 */
export const visitLeisure = (record: LeisureRecord, id: LeisureId, year: number, month: number): { record: LeisureRecord; rep: number } => {
  const m = monthIndex(year, month);
  const taste = leisureById(id)!.taste;
  const next: LeisureRecord = { ...record, [id]: m };
  if (taste === 'vulgar') return { record: next, rep: VULGAR_REP };
  if (taste === 'elegant' && record.elegantRep !== m) return { record: { ...next, elegantRep: m }, rep: ELEGANT_REP };
  return { record: next, rep: 0 };
};

// ---------- 下注 ----------

export interface Contender {
  name: string;
  /** 胜率 */
  chance: number;
  /** 赔率（含本金） */
  odds: number;
}

/** 庄家赔率：期望回报 ÷ 胜率，向下取两位小数，最多 MAX_ODDS 倍 */
export const oddsFor = (chance: number) => Math.min(MAX_ODDS, Math.floor((HOUSE_RETURN / chance) * 100) / 100);

const HORSE_NAMES = ['追风', '赤焰', '雪蹄', '黑旋风', '金鬃', '踏云', '飞霜', '夜照'];
const COCK_NAMES = ['红冠将军', '黑羽霸王', '金爪', '铁嘴', '白翎', '花斑'];

/** 把权重归一为胜率 */
const toContenders = (names: string[], weights: number[]): Contender[] => {
  const total = weights.reduce((a, b) => a + b, 0);
  return names.map((name, i) => {
    const chance = weights[i] / total;
    return { name, chance, odds: oddsFor(chance) };
  });
};

/** 本月这项活动的参赛者与赔率（同一个月内固定） */
export const contendersFor = (id: LeisureId, year: number, month: number): Contender[] => {
  const rng = seededRng(`leisure_${id}_${year}_${month}`);
  const pickDistinct = (pool: string[], n: number) => {
    const rest = [...pool];
    return Array.from({ length: n }, () => rest.splice(Math.floor(rng() * rest.length), 1)[0]);
  };
  const localizedPool = (key: 'horses' | 'cocks', fallback: string[]) => {
    const list = i18n.t(`leisure:contenders.${key}`, { returnObjects: true }) as unknown;
    return Array.isArray(list) && list.length === fallback.length ? (list as string[]) : fallback;
  };
  switch (id) {
    case 'casino':
      return toContenders([i18n.t('leisure:contenders.big'), i18n.t('leisure:contenders.small')], [1, 1]);
    case 'horse_race': {
      const names = pickDistinct(localizedPool('horses', HORSE_NAMES), 4);
      return toContenders(names, names.map(() => 1 + rng() * 4));
    }
    case 'cockfight': {
      const names = pickDistinct(localizedPool('cocks', COCK_NAMES), 2);
      return toContenders(names, names.map(() => 1 + rng() * 2));
    }
    case 'bullfight': {
      const matador = 0.6 + rng() * 0.25;
      return toContenders([i18n.t('leisure:contenders.matadorWins', { name: randomGivenName('男', rng) }), i18n.t('leisure:contenders.bullWins')], [matador, 1 - matador]);
    }
    case 'wrestling': {
      const a = randomGivenName('男', rng);
      let b = randomGivenName('男', rng);
      while (b === a) b = randomGivenName('男', rng);
      return toContenders([a, b], [1 + rng() * 2, 1 + rng() * 2]);
    }
    default:
      return [];
  }
};

/** 每注上限：现金的一半 */
export const maxBet = (coins: number) => Math.floor(Math.max(0, coins) / 2);

/** 下注的限制；可以下注时返回 null */
export const betBlocked = (ctx: { isRegistered: boolean; age: number; coins: number; amount: number }): string | null => {
  if (!ctx.isRegistered) {
    return i18n.t('leisure:blocked.notRegistered');
  }
  if (ctx.age < BET_MIN_AGE) {
    return i18n.t('leisure:blocked.betAge', { age: BET_MIN_AGE });
  }
  if (!Number.isFinite(ctx.amount) || ctx.amount < MIN_BET) {
    return i18n.t('leisure:blocked.betMin', { min: MIN_BET });
  }
  if (ctx.amount > maxBet(ctx.coins)) {
    return i18n.t('leisure:blocked.betMax', { max: maxBet(ctx.coins).toLocaleString() });
  }
  return null;
};

/** 按胜率开出结果：返回获胜者序号与下注者拿回的钱（含本金，输了为 0） */
export const resolveBet = (contenders: Contender[], pick: number, amount: number, rng: () => number = Math.random) => {
  let r = rng();
  let winner = contenders.length - 1;
  for (let i = 0; i < contenders.length; i++) {
    if (r < contenders[i].chance) {
      winner = i;
      break;
    }
    r -= contenders[i].chance;
  }
  return { winner, payout: winner === pick ? Math.floor(amount * contenders[pick].odds) : 0 };
};

// ---------- 亲自上场 ----------

export interface PlayerCtx {
  isRegistered: boolean;
  age: number;
  health: number;
  coins: number;
  vehicles: VehicleId[];
  hasCock: boolean;
}

/** 赛马用自家最好的马 */
export const bestRaceHorse = (vehicles: VehicleId[]): VehicleId | null =>
  vehicles.includes('thoroughbred') ? 'thoroughbred' : vehicles.includes('riding_horse') ? 'riding_horse' : null;

/** 摔跤胜率：20–30 岁最强，健康越好越强，限制在 10%–70% */
export const wrestlingChance = (age: number, health: number) => {
  const agePenalty = age < 20 ? (20 - age) * 0.03 : age > 30 ? (age - 30) * 0.02 : 0;
  return Math.min(0.7, Math.max(0.1, 0.35 + (health - 60) / 200 - agePenalty));
};

/** 斗牛胜率：健康越好越强，限制在 25%–55% */
export const bullfightChance = (health: number) => Math.min(0.55, Math.max(0.25, 0.25 + (health - 60) / 100));

/** 不能亲自上场的原因；可以时返回 null */
export const competeBlocked = (id: LeisureId, ctx: PlayerCtx): string | null => {
  if (!ctx.isRegistered) {
    return i18n.t('leisure:blocked.notRegistered');
  }
  switch (id) {
    case 'horse_race':
      if (ctx.age < BET_MIN_AGE) {
        return i18n.t('leisure:blocked.competeAge', { age: BET_MIN_AGE });
      }
      if (!bestRaceHorse(ctx.vehicles)) {
        return i18n.t('leisure:blocked.needHorse');
      }
      if (ctx.coins < RACE_ENTRY_FEE) {
        return i18n.t('leisure:blocked.entryFeeShort', { fee: RACE_ENTRY_FEE.toLocaleString() });
      }
      return null;
    case 'cockfight':
      if (ctx.age < BET_MIN_AGE) {
        return i18n.t('leisure:blocked.competeAge', { age: BET_MIN_AGE });
      }
      if (!ctx.hasCock) {
        return i18n.t('leisure:blocked.needCock');
      }
      if (ctx.coins < COCKFIGHT_ENTRY_FEE) {
        return i18n.t('leisure:blocked.entryFeeShort', { fee: COCKFIGHT_ENTRY_FEE.toLocaleString() });
      }
      return null;
    case 'bullfight':
      if (ctx.age < BULLFIGHT_MIN_AGE || ctx.age > BULLFIGHT_MAX_AGE) {
        return i18n.t('leisure:blocked.ageRange', { min: BULLFIGHT_MIN_AGE, max: BULLFIGHT_MAX_AGE });
      }
      if (ctx.health < BULLFIGHT_MIN_HEALTH) {
        return i18n.t('leisure:blocked.healthMin', { min: BULLFIGHT_MIN_HEALTH });
      }
      return null;
    case 'wrestling':
      if (ctx.age < WRESTLING_MIN_AGE || ctx.age > WRESTLING_MAX_AGE) {
        return i18n.t('leisure:blocked.ageRange', { min: WRESTLING_MIN_AGE, max: WRESTLING_MAX_AGE });
      }
      return null;
    default:
      return i18n.t('leisure:blocked.cannotCompete');
  }
};

export interface CompeteResult {
  won: boolean;
  /** 现金变化（已扣报名费） */
  coins: number;
  health: number;
  rep: number;
  /** 斗鸡输了死去 */
  lostCock: boolean;
  text: string;
}

/** 亲自上场：调用前须确认 competeBlocked 为 null */
export const compete = (id: LeisureId, ctx: PlayerCtx, rng: () => number = Math.random): CompeteResult => {
  const base = { coins: 0, health: 0, rep: 0, lostCock: false };
  switch (id) {
    case 'horse_race': {
      const horse = bestRaceHorse(ctx.vehicles)!;
      const won = rng() < (RACE_WIN_CHANCE[horse] ?? 0);
      const horseDef = vehicleById(horse);
      const name = horseDef ? vehicleText(horseDef).name : horse;
      return won
        ? { ...base, won, coins: RACE_PRIZE - RACE_ENTRY_FEE, rep: RACE_WIN_REP, text: i18n.t('leisure:result.horseWon', { horse: name, prize: RACE_PRIZE.toLocaleString() }) }
        : { ...base, won, coins: -RACE_ENTRY_FEE, text: i18n.t('leisure:result.horseLost', { horse: name }) };
    }
    case 'cockfight': {
      const won = rng() < COCKFIGHT_WIN_CHANCE;
      return won
        ? { ...base, won, coins: COCKFIGHT_PRIZE - COCKFIGHT_ENTRY_FEE, text: i18n.t('leisure:result.cockWon', { prize: COCKFIGHT_PRIZE.toLocaleString() }) }
        : { ...base, won, coins: -COCKFIGHT_ENTRY_FEE, lostCock: true, text: i18n.t('leisure:result.cockLost') };
    }
    case 'bullfight': {
      const won = rng() < bullfightChance(ctx.health);
      return won
        ? { ...base, won, coins: BULLFIGHT_PRIZE, rep: BULLFIGHT_WIN_REP, text: i18n.t('leisure:result.bullWon', { prize: BULLFIGHT_PRIZE.toLocaleString() }) }
        : { ...base, won, health: -BULLFIGHT_INJURY, text: i18n.t('leisure:result.bullLost') };
    }
    case 'wrestling': {
      const won = rng() < wrestlingChance(ctx.age, ctx.health);
      return won
        ? { ...base, won, coins: WRESTLING_PRIZE, rep: WRESTLING_WIN_REP, text: i18n.t('leisure:result.wrestleWon', { prize: WRESTLING_PRIZE.toLocaleString() }) }
        : { ...base, won, health: -WRESTLING_INJURY, text: i18n.t('leisure:result.wrestleLost') };
    }
    default:
      return { ...base, won: false, text: '' };
  }
};
