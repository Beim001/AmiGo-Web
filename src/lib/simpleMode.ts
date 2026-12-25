// 简洁模式（面向 7 岁儿童设计的一屏界面）的纯规则：推荐工作、推荐住房、自动选择推演选项、一键买卖股票、全世代自动保养。
// 与完整模式共用同一份存档，只是把操作集中到一个大界面上。

import type { Child, FamilyState } from './family';
import { ageAt, childLifespan } from './family';
import type { SimEventDef } from './simEvents';
import { optionBlocked } from './simEvents';
import type { StockHolding, StockItem, StockTradeLog } from './stockMarket';
import { stockText } from './stockMarket';
import {
  FERTILITY_TRAITS,
  MAINTENANCE_COST,
  SIMPLE_MAINTENANCE_CHANCE,
  SIMPLE_MAINTENANCE_RESERVE,
  rollMaintenance,
} from './traits';
import i18n from '../i18n';
import { classRank } from './lineage';

export const SIMPLE_MODE_KEY = 'amigo_simple_mode';

/** 推演事件自动选择：第一个不被现金卡住的选项（稳妥选项排在前面） */
export const autoOptionIndex = (def: SimEventDef, coins: number): number | null => {
  const safeFirst = def.options
    .map((o, i) => ({ o, i }))
    .sort((a, b) => (a.o.kind === 'safe' ? 0 : 1) - (b.o.kind === 'safe' ? 0 : 1));
  const hit = safeFirst.find(({ o }) => !optionBlocked(o, coins));
  return hit ? hit.i : null;
};

/**
 * 推荐工作：岗位按日薪从低到高分成三档，乞丐、平民家庭从低薪档推荐，小康、中产从中间档，富商、贵族、皇族从高薪档；
 * 在档位内随机挑 count 个（rng 由调用方按月份固定种子，同一个月内推荐不变）。
 */
export const recommendJobs = <T extends { dailySalary: number }>(jobs: T[], classId: string, rng: () => number, count = 3): T[] => {
  const sorted = [...jobs].sort((a, b) => a.dailySalary - b.dailySalary);
  const rank = Math.max(0, classRank(classId));
  const tier = rank <= 1 ? 0 : rank <= 3 ? 1 : 2;
  const size = Math.ceil(sorted.length / 3);
  const band = sorted.slice(tier * size, (tier + 1) * size);
  const pool = [...band];
  const picked: T[] = [];
  while (picked.length < count && pool.length > 0) picked.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
  return picked.sort((a, b) => b.dailySalary - a.dailySalary);
};

/** 推荐住房：买得起的房子里，留出三成现金后最舒适的一套；都买不起返回 null */
export const recommendHome = <T extends { price: number; comfortBonus: number }>(homes: T[], coins: number): T | null => {
  const affordable = homes.filter((h) => h.price <= coins * 0.7).sort((a, b) => b.comfortBonus - a.comfortBonus || a.price - b.price);
  return affordable[0] ?? null;
};

/** 简洁模式提示买房的条件：成年、没有房产、现金足够买最便宜的一套并留出三成 */
export const shouldSuggestHome = (age: number, ownsHome: boolean, coins: number, cheapest: number) =>
  age >= 18 && !ownsHome && coins * 0.7 >= cheapest;

/** 推荐股票：近期涨势最好的 count 只（按走势首尾比较） */
export const recommendStocks = (stocks: StockItem[], count = 3): StockItem[] =>
  [...stocks]
    .sort((a, b) => b.price / (b.history[0] || b.price) - a.price / (a.history[0] || a.price))
    .slice(0, count);

export interface TradeResult {
  holdings: StockHolding[];
  logs: StockTradeLog[];
  /** 现金变化：买入为负，卖出为正 */
  cashDelta: number;
  summary: string[];
}

/** 一键买入：用 budget 平均买入推荐的股票（整股，买不起一股的跳过） */
export const buyRecommended = (stocks: StockItem[], holdings: StockHolding[], budget: number, tradingDay: number, count = 3): TradeResult => {
  const picks = recommendStocks(stocks, count);
  const each = Math.floor(budget / Math.max(1, picks.length));
  const next = holdings.map((h) => ({ ...h }));
  const logs: StockTradeLog[] = [];
  const summary: string[] = [];
  let spent = 0;
  picks.forEach((s, i) => {
    const shares = Math.floor(each / s.price);
    if (shares <= 0) return;
    const cost = Math.round(shares * s.price);
    spent += cost;
    const h = next.find((x) => x.stockId === s.id);
    if (h) {
      h.avgCost = parseFloat(((h.shares * h.avgCost + cost) / (h.shares + shares)).toFixed(2));
      h.shares += shares;
    } else {
      next.push({ stockId: s.id, shares, avgCost: s.price });
    }
    logs.push({
      id: `simple_buy_${tradingDay}_${i}_${s.id}`,
      type: 'buy',
      stockId: s.id,
      stockName: s.name,
      shares,
      price: s.price,
      total: cost,
      time: `交易日 #${tradingDay}`,
      tradingDay,
    });
    summary.push(i18n.t('stock:summaryItem', { name: stockText(s).name, shares }));
  });
  return { holdings: next, logs, cashDelta: -spent, summary };
};

/** 一键卖出全部持仓 */
export const sellAll = (stocks: StockItem[], holdings: StockHolding[], tradingDay: number): TradeResult & { profit: number } => {
  const logs: StockTradeLog[] = [];
  const summary: string[] = [];
  let income = 0;
  let profit = 0;
  holdings.forEach((h, i) => {
    const s = stocks.find((x) => x.id === h.stockId);
    if (!s || h.shares <= 0) return;
    const total = Math.round(h.shares * s.price);
    income += total;
    profit += total - Math.round(h.shares * h.avgCost);
    logs.push({
      id: `simple_sell_${tradingDay}_${i}_${s.id}`,
      type: 'sell',
      stockId: s.id,
      stockName: s.name,
      shares: h.shares,
      price: s.price,
      total,
      time: `交易日 #${tradingDay}`,
      tradingDay,
    });
    summary.push(i18n.t('stock:summaryItem', { name: stockText(s).name, shares: h.shares }));
  });
  return { holdings: [], logs, cashDelta: income, summary, profit };
};

/** 简洁模式每月自动保养的输入参数 */
export interface SimpleAutoMaintenanceInput {
  family: FamilyState;
  playerTraits: string[];
  /** 玩家本人显示名 */
  selfLabel: string;
  coins: number;
  gameYear: number;
  gameMonth: number;
  /** 每人最近一次保养的月份索引（年 × 12 + 月） */
  maintenanceLog: Record<string, number>;
  rng?: () => number;
}

/** 单次自动保养获得特质的记录 */
export interface SimpleAutoMaintenanceGain {
  key: string;
  who: string;
  traitId: string;
}

/** 简洁模式每月自动保养的结算结果 */
export interface SimpleAutoMaintenanceResult {
  family: FamilyState;
  playerTraits: string[];
  coins: number;
  /** 本月新增的保养记录（key → monthKey） */
  maintained: Record<string, number>;
  count: number;
  cost: number;
  gains: SimpleAutoMaintenanceGain[];
}

/** 将后代特质更新递归写回子嗣树，未发生变化的分支保持原引用 */
const applyDescendantTraits = (children: Child[], updates: Map<string, string[]>): Child[] => {
  if (updates.size === 0 || children.length === 0) {
    return children;
  }
  let changed = false;
  const nextChildren = children.map((child) => {
    const updatedTraits = updates.get(child.id);
    const nextKids = child.kids ? applyDescendantTraits(child.kids, updates) : child.kids;
    if (updatedTraits === undefined && nextKids === child.kids) {
      return child;
    }
    changed = true;
    return {
      ...child,
      ...(updatedTraits !== undefined ? { traits: updatedTraits } : {}),
      ...(nextKids !== child.kids ? { kids: nextKids } : {}),
    };
  });
  return changed ? nextChildren : children;
};

/**
 * 简洁模式每月自动保养：
 * 依次处理玩家本人、配偶与所有世代的 16 岁以上在世直系后代（按世代广度优先），
 * 每人每月最多一次且至少保留 SIMPLE_MAINTENANCE_RESERVE 现金。
 */
export const runSimpleAutoMaintenance = (input: SimpleAutoMaintenanceInput): SimpleAutoMaintenanceResult => {
  const { family, playerTraits, selfLabel, gameYear, gameMonth, maintenanceLog } = input;
  const rng = input.rng ?? Math.random;
  const monthKey = gameYear * 12 + gameMonth;
  let cash = input.coins;
  const maintained: Record<string, number> = {};
  const gains: SimpleAutoMaintenanceGain[] = [];
  let count = 0;

  const hasEnoughCash = (): boolean => cash >= MAINTENANCE_COST + SIMPLE_MAINTENANCE_RESERVE;

  const canMaintain = (key: string, traits: string[]): boolean => {
    if ((maintenanceLog[key] ?? 0) === monthKey || maintained[key] === monthKey) {
      return false;
    }
    if (!FERTILITY_TRAITS.some((id) => !traits.includes(id))) {
      return false;
    }
    return hasEnoughCash();
  };

  const doMaintain = (key: string, traits: string[], who: string): string[] => {
    cash -= MAINTENANCE_COST;
    maintained[key] = monthKey;
    count++;
    const rolled = rollMaintenance(traits, rng, SIMPLE_MAINTENANCE_CHANCE);
    if (rolled.gained) {
      gains.push({ key, who, traitId: rolled.gained });
    }
    return rolled.traits;
  };

  let nextPlayerTraits = playerTraits;
  if (canMaintain('self', nextPlayerTraits)) {
    nextPlayerTraits = doMaintain('self', nextPlayerTraits, selfLabel);
  }

  let nextSpouse = family.spouse;
  if (nextSpouse) {
    const currentSpouseTraits = nextSpouse.traits ?? [];
    if (canMaintain('spouse', currentSpouseTraits)) {
      const nextSpouseTraits = doMaintain('spouse', currentSpouseTraits, nextSpouse.name);
      if (nextSpouseTraits !== currentSpouseTraits) {
        nextSpouse = { ...nextSpouse, traits: nextSpouseTraits };
      }
    }
  }

  const isAliveAdultDescendant = (child: Child): boolean => {
    const age = ageAt(child.birthYear, child.birthMonth, gameYear, gameMonth);
    return age >= 16 && age < childLifespan(child);
  };

  // 按世代广度优先遍历全部直系后代，现金有限时优先照看辈分更近的一代；
  // 即使当前节点已故、未成年或已满特质，仍继续入队其子女，避免截断更深世代。
  const descendantUpdates = new Map<string, string[]>();
  const queue: Child[] = [...family.children];
  for (let head = 0; head < queue.length; head++) {
    if (!hasEnoughCash()) {
      break;
    }
    const node = queue[head];
    if (isAliveAdultDescendant(node)) {
      const currentTraits = node.traits ?? [];
      if (canMaintain(node.id, currentTraits)) {
        const nextTraits = doMaintain(node.id, currentTraits, node.name);
        if (nextTraits !== currentTraits) {
          descendantUpdates.set(node.id, nextTraits);
        }
      }
    }
    if (node.kids && node.kids.length > 0) {
      for (const kid of node.kids) {
        queue.push(kid);
      }
    }
  }

  const nextChildren = applyDescendantTraits(family.children, descendantUpdates);
  const nextFamily =
    nextSpouse === family.spouse && nextChildren === family.children
      ? family
      : { ...family, spouse: nextSpouse, children: nextChildren };

  return {
    family: nextFamily,
    playerTraits: nextPlayerTraits,
    coins: cash,
    maintained,
    count,
    cost: count * MAINTENANCE_COST,
    gains,
  };
};
