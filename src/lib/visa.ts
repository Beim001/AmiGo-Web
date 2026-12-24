import { CURRENCY } from '../data/seasons';
import i18n from '../i18n';

/** 可申办签证目录条目 */
export interface VisaItem {
  id: string;
  country: string;
  countryCode: string;
  visaType: string;
  visaCode: string;
  category: 'tourism' | 'business' | 'study' | 'work' | 'investment';
  categoryLabel: string;
  cost: number;
  minAssets: number;
  durationMonths: number;
  expediteFee: number;
  requirements: string[];
  benefits: string[];
  description: string;
  color: string;
  accentBg: string;
}

/** 玩家已获批的签证记录 */
export interface IssuedVisa {
  id: string;
  visaId: string;
  country: string;
  countryCode: string;
  visaType: string;
  visaCode: string;
  issueYear: number;
  issueMonth: number;
  expireYear: number;
  expireMonth: number;
  entriesRemaining: number;
  status: 'valid' | 'expired';
}

/** 出境游历与海关戳印记录 */
export interface TravelLog {
  id: string;
  country: string;
  countryCode: string;
  destination: string;
  year: number;
  month: number;
  eventType: string;
  story: string;
  rewardText: string;
  stampColor: string;
  /** 结构化签证 ID，随语言切换解析签证名称 */
  visaId?: string;
  storyIdx?: number;
  gainCoins?: number;
  gainHealth?: number;
}

/** 帝国护照证件信息 */
export interface PassportData {
  passportNumber: string;
  issued: boolean;
  issueYear: number;
  issueMonth: number;
  holderName: string;
  creditScore: number;
  tier: 'Standard' | 'Silver Diplomatic' | 'Golden VIP';
}

/** 按国家聚合的签证目录组 */
export interface CountryVisaGroup {
  country: string;
  countryCode: string;
  visas: VisaItem[];
}

/** 签证列表排序方式 */
export type VisaSortOption = 'default' | 'cost_asc' | 'cost_desc' | 'duration';

/** 办理帝国护照规费 */
export const PASSPORT_FEE = 300;

/** 单次出境游历远洋船票开销 */
export const TRAVEL_EXPENSE = 400;

/** 护照、签证与出境游历的本地存档键名（含历史旧键兼容读取） */
export const VISA_KEYS = {
  passport: 'aminoac_passport_info',
  passportLegacy: 'amigo_passport_info',
  issuedVisas: 'aminoac_issued_visas',
  issuedVisasLegacy: 'amigo_issued_visas',
  travelLogs: 'aminoac_travel_history',
  travelLogsLegacy: 'amigo_travel_history',
} as const;

/** 各国签证目录 */
export const HISTORICAL_VISAS: VisaItem[] = [
  {
    id: 'gbr_london',
    country: '大英帝国',
    countryCode: 'GBR',
    visaType: '伦敦金融城与皇家学会深造签',
    visaCode: 'Type V-1',
    category: 'study',
    categoryLabel: '学术深造',
    cost: 1200,
    minAssets: 4000,
    durationMonths: 36,
    expediteFee: 500,
    requirements: ['持有效帝国护照', `个人流动资金 ≥ 4,000 ${CURRENCY.symbol}`, '无外交豁免阻却事由'],
    benefits: ['前往伦敦金融城、牛津大学与皇家学会交流', '游历归来大幅增加学术声誉与阅历见闻', '有机会获得日不落帝国工业专利授权'],
    description: '日不落帝国官方公文签证，准许通行伦敦金融城、泰晤士河各大港口与皇家科学院。',
    color: '#8b5cf6',
    accentBg: 'rgba(139, 92, 246, 0.15)',
  },
  {
    id: 'pru_berlin',
    country: '普鲁士王国',
    countryCode: 'PRU',
    visaType: '柏林工坊与克虏伯重工派遣签',
    visaCode: 'Type K-3',
    category: 'work',
    categoryLabel: '重工派遣',
    cost: 1000,
    minAssets: 2000,
    durationMonths: 24,
    expediteFee: 400,
    requirements: ['持有效帝国护照', `个人资金储备 ≥ 2,000 ${CURRENCY.symbol}`, '体魄状态良好健康'],
    benefits: ['派驻柏林机械厂与鲁尔重工业冶金基地', `每次出境技术派遣可斩获高额技师津贴 +2,800 ~ 5,200 ${CURRENCY.symbol}`, '获取德意志先进车床采买配额'],
    description: '北德意志联邦与普鲁士重工招募准入文书，技术工程师与机械工匠的海外发展通道。',
    color: '#06b6d4',
    accentBg: 'rgba(6, 182, 212, 0.15)',
  },
  {
    id: 'fra_paris',
    country: '法兰西帝国',
    countryCode: 'FRA',
    visaType: '巴黎文旅与枫丹白露沙龙漫游签',
    visaCode: 'Type F-1',
    category: 'tourism',
    categoryLabel: '文旅漫游',
    cost: 600,
    minAssets: 1200,
    durationMonths: 12,
    expediteFee: 200,
    requirements: ['持有效帝国护照', `基础差旅资金 ≥ 1,200 ${CURRENCY.symbol}`],
    benefits: ['漫步香榭丽舍大街、卢浮宫与左岸艺术沙龙', '极速恢复体魄与精力（健康度 +30）', '收集欧陆古典印象派油画与精致奢侈藏品'],
    description: '欧陆艺术与时尚之都旅游准证，畅游塞纳河畔、巴黎歌剧院与名流沙龙。',
    color: '#ec4899',
    accentBg: 'rgba(236, 72, 153, 0.15)',
  },
  {
    id: 'usa_ny',
    country: '美利坚合众国',
    countryCode: 'USA',
    visaType: '华尔街淘金与太平洋铁路投资签',
    visaCode: 'Type US-9',
    category: 'investment',
    categoryLabel: '黄金投资',
    cost: 8000,
    minAssets: 20000,
    durationMonths: 60,
    expediteFee: 2000,
    requirements: ['持有效帝国护照', `验资净资产 ≥ 20,000 ${CURRENCY.symbol}`, '认购美洲铁路建设公债'],
    benefits: ['获得纽约与旧金山长期居留特权与无限次出入境', '出境游历可参与华尔街铁路证券与西海岸黄金对冲大赚', '专属领事级绿色快速通关通道'],
    description: '镀金时代资本通行证，太平洋铁路连通后的淘金与工商业投资热土。',
    color: '#eab308',
    accentBg: 'rgba(234, 179, 8, 0.15)',
  },
  {
    id: 'rus_petersburg',
    country: '俄罗斯帝国',
    countryCode: 'RUS',
    visaType: '圣彼得堡冬宫商贸考察签',
    visaCode: 'Type R-2',
    category: 'business',
    categoryLabel: '商贸考察',
    cost: 800,
    minAssets: 2500,
    durationMonths: 24,
    expediteFee: 300,
    requirements: ['持有效帝国护照', `个人流动资金 ≥ 2,500 ${CURRENCY.symbol}`, '无通缉或未结案记录'],
    benefits: ['前往圣彼得堡与莫斯科进行跨国大宗贸易', `每次考察可斩获 2,000 ~ 4,500 ${CURRENCY.symbol} 毛皮与贵金属订单`, '提升沙皇宫廷贵族商贸声誉'],
    description: '罗曼诺夫王朝官方商签，连接欧亚大陆的珍贵皮草、木材与大宗商贸干线。',
    color: '#3b82f6',
    accentBg: 'rgba(59, 130, 246, 0.15)',
  },
  {
    id: 'jpn_tokyo',
    country: '大日本帝国',
    countryCode: 'JPN',
    visaType: '明治维新通商与古刹研习签',
    visaCode: 'Type M-7',
    category: 'tourism',
    categoryLabel: '文旅漫游',
    cost: 1500,
    minAssets: 5000,
    durationMonths: 24,
    expediteFee: 600,
    requirements: ['持有效帝国护照', `个人流动资金 ≥ 5,000 ${CURRENCY.symbol}`],
    benefits: ['前往开埠之横滨港、东京与京都探秘', '极高几率发掘传世浮世绘、古名刀与东洋珍宝', '在箱根温泉中大幅洗涤体魄（健康度 +35）'],
    description: '明治维新文明开化时期的涉外通商许可，古老幕府余韵与近代浪潮交汇之地。',
    color: '#f43f5e',
    accentBg: 'rgba(244, 63, 94, 0.15)',
  },
  {
    id: 'aut_vienna',
    country: '奥匈帝国',
    countryCode: 'AUT',
    visaType: '维也纳皇家音乐与多瑙河商贸签',
    visaCode: 'Type AH-4',
    category: 'business',
    categoryLabel: '商贸考察',
    cost: 900,
    minAssets: 3000,
    durationMonths: 24,
    expediteFee: 350,
    requirements: ['持有效帝国护照', `个人流动资金 ≥ 3,000 ${CURRENCY.symbol}`],
    benefits: ['进驻维也纳金色大厅聆听圆舞曲与宫廷歌剧', `签订中欧多瑙河流域粮食与工芸品贸易契约（收益 +2,500 ~ 4,200 ${CURRENCY.symbol}）`, '获得哈布斯堡王朝宫廷赞誉'],
    description: '哈布斯堡双元帝国皇家通关文牒，古典艺术、歌剧与中欧多瑙河航运枢纽。',
    color: '#10b981',
    accentBg: 'rgba(16, 185, 129, 0.15)',
  },
  {
    id: 'qng_shanghai',
    country: '大清帝国',
    countryCode: 'QNG',
    visaType: '同治洋务通商口岸贸易考察签',
    visaCode: 'Type TY-8',
    category: 'business',
    categoryLabel: '商贸考察',
    cost: 1000,
    minAssets: 3500,
    durationMonths: 24,
    expediteFee: 400,
    requirements: ['持有效帝国护照', `个人流动资金 ≥ 3,500 ${CURRENCY.symbol}`],
    benefits: ['考察上海公共租界江海关与广州十三行外贸口岸', `采购优质生丝、名贵瓷器与武夷贡茶销往欧陆（收益 +3,000 ~ 6,000 ${CURRENCY.symbol}）`, '获清廷总理各国事务衙门通商关防'],
    description: '洋务运动蓬勃兴起时期的通商准照，开埠口岸与东方大宗丝茶贸易黄金通道。',
    color: '#d97706',
    accentBg: 'rgba(217, 119, 6, 0.15)',
  },
  {
    id: 'ita_rome',
    country: '意大利王国',
    countryCode: 'ITA',
    visaType: '亚平宁半岛统一通商与古罗马文保签',
    visaCode: 'Type IT-5',
    category: 'tourism',
    categoryLabel: '文旅漫游',
    cost: 850,
    minAssets: 2800,
    durationMonths: 24,
    expediteFee: 300,
    requirements: ['持有效帝国护照', `个人流动资金 ≥ 2,800 ${CURRENCY.symbol}`],
    benefits: ['游历罗马斗兽场、威尼斯水城与佛罗伦萨文艺复兴殿堂', `采购托斯卡纳顶级橄榄油与古典大理石雕塑（收益 +2,400 ~ 4,000 ${CURRENCY.symbol}）`, '健康度 +25'],
    description: '意大利王国收复罗马完成统一时期的涉外文牒，地中海贸易枢纽与艺术复兴重镇。',
    color: '#059669',
    accentBg: 'rgba(5, 150, 105, 0.15)',
  },
  {
    id: 'esp_madrid',
    country: '西班牙王国',
    countryCode: 'ESP',
    visaType: '马德里皇家商会与大西洋航运考察签',
    visaCode: 'Type ES-3',
    category: 'business',
    categoryLabel: '商贸考察',
    cost: 750,
    minAssets: 2200,
    durationMonths: 18,
    expediteFee: 250,
    requirements: ['持有效帝国护照', `个人流动资金 ≥ 2,200 ${CURRENCY.symbol}`],
    benefits: ['涉足直布罗陀海峡与加的斯跨洋海运干线', `签订伊比利亚半岛软木、柑橘与雪莉酒贸易契约（收益 +2,200 ~ 3,800 ${CURRENCY.symbol}）`],
    description: '伊比利亚半岛通商公文，连结地中海与大西洋贸易的古老航海大国。',
    color: '#ea580c',
    accentBg: 'rgba(234, 88, 12, 0.15)',
  },
  {
    id: 'nld_amsterdam',
    country: '荷兰王国',
    countryCode: 'NLD',
    visaType: '阿姆斯特丹证券与东印度香料商埠签',
    visaCode: 'Type NL-2',
    category: 'business',
    categoryLabel: '商贸考察',
    cost: 1100,
    minAssets: 3800,
    durationMonths: 24,
    expediteFee: 450,
    requirements: ['持有效帝国护照', `个人流动资金 ≥ 3,800 ${CURRENCY.symbol}`],
    benefits: ['深入鹿特丹港口与阿姆斯特丹钻石交易所', `承接远东肉豆蔻、丁香与郁金香大宗期货清算（收益 +3,200 ~ 5,500 ${CURRENCY.symbol}）`],
    description: '低地国家老牌金融商贸签，全球航运保险与远洋香料集散核心。',
    color: '#2563eb',
    accentBg: 'rgba(37, 99, 235, 0.15)',
  },
  {
    id: 'che_geneva',
    country: '瑞士联邦',
    countryCode: 'CHE',
    visaType: '阿尔卑斯疗养与日内瓦钟表公会签',
    visaCode: 'Type CH-7',
    category: 'study',
    categoryLabel: '学术深造',
    cost: 1300,
    minAssets: 4500,
    durationMonths: 36,
    expediteFee: 500,
    requirements: ['持有效帝国护照', `个人流动资金 ≥ 4,500 ${CURRENCY.symbol}`],
    benefits: ['在阿尔卑斯雪山圣地静修，体魄与健康度极速回满 (+40)', `获得日内瓦独立制表大师专属机芯制造配额（收益 +3,500 ~ 6,000 ${CURRENCY.symbol}）`],
    description: '中立国专属通行函，精密机械工坊、永久中立金融与高山疗养胜地。',
    color: '#dc2626',
    accentBg: 'rgba(220, 38, 38, 0.15)',
  },
  {
    id: 'swe_stockholm',
    country: '瑞典-挪威联合王国',
    countryCode: 'SWE',
    visaType: '斯堪的纳维亚林业与诺贝尔火药研习签',
    visaCode: 'Type SE-4',
    category: 'work',
    categoryLabel: '重工派遣',
    cost: 950,
    minAssets: 2600,
    durationMonths: 24,
    expediteFee: 350,
    requirements: ['持有效帝国护照', `个人资金储备 ≥ 2,600 ${CURRENCY.symbol}`],
    benefits: ['考察基律纳特级优质铁矿与波罗的海造船木料', `与阿尔弗雷德·诺贝尔火药工坊合作获取安全炸药专利授权（收益 +2,900 ~ 4,800 ${CURRENCY.symbol}）`],
    description: '北欧联合王国工矿准照，优质铁矿石、耐寒木材与近代工程化学前沿。',
    color: '#0284c7',
    accentBg: 'rgba(2, 132, 199, 0.15)',
  },
  {
    id: 'tur_istanbul',
    country: '奥斯曼帝国',
    countryCode: 'TUR',
    visaType: '伊斯坦布尔金角湾大巴扎丝路商贸签',
    visaCode: 'Type OTT-6',
    category: 'business',
    categoryLabel: '商贸考察',
    cost: 850,
    minAssets: 2600,
    durationMonths: 24,
    expediteFee: 320,
    requirements: ['持有效帝国护照', `个人流动资金 ≥ 2,600 ${CURRENCY.symbol}`],
    benefits: ['横跨欧亚博斯普鲁斯海峡，掌控近东商道', `采购大马士革名刀、波斯织毯与叙利亚香精（收益 +2,600 ~ 4,600 ${CURRENCY.symbol}）`],
    description: '坦志麦特改革时期的崇高门商照，连结欧亚非三大洲的大巴扎枢纽。',
    color: '#b91c1c',
    accentBg: 'rgba(185, 28, 28, 0.15)',
  },
  {
    id: 'bra_rio',
    country: '巴西帝国',
    countryCode: 'BRA',
    visaType: '里约热内卢咖啡庄园与热带橡胶投资签',
    visaCode: 'Type BR-1',
    category: 'investment',
    categoryLabel: '黄金投资',
    cost: 4500,
    minAssets: 12000,
    durationMonths: 48,
    expediteFee: 1200,
    requirements: ['持有效帝国护照', `个人流动资金 ≥ 12,000 ${CURRENCY.symbol}`],
    benefits: ['入股圣保罗咖啡种植园与亚马逊野生天然橡胶贸易', `每次出境可获得南美大宗热带经济作物分红 +5,500 ~ 9,000 ${CURRENCY.symbol}`],
    description: '佩德罗二世统治下的南美帝国，热带咖啡、蔗糖与热带雨林宝藏的投资乐园。',
    color: '#15803d',
    accentBg: 'rgba(21, 128, 61, 0.15)',
  },
];

/** 各国出境游历的收益数值池 */
export const TRAVEL_OUTCOME_STATS: Record<string, Array<{ c: number; h: number }>> = {
  GBR: [{ c: 3200, h: 10 }, { c: 2600, h: 15 }, { c: 2900, h: 10 }],
  PRU: [{ c: 3800, h: 10 }, { c: 3400, h: 15 }],
  FRA: [{ c: 600, h: 30 }, { c: 3500, h: 25 }],
  USA: [{ c: 7500, h: 15 }, { c: 6200, h: 10 }],
  RUS: [{ c: 3600, h: 10 }, { c: 3100, h: 15 }],
  JPN: [{ c: 2200, h: 35 }, { c: 4500, h: 20 }],
  AUT: [{ c: 3300, h: 15 }, { c: 2800, h: 20 }],
  ITA: [{ c: 3400, h: 25 }, { c: 3000, h: 20 }],
  ESP: [{ c: 3100, h: 15 }, { c: 2800, h: 20 }],
  NLD: [{ c: 4600, h: 15 }, { c: 3800, h: 15 }],
  CHE: [{ c: 4200, h: 40 }, { c: 3600, h: 35 }],
  SWE: [{ c: 4100, h: 15 }, { c: 3500, h: 20 }],
  TUR: [{ c: 3700, h: 20 }, { c: 3200, h: 15 }],
  BRA: [{ c: 7200, h: 20 }, { c: 6000, h: 25 }],
  QNG: [{ c: 4800, h: 15 }, { c: 3900, h: 20 }],
};

const translateVisa = (key: string, opts?: Record<string, unknown>): unknown =>
  i18n.t(`visa:${key}` as never, opts as never);

/** 读取国家名称在当前语言下的文案 */
export const visaCountryName = (code: string, fallback: string): string =>
  String(translateVisa(`countries.${code}`, { defaultValue: fallback }));

/** 读取签证条目的多语言展示文案 */
export const visaText = (v: VisaItem) => {
  const base = `visas.${v.id}`;
  const rawReqs = translateVisa(`${base}.requirements`, { returnObjects: true, symbol: CURRENCY.symbol });
  const rawBenefits = translateVisa(`${base}.benefits`, { returnObjects: true, symbol: CURRENCY.symbol });
  return {
    country: visaCountryName(v.countryCode, v.country),
    visaType: String(translateVisa(`${base}.visaType`, { defaultValue: v.visaType })),
    categoryLabel: String(translateVisa(`categories.${v.category}`, { defaultValue: v.categoryLabel })),
    description: String(translateVisa(`${base}.description`, { defaultValue: v.description })),
    requirements: Array.isArray(rawReqs) ? (rawReqs as string[]) : v.requirements,
    benefits: Array.isArray(rawBenefits) ? (rawBenefits as string[]) : v.benefits,
  };
};

/** 读取已获批签证的国家与名称展示文案 */
export const issuedVisaDisplay = (v: IssuedVisa): { country: string; visaType: string } => {
  const def = HISTORICAL_VISAS.find((x) => x.id === v.visaId);
  return {
    country: visaCountryName(v.countryCode, v.country),
    visaType: def ? visaText(def).visaType : v.visaType,
  };
};

const SUPPORTED_VISA_LOCALES = ['zh-CN', 'zh-TW', 'en'] as const;

const findStoryIndex = (storyCode: string, storyText: string): number | undefined => {
  for (const lng of SUPPORTED_VISA_LOCALES) {
    const items = i18n.getResource(lng, 'visa', `stories.${storyCode}.items`) as string[] | undefined;
    if (!Array.isArray(items)) {
      continue;
    }
    const idx = items.indexOf(storyText);
    if (idx >= 0) {
      return idx;
    }
  }
  return undefined;
};

const findVisaIdForLog = (countryCode: string, rawEventType: string): string | undefined => {
  const candidates = HISTORICAL_VISAS.filter((v) => v.countryCode === countryCode);
  const direct = candidates.find((v) => v.visaType === rawEventType || v.id === rawEventType);
  if (direct) {
    return direct.id;
  }
  for (const lng of SUPPORTED_VISA_LOCALES) {
    for (const v of candidates) {
      const localized = i18n.getResource(lng, 'visa', `visas.${v.id}.visaType`) as string | undefined;
      if (localized === rawEventType) {
        return v.id;
      }
    }
  }
  if (candidates.length === 1) {
    return candidates[0].id;
  }
  return undefined;
};

const parseRewardNumbers = (rewardText: string): { coins?: number; health?: number } => {
  const healthMatch = rewardText.match(/(?:体魄|體魄|健康|Health)[^+\d]*\+(\d+)/i);
  const withoutHealth = healthMatch ? rewardText.replace(healthMatch[0], '') : rewardText;
  const coinMatch = withoutHealth.match(/\+([\d,]+)\s*(?:₽|£ₙ|RUB|ANP|[^\d\s，,。]+)/);
  const coins = coinMatch ? parseInt(coinMatch[1].replace(/,/g, ''), 10) : undefined;
  const health = healthMatch ? parseInt(healthMatch[1], 10) : undefined;
  return {
    ...(coins !== undefined && Number.isFinite(coins) ? { coins } : {}),
    ...(health !== undefined && Number.isFinite(health) ? { health } : {}),
  };
};

/** 将旧存档纯文本出境游历记录迁移为结构化翻译元数据 */
export const migrateTravelLog = (log: TravelLog): TravelLog => {
  const storyKeyCode = log.countryCode in TRAVEL_OUTCOME_STATS ? log.countryCode : 'QNG';
  let storyIdx = log.storyIdx;
  if (storyIdx === undefined) {
    storyIdx = findStoryIndex(storyKeyCode, log.story);
  }
  let gainCoins = log.gainCoins;
  let gainHealth = log.gainHealth;
  if (gainCoins === undefined || gainHealth === undefined) {
    const parsed = parseRewardNumbers(log.rewardText);
    const statFallback =
      storyIdx !== undefined ? TRAVEL_OUTCOME_STATS[storyKeyCode]?.[storyIdx] : undefined;
    if (gainCoins === undefined) {
      gainCoins = parsed.coins ?? statFallback?.c;
    }
    if (gainHealth === undefined) {
      gainHealth = parsed.health ?? statFallback?.h;
    }
  }
  const visaId = log.visaId ?? findVisaIdForLog(log.countryCode, log.eventType);

  if (
    storyIdx === log.storyIdx &&
    gainCoins === log.gainCoins &&
    gainHealth === log.gainHealth &&
    visaId === log.visaId
  ) {
    return log;
  }

  return {
    ...log,
    ...(visaId ? { visaId } : {}),
    ...(storyIdx !== undefined ? { storyIdx } : {}),
    ...(gainCoins !== undefined ? { gainCoins } : {}),
    ...(gainHealth !== undefined ? { gainHealth } : {}),
  };
};

/** 批量迁移出境游历历史列表 */
export const migrateTravelLogs = (logs: TravelLog[]): { logs: TravelLog[]; changed: boolean } => {
  let changed = false;
  const next = logs.map((item) => {
    const migrated = migrateTravelLog(item);
    if (migrated !== item) {
      changed = true;
    }
    return migrated;
  });
  return { logs: changed ? next : logs, changed };
};

/** 读取出境游历记录在当前语言下的展示文案 */
export const travelLogDisplay = (
  log: TravelLog,
): { destination: string; story: string; rewardText: string; eventType: string } => {
  const normalized = migrateTravelLog(log);
  const localizedCountry = visaCountryName(normalized.countryCode, normalized.country);
  const storyKeyCode = normalized.countryCode in TRAVEL_OUTCOME_STATS ? normalized.countryCode : 'QNG';
  const items = translateVisa(`stories.${storyKeyCode}.items`, { returnObjects: true });
  const story =
    typeof normalized.storyIdx === 'number' && Array.isArray(items) && typeof items[normalized.storyIdx] === 'string'
      ? (items[normalized.storyIdx] as string)
      : normalized.story;
  const rewardText =
    typeof normalized.gainCoins === 'number' && typeof normalized.gainHealth === 'number'
      ? String(
          translateVisa(`stories.${storyKeyCode}.reward`, {
            coins: normalized.gainCoins,
            health: normalized.gainHealth,
            symbol: CURRENCY.symbol,
            defaultValue: normalized.rewardText,
          }),
        )
      : normalized.rewardText;
  const matchedVisa = normalized.visaId ? HISTORICAL_VISAS.find((v) => v.id === normalized.visaId) : undefined;
  const eventType = matchedVisa ? visaText(matchedVisa).visaType : normalized.eventType;
  return {
    destination: String(translateVisa('trip.destination', { country: localizedCountry })),
    story,
    rewardText,
    eventType,
  };
};

/** 将签证目录按国家代码分组 */
export const groupVisasByCountry = (visas: VisaItem[]): CountryVisaGroup[] => {
  const map = new Map<string, CountryVisaGroup>();
  visas.forEach((v) => {
    if (!map.has(v.countryCode)) {
      map.set(v.countryCode, { country: v.country, countryCode: v.countryCode, visas: [] });
    }
    map.get(v.countryCode)!.visas.push(v);
  });
  return Array.from(map.values());
};

/** 按国家名、国家代码或签证描述关键字筛选国家列表 */
export const filterCountryVisaGroups = (groups: CountryVisaGroup[], searchQuery: string): CountryVisaGroup[] => {
  const q = searchQuery.toLowerCase().trim();
  if (!q) {
    return groups;
  }
  return groups.filter(
    (group) =>
      visaCountryName(group.countryCode, group.country).toLowerCase().includes(q) ||
      group.country.toLowerCase().includes(q) ||
      group.countryCode.toLowerCase().includes(q) ||
      group.visas.some((v) => {
        const vt = visaText(v);
        return (
          vt.visaType.toLowerCase().includes(q) ||
          vt.description.toLowerCase().includes(q) ||
          vt.categoryLabel.toLowerCase().includes(q) ||
          v.visaType.toLowerCase().includes(q)
        );
      }),
  );
};

/** 在单个国家领事馆页内按签证类别过滤并按规费或有效期排序 */
export const filterAndSortCountryVisas = (
  visas: VisaItem[],
  category: string,
  sortBy: VisaSortOption,
): VisaItem[] =>
  visas
    .filter((v) => category === 'all' || v.category === category)
    .sort((a, b) => {
      if (sortBy === 'cost_asc') {
        return a.cost - b.cost;
      }
      if (sortBy === 'cost_desc') {
        return b.cost - a.cost;
      }
      if (sortBy === 'duration') {
        return b.durationMonths - a.durationMonths;
      }
      return 0;
    });

/** 计算签证到期年月（按自然月递增） */
export const calculateVisaExpiry = (
  gameYear: number,
  gameMonth: number,
  durationMonths: number,
): { expireYear: number; expireMonth: number } => {
  const totalMonths = gameMonth - 1 + durationMonths;
  return {
    expireYear: gameYear + Math.floor(totalMonths / 12),
    expireMonth: (totalMonths % 12) + 1,
  };
};

/** 申办签证资格校验结果 */
export type VisaApplicationCheck =
  | { ok: true; totalCost: number }
  | { ok: false; reason: 'no_passport' }
  | { ok: false; reason: 'already_held'; existing: IssuedVisa }
  | { ok: false; reason: 'insufficient_cost'; totalCost: number; expediteFee: number }
  | { ok: false; reason: 'insufficient_assets'; minAssets: number };

/** 校验护照、重复持有、规费余额与验资资产门槛 */
export const checkVisaApplication = (
  visa: VisaItem,
  ctx: { passportIssued: boolean; issuedVisas: IssuedVisa[]; coins: number; isExpedited: boolean },
): VisaApplicationCheck => {
  if (!ctx.passportIssued) {
    return { ok: false, reason: 'no_passport' };
  }
  const existing = ctx.issuedVisas.find((v) => v.visaId === visa.id && v.status === 'valid');
  if (existing) {
    return { ok: false, reason: 'already_held', existing };
  }
  const expediteFee = ctx.isExpedited ? visa.expediteFee : 0;
  const totalCost = visa.cost + expediteFee;
  if (ctx.coins < totalCost) {
    return { ok: false, reason: 'insufficient_cost', totalCost, expediteFee };
  }
  if (ctx.coins < visa.minAssets) {
    return { ok: false, reason: 'insufficient_assets', minAssets: visa.minAssets };
  }
  return { ok: true, totalCost };
};

/** 签发一张新的有效签证（投资签 99 次入境，其余 5 次） */
export const createIssuedVisa = (
  visa: VisaItem,
  gameYear: number,
  gameMonth: number,
  id: string,
): IssuedVisa => {
  const { expireYear, expireMonth } = calculateVisaExpiry(gameYear, gameMonth, visa.durationMonths);
  return {
    id,
    visaId: visa.id,
    country: visa.country,
    countryCode: visa.countryCode,
    visaType: visa.visaType,
    visaCode: visa.visaCode,
    issueYear: gameYear,
    issueMonth: gameMonth,
    expireYear,
    expireMonth,
    entriesRemaining: visa.category === 'investment' ? 99 : 5,
    status: 'valid',
  };
};

/** 扣减一次签证剩余入境次数，次数归零后自动转为已失效 */
export const consumeVisaEntry = (issuedVisas: IssuedVisa[], issuedId: string): IssuedVisa[] =>
  issuedVisas.map((v) => {
    if (v.id !== issuedId) {
      return v;
    }
    const nextEntries = v.entriesRemaining - 1;
    return {
      ...v,
      entriesRemaining: nextEntries,
      status: nextEntries <= 0 ? 'expired' : 'valid',
    };
  });

/** 根据国家代码映射海关戳印颜色 */
export const stampColorForCountry = (countryCode: string): string => {
  if (countryCode === 'GBR') {
    return '#8b5cf6';
  }
  if (countryCode === 'USA') {
    return '#eab308';
  }
  if (countryCode === 'QNG') {
    return '#d97706';
  }
  if (countryCode === 'FRA') {
    return '#ec4899';
  }
  return '#3b82f6';
};

/** 随机生成一次海外出境游历的见闻与收益结算 */
export const resolveTravelOutcome = (
  issued: IssuedVisa,
  gameYear: number,
  gameMonth: number,
  logId: string,
  rng: () => number = Math.random,
): { log: TravelLog; storyCode: string; storyIdx: number; gainCoins: number; gainHealth: number } => {
  const storyCode = issued.countryCode in TRAVEL_OUTCOME_STATS ? issued.countryCode : 'QNG';
  const statsPool = TRAVEL_OUTCOME_STATS[storyCode];
  const storyIdx = Math.floor(rng() * statsPool.length);
  const { c: gainCoins, h: gainHealth } = statsPool[storyIdx];
  const storyItems = translateVisa(`stories.${storyCode}.items`, { returnObjects: true });
  const story = Array.isArray(storyItems) && typeof storyItems[storyIdx] === 'string' ? (storyItems[storyIdx] as string) : '';
  const rewardText = String(
    translateVisa(`stories.${storyCode}.reward`, {
      coins: gainCoins,
      health: gainHealth,
      symbol: CURRENCY.symbol,
      defaultValue: '',
    }),
  );
  const localizedCountry = visaCountryName(issued.countryCode, issued.country);
  const log: TravelLog = {
    id: logId,
    country: issued.country,
    countryCode: issued.countryCode,
    destination: String(translateVisa('trip.destination', { country: localizedCountry })),
    year: gameYear,
    month: gameMonth,
    visaId: issued.visaId,
    eventType: issued.visaType,
    story,
    rewardText,
    storyIdx,
    gainCoins,
    gainHealth,
    stampColor: stampColorForCountry(issued.countryCode),
  };
  return { log, storyCode, storyIdx, gainCoins, gainHealth };
};
