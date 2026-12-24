import i18n from '../i18n';

/** 房源市场中的房产模板 */
export interface PropertyItem {
  id: string;
  title: string;
  district: string;
  category: '住宅公寓' | '独栋公馆' | '商住洋楼' | '豪华庄园' | '地标商业';
  price: number;
  rentPerMonth: number;
  area: number;
  comfortBonus: number;
  renovationTier: number;
  layout: string;
  floor: string;
  orientation: string;
  unitType: string;
  tags: string[];
  description: string;
  features: string[];
}

/** 玩家名下持有的房产实例 */
export interface OwnedProperty {
  id: string;
  propertyId: string;
  title: string;
  district: string;
  category: string;
  purchasePrice: number;
  currentValue: number;
  rentPerMonth: number;
  renovationTier: number;
  isRentedOut: boolean;
  isPrimaryResidence: boolean;
  purchaseYear: number;
  purchaseMonth: number;
  totalRentCollected: number;
  upkeepArrears?: number;
  upkeepArrearsMonths?: number;
}

/** 当前租住的租约记录 */
export interface CurrentRental {
  propertyId: string;
  title: string;
  district: string;
  monthlyRent: number;
  depositPaid: number;
  startYear: number;
  startMonth: number;
  comfortBonus: number;
}

/** 房产市场排序方式 */
export type HousingSortOption = 'default' | 'price_asc' | 'price_desc' | 'yield_desc' | 'unit_price_asc';

/** 房产存档键名 */
export const HOUSING_KEYS = {
  ownedProperties: 'amigo_owned_properties',
  currentRental: 'amigo_current_rental',
} as const;

/** 房产类型筛选「全部」取值 */
export const HOUSING_CATEGORY_ALL = 'all';

/** 房产市场类型筛选列表 */
export const HOUSING_CATEGORIES = [
  HOUSING_CATEGORY_ALL,
  '住宅公寓',
  '商住洋楼',
  '独栋公馆',
  '豪华庄园',
  '地标商业',
] as const;

/** 装潢等级名称翻译键（下标对应 renovationTier） */
export const RENOVATION_TIER_KEYS = ['renovation.t0', 'renovation.t1', 'renovation.t2', 'renovation.t3'] as const;

/** 各装潢等级占买入价的翻新费用比例 */
export const RENOVATION_COST_RATIO = [0, 0.1, 0.25, 0.45] as const;

/** 各装潢等级对应的房产估值倍数 */
export const RENOVATION_VALUE_BONUS = [1, 1.18, 1.45, 1.85] as const;

/** 各装潢等级对应的基础租金倍数 */
export const RENOVATION_RENT_BONUS = [1, 1.25, 1.6, 2.2] as const;

/** 房产出售扣除 4% 交易税费后的到账比例 */
export const PROPERTY_SELL_NET_RATE = 0.96;

/** 租赁签约预付押金月数 */
export const RENT_DEPOSIT_MONTHS = 2;

/** 退租时退还押金比例 */
export const LEASE_TERMINATE_REFUND_RATE = 0.5;

export const HOUSING_MARKET_PROPERTIES: PropertyItem[] = [
  {
    id: 'prop_worker_room',
    title: '工人新村红砖公寓',
    district: '工业区西街',
    category: '住宅公寓',
    price: 8500,
    rentPerMonth: 280,
    area: 36,
    comfortBonus: 2,
    renovationTier: 0,
    layout: '1室0厅1卫',
    floor: '3/5层',
    orientation: '南向',
    unitType: '一居单室',
    tags: ['低总价', '独立供暖', '近工务段', '采光充沛'],
    description: '工厂区附近的红砖单间公寓，煤气管道与供暖齐全，适合工薪阶层自住或租住。',
    features: ['独立水龙头', '煤炭壁炉采暖', '近火车站与车间'],
  },
  {
    id: 'prop_pushkin_apt',
    title: '林荫道双室公寓',
    district: '文化老城区',
    category: '住宅公寓',
    price: 32000,
    rentPerMonth: 950,
    area: 68,
    comfortBonus: 5,
    renovationTier: 1,
    layout: '2室1厅1卫',
    floor: '2/4层',
    orientation: '南北通透',
    unitType: '二居双室',
    tags: ['核心地段', '挑高3.6米', '双阳台', '近大剧院'],
    description: '老城区核心地段双室公寓，挑高3.6米，配备实木人字拼地板与独立盥洗室，生活便利。',
    features: ['实木地板', '独立临街阳台', '步行至大剧院与书店'],
  },
  {
    id: 'prop_neva_rowhouse',
    title: '河畔临水商住洋楼',
    district: '港务商贸区',
    category: '商住洋楼',
    price: 98000,
    rentPerMonth: 2800,
    area: 145,
    comfortBonus: 10,
    renovationTier: 1,
    layout: '3室2厅2卫',
    floor: '1-3层联排',
    orientation: '临河一线',
    unitType: '三层联排',
    tags: ['商住两用', '临街底商', '一线河景', '带储酒窖'],
    description: '三层砖石联排洋楼，一层可作商铺，二三层为宽敞居住区，推窗即可俯瞰河畔货船。',
    features: ['一层独立临街商铺', '河景露台', '地下储酒地窖'],
  },
  {
    id: 'prop_imperial_mansion',
    title: '林荫大道独栋公馆',
    district: '使馆林荫区',
    category: '独栋公馆',
    price: 360000,
    rentPerMonth: 9800,
    area: 320,
    comfortBonus: 18,
    renovationTier: 2,
    layout: '5室3厅4卫',
    floor: '独栋地上2层+地下1层',
    orientation: '全向采光',
    unitType: '独栋公馆',
    tags: ['私家花园', '大理石壁炉', '喷泉庭院', '仆人套房'],
    description: '新古典主义风格双层私家公馆，配备专属喷泉庭院、大理石壁炉及佣人套房。',
    features: ['私家马车喷泉庭院', '大理石旋转楼梯', '仆人与马夫套房'],
  },
  {
    id: 'prop_royal_estate',
    title: '近郊私家庄园',
    district: '近郊自然区',
    category: '豪华庄园',
    price: 950000,
    rentPerMonth: 26000,
    area: 880,
    comfortBonus: 30,
    renovationTier: 3,
    layout: '8室4厅6卫',
    floor: '独栋主楼+独立副楼',
    orientation: '全南向景',
    unitType: '传世庄园',
    tags: ['独立林场', '私家马厩', '温泉暖房', '私家猎场'],
    description: '拥有独立橡木林猎场与葡萄园的私家庄园，配有私家马厩、温泉暖房及全套银器餐厅。',
    features: ['独立猎场与葡萄园', '温泉暖房私家花园', '传世艺术品陈列厅'],
  },
  {
    id: 'prop_central_plaza',
    title: '第一中央商务大厦',
    district: '金融中心商务区',
    category: '地标商业',
    price: 2800000,
    rentPerMonth: 75000,
    area: 2100,
    comfortBonus: 50,
    renovationTier: 3,
    layout: '整栋商务写字楼',
    floor: '地上7层全框架',
    orientation: '四面全景',
    unitType: '地标商务',
    tags: ['地标建筑', '蒸汽电梯', '高租售比', '机构入驻'],
    description: '七层地标性钢构石材商业大厦，入驻各大银行与商行。',
    features: ['蒸汽电梯驱动系统', '顶层全景套房', '汇聚各大跨国洋行'],
  },
];

const PROPERTY_CATEGORY_KEY_MAP: Record<string, string> = {
  '住宅公寓': 'apartment',
  '独栋公馆': 'mansion',
  '商住洋楼': 'rowhouse',
  '豪华庄园': 'estate',
  '地标商业': 'landmark',
};

/** 将房产内部类型映射为当前语言显示文案 */
export const propertyCategoryLabel = (category: string): string => {
  const key = PROPERTY_CATEGORY_KEY_MAP[category];
  if (!key) {
    return category;
  }
  return i18n.t(`housing:categories.${key}` as never, { defaultValue: category }) as string;
};

/** 读取房源在当前语言下的展示文案 */
export const propertyText = (propOrId: string | Pick<PropertyItem, 'id' | 'title' | 'district'>) => {
  const id = typeof propOrId === 'string' ? propOrId : propOrId.id;
  const tpl = HOUSING_MARKET_PROPERTIES.find((p) => p.id === id);
  const fallbackTitle = typeof propOrId === 'string' ? (tpl?.title ?? id) : propOrId.title;
  const fallbackDistrict = typeof propOrId === 'string' ? (tpl?.district ?? '') : propOrId.district;
  const tags = i18n.t(`housing:properties.${id}.tags` as never, { returnObjects: true }) as unknown;
  const features = i18n.t(`housing:properties.${id}.features` as never, { returnObjects: true }) as unknown;
  return {
    title: i18n.t(`housing:properties.${id}.title` as never, { defaultValue: fallbackTitle }) as string,
    district: i18n.t(`housing:properties.${id}.district` as never, { defaultValue: fallbackDistrict }) as string,
    category: tpl ? propertyCategoryLabel(tpl.category) : '',
    layout: i18n.t(`housing:properties.${id}.layout` as never, { defaultValue: tpl?.layout ?? '' }) as string,
    floor: i18n.t(`housing:properties.${id}.floor` as never, { defaultValue: tpl?.floor ?? '' }) as string,
    orientation: i18n.t(`housing:properties.${id}.orientation` as never, { defaultValue: tpl?.orientation ?? '' }) as string,
    unitType: i18n.t(`housing:properties.${id}.unitType` as never, { defaultValue: tpl?.unitType ?? '' }) as string,
    tags: Array.isArray(tags) ? (tags as string[]) : (tpl?.tags ?? []),
    description: i18n.t(`housing:properties.${id}.description` as never, { defaultValue: tpl?.description ?? '' }) as string,
    features: Array.isArray(features) ? (features as string[]) : (tpl?.features ?? []),
  };
};

/** 计算每平米单价（四舍五入） */
export const calculateUnitPrice = (item: Pick<PropertyItem, 'price' | 'area'>): number =>
  Math.round(item.price / item.area);

/** 计算年化租售比百分比（保留一位小数） */
export const calculateAnnualYield = (item: Pick<PropertyItem, 'price' | 'rentPerMonth'>): string =>
  ((item.rentPerMonth * 12 * 100) / item.price).toFixed(1);

/** 按类型与排序方式过滤和排序市场房源 */
export const filterAndSortProperties = (
  items: PropertyItem[],
  categoryFilter: string,
  sortBy: HousingSortOption,
): PropertyItem[] =>
  items
    .filter((p) => {
      if (categoryFilter === HOUSING_CATEGORY_ALL) {
        return true;
      }
      return p.category === categoryFilter;
    })
    .sort((a, b) => {
      if (sortBy === 'price_asc') {
        return a.price - b.price;
      }
      if (sortBy === 'price_desc') {
        return b.price - a.price;
      }
      if (sortBy === 'yield_desc') {
        const yieldA = (a.rentPerMonth * 12) / a.price;
        const yieldB = (b.rentPerMonth * 12) / b.price;
        return yieldB - yieldA;
      }
      if (sortBy === 'unit_price_asc') {
        return a.price / a.area - b.price / b.area;
      }
      return 0;
    });

/** 汇总名下房产估值、月租金与累计租金收入 */
export const summarizeHousingPortfolio = (ownedProperties: OwnedProperty[]) => ({
  totalPropertyValue: ownedProperties.reduce((sum, p) => sum + p.currentValue, 0),
  totalMonthlyRentalIncome: ownedProperties.filter((p) => p.isRentedOut).reduce((sum, p) => sum + p.rentPerMonth, 0),
  totalRentCollectedAllTime: ownedProperties.reduce((sum, p) => sum + p.totalRentCollected, 0),
});

/** 购入新房产并返回不可变的新房产列表；首套购房自动设为主居所 */
export const buyPropertyState = (
  ownedList: OwnedProperty[],
  item: PropertyItem,
  gameYear: number,
  gameMonth: number,
  instanceId: string,
): { owned: OwnedProperty; nextList: OwnedProperty[]; isFirst: boolean } => {
  const isFirst = ownedList.length === 0;
  const owned: OwnedProperty = {
    id: instanceId,
    propertyId: item.id,
    title: item.title,
    district: item.district,
    category: item.category,
    purchasePrice: item.price,
    currentValue: item.price,
    rentPerMonth: item.rentPerMonth,
    renovationTier: item.renovationTier,
    isRentedOut: false,
    isPrimaryResidence: isFirst,
    purchaseYear: gameYear,
    purchaseMonth: gameMonth,
    totalRentCollected: 0,
  };
  return { owned, nextList: [owned, ...ownedList], isFirst };
};

/** 计算出售房产的税后实得金额（扣除 4% 交易税费与累计欠费） */
export const calculateSellProceeds = (owned: OwnedProperty): { arrears: number; refund: number } => {
  const arrears = owned.upkeepArrears || 0;
  const refund = Math.max(0, Math.floor(owned.currentValue * PROPERTY_SELL_NET_RATE) - arrears);
  return { arrears, refund };
};

/** 不可变出售房产；若出售的是主居所，迁入剩余第一套未出租房产 */
export const sellPropertyState = (ownedList: OwnedProperty[], owned: OwnedProperty): OwnedProperty[] => {
  const remaining = ownedList.filter((p) => p.id !== owned.id);
  if (!owned.isPrimaryResidence) {
    return remaining;
  }
  const nextPrimaryId = remaining.find((p) => !p.isRentedOut)?.id;
  return remaining.map((p) => (p.id === nextPrimaryId ? { ...p, isPrimaryResidence: true } : p));
};

/** 结清指定房产的居家开销欠费 */
export const payArrearsState = (ownedList: OwnedProperty[], ownedId: string): OwnedProperty[] =>
  ownedList.map((p) => (p.id === ownedId ? { ...p, upkeepArrears: 0, upkeepArrearsMonths: 0 } : p));

/** 切换指定房产的出租状态；自住主居所不可直接出租时返回 null */
export const toggleRentOutState = (ownedList: OwnedProperty[], owned: OwnedProperty): OwnedProperty[] | null => {
  if (owned.isPrimaryResidence && !owned.isRentedOut) {
    return null;
  }
  return ownedList.map((p) => (p.id === owned.id ? { ...p, isRentedOut: !p.isRentedOut } : p));
};

/** 将指定未出租房产设为主居所；出租中的房产返回 null */
export const setPrimaryResidenceState = (ownedList: OwnedProperty[], owned: OwnedProperty): OwnedProperty[] | null => {
  if (owned.isRentedOut) {
    return null;
  }
  return ownedList.map((p) => ({ ...p, isPrimaryResidence: p.id === owned.id }));
};

/** 计算下一次装潢翻新的费用与翻新后估值及租金；已达最高档时返回 null */
export const calculateRenovationUpgrade = (
  owned: OwnedProperty,
): { nextTier: number; cost: number; updatedValue: number; updatedRent: number } | null => {
  if (owned.renovationTier >= 3) {
    return null;
  }
  const nextTier = owned.renovationTier + 1;
  const cost = Math.floor(owned.purchasePrice * RENOVATION_COST_RATIO[nextTier]);
  const updatedValue = Math.floor(owned.purchasePrice * RENOVATION_VALUE_BONUS[nextTier]);
  const baseRent = HOUSING_MARKET_PROPERTIES.find((item) => item.id === owned.propertyId)?.rentPerMonth || owned.rentPerMonth;
  const updatedRent = Math.floor(baseRent * RENOVATION_RENT_BONUS[nextTier]);
  return { nextTier, cost, updatedValue, updatedRent };
};

/** 应用翻新升级并返回不可变房产列表 */
export const upgradeRenovationState = (ownedList: OwnedProperty[], owned: OwnedProperty): OwnedProperty[] => {
  const upgrade = calculateRenovationUpgrade(owned);
  if (!upgrade) {
    return ownedList;
  }
  return ownedList.map((p) =>
    p.id === owned.id
      ? {
          ...p,
          renovationTier: upgrade.nextTier,
          currentValue: upgrade.updatedValue,
          rentPerMonth: upgrade.updatedRent,
        }
      : p,
  );
};
