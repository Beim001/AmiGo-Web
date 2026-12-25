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
  /** 传家宝由来与历史典故（详情弹窗展示） */
  origin: string;
  /** 象征意义（展示用） */
  meaning: string;
  /** 估价（₽），计入家族资产 */
  value: number;
  icon: 'crown' | 'building' | 'shield' | 'medal' | 'watch' | 'ring' | 'book' | 'sword' | 'gem' | 'scroll' | 'vase' | 'map';
  /** 是否会默认出现在拍卖会上 */
  auctionable: boolean;
  /** 未来时代剧情预告键（例如阿米联邦共和国时期可触发的专属剧情） */
  futureStoryKey?: 'federal_tribute';
}

/** 瓦伦丁家族祖传三件：不可委托拍卖出售 */
export const VALENTINE_ANCESTRAL_IDS = ['valentine_watch', 'valentine_deed', 'valentine_badge'] as const;

/** 《战国传》双版本 ID（古术伊语本与古阿米诺斯语本） */
export const ZHANGUO_HEIRLOOM_IDS = ['zhanguo_shuyi', 'zhanguo_old_aminoac'] as const;

/** 4 部古代典籍传家宝 ID */
export const SCRIPTURE_HEIRLOOM_IDS = [
  'zhanguo_shuyi',
  'zhanguo_old_aminoac',
  'dongtu_architecture',
  'yuantian_scripture',
] as const;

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
  {
    id: 'valentine_watch',
    name: '皇家工匠怀表',
    quality: '史诗',
    icon: 'watch',
    value: 800000,
    auctionable: false,
    desc: '祖父传承下来的金质双齿轮怀表，刻有皇家徽章。',
    origin: '1860 年祖父亚历山大主持卡罗尼亚大铁桥竣工后，皇室特命宫廷钟表师以纯金与双擒纵齿轮铸造此表赐予瓦伦丁家，作为家族工匠技艺与荣光的世代信物。',
    meaning: '瓦伦丁匠艺传承的信物',
  },
  {
    id: 'valentine_deed',
    name: '瓦伦丁工坊地契',
    quality: '稀有',
    icon: 'building',
    value: 1500000,
    auctionable: false,
    desc: '首都中央大街7号机械工坊的地契与产权文书。',
    origin: '卡罗尼亚工业兴起初期，瓦伦丁家倾尽积蓄买下首都中央大街 7 号临街厂房并获内务署永业红印，数代机械师皆由此起家。',
    meaning: '家族产业的根基',
  },
  {
    id: 'valentine_badge',
    name: '名流社交勋章',
    quality: '稀有',
    icon: 'shield',
    value: 300000,
    auctionable: false,
    desc: '帝国皇室授予瓦伦丁家族的勋章，象征名门荣誉。',
    origin: '瓦伦丁家多次资助首都市政工程与理工助学，帝国礼部遂颁授鎏金盾徽勋章，准许家族当家佩戴出席宫廷冬宴。',
    meaning: '名门荣誉的象征',
  },

  // 机遇事件
  {
    id: 'army_medal',
    name: '帝国军功勋章',
    quality: '稀有',
    icon: 'medal',
    value: 60000,
    auctionable: false,
    desc: '服役期间因作战英勇而获授的银质勋章。',
    origin: '南方边境战事吃紧时，军部以纯银浇铸此章嘉奖阵前立功的志愿兵，背面錾有服役部队番号与授勋年份。',
    meaning: '保家卫国的荣光',
  },
  {
    id: 'rescue_ring',
    name: '贵族谢恩戒指',
    quality: '稀有',
    icon: 'ring',
    value: 120000,
    auctionable: false,
    desc: '救下落水的贵族小姐后，对方家族赠予的家徽戒指。',
    origin: '一次湍急河岸的舍身相救后，受恩贵族家主亲手褪下镌刻家族纹章的印戒相赠，以此铭记这份救命情谊。',
    meaning: '一段义举的见证',
  },
  {
    id: 'antique_watch',
    name: '古董航海怀表',
    quality: '普通',
    icon: 'watch',
    value: 30000,
    auctionable: true,
    desc: '旧货摊上淘来的航海怀表，表盖内刻着一艘帆船。',
    origin: '原属十八世纪末往来里海与海峡的远洋商船大副，几经转手落入旧货摊尘封多年，因慧眼识珠而重见天日。',
    meaning: '慧眼识珠',
  },
  {
    id: 'kin_locket',
    name: '银质家族怀坠',
    quality: '稀有',
    icon: 'gem',
    value: 150000,
    auctionable: false,
    desc: '远房老亲临终托人送来的鎏银怀坠，内嵌早年手绘的家族纹样。',
    origin: '早年迁往南方谋生的远房长辈珍藏此坠半生，临终立嘱托管家千里转交本家后人，盼族脉虽隔山海而不忘根源。',
    meaning: '血脉相承的牵挂',
  },
  {
    id: 'cellar_goblet',
    name: '古铜鎏金圣杯',
    quality: '史诗',
    icon: 'vase',
    value: 650000,
    auctionable: false,
    desc: '翻修老宅地窖夹墙时挖出的圣阿米诺斯旧制鎏金圣杯，工艺精湛。',
    origin: '据纹饰考证系圣阿米诺斯帝国时期贵族祭礼器皿，昔年战乱中被人封藏于老宅地窖夹墙之内，百余年后因修缮重现人间。',
    meaning: '岁月的馈赠',
  },
  {
    id: 'caravan_astrolabe',
    name: '丝路黄铜星盘',
    quality: '稀有',
    icon: 'map',
    value: 280000,
    auctionable: false,
    desc: '从过境商队手中换来的波斯古制黄铜星盘，刻度仍清晰可辨。',
    origin: '出自波斯伊斯法罕天文工坊，曾伴随里海南岸商旅穿越戈壁与山隘，用以测算星位与绿洲方位。',
    meaning: '远方的视野',
  },
  {
    id: 'zhanguo_shuyi',
    name: '《战国传》（古术伊语本）',
    quality: '传说',
    icon: 'scroll',
    value: 9000000,
    auctionable: false,
    futureStoryKey: 'federal_tribute',
    desc: '以古术伊语写就的百国乱战时期古朴传记原初传本，存世极为稀罕。',
    origin: '一本记载了百国乱战时期各个国家以及其重大事件的古朴传记。其作者在今日已经不可考究，原本由古术伊语书写，后在阿龙帝国时期被学者翻译为古阿米诺斯语，在近代被学者们翻译成标准阿米诺斯语，最终成为现代阿米诺斯人对该年代考究的重要材料。此卷为流传于世的古术伊语传本。',
    meaning: '乱世史乘的源头',
  },
  {
    id: 'zhanguo_old_aminoac',
    name: '《战国传》（古阿米诺斯语本）',
    quality: '史诗',
    icon: 'book',
    value: 3200000,
    auctionable: false,
    futureStoryKey: 'federal_tribute',
    desc: '阿龙帝国时期学者据古术伊语原典译出的古阿米诺斯语传抄本。',
    origin: '一本记载了百国乱战时期各个国家以及其重大事件的古朴传记。其作者在今日已经不可考究，原本由古术伊语书写，后在阿龙帝国时期被学者翻译为古阿米诺斯语，在近代被学者们翻译成标准阿米诺斯语，最终成为现代阿米诺斯人对该年代考究的重要材料。此册为阿龙帝国时期的古阿米诺斯语译本。',
    meaning: '跨越语脉的史证',
  },
  {
    id: 'dongtu_architecture',
    name: '《东土圣僧亲传营造法录》',
    quality: '史诗',
    icon: 'scroll',
    value: 2600000,
    auctionable: false,
    desc: '羊皮抄录的东土营造典籍，详载木石构架与城垣修葺之法。',
    origin: '某段未知时期，有一行东土的僧人前来，他们与教宗论经，后见城中破损严重，向众人传授东土的营造法，教徒们将其抄录在羊皮上，阿龙帝国时期由无名学者整理抄录并流传。',
    meaning: '济世传艺的匠心',
  },
  {
    id: 'yuantian_scripture',
    name: '《原天神经》',
    quality: '传说',
    icon: 'book',
    value: 6800000,
    auctionable: false,
    desc: '天原教根本典籍，以阿米诺斯族信仰为母本并融汇卡拉库姆诸族土教。',
    origin: '隐居深山的阿米诺斯人自称“神使”，周游列国，以阿米诺斯族的信仰为母本，整合了卡拉库姆诸族的土教，编写了天原教的宗教典籍。',
    meaning: '信仰融汇的圣典',
  },
  {
    id: 'eagle_badge',
    name: '神鹰军徽',
    quality: '史诗',
    icon: 'shield',
    value: 950000,
    auctionable: false,
    desc: '1880 年神鹰军大起义中由伊巴什守义军铸造的铜镀金鹰翼军徽。',
    origin: '1880 年神鹰军在伊巴什守起事围困厅和港时，秘密结社阿米诺斯神鹰会以黄铜与金箔铸造此徽颁予赴险参战的骨干成员。起义遭俄军镇压后，存世军徽多被销毁或深藏民间，成为卡罗尼亚反抗史的珍稀证物。',
    meaning: '乱世风骨的见证',
  },

  // 拍卖会（含古董航海怀表共 15 件可拍卖传家宝）
  {
    id: 'persian_vase',
    name: '波斯青金石花瓶',
    quality: '稀有',
    icon: 'vase',
    value: 200000,
    auctionable: true,
    desc: '据说出自第一次波阿战争后波斯宫廷流出的珍藏。',
    origin: '采用巴达赫尚青金石与细金釉烧制而成，第一次波阿战争后随军政使团流散北地，辗转现身于北城拍卖行。',
    meaning: '异域珍宝',
  },
  {
    id: 'khan_sword',
    name: '汗国镶金弯刀',
    quality: '史诗',
    icon: 'sword',
    value: 900000,
    auctionable: true,
    desc: '达尔米莱克汗国旧物，刀柄镶有红宝石。',
    origin: '原为达尔米莱克汗国近卫百夫长的佩刀，刀身以折叠乌兹钢锻打，汗国旧制倾覆后被商贾高价收存。',
    meaning: '草原的记忆',
  },
  {
    id: 'old_map',
    name: '圣阿米诺斯帝国古地图',
    quality: '史诗',
    icon: 'map',
    value: 1200000,
    auctionable: true,
    desc: '绘制于卡罗尼亚建国之前的羊皮古地图。',
    origin: '由圣阿米诺斯帝国皇家测绘司以小牛皮手绘而成，详尽标注了古道、隘口与港口旧名，为后世研究疆域变迁之珍品。',
    meaning: '故土的轮廓',
  },
  {
    id: 'epic_manuscript',
    name: '《伊巴什史诗》手抄本',
    quality: '传说',
    icon: 'book',
    value: 5000000,
    auctionable: true,
    desc: '流传数百年的伊巴什史诗古抄本，存世极少。',
    origin: '由伊巴什守地世袭吟游诗人与修院书吏历时数十年整理手抄，以矿彩绘就卷首插画，历经战火仅余寥寥数册。',
    meaning: '民族记忆的传承',
  },
  {
    id: 'amber_necklace',
    name: '里海琥珀项链',
    quality: '普通',
    icon: 'gem',
    value: 50000,
    auctionable: true,
    desc: '里海沿岸出产的蜜蜡琥珀，色泽温润。',
    origin: '采自里海沿岸古渔村的天然蜜蜡原石，经老银匠手工打磨串制，旧时常作为嫁妆在族中母女相传。',
    meaning: '家人的祝福',
  },
  {
    id: 'imperial_edict',
    name: '纳海王朝敕令卷轴',
    quality: '传说',
    icon: 'scroll',
    value: 8000000,
    auctionable: true,
    desc: '盖有帝皇玉玺的敕令原件，流落民间多年。',
    origin: '纳海王朝中叶颁行的一道特恩敕书原件，绢底朱印清晰可辨，因宫廷旧档散佚而流落民间，后经藏家秘密保藏至今。',
    meaning: '王朝兴衰的见证',
  },
  {
    id: 'silver_tea_set',
    name: '俄式银质茶炊',
    quality: '普通',
    icon: 'vase',
    value: 40000,
    auctionable: true,
    desc: '图拉工匠打造的银质茶炊，配整套茶具。',
    origin: '十九世纪中叶产自俄国图拉名坊，随北来商团运抵卡罗尼亚，曾长期陈设于贵族沙龙与商行会客厅中。',
    meaning: '待客之道',
  },
  {
    id: 'royal_crown_jewel',
    name: '宝冠遗珠',
    quality: '传说',
    icon: 'crown',
    value: 12000000,
    auctionable: true,
    desc: '据传是某位汗王宝冠上脱落的明珠。',
    origin: '相传在一次宫廷变故中自古汗王加冕宝冠主托松脱流落，历经百年秘藏与多方鉴定，终在北城夜拍场重现光华。',
    meaning: '无上的尊荣',
  },
  {
    id: 'bujin_porcelain',
    name: '布津蓝釉瓷盘',
    quality: '普通',
    icon: 'vase',
    value: 60000,
    auctionable: true,
    desc: '布津皇家官窑烧制的蓝釉纹章大盘，釉色清亮。',
    origin: '布津官窑仿照东陆青花工艺改良烧制的宴饮大盘，釉层莹润透亮，底款钤有工坊纪年印记。',
    meaning: '烟火与雅趣',
  },
  {
    id: 'strait_compass',
    name: '海峡航海六分仪',
    quality: '普通',
    icon: 'map',
    value: 80000,
    auctionable: true,
    desc: '卡罗尼亚海峡老船长遗留的黄铜六分仪，历经百次远航。',
    origin: '曾属厅和港资历最深的老船长，伴其穿行卡罗尼亚海峡浓雾与风浪三十余载，黄铜游标已摩挲出温润包浆。',
    meaning: '行稳致远',
  },
  {
    id: 'cavalry_saber',
    name: '御林骑兵礼剑',
    quality: '稀有',
    icon: 'sword',
    value: 360000,
    auctionable: true,
    desc: '卡罗尼亚近卫骑兵团仪仗礼剑，剑鞘雕有双头鹰浮纹。',
    origin: '专供卡罗尼亚近卫骑兵团军官在阅兵与国典时佩戴的仪仗佩剑，由首都兵工厂名匠镌刻纹饰，数量稀少。',
    meaning: '荣光与守护',
  },
  {
    id: 'royal_brooch',
    name: '皇后祖母绿胸针',
    quality: '史诗',
    icon: 'gem',
    value: 1600000,
    auctionable: true,
    desc: '镶嵌乌拉尔祖母绿的宫廷胸针，曾随旧朝贵族流落民间。',
    origin: '以乌拉尔矿区出产的高净度祖母绿为主石、金丝镂空镶嵌而成，原系宫廷御赐命妇礼饰，后因旧族没落而进入拍场。',
    meaning: '华贵与风范',
  },
  {
    id: 'chronicle_codex',
    name: '《卡罗尼亚编年志》孤本',
    quality: '史诗',
    icon: 'book',
    value: 2200000,
    auctionable: true,
    desc: '羊皮精装的帝国早期编年史孤本，卷首绘有金箔徽记。',
    origin: '卡罗尼亚建国初期史官编纂的官修编年志抄本，记录了建制、赋税与外交盟约，原藏御书库，历劫后仅存此一孤本。',
    meaning: '鉴往知来',
  },
  {
    id: 'imperial_scepter',
    name: '圣阿米诺斯仪仗权杖',
    quality: '传说',
    icon: 'crown',
    value: 9500000,
    auctionable: true,
    desc: '旧帝国加冕典礼所用的鎏金权杖残件，镶满红蓝宝石。',
    origin: '圣阿米诺斯帝国鼎盛时期的御用加冕仪仗权杖上段，杖首镶嵌红蓝宝石并铸有帝国徽记，见证了旧帝国的辉煌岁月。',
    meaning: '鼎盛的回响',
  },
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

/** 返回当前语言下的传家宝名称、描述、由来与寓意 */
export const heirloomText = (id: string): { name: string; desc: string; origin: string; meaning: string } => {
  const def = heirloomById(id);
  const translate = i18n.t.bind(i18n) as unknown as (key: string, opts?: Record<string, unknown>) => string;
  return {
    name: translate(`family:heirloomItems.${id}.name`, { defaultValue: def?.name ?? id }),
    desc: translate(`family:heirloomItems.${id}.desc`, { defaultValue: def?.desc ?? '' }),
    origin: translate(`family:heirloomItems.${id}.origin`, { defaultValue: def?.origin ?? def?.desc ?? '' }),
    meaning: translate(`family:heirloomItems.${id}.meaning`, { defaultValue: def?.meaning ?? '' }),
  };
};

/** 返回传家宝关联的未来时代剧情预告文案（无关联时返回 null） */
export const heirloomFutureStoryText = (id: string): string | null => {
  const def = heirloomById(id);
  if (!def?.futureStoryKey) {
    return null;
  }
  const translate = i18n.t.bind(i18n) as unknown as (key: string, opts?: Record<string, unknown>) => string;
  return translate(`family:heirloomFutureStories.${def.futureStoryKey}`, { defaultValue: '' }) || null;
};

/** 返回当前语言下的传家宝品质标签 */
export const heirloomQualityLabel = (quality: HeirloomQuality): string => i18n.t(`family:heirloomQuality.${quality}`);

/** 推演机遇事件 ID 到传家宝来源标签的统一映射，供推演结算与开发测试工具共用 */
export const SIM_EVENT_HEIRLOOM_SOURCES: Readonly<Record<string, string>> = {
  army: '参军',
  rescue: '见义勇为',
  antique: '旧货摊',
  kin_legacy: '远亲遗赠',
  house_cache: '老宅窖藏',
  caravan_trade: '商队交易',
  zhanguo_shuyi_find: '古籍秘阁',
  zhanguo_aminoac_find: '修道院藏书',
  dongtu_manual_find: '教堂修缮',
  yuantian_scripture_find: '深山访古',
  eagle_uprising_1880: '神鹰军大起义',
};

/** 返回推演事件对应的传家宝来源标识 */
export const heirloomSourceForEvent = (eventId: string, fallback = '机遇'): string =>
  SIM_EVENT_HEIRLOOM_SOURCES[eventId] ?? fallback;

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
