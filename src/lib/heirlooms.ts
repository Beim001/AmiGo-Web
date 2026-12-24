import { CURRENCY } from '../data/seasons';
import i18n from '../i18n';
// 传家宝：
// - 获得途径：拍卖会（随机开办，需门票或受邀）、「机遇」推演事件
// - 按品质提供声望加成（普通 +1 / 稀有 +2 / 史诗 +4 / 传说 +8），出售时扣回
// - 估价计入家族资产净值，件数计入家族排行影响力；家族传承时保留
// - 瓦伦丁祖传三件不可出售；其余传家宝可在拍卖会上委托拍卖并回流拍卖池
// - 可拍卖传家宝不足或拍空时，拍卖会以普通古玩补足（计入家族资产，不计入传家宝收藏）

export type HeirloomQuality = '普通' | '稀有' | '史诗' | '传说';

export interface HeirloomDef {
  id: string;
  name: string;
  quality: HeirloomQuality;
  desc: string;
  /** 象征意义（展示用） */
  meaning: string;
  /** 估价（₽），计入家族资产 */
  value: number;
  icon: 'crown' | 'building' | 'shield' | 'medal' | 'watch' | 'ring' | 'book' | 'sword' | 'gem' | 'scroll' | 'vase' | 'map';
  /** 是否会默认出现在拍卖会上 */
  auctionable: boolean;
}

/** 瓦伦丁家族祖传三件：不可委托拍卖出售 */
export const VALENTINE_ANCESTRAL_IDS = ['valentine_watch', 'valentine_deed', 'valentine_badge'] as const;

/** 各品质传家宝提供的声望加成（获得时增加，委托出售时扣回） */
export const HEIRLOOM_REPUTATION: Record<HeirloomQuality, number> = {
  普通: 1,
  稀有: 2,
  史诗: 4,
  传说: 8,
};

/** 委托拍卖成交价区间与拍卖行佣金比例 */
export const CONSIGN_MIN_RATIO = 0.7;
export const CONSIGN_MAX_RATIO = 1.1;
export const CONSIGN_COMMISSION = 0.1;

/** 普通古玩定义（拍卖会传家宝不足时的替代拍品，计入家族资产但不计入传家宝收藏） */
export interface CurioDef {
  id: string;
  name: string;
  desc: string;
  value: number;
}

/** 家族已购入的普通古玩记录 */
export interface OwnedCurio {
  uid: string;
  id: string;
  year: number;
  month: number;
  paid: number;
  value: number;
}

export const CURIOS: CurioDef[] = [
  { id: 'curio_candlestick', name: '镀银三叉烛台', desc: '造型典雅的旧式银镀烛台，常摆在贵族客厅长桌上。', value: 18000 },
  { id: 'curio_snuffbox', name: '珐琅鼻烟盒', desc: '盒盖饰有细腻彩釉花卉纹样的收藏级鼻烟盒。', value: 26000 },
  { id: 'curio_tapestry', name: '高加索羊毛挂毯', desc: '手工编织的几何纹样羊毛挂毯，色泽厚重耐久。', value: 42000 },
  { id: 'curio_clock', name: '黄铜壁炉座钟', desc: '雕花黄铜外壳的机械座钟，走时沉稳准确。', value: 58000 },
  { id: 'curio_painting', name: '布津港风景油画', desc: '描绘十九世纪布津港冬日帆影的画廊原作。', value: 85000 },
  { id: 'curio_chess', name: '象牙雕花国际象棋', desc: '成套精雕细琢的古董象棋，配胡桃木棋盘匣。', value: 120000 },
];

export const HEIRLOOMS: HeirloomDef[] = [
  // 瓦伦丁家族原有的三件
  { id: 'valentine_watch', name: '皇家工匠怀表', quality: '史诗', icon: 'watch', value: 800000, auctionable: false, desc: '祖父传承下来的金质双齿轮怀表，刻有皇家徽章。', meaning: '瓦伦丁匠艺传承的信物' },
  { id: 'valentine_deed', name: '瓦伦丁工坊地契', quality: '稀有', icon: 'building', value: 1500000, auctionable: false, desc: '首都中央大街7号机械工坊的地契与产权文书。', meaning: '家族产业的根基' },
  { id: 'valentine_badge', name: '名流社交勋章', quality: '稀有', icon: 'shield', value: 300000, auctionable: false, desc: '帝国皇室授予瓦伦丁家族的勋章，象征名门荣誉。', meaning: '名门荣誉的象征' },

  // 机遇事件
  { id: 'army_medal', name: '帝国军功勋章', quality: '稀有', icon: 'medal', value: 60000, auctionable: false, desc: '服役期间因作战英勇而获授的银质勋章。', meaning: '保家卫国的荣光' },
  { id: 'rescue_ring', name: '贵族谢恩戒指', quality: '稀有', icon: 'ring', value: 120000, auctionable: false, desc: '救下落水的贵族小姐后，对方家族赠予的家徽戒指。', meaning: '一段义举的见证' },
  { id: 'antique_watch', name: '古董航海怀表', quality: '普通', icon: 'watch', value: 30000, auctionable: true, desc: '旧货摊上淘来的航海怀表，表盖内刻着一艘帆船。', meaning: '慧眼识珠' },
  { id: 'kin_locket', name: '银质家族怀坠', quality: '稀有', icon: 'gem', value: 150000, auctionable: false, desc: '远房老亲临终托人送来的鎏银怀坠，内嵌早年手绘的家族纹样。', meaning: '血脉相承的牵挂' },
  { id: 'cellar_goblet', name: '古铜鎏金圣杯', quality: '史诗', icon: 'vase', value: 650000, auctionable: false, desc: '翻修老宅地窖夹墙时挖出的圣阿米诺斯旧制鎏金圣杯，工艺精湛。', meaning: '岁月的馈赠' },
  { id: 'caravan_astrolabe', name: '丝路黄铜星盘', quality: '稀有', icon: 'map', value: 280000, auctionable: false, desc: '从过境商队手中换来的波斯古制黄铜星盘，刻度仍清晰可辨。', meaning: '远方的视野' },

  // 拍卖会（含古董航海怀表共 15 件可拍卖传家宝）
  { id: 'persian_vase', name: '波斯青金石花瓶', quality: '稀有', icon: 'vase', value: 200000, auctionable: true, desc: '据说出自第一次波阿战争后波斯宫廷流出的珍藏。', meaning: '异域珍宝' },
  { id: 'khan_sword', name: '汗国镶金弯刀', quality: '史诗', icon: 'sword', value: 900000, auctionable: true, desc: '达尔米莱克汗国旧物，刀柄镶有红宝石。', meaning: '草原的记忆' },
  { id: 'old_map', name: '圣阿米诺斯帝国古地图', quality: '史诗', icon: 'map', value: 1200000, auctionable: true, desc: '绘制于卡罗尼亚建国之前的羊皮古地图。', meaning: '故土的轮廓' },
  { id: 'epic_manuscript', name: '《伊巴什史诗》手抄本', quality: '传说', icon: 'book', value: 5000000, auctionable: true, desc: '流传数百年的伊巴什史诗古抄本，存世极少。', meaning: '民族记忆的传承' },
  { id: 'amber_necklace', name: '里海琥珀项链', quality: '普通', icon: 'gem', value: 50000, auctionable: true, desc: '里海沿岸出产的蜜蜡琥珀，色泽温润。', meaning: '家人的祝福' },
  { id: 'imperial_edict', name: '纳海王朝敕令卷轴', quality: '传说', icon: 'scroll', value: 8000000, auctionable: true, desc: '盖有帝皇玉玺的敕令原件，流落民间多年。', meaning: '王朝兴衰的见证' },
  { id: 'silver_tea_set', name: '俄式银质茶炊', quality: '普通', icon: 'vase', value: 40000, auctionable: true, desc: '图拉工匠打造的银质茶炊，配整套茶具。', meaning: '待客之道' },
  { id: 'royal_crown_jewel', name: '宝冠遗珠', quality: '传说', icon: 'crown', value: 12000000, auctionable: true, desc: '据传是某位汗王宝冠上脱落的明珠。', meaning: '无上的尊荣' },
  { id: 'bujin_porcelain', name: '布津蓝釉瓷盘', quality: '普通', icon: 'vase', value: 60000, auctionable: true, desc: '布津皇家官窑烧制的蓝釉纹章大盘，釉色清亮。', meaning: '烟火与雅趣' },
  { id: 'strait_compass', name: '海峡航海六分仪', quality: '普通', icon: 'map', value: 80000, auctionable: true, desc: '卡罗尼亚海峡老船长遗留的黄铜六分仪，历经百次远航。', meaning: '行稳致远' },
  { id: 'cavalry_saber', name: '御林骑兵礼剑', quality: '稀有', icon: 'sword', value: 360000, auctionable: true, desc: '卡罗尼亚近卫骑兵团仪仗礼剑，剑鞘雕有双头鹰浮纹。', meaning: '荣光与守护' },
  { id: 'royal_brooch', name: '皇后祖母绿胸针', quality: '史诗', icon: 'gem', value: 1600000, auctionable: true, desc: '镶嵌乌拉尔祖母绿的宫廷胸针，曾随旧朝贵族流落民间。', meaning: '华贵与风范' },
  { id: 'chronicle_codex', name: '《卡罗尼亚编年志》孤本', quality: '史诗', icon: 'book', value: 2200000, auctionable: true, desc: '羊皮精装的帝国早期编年史孤本，卷首绘有金箔徽记。', meaning: '鉴往知来' },
  { id: 'imperial_scepter', name: '圣阿米诺斯仪仗权杖', quality: '传说', icon: 'crown', value: 9500000, auctionable: true, desc: '旧帝国加冕典礼所用的鎏金权杖残件，镶满红蓝宝石。', meaning: '鼎盛的回响' },
];

export const QUALITY_STYLE: Record<HeirloomQuality, string> = {
  普通: 'bg-gray-800/80 text-gray-300 border-gray-500',
  稀有: 'bg-blue-900/80 text-blue-300 border-blue-500',
  史诗: 'bg-purple-900/80 text-purple-300 border-purple-500',
  传说: 'bg-amber-900/80 text-amber-300 border-amber-500',
};

export const heirloomById = (id: string) => HEIRLOOMS.find((h) => h.id === id);

export const curioById = (id: string) => CURIOS.find((c) => c.id === id);

/** 判断传家宝是否允许委托拍卖出售（瓦伦丁祖传三件不可售） */
export const isSellableHeirloom = (id: string): boolean => {
  if (!heirloomById(id)) {
    return false;
  }
  return !(VALENTINE_ANCESTRAL_IDS as readonly string[]).includes(id);
};

/** 返回单件传家宝对应的品质声望加成 */
export const heirloomReputationOf = (id: string): number => {
  const def = heirloomById(id);
  return def ? HEIRLOOM_REPUTATION[def.quality] : 0;
};

/** 汇总家族普通古玩的总估价 */
export const curiosValue = (owned: OwnedCurio[]): number =>
  owned.reduce((sum, item) => sum + (item.value || curioById(item.id)?.value || 0), 0);

/** 返回当前语言下的普通古玩名称与描述 */
export const curioText = (id: string): { name: string; desc: string } => {
  const def = curioById(id);
  const translate = i18n.t.bind(i18n) as unknown as (key: string, opts?: Record<string, unknown>) => string;
  return {
    name: translate(`family:curioItems.${id}.name`, { defaultValue: def?.name ?? id }),
    desc: translate(`family:curioItems.${id}.desc`, { defaultValue: def?.desc ?? '' }),
  };
};

/** 委托拍卖结果 */
export type ConsignResult =
  | {
      ok: true;
      heirloom: HeirloomDef;
      hammerPrice: number;
      commission: number;
      netProceeds: number;
      reputationLoss: number;
    }
  | { ok: false; reason: 'not_found' | 'ancestral' };

/** 委托拍卖已拥有的传家宝：按估价 70%–110% 成交并扣除 10% 佣金 */
export const consignHeirloom = (id: string, rng: () => number = Math.random): ConsignResult => {
  const heirloom = heirloomById(id);
  if (!heirloom) {
    return { ok: false, reason: 'not_found' };
  }
  if (!isSellableHeirloom(id)) {
    return { ok: false, reason: 'ancestral' };
  }
  const ratio = CONSIGN_MIN_RATIO + rng() * (CONSIGN_MAX_RATIO - CONSIGN_MIN_RATIO);
  const hammerPrice = Math.round(heirloom.value * ratio);
  const commission = Math.round(hammerPrice * CONSIGN_COMMISSION);
  const netProceeds = hammerPrice - commission;
  return {
    ok: true,
    heirloom,
    hammerPrice,
    commission,
    netProceeds,
    reputationLoss: HEIRLOOM_REPUTATION[heirloom.quality],
  };
};

/** 返回当前语言下的传家宝名称、描述与寓意 */
export const heirloomText = (id: string): { name: string; desc: string; meaning: string } => {
  const def = heirloomById(id);
  const translate = i18n.t.bind(i18n) as unknown as (key: string, opts?: Record<string, unknown>) => string;
  return {
    name: translate(`family:heirloomItems.${id}.name`, { defaultValue: def?.name ?? id }),
    desc: translate(`family:heirloomItems.${id}.desc`, { defaultValue: def?.desc ?? '' }),
    meaning: translate(`family:heirloomItems.${id}.meaning`, { defaultValue: def?.meaning ?? '' }),
  };
};

/** 返回当前语言下的传家宝品质标签 */
export const heirloomQualityLabel = (quality: HeirloomQuality): string => i18n.t(`family:heirloomQuality.${quality}`);

/** 返回当前语言下的传家宝来源标签 */
export const heirloomSourceLabel = (source: string): string => {
  const translate = i18n.t.bind(i18n) as unknown as (key: string, opts?: Record<string, unknown>) => string;
  return translate(`family:heirloomSource.${source}`, { defaultValue: source });
};

export interface OwnedHeirloom {
  id: string;
  /** 获得途径，例如「拍卖会」「参军」「祖传」 */
  source: string;
  year: number;
  month: number;
  /** 保管人（展示用） */
  keeper?: string;
  /** 获得时是否已发放品质声望加成（旧存档遗留传家宝缺省为 false，出售时不净扣声望） */
  repGranted?: boolean;
}

export const VALENTINE_DEFAULT_HEIRLOOMS: OwnedHeirloom[] = [
  { id: 'valentine_watch', source: '祖传', year: 1860, month: 1, keeper: '维克多 (父亲)' },
  { id: 'valentine_deed', source: '祖传', year: 1860, month: 1, keeper: '家族共有' },
  { id: 'valentine_badge', source: '祖传', year: 1860, month: 1, keeper: '当家人' },
];

export const heirloomsValue = (owned: OwnedHeirloom[]) => owned.reduce((s, o) => s + (heirloomById(o.id)?.value ?? 0), 0);

// ---------- 拍卖会 ----------

/** 每月开办拍卖会的概率 */
export const AUCTION_CHANCE = 0.12;
export const TICKET_PRICE = 2000;
/** 受邀条件：贵族、皇族，或声望 ≥ 40 */
export const INVITE_REPUTATION = 40;
export const LOTS_PER_AUCTION = 3;

export interface AuctionLot {
  heirloomId: string;
  /** true 表示该拍品为普通古玩而非传家宝（买入后计入家族资产，不进入传家宝收藏） */
  isCurio?: boolean;
  startPrice: number;
  /** 其他竞买人愿意出的最高价（不公开） */
  rivalMax: number;
  /** 'open' 竞拍中 / 'won' 拍得 / 'lost' 落败或放弃 */
  status: 'open' | 'won' | 'lost';
  paid?: number;
  /** 当前最高出价（还没人出价时等于起拍价） */
  currentPrice?: number;
  /** 当前领先者 */
  leader?: 'player' | 'rival' | null;
  /** 一口价：直接买下 */
  buyout?: number;
  /** 每次最少加价 */
  increment?: number;
}

export interface Auction {
  year: number;
  month: number;
  invited: boolean;
  /** 是否已取得入场资格（受邀或已买门票） */
  admitted: boolean;
  lots: AuctionLot[];
}

export const AUCTION_KEY = 'amigo_auction';

export const isInvited = (classId: string, reputation: number) =>
  classId === 'noble' || classId === 'royal' || reputation >= INVITE_REPUTATION;

const createLotFromItem = (id: string, value: number, isCurio: boolean, rng: () => number): AuctionLot => ({
  heirloomId: id,
  ...(isCurio ? { isCurio: true } : {}),
  startPrice: Math.round(value * START_RATIO),
  rivalMax: Math.round(value * (0.8 + rng() * 0.7)),
  status: 'open',
  currentPrice: Math.round(value * START_RATIO),
  leader: null,
  buyout: Math.round(value * BUYOUT_RATIO),
  increment: Math.max(100, Math.round(value * INCREMENT_RATIO)),
});

/** 获取拍品对应的物品信息（兼容传家宝与普通古玩） */
export const auctionLotItem = (
  lot: Pick<AuctionLot, 'heirloomId' | 'isCurio'>,
): { id: string; value: number; isCurio: boolean; quality?: HeirloomQuality; rawName: string } | null => {
  if (lot.isCurio) {
    const curio = curioById(lot.heirloomId);
    if (!curio) {
      return null;
    }
    return { id: curio.id, value: curio.value, isCurio: true, rawName: curio.name };
  }
  const heirloom = heirloomById(lot.heirloomId);
  if (heirloom) {
    return {
      id: heirloom.id,
      value: heirloom.value,
      isCurio: false,
      quality: heirloom.quality,
      rawName: heirloom.name,
    };
  }
  const curioFallback = curioById(lot.heirloomId);
  if (curioFallback) {
    return { id: curioFallback.id, value: curioFallback.value, isCurio: true, rawName: curioFallback.name };
  }
  return null;
};

/** 生成一场拍卖会：优先从未拥有的可拍卖传家宝（含委托售出回流池）中抽取，不足 3 件时用普通古玩补足 */
export const generateAuction = (
  year: number,
  month: number,
  ownedIds: string[],
  invited: boolean,
  rng: () => number = Math.random,
  consignedIds: string[] = [],
): Auction => {
  const consignedSet = new Set(consignedIds);
  const pool = HEIRLOOMS.filter((h) => (h.auctionable || consignedSet.has(h.id)) && !ownedIds.includes(h.id));
  const pickedHeirlooms: HeirloomDef[] = [];
  const candidates = [...pool];
  while (pickedHeirlooms.length < LOTS_PER_AUCTION && candidates.length > 0) {
    pickedHeirlooms.push(candidates.splice(Math.floor(rng() * candidates.length), 1)[0]);
  }
  const lots: AuctionLot[] = pickedHeirlooms.map((h) => createLotFromItem(h.id, h.value, false, rng));

  const curioCandidates = [...CURIOS];
  while (lots.length < LOTS_PER_AUCTION && curioCandidates.length > 0) {
    const curio = curioCandidates.splice(Math.floor(rng() * curioCandidates.length), 1)[0];
    lots.push(createLotFromItem(curio.id, curio.value, true, rng));
  }

  return {
    year,
    month,
    invited,
    admitted: invited,
    lots,
  };
};

// ---------- 加价竞拍 ----------
// 起拍价为估价 60%，一口价为估价 160%，每次至少加价估价的 5%。
// 玩家出价后，其他竞买人若还愿意出更高价就会跟价（不超过他们的心理价位）；没人再跟则按玩家的出价落槌。

export const START_RATIO = 0.6;
export const BUYOUT_RATIO = 1.6;
export const INCREMENT_RATIO = 0.05;

/** 兼容旧存档：补全加价竞拍需要的字段 */
export const normalizeLot = (lot: AuctionLot): Required<Omit<AuctionLot, 'paid' | 'isCurio'>> & { paid?: number; isCurio?: boolean } => {
  const item = auctionLotItem(lot);
  const value = item?.value ?? lot.startPrice / START_RATIO;
  return {
    ...lot,
    currentPrice: lot.currentPrice ?? lot.startPrice,
    leader: lot.leader ?? null,
    buyout: lot.buyout ?? Math.round(value * BUYOUT_RATIO),
    increment: lot.increment ?? Math.max(100, Math.round(value * INCREMENT_RATIO)),
  };
};

/** 玩家这一轮最少要出多少 */
export const minNextBid = (lot: AuctionLot): number => {
  const l = normalizeLot(lot);
  return l.leader === null ? l.startPrice : l.currentPrice + l.increment;
};

export interface RaiseResult {
  lot: AuctionLot;
  /** 'won' 落槌拍得；'outbid' 被其他竞买人反超；'error' 出价无效 */
  outcome: 'won' | 'outbid' | 'error';
  error?: string;
}

/** 加价：出价 ≥ 最低加价；达到一口价按一口价成交 */
export const raiseBid = (lot: AuctionLot, bid: number): RaiseResult => {
  const l = normalizeLot(lot);
  if (l.status !== 'open') {
    return { lot, outcome: 'error', error: i18n.t('auction:errors.closed') };
  }
  if (l.leader === 'player') {
    return { lot, outcome: 'error', error: i18n.t('auction:errors.alreadyLeading') };
  }
  const min = minNextBid(l);
  if (!Number.isFinite(bid) || bid < min) {
    return { lot, outcome: 'error', error: i18n.t('auction:errors.tooLow', { min: min.toLocaleString(), symbol: CURRENCY.symbol }) };
  }
  if (bid >= l.buyout) {
    return buyoutLot(l);
  }
  if (l.rivalMax > bid) {
    // 其他竞买人跟价：在玩家出价上加一档，但不超过心理价位
    const counter = Math.min(l.rivalMax, bid + l.increment);
    return { lot: { ...l, currentPrice: counter, leader: 'rival' }, outcome: 'outbid' };
  }
  return { lot: { ...l, currentPrice: bid, leader: 'player', status: 'won', paid: bid }, outcome: 'won' };
};

/** 一口价直接买下 */
export const buyoutLot = (lot: AuctionLot): RaiseResult => {
  const l = normalizeLot(lot);
  if (l.status !== 'open') {
    return { lot, outcome: 'error', error: i18n.t('auction:errors.closed') };
  }
  return { lot: { ...l, currentPrice: l.buyout, leader: 'player', status: 'won', paid: l.buyout }, outcome: 'won' };
};

/** 放弃：拍品由其他竞买人拍走 */
export const passLot = (lot: AuctionLot): AuctionLot => ({ ...normalizeLot(lot), status: 'lost', leader: 'rival' });

/** 封闭式出价（旧规则，保留给旧代码与测试）：出价不低于起拍价；不低于其他竞买人的最高出价即拍得 */
export const placeBid = (lot: AuctionLot, bid: number): { lot: AuctionLot; won: boolean; error?: string } => {
  if (lot.status !== 'open') {
    return { lot, won: false, error: i18n.t('auction:errors.closed') };
  }
  if (!Number.isFinite(bid) || bid < lot.startPrice) {
    return { lot, won: false, error: i18n.t('auction:errors.belowStart', { start: lot.startPrice.toLocaleString(), symbol: CURRENCY.symbol }) };
  }
  const won = bid >= lot.rivalMax;
  return { lot: { ...lot, status: won ? 'won' : 'lost', paid: won ? bid : undefined }, won };
};
