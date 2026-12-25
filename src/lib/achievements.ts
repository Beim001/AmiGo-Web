import { CURRENCY, currentSeason } from '../data/seasons';
import i18n from '../i18n';
import { SCRIPTURE_HEIRLOOM_IDS, ZHANGUO_HEIRLOOM_IDS, heirloomById } from './heirlooms';
import { vehicleById, type LicenseId, type VehicleId } from './vehicles';
// 成就（undefined.md 第 26 题）：完成时间记录现实时间；跨人生保留（重置人生不清除）

export const ACHIEVEMENTS_KEY = 'amigo_achievements';
/** 解锁新成就时派发的浏览器事件（detail 为成就 id），App 据此弹出提示 */
export const ACHIEVEMENT_EVENT = 'amigo-achievement';

export interface AchievementDef {
  id: string;
  title: string;
  desc: string;
  /** 该成就最早开放的赛季编号（如 'S2'），缺省表示全赛季开放 */
  minSeason?: string;
  icon:
    | 'baby'
    | 'coins'
    | 'home'
    | 'heart'
    | 'users'
    | 'gift'
    | 'gem'
    | 'crown'
    | 'chart'
    | 'plane'
    | 'globe'
    | 'hospital'
    | 'cake'
    | 'tree'
    | 'trophy'
    | 'scroll'
    | 'handheart'
    | 'flower'
    | 'frown'
    | 'shirt'
    | 'scissors'
    | 'soup'
    | 'sofa'
    | 'gavel'
    | 'landmark'
    | 'bookopen'
    | 'library'
    | 'car'
    | 'medal'
    | 'scale'
    | 'key';
}

/** 成就「啃老族」：去世时至少这个年龄 */
export const NEET_MIN_AGE = 60;

/** 成就「传世珍藏」：家族同时藏有的传家宝件数门槛 */
export const HEIRLOOM_COLLECTOR_COUNT = 5;

/**
 * 成就「啃老族」：去世时年满 NEET_MIN_AGE 岁，且这一世从没领过月薪或童工收入。
 * lastWorkMonth 为这一世最近一次工作的月份；monthsWorked 为这一世累计工作月数（早于工作月份记录的旧存档只有这一项）。
 */
export const earnsNeet = (deathAge: number, lastWorkMonth: number | null, monthsWorked: number): boolean =>
  deathAge >= NEET_MIN_AGE && lastWorkMonth === null && monthsWorked === 0;

/** 成就「传世珍藏」：家族同时藏有至少 HEIRLOOM_COLLECTOR_COUNT 件有效传家宝 */
export const earnsHeirloomCollector = (ownedHeirloomIds: readonly string[]): boolean => {
  const validIds = new Set(ownedHeirloomIds.filter((id) => Boolean(heirloomById(id))));
  return validIds.size >= HEIRLOOM_COLLECTOR_COUNT;
};

/** 成就「双语互证」：同时藏有古术伊语与古阿米诺斯语两版《战国传》 */
export const earnsZhanguoBilingual = (ownedHeirloomIds: readonly string[]): boolean => {
  const ownedSet = new Set(ownedHeirloomIds);
  return ZHANGUO_HEIRLOOM_IDS.every((id) => ownedSet.has(id));
};

/** 成就「百代藏书」：集齐全部 4 部古代典籍传家宝 */
export const earnsAncientCodex = (ownedHeirloomIds: readonly string[]): boolean => {
  const ownedSet = new Set(ownedHeirloomIds);
  return SCRIPTURE_HEIRLOOM_IDS.every((id) => ownedSet.has(id));
};

/** 成就「御驾有道」：持有至少 1 项驾驶执照，且拥有至少 1 项非产业类车马座驾 */
export const earnsLicensedDriver = (licenses: readonly LicenseId[], vehicles: readonly VehicleId[]): boolean => {
  if (licenses.length === 0) {
    return false;
  }
  return vehicles.some((id) => {
    const def = vehicleById(id);
    return Boolean(def && def.kind !== 'estate');
  });
};

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'born', title: '呱呱坠地', desc: '完成出生登记', icon: 'baby' },
  { id: 'first_salary', title: '自食其力', desc: '第一次领到月薪或童工薪水', icon: 'coins' },
  { id: 'home', title: '安家立业', desc: '购入第一套房产', icon: 'home' },
  { id: 'married', title: '喜结连理', desc: '结婚', icon: 'heart' },
  { id: 'big_family', title: '儿孙满堂', desc: '子嗣达到 4 人', icon: 'users' },
  { id: 'twins', title: '双喜临门', desc: '生下双胞胎', icon: 'gift' },
  { id: 'rich', title: '腰缠万贯', desc: `现金 + 存款 ≥ 1,000,000 ${CURRENCY.symbol}`, icon: 'gem' },
  { id: 'tycoon', title: '富可敌国', desc: `现金 + 存款 ≥ 100,000,000 ${CURRENCY.symbol}`, icon: 'crown' },
  { id: 'stock', title: '证券入市', desc: '开立证券账户', icon: 'chart' },
  { id: 'traveler', title: '周游列国', desc: '完成 3 次出国旅行', icon: 'plane' },
  { id: 'resident', title: '落地生根', desc: '获得一项海外永久居留', icon: 'globe' },
  { id: 'cured', title: '妙手回春', desc: '在医院治愈一次疾病', icon: 'hospital' },
  { id: 'eighty', title: '寿比南山', desc: '活到 80 岁', minSeason: 'S2', icon: 'cake' },
  { id: 'succession', title: '薪火相传', desc: '完成一次家族传承', icon: 'tree' },
  { id: 'sim_master', title: '推演大师', desc: '推演积分达到 100', icon: 'trophy' },
  { id: 'witness', title: '时代见证者', desc: '经历一次历史大事件年份（如 1878 格纳提斯运动）', icon: 'scroll' },
  { id: 'gift_10', title: '兄友弟恭', desc: '累计向家人赠送 10 次礼物', icon: 'handheart' },
  { id: 'gift_100', title: '手有余香', desc: '累计向家人赠送 100 次礼物', icon: 'flower' },
  { id: 'pity_limited', title: '大非酋', desc: '连抽 98 次都没出限定，第 99 次靠保底才抽到限定服饰', icon: 'frown' },
  { id: 'fashion_show', title: '时装秀', desc: '集齐商城内的全部服饰', icon: 'shirt' },
  { id: 'makeover', title: '变装', desc: '在理发店理一次发', icon: 'scissors' },
  { id: 'beggar_king', title: '丐帮帮主', desc: '连续 4 个季度领取教会救济，期间没有工作，只靠救济活过一年', icon: 'soup' },
  { id: 'neet', title: '啃老族', desc: `活到 ${NEET_MIN_AGE} 岁以上去世，一辈子没领过月薪或童工收入`, icon: 'sofa' },
  { id: 'auction_win', title: '拍场折桂', desc: '在北城拍卖会成功拍得 1 件传家宝', icon: 'gavel' },
  { id: 'heirloom_collector', title: '传世珍藏', desc: `家族同时藏有至少 ${HEIRLOOM_COLLECTOR_COUNT} 件传家宝`, icon: 'landmark' },
  { id: 'zhanguo_bilingual', title: '双语互证', desc: '同时藏有《战国传》（古术伊语本）与《战国传》（古阿米诺斯语本）', icon: 'bookopen' },
  { id: 'ancient_codex', title: '百代藏书', desc: '集齐《战国传》两版本、《东土圣僧亲传营造法录》与《原天神经》全部 4 部典籍', icon: 'library' },
  { id: 'licensed_driver', title: '御驾有道', desc: '取得马车或汽车驾驶执照，并购置至少 1 项车马座驾', icon: 'car' },
  { id: 'leisure_champion', title: '场间桂冠', desc: '在赛马、斗鸡、斗牛或摔跤中亲自上场夺冠一次', icon: 'medal' },
  { id: 'court_victory', title: '胜诉公堂', desc: '在帝国法院打赢一次上诉或起诉官司', icon: 'scale' },
  { id: 'jail_survivor', title: '铁窗重生', desc: '经历入狱服刑并重获自由（刑满、打点出狱或上诉无罪释放）', icon: 'key' },
];

const parseSeasonRank = (seasonId: string): number => {
  const m = /^S(\d+)$/i.exec(seasonId.trim());
  return m ? Number(m[1]) : 1;
};

/** 判断目标成就的最低赛季要求是否已在指定赛季生效 */
export const isSeasonReached = (minSeason: string | undefined, seasonId: string = currentSeason().id): boolean => {
  if (!minSeason) {
    return true;
  }
  return parseSeasonRank(seasonId) >= parseSeasonRank(minSeason);
};

/** 返回指定赛季生效的全部成就定义（排除尚未开放的未来赛季成就） */
export const activeAchievementsForSeason = (seasonId: string = currentSeason().id): AchievementDef[] =>
  ACHIEVEMENTS.filter((a) => isSeasonReached(a.minSeason, seasonId));

/** 判断某项成就在当前或指定赛季是否可解锁 */
export const isAchievementActiveInSeason = (id: string, seasonId: string = currentSeason().id): boolean => {
  const def = ACHIEVEMENTS.find((a) => a.id === id);
  return Boolean(def && isSeasonReached(def.minSeason, seasonId));
};

/** 返回当前语言下的成就标题与描述 */
export const achievementText = (ach: AchievementDef): { title: string; desc: string } => {
  const translate = i18n.t.bind(i18n) as unknown as (key: string, opts?: Record<string, unknown>) => string;
  const params = { symbol: CURRENCY.symbol, minAge: NEET_MIN_AGE, heirloomCount: HEIRLOOM_COLLECTOR_COUNT };
  return {
    title: translate(`profile:achievement.items.${ach.id}.title`, { ...params, defaultValue: ach.title }),
    desc: translate(`profile:achievement.items.${ach.id}.desc`, { ...params, defaultValue: ach.desc }),
  };
};

/** 成就 id → 解锁时的现实时间（毫秒） */
export type AchievementRecord = Record<string, number>;

export const readAchievements = (): AchievementRecord => {
  try {
    const saved = JSON.parse(localStorage.getItem(ACHIEVEMENTS_KEY) || '{}');
    return saved && typeof saved === 'object' ? saved : {};
  } catch {
    return {};
  }
};

/** 解锁成就；已解锁或尚未在当前赛季开放则忽略。返回是否为新解锁。 */
export const unlockAchievement = (id: string, now: number = Date.now()): boolean => {
  if (!isAchievementActiveInSeason(id)) {
    return false;
  }
  try {
    const record = readAchievements();
    if (record[id]) return false;
    record[id] = now;
    localStorage.setItem(ACHIEVEMENTS_KEY, JSON.stringify(record));
    if (typeof window !== 'undefined' && typeof CustomEvent !== 'undefined') {
      window.dispatchEvent(new CustomEvent(ACHIEVEMENT_EVENT, { detail: id }));
    }
    return true;
  } catch {
    return false;
  }
};

export const formatRealTime = (ms: number) => {
  const d = new Date(ms);
  const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

/** 开发测试工具：一次解锁当前赛季生效的全部成就（不逐条弹提示），返回本次新解锁的数量 */
export const unlockAllForTesting = (now: number = Date.now()): number => {
  try {
    const record = readAchievements();
    let added = 0;
    for (const a of activeAchievementsForSeason()) {
      if (!record[a.id]) {
        record[a.id] = now;
        added++;
      }
    }
    localStorage.setItem(ACHIEVEMENTS_KEY, JSON.stringify(record));
    return added;
  } catch {
    return 0;
  }
};

/** 开发测试工具：清空全部成就 */
export const clearAchievementsForTesting = () => {
  try {
    localStorage.removeItem(ACHIEVEMENTS_KEY);
    localStorage.removeItem(CREDITS_SEEN_KEY);
    localStorage.removeItem(GIFTS_GIVEN_KEY);
  } catch {}
};

// ---------- 赠礼计数（兄友弟恭、手有余香） ----------

/** 累计向家人赠送礼物的次数（背包礼物与现金赠礼都算），跨人生保留 */
export const GIFTS_GIVEN_KEY = 'amigo_gifts_given';
export const GIFT_ACHIEVEMENT_STEPS: Array<[number, string]> = [
  [10, 'gift_10'],
  [100, 'gift_100'],
];

export const readGiftsGiven = (): number => {
  try {
    const n = Number(localStorage.getItem(GIFTS_GIVEN_KEY));
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  } catch {
    return 0;
  }
};

/** 记录赠礼次数，达到门槛时解锁成就；返回新的累计次数 */
export const recordGiftsGiven = (count = 1): number => {
  const total = readGiftsGiven() + Math.max(0, Math.floor(count));
  try {
    localStorage.setItem(GIFTS_GIVEN_KEY, String(total));
  } catch {}
  for (const [need, id] of GIFT_ACHIEVEMENT_STEPS) if (total >= need) unlockAchievement(id);
  return total;
};

// ---------- 致谢名单 ----------

/** 是否已自动播放过致谢名单（只自动播放一次，之后在成就页重播） */
export const CREDITS_SEEN_KEY = 'amigo_credits_seen';
/** 服务器返回的全成就名次缓存 */
export const CREDITS_RANK_KEY = 'amigo_credits_rank';

export const hasAllAchievements = (
  record: AchievementRecord = readAchievements(),
  seasonId: string = currentSeason().id,
) => activeAchievementsForSeason(seasonId).every((a) => !!record[a.id]);
