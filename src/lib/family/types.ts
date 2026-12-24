import { randomTraits } from '../traits';
import { Appearance, seededRng } from '../appearance';
import { OwnedCurio, OwnedHeirloom, VALENTINE_DEFAULT_HEIRLOOMS } from '../heirlooms';

/** 角色性别 */
export type Gender = '男' | '女';

/** 家族成员单月互动类型 */
export type InteractionKind = 'spar' | 'consult' | 'gift';

export const MARRIAGE_MIN_AGE = 18;
export const MARRIAGE_FEE = 1000;
export const DIVORCE_FEE = 1000;
export const SPOUSE_CANDIDATE_COUNT = 10;
export const BIRTH_CHANCE = 0.06;
export const BIRTH_MAX_AGE = 45;
export const MAX_CHILDREN = 6;

/** 每次生育为双胞胎的概率（剩余名额不足 2 人时只生一个） */
export const TWIN_CHANCE = 0.02;
export const GIFT_COST = 500;
export const CONSULT_REWARD_MIN = 200;
export const CONSULT_REWARD_MAX = 800;
export const SPAR_HEALTH_GAIN = 2;
export const AFFINITY_GAIN: Record<InteractionKind, number> = { spar: 2, consult: 1, gift: 5 };
export const SPOUSE_INITIAL_AFFINITY = 80;
export const CHILD_INITIAL_AFFINITY = 90;

/** 兄弟姐妹继承的最低年龄；子嗣继承不限年龄（未成年时由监护人托管一半财产） */
export const HEIR_MIN_AGE = 16;

/** 贵族情人每月生育私生子女的概率 */
export const ILLEGITIMATE_CHANCE = 0.03;
export const LOVER_UPKEEP: Record<string, number> = { noble: 5000, royal: 20000 };

/** 好感度衰减与分家门槛 */
export const AFFINITY_DECAY_PER_MONTH = 1;
export const DISCONTENT_THRESHOLD = 40;
export const SPLIT_AFTER_MONTHS = 12;

/** 分家时带走当家人现金的比例 */
export const SPLIT_CASH_SHARE = 0.1;

/** 初代当家人出生登记与代际传承的起始健康增量 */
export const FOUNDER_START_HEALTH = 50;
export const HEALTH_GAIN_PER_GENERATION = 10;
export const HEALTH_GAIN_IN_EVENT = 5;

/** 家人寿命与后代成家生育规则 */
export const KIN_LIFESPAN_MIN = 60;
export const KIN_LIFESPAN_MAX = 85;
export const CHILD_MARRY_MIN_AGE = 16;
export const CHILD_MARRY_MAX_AGE = 36;
export const CHILD_MARRY_CHANCE = 0.03;
export const MAX_GRANDCHILDREN_PER_CHILD = 4;

/** 仅子女与孙辈（第 1、2 代后代）的成家与生育写入月度提示与家族大事记，控制存档体积与提示频率 */
export const FAMILY_NOTE_MAX_DEPTH = 2;

/** 强制相亲与包办婚姻参数 */
export const MATCHMAKING_MIN_AGE = 30;
export const MATCHMAKING_MAX_DEPTH = 2;
export const MATCHMAKING_FEE = MARRIAGE_FEE;
export const MATCHMAKING_AFFINITY_PENALTY = 15;
export const ARRANGED_CONTENT_CHANCE = 0.03;
export const ARRANGED_DIVORCE_CHANCE = 0.02;
export const ARRANGED_ESTRANGE_CHANCE = 0.01;
export const ARRANGED_CONTENT_AFFINITY = 10;
export const ARRANGED_DIVORCE_AFFINITY = 10;
export const ESTRANGED_AFFINITY_DECAY = 3;

/** 同房与领养参数 */
export const INTIMACY_MULTIPLIER = 3;
export const ADOPTION_MARRIED_YEARS = 20;
export const ADOPTION_FEE = 5000;

/** 子嗣野心与逼宫判定参数 */
export const AMBITION_BASE_MAX = 50;
export const AMBITION_GROWTH_PER_YEAR = 4;
export const COUP_AMBITION = 80;
export const COUP_AFFINITY = 30;
export const COUP_MONTHS = 6;
export const COUP_CLASSES = ['merchant', 'noble'];

export const PLAYER_MEMBER_ID = 'm5';
export const SPOUSE_MEMBER_ID = 'spouse';

/** 未就业子嗣按年龄段的默认身份阶段 */
export const CHILD_STAGES: Array<[number, string]> = [
  [0, '襁褓婴儿'],
  [3, '学龄前'],
  [6, '市立学堂学生'],
  [18, '自立门户'],
];

/** 配偶档案 */
export interface Spouse {
  name: string;
  gender: Gender;
  birthYear: number;
  occupation: string;
  marriedYear: number;
  marriedMonth: number;
  traits?: string[];
  lifespan?: number;
  antibodies?: string[];
  appearance?: Appearance;
}

/** 贵族或皇族已婚当家人结识的情人 */
export interface Lover {
  name: string;
  gender: Gender;
  birthYear: number;
  occupation: string;
  traits?: string[];
  sinceYear: number;
  sinceMonth: number;
}

/** 分家出去的支系记录 */
export interface SplitBranch {
  name: string;
  relation: string;
  year: number;
  month: number;
}

/** 前任配偶记录（含离婚与丧偶） */
export interface FormerSpouse extends Spouse {
  divorcedYear: number;
  divorcedMonth: number;
  widowed?: boolean;
}

/** 包办婚姻磨合状态 */
export type ArrangedStatus = 'pending' | 'content' | 'estranged';

/** 后代节点（递归表示子女、孙辈及更远后代） */
export interface Child {
  id: string;
  name: string;
  gender: Gender;
  birthYear: number;
  birthMonth: number;
  otherParentName?: string;
  otherParentGender?: Gender;
  traits?: string[];
  illegitimate?: boolean;
  lifespan?: number;
  spouse?: Spouse;
  kids?: Child[];
  antibodies?: string[];
  ambition?: number;
  adopted?: boolean;
  appearance?: Appearance;
  arranged?: ArrangedStatus;
}

/** 家族大事记条目 */
export interface FamilyEvent {
  year: number;
  month: number;
  title: string;
  desc: string;
}

/** 亲属类型（相对于当前当家人），用于决定称谓与辈分 */
export type Kin =
  | 'ancestor'
  | 'grandparent'
  | 'granduncle'
  | 'parent'
  | 'uncle'
  | 'sibling'
  | 'cousin'
  | 'nephew'
  | 'grandchild'
  | 'other';

/** 初始族谱成员定义 */
export interface FamilyMemberDef {
  id: string;
  name: string;
  gender: Gender;
  appearance?: Appearance;
  traitIds?: string[];
  kin: Kin;
  chain?: string;
  relation: string;
  generation: string;
  ageOffset: number;
  lifespan: number;
  traveling?: boolean;
  occupationByAge: Array<[number, string]>;
  defaultAffinity: number;
  avatarBg: string;
  desc: string;
  traits: string[];
}

/** 家族出身：阶层、姓氏与初始族谱成员 */
export interface FamilyOrigin {
  classId: string;
  classLabel: string;
  surname: string;
  members: FamilyMemberDef[];
  isValentine?: boolean;
}

/** 家人的工作记录；name 用于在同 id 换人（如再婚）时失效旧记录 */
export interface KinJob {
  name: string;
  status: 'employed' | 'unemployed' | 'retired';
  title: string;
  income: number;
}

/** 持久化的家族状态快照 */
export interface FamilyState {
  affinity: Record<string, number>;
  lastInteraction: Record<string, string>;
  spouse: Spouse | null;
  formerSpouses?: FormerSpouse[];
  children: Child[];
  events: FamilyEvent[];
  origin?: FamilyOrigin;
  lover?: Lover | null;
  discontent?: Record<string, number>;
  splitBranches?: SplitBranch[];
  giftTastes?: Record<string, 'toy' | 'jewelry' | 'antique'>;
  playerIllegitimate?: boolean;
  baseClassId?: string;
  demotionStreak?: number;
  coupStreak?: Record<string, number>;
  intimacyMonth?: number;
  heirlooms?: OwnedHeirloom[];
  /** 拍卖会上拍得的普通古玩（计入家族资产，不计入传家宝收藏） */
  curios?: OwnedCurio[];
  /** 委托拍卖售出的传家宝 ID 列表，用于回流拍卖池 */
  consignedHeirloomIds?: string[];
  jobs?: Record<string, KinJob>;
  startHealth?: number;
}

/** 面向族谱渲染与规则判定的成员视图 */
export interface FamilyMemberView {
  id: string;
  name: string;
  gender: Gender | null;
  kin?: Kin;
  relation: string;
  generation: string;
  level: number;
  depth?: number;
  married?: boolean;
  arranged?: ArrangedStatus;
  income?: number;
  age: number;
  status: '在世' | '已故' | '远游';
  occupation: string;
  affinity: number;
  avatarBg: string;
  desc: string;
  traits: string[];
  isPlayer?: boolean;
  isChild?: boolean;
  parents?: string;
  traitIds?: string[];
  antibodies?: string[];
  ambition?: number;
  appearance?: Appearance;
}

/** 组装族谱视图所需的当前主角与时间上下文 */
export interface FamilyViewParams {
  playerName: string;
  playerGender: string | null;
  playerAge: number;
  playerOccupation: string;
  gameYear: number;
  gameMonth: number;
}

/** 结婚或情人候选人 */
export interface SpouseCandidate {
  name: string;
  gender: Gender;
  age: number;
  occupation: string;
  traits?: string[];
}

/** 可继承家业的候选人 */
export interface HeirCandidate {
  id: string;
  name: string;
  gender: Gender;
  age: number;
  relation: string;
  kind: 'child' | 'grandchild' | 'sibling';
  traits?: string[];
}

/** 传承时的前任当家人信息 */
export interface Predecessor {
  name: string;
  gender: Gender;
  age: number;
  occupation: string;
  appearance?: Appearance;
  traits?: string[];
}

export const INITIAL_FAMILY_STATE: FamilyState = {
  affinity: {},
  lastInteraction: {},
  spouse: null,
  formerSpouses: [],
  children: [],
  events: [],
};

/** 贵族瓦伦丁家族的预设成员（同时作为未记录 origin 字段旧存档的默认家族） */
export const VALENTINE_MEMBERS: FamilyMemberDef[] = [
  {
    id: 'm1',
    name: '亚历山大·瓦伦丁',
    gender: '男',
    kin: 'grandparent',
    relation: '祖父',
    generation: '祖辈',
    ageOffset: 999,
    lifespan: 78,
    occupationByAge: [[0, '帝国前皇家首席工匠']],
    defaultAffinity: 100,
    avatarBg: '#525a66',
    desc: '曾主持设计卡罗尼亚大铁桥，奠定了瓦伦丁家族的社会地位与技术基业。',
    traits: ['皇家勋章', '匠人精神', '遗产继承'],
  },
  {
    id: 'm2',
    name: '维克多·瓦伦丁',
    gender: '男',
    kin: 'parent',
    relation: '父亲',
    generation: '父辈',
    ageOffset: 30,
    lifespan: 74,
    occupationByAge: [[0, '高级机械总工程师']],
    defaultAffinity: 92,
    avatarBg: '#3d6185',
    desc: '现任家族族长，对你寄予厚望，常在机械设计与人生规划上给予悉心指点。',
    traits: ['现任族长', '严肃严谨', '工坊主理'],
  },
  {
    id: 'm3',
    name: '艾琳娜·瓦伦丁',
    gender: '女',
    kin: 'parent',
    relation: '母亲',
    generation: '父辈',
    ageOffset: 27,
    lifespan: 79,
    occupationByAge: [[0, '帝国医学院讲师']],
    defaultAffinity: 98,
    avatarBg: '#a64245',
    desc: '温柔体贴，精通草药与医学，时刻关怀你的健康与身心状态。',
    traits: ['关怀备至', '医疗背景', '理财高手'],
  },
  {
    id: 'm4',
    name: '罗兰·瓦伦丁',
    gender: '男',
    kin: 'uncle',
    relation: '叔叔',
    generation: '父辈',
    ageOffset: 23,
    lifespan: 72,
    traveling: true,
    occupationByAge: [[0, '远洋商队船长']],
    defaultAffinity: 78,
    avatarBg: '#8a6538',
    desc: '性格豪爽不羁，常年穿梭于各大洲贸易港口，时不时寄回稀奇古怪的海外珍品。',
    traits: ['海外商旅', '神秘礼物', '见多识广'],
  },
  {
    id: 'm6',
    name: '莉莉安·瓦伦丁',
    gender: '女',
    kin: 'sibling',
    relation: '妹妹',
    generation: '平辈',
    ageOffset: -4,
    lifespan: 81,
    occupationByAge: [
      [0, '学龄前'],
      [6, '市立学堂学生'],
      [14, '皇家艺术学院学生'],
      [20, '油画家与音乐家'],
    ],
    defaultAffinity: 95,
    avatarBg: '#a1476b',
    desc: '活泼开朗，充满艺术天赋，擅长油画与音乐，是家里的开心果。',
    traits: ['艺术天才', '灵感充沛', '家族团宠'],
  },
  {
    id: 'm7',
    name: '埃里克·瓦伦丁',
    gender: '男',
    kin: 'cousin',
    relation: '堂弟',
    generation: '平辈',
    ageOffset: -7,
    lifespan: 76,
    occupationByAge: [
      [0, '学龄前'],
      [6, '市立学堂学生'],
      [18, '独立发明家'],
    ],
    defaultAffinity: 85,
    avatarBg: '#3d7a63',
    desc: '罗兰叔叔的儿子，极具发明头脑，常常偷偷拆装家里的齿轮钟表。',
    traits: ['鬼马发明家', '好奇心强', '崇拜你'],
  },
];

export const LEGACY_ORIGIN: FamilyOrigin = {
  classId: 'noble',
  classLabel: '贵族',
  surname: '瓦伦丁',
  members: VALENTINE_MEMBERS,
  isValentine: true,
};

/** 瓦伦丁家族预设历史大事记 */
export const ANCESTRAL_CHRONICLES: FamilyEvent[] = [
  { year: 1860, month: 1, title: '皇家工匠勋章', desc: '祖父亚历山大主持大铁桥项目，获得皇室颁发的首席工匠金质勋章。' },
  { year: 1888, month: 1, title: '主导首都给排水改造', desc: '维克多主导首都给排水机械化改建工程，家族社会威望大幅上升。' },
  { year: 1898, month: 1, title: '创立瓦伦丁科技基金', desc: '家族设立专项科技助学基金，资助十余名贫困理工学子。' },
];

/** 读取家族出身，缺省时视为贵族瓦伦丁家族 */
export const getOrigin = (state: FamilyState): FamilyOrigin => state.origin ?? LEGACY_ORIGIN;

/** 读取前任配偶列表 */
export const getFormerSpouses = (state: FamilyState): FormerSpouse[] => state.formerSpouses ?? [];

/** 从候选数组中随机选取一项 */
export const pick = <T,>(list: T[], rng: () => number): T => list[Math.floor(rng() * list.length)];

/** 计算游戏年月的统一索引键（YYYY-MM） */
export const yearMonthKey = (year: number, month: number): string => `${year}-${month < 10 ? '0' + month : month}`;

/** 按出生年月计算在指定游戏年月时的周岁 */
export const ageAt = (birthYear: number, birthMonth: number, year: number, month: number): number =>
  Math.max(0, year - birthYear - (month < birthMonth ? 1 : 0));

/** 确定性字符串哈希，用于为缺少寿命或野心的旧存档成员生成稳定推算值 */
export const hashFamilyId = (id: string): number => {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  }
  return h >>> 0;
};

/** 抽取家人的随机寿命 */
export const rollKinLifespan = (rng: () => number = Math.random): number =>
  KIN_LIFESPAN_MIN + Math.floor(rng() * (KIN_LIFESPAN_MAX - KIN_LIFESPAN_MIN + 1));

const stableLifespan = (id: string): number => KIN_LIFESPAN_MIN + (hashFamilyId(id) % (KIN_LIFESPAN_MAX - KIN_LIFESPAN_MIN + 1));

/** 读取后代寿命（旧存档缺省时按 id 稳定推算） */
export const childLifespan = (c: Child): number => c.lifespan ?? stableLifespan(c.id);

/** 读取配偶寿命（旧存档缺省时按姓名和出生年稳定推算） */
export const spouseLifespan = (s: Spouse): number => s.lifespan ?? stableLifespan(`spouse_${s.name}_${s.birthYear}`);

/** 读取族谱成员的机制特质（旧存档缺省时按 id 与姓名稳定生成） */
export const defTraitIds = (def: FamilyMemberDef): string[] =>
  def.traitIds ?? randomTraits(seededRng(`traits_${def.id}_${def.name}`));

/** 读取这位家人当前适用的工作记录；无记录或同 id 已换人时返回 undefined */
export const kinJobOf = (state: FamilyState, id: string, name: string): KinJob | undefined => {
  const job = state.jobs?.[id];
  return job && job.name === name ? job : undefined;
};

/** 计算继承人接任时的起始健康（按代际递增，大事件期间出生减半增长） */
export const heirStartHealth = (previousStart: number | undefined, generations: number, bornInEvent: boolean): number => {
  const base = previousStart ?? FOUNDER_START_HEALTH;
  if (generations <= 0) {
    return base;
  }
  const gain =
    HEALTH_GAIN_PER_GENERATION * generations -
    (bornInEvent ? HEALTH_GAIN_PER_GENERATION - HEALTH_GAIN_IN_EVENT : 0);
  return Math.min(100, base + gain);
};

/** 计算子嗣当前的野心值（含成年后「野心勃勃」特质的年度增长） */
export const childAmbition = (c: Child, year: number, month: number): number => {
  const base = c.ambition ?? hashFamilyId(c.id) % (AMBITION_BASE_MAX + 1);
  const age = ageAt(c.birthYear, c.birthMonth, year, month);
  const growth = (c.traits ?? []).includes('ambitious') && age > 18 ? (age - 18) * AMBITION_GROWTH_PER_YEAR : 0;
  return Math.min(100, base + growth);
};

/** 读取家族持有的传家宝（旧存档瓦伦丁家族默认持有三件祖传宝物） */
export const getHeirlooms = (state: FamilyState): OwnedHeirloom[] =>
  state.heirlooms ?? (getOrigin(state).isValentine ? VALENTINE_DEFAULT_HEIRLOOMS : []);

/** 读取家族持有的普通古玩列表 */
export const getCurios = (state: FamilyState): OwnedCurio[] => state.curios ?? [];

/** 读取已委托拍卖售出、等待回流拍卖池的传家宝 ID 列表 */
export const getConsignedHeirloomIds = (state: FamilyState): string[] => state.consignedHeirloomIds ?? [];

/** 将新传家宝加入家族收藏，已拥有同 id 传家宝时忽略；若此前曾售出则移出回流池 */
export const addHeirloom = (state: FamilyState, item: OwnedHeirloom): FamilyState => {
  const current = getHeirlooms(state);
  if (current.some((h) => h.id === item.id)) {
    return state;
  }
  const consigned = getConsignedHeirloomIds(state).filter((id) => id !== item.id);
  return {
    ...state,
    heirlooms: [...current, item],
    ...(consigned.length !== (state.consignedHeirloomIds?.length ?? 0) ? { consignedHeirloomIds: consigned } : {}),
  };
};

/** 委托拍卖售出传家宝：移出家族收藏并记入回流拍卖池 */
export const removeHeirloom = (state: FamilyState, heirloomId: string): FamilyState => {
  const current = getHeirlooms(state);
  if (!current.some((h) => h.id === heirloomId)) {
    return state;
  }
  const consigned = getConsignedHeirloomIds(state);
  const nextConsigned = consigned.includes(heirloomId) ? consigned : [...consigned, heirloomId];
  return {
    ...state,
    heirlooms: current.filter((h) => h.id !== heirloomId),
    consignedHeirloomIds: nextConsigned,
  };
};

/** 将拍得的普通古玩记入家族资产 */
export const addCurio = (state: FamilyState, curio: OwnedCurio): FamilyState => ({
  ...state,
  curios: [...getCurios(state), curio],
});

/** 修改直系子嗣姓名 */
export const renameChild = (state: FamilyState, childId: string, name: string): FamilyState => ({
  ...state,
  children: state.children.map((c) => (c.id === childId ? { ...c, name } : c)),
});

/** 家族阶层晋升并记录大事记 */
export const promoteFamily = (
  state: FamilyState,
  classId: string,
  classLabel: string,
  year: number,
  month: number,
  reason: string,
): FamilyState => {
  const origin = getOrigin(state);
  return {
    ...state,
    baseClassId: state.baseClassId ?? origin.classId,
    demotionStreak: 0,
    origin: { ...origin, classId, classLabel },
    events: [
      ...state.events,
      { year, month, title: `跻身${classLabel}`, desc: `${origin.surname}家族由${origin.classLabel}晋升为${classLabel}。${reason}` },
    ],
  };
};

/** 家族资产长期缩水后的阶层降级并记录大事记 */
export const demoteFamily = (
  state: FamilyState,
  classId: string,
  classLabel: string,
  year: number,
  month: number,
): FamilyState => {
  const origin = getOrigin(state);
  return {
    ...state,
    demotionStreak: 0,
    origin: { ...origin, classId, classLabel },
    events: [
      ...state.events,
      { year, month, title: '家道中落', desc: `${origin.surname}家族资产长期缩水，由${origin.classLabel}跌回${classLabel}。` },
    ],
  };
};

/** 1920 年政权更迭废除贵族与皇室特权：贵族与皇族降为平民并清除贵族专属状态 */
export const abolishNobility = (
  state: FamilyState,
  year: number,
  month: number,
): { state: FamilyState; changed: boolean; previousClassId: string; previousClassLabel: string } => {
  const origin = getOrigin(state);
  if (origin.classId !== 'noble' && origin.classId !== 'royal') {
    return { state, changed: false, previousClassId: origin.classId, previousClassLabel: origin.classLabel };
  }
  return {
    changed: true,
    previousClassId: origin.classId,
    previousClassLabel: origin.classLabel,
    state: {
      ...state,
      baseClassId: 'commoner',
      demotionStreak: 0,
      lover: null,
      coupStreak: {},
      origin: { ...origin, classId: 'commoner', classLabel: '平民' },
      events: [
        ...state.events,
        {
          year,
          month,
          title: '贵族与皇室特权废除',
          desc: `阿米诺斯苏维埃人民共和国成立后废除旧爵位与特权，${origin.surname}家族由${origin.classLabel}降为平民。`,
        },
      ],
    },
  };
};

/** 按游戏年月汇总并排序截止当月的家族大事记 */
export const buildChronicles = (state: FamilyState, gameYear: number, gameMonth: number): FamilyEvent[] =>
  [...(getOrigin(state).isValentine ? ANCESTRAL_CHRONICLES : []), ...state.events]
    .filter((e) => e.year < gameYear || (e.year === gameYear && e.month <= gameMonth))
    .sort((a, b) => a.year - b.year || a.month - b.month);
