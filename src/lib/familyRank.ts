// 家族排行榜：按凝聚力、财力、影响力综合排名（默认皇族第一，贵族依次）
// - 凝聚力：在世成员对当家人（玩家）的平均好感度
// - 财力：家族资产净值（现金 + 存款 − 贷款 + 房产 + 股票 + 车马 + 传家宝与古玩 + 监护托管 + 家人年收入），按对数折算为 0–100
// - 影响力：当家人的声望 + 传家宝收藏件数加成（上限 100）

import { familiesActiveIn, CLASS_LABELS } from '../data/fixedFamilies';
import { loadVehicles, vehiclesValue } from './vehicles';
import { loadStableState, stableValue } from '../features/horse-racing/horseStable';

export const WEIGHTS = { cohesion: 0.3, wealth: 0.4, influence: 0.3 };
/** 财力满分对应的资产（10 亿 ₽） */
export const WEALTH_FULL_SCORE = 1e9;
/** 每件家族传家宝为家族排行「影响力」提供的点数加成 */
export const HEIRLOOM_INFLUENCE_PER_ITEM = 2;

/** 计算家族传家宝件数带来的影响力加成 */
export const heirloomInfluenceBonus = (heirloomCount: number): number =>
  Math.max(0, Math.floor(heirloomCount)) * HEIRLOOM_INFLUENCE_PER_ITEM;

/** 计算家族排行使用的有效影响力（声望 + 传家宝件数加成，上限 100） */
export const effectiveFamilyInfluence = (reputation: number, heirloomCount: number): number =>
  Math.min(100, Math.max(0, reputation) + heirloomInfluenceBonus(heirloomCount));

export interface FamilyStanding {
  surname: string;
  classLabel: string;
  cohesion: number;
  wealth: number;
  influence: number;
  isPlayer?: boolean;
}

/** 指定年份参与排名的 NPC 家族（来自 src/data/fixedFamilies.ts） */
export const npcFamiliesIn = (year: number): FamilyStanding[] =>
  familiesActiveIn(year).map((f) => ({
    surname: f.surname,
    classLabel: CLASS_LABELS[f.classId],
    cohesion: f.cohesion,
    wealth: f.wealth,
    influence: f.influence,
  }));

export const wealthScore = (wealth: number) =>
  Math.max(0, Math.min(100, (Math.log10(Math.max(1, wealth)) / Math.log10(WEALTH_FULL_SCORE)) * 100));

export const familyScore = (f: FamilyStanding) =>
  WEIGHTS.cohesion * f.cohesion + WEIGHTS.wealth * wealthScore(f.wealth) + WEIGHTS.influence * f.influence;

export interface RankedFamily extends FamilyStanding {
  rank: number;
  score: number;
}

/** 玩家家族与 NPC 家族一起排名；与玩家同姓的 NPC 家族不重复列出 */
export const rankFamilies = (player: FamilyStanding, year = 1870): RankedFamily[] =>
  [...npcFamiliesIn(year).filter((f) => f.surname !== player.surname), { ...player, isPlayer: true }]
    .map((f) => ({ ...f, score: Math.round(familyScore(f) * 10) / 10 }))
    .sort((a, b) => b.score - a.score)
    .map((f, i) => ({ ...f, rank: i + 1 }));

const readJson = <T,>(key: string, fallback: T): T => {
  try {
    const saved = localStorage.getItem(key);
    return saved ? (JSON.parse(saved) as T) : fallback;
  } catch (err) {
    console.warn(`[家族排行] 读取 ${key} 失败`, err);
    return fallback;
  }
};

/** 家族资产净值 */
/** 家人的月收入按几个月计入家族资产净值（第 73 题：家人收入只计入家族财力） */
/** 没有在世亲属时的凝聚力 */
export const DEFAULT_COHESION = 50;

/** 家族凝聚力：在世亲属（不含当家人）对当家人好感的平均值，取整 */
export const familyCohesion = (members: Array<{ isPlayer?: boolean; status: string; affinity: number }>): number => {
  const living = members.filter((m) => !m.isPlayer && m.status !== '已故');
  return living.length > 0 ? Math.round(living.reduce((sum, m) => sum + m.affinity, 0) / living.length) : DEFAULT_COHESION;
};

export const KIN_INCOME_MONTHS = 12;

export const familyNetWorth = (cash: number, deposit: number, loan: number, held = 0, heirloomValue = 0, kinIncome = 0): number => {
  const props = readJson<any[]>('amigo_owned_properties', []);
  // 居家开销欠费（第 76 题）与贷款一样算作负债
  const propertyValue = Array.isArray(props) ? props.reduce((s, p) => s + (p.currentValue || p.purchasePrice || 0) - (p.upkeepArrears || 0), 0) : 0;
  // 家族车辆按转卖价计入（第 67.4 题），赛马马厩在世马匹估值一并计入
  const carValue = vehiclesValue(loadVehicles()) + stableValue(loadStableState());
  const stocks = readJson<any[]>('amigo_stocks', []);
  const holdings = readJson<any[]>('amigo_stock_holdings', []);
  const stockValue = Array.isArray(holdings)
    ? holdings.reduce((s, h) => s + (h.shares || 0) * ((Array.isArray(stocks) ? stocks.find((x) => x.id === h.stockId)?.price : undefined) ?? h.avgCost ?? 0), 0)
    : 0;
  return Math.max(0, cash + deposit - loan + propertyValue + carValue + stockValue + held + heirloomValue + kinIncome * KIN_INCOME_MONTHS);
};
