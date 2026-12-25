import i18n from '../i18n';

/** 医院就诊记录本地存档键 */
export const HOSPITAL_LOGS_KEY = 'amigo_hospital_logs';

/** 诊疗项目配置 */
export interface TreatmentInfo {
  id: string;
  title: string;
  desc: string;
  baseCost: number;
  baseRecover: number;
  tag: string;
}

/** 医院配置 */
export interface HospitalInfo {
  id: string;
  name: string;
  type: string;
  tagline: string;
  badge: string;
  /** 诊费折扣倍率（如 0.85 表示八五折） */
  discount: number;
  /** 额外疗效恢复点数 */
  bonusRecover: number;
  treatments: TreatmentInfo[];
}

/** 处方药房商品配置 */
export interface PharmacyItem {
  id: string;
  title: string;
  desc: string;
  baseCost: number;
  baseRecover: number;
  icon: 'pill' | 'zap';
}

export type MedicalLogKind = 'initial' | 'treatment' | 'pharmacy';
export type MedicalLogTimeKey = 'initial' | 'justNow';

/** 医院就诊与购药记录 */
export interface MedicalLog {
  id: string;
  hospitalName: string;
  title: string;
  cost: number;
  healthAdded: number;
  time: string;
  /** 结构化医院 ID */
  hospitalId?: string;
  /** 结构化记录类型 */
  kind?: MedicalLogKind;
  /** 诊疗项目 ID（kind === 'treatment' 时存在） */
  treatmentId?: string;
  /** 处方药 ID（kind === 'pharmacy' 时存在） */
  pharmacyId?: string;
  /** 结构化时间键 */
  timeKey?: MedicalLogTimeKey;
}

/** 全部可就诊医院目录 */
export const HOSPITALS: HospitalInfo[] = [
  {
    id: 'h1',
    name: '布津市立综合医院',
    type: '市立公立医院',
    tagline: '设备平实，全科门诊，适合市民日常体检与基础护理。',
    badge: '平民全科',
    discount: 1.0,
    bonusRecover: 0,
    treatments: [
      { id: 't1', title: '市立全科常规门诊', desc: '全科医师常规测量体征，开具基础调理处方。', baseCost: 400, baseRecover: 15, tag: '常规体检' },
      { id: 't2', title: '全能复苏营养吊针', desc: '输注高渗糖与电解质水溶液，舒缓全身疲劳。', baseCost: 1500, baseRecover: 30, tag: '输液理疗' },
      { id: 't3', title: '综合住院调养全套餐', desc: '标准单人病房留观调养，恢复身体基本机能。', baseCost: 6000, baseRecover: 80, tag: '住院调理' },
    ],
  },
  {
    id: 'h2',
    name: '布津第一传染病专科医院',
    type: '专科隔离医院',
    tagline: '拥有强力无菌隔离病房与特效抗体血清，免疫排毒首选。',
    badge: '免疫特效',
    discount: 0.9,
    bonusRecover: 5,
    treatments: [
      { id: 't1', title: '广谱抗体免疫血清针', desc: '注射多价免疫球蛋白，极大提升体质抵抗力。', baseCost: 1800, baseRecover: 40, tag: '特效抗体' },
      { id: 't2', title: '高压无菌氧舱净化', desc: '在高压纯氧环境中加速毒素代谢与受损细胞修复。', baseCost: 4500, baseRecover: 65, tag: '深层排毒' },
      { id: 't3', title: '全套生物免疫强化疗法', desc: '全面重塑免疫防线，排除潜在潜伏病灶。', baseCost: 12000, baseRecover: 95, tag: '免疫重塑' },
    ],
  },
  {
    id: 'h3',
    name: '布津第二烧伤医院',
    type: '创伤修复专科',
    tagline: '专攻皮肤再生、创伤快速愈合与高阶表皮细胞重构。',
    badge: '创伤速愈',
    discount: 0.95,
    bonusRecover: 10,
    treatments: [
      { id: 't1', title: '创面镇痛软膏涂抹', desc: '使用植物提取镇痛凉膏，迅速缓解烫伤与创伤苦楚。', baseCost: 600, baseRecover: 20, tag: '创伤镇痛' },
      { id: 't2', title: '生物胶原蛋白表皮敷贴', desc: '贴敷高活性胶原蛋白膜，促使肌肉组织加速再生。', baseCost: 2800, baseRecover: 50, tag: '组织再生' },
      { id: 't3', title: '干细胞皮肤重构全手术', desc: '顶级创伤修复手术，彻底焕发全身表皮与组织活力。', baseCost: 10000, baseRecover: 100, tag: '表皮焕新' },
    ],
  },
  {
    id: 'h4',
    name: '布津卡罗尼亚医院',
    type: '贵族私立医院',
    tagline: '典雅奢华的环境与帝国名医会诊，提供尊贵高品质医疗。',
    badge: '贵族尊享',
    discount: 1.3,
    bonusRecover: 15,
    treatments: [
      { id: 't1', title: '卡罗尼亚贵族私人体检', desc: '名医一对一 VIP 诊室，享受精致茶点与全套筛查。', baseCost: 1200, baseRecover: 25, tag: '尊贵私诊' },
      { id: 't2', title: '皇家级提神养心理疗', desc: '使用稀有草本精油与高能恢复试剂联合调养。', baseCost: 5000, baseRecover: 60, tag: '高级理疗' },
      { id: 't3', title: '卡罗尼亚名医联合大诊疗', desc: '由多位医学博士亲自操刀全套复苏方案，达至巅峰体魄。', baseCost: 18000, baseRecover: 100, tag: '巅峰满血' },
    ],
  },
  {
    id: 'h5',
    name: '伊巴什省立医院',
    type: '省级公立综合',
    tagline: '伊巴什省最高级别公立医院，医疗资源丰富且价格公道。',
    badge: '省立惠民',
    discount: 0.85,
    bonusRecover: 5,
    treatments: [
      { id: 't1', title: '省立门诊专家号', desc: '省知名专家接诊，制定科学合理的体质调理建议。', baseCost: 450, baseRecover: 18, tag: '专家门诊' },
      { id: 't2', title: '省立中草药复方熏蒸', desc: '传统名贵中草药蒸气熏蒸，疏通经络气血。', baseCost: 1800, baseRecover: 40, tag: '草本熏蒸' },
      { id: 't3', title: '省立重点学科全套复康', desc: '运用省立医学中心核心科技，全面巩固体能。', baseCost: 7500, baseRecover: 88, tag: '重点复康' },
    ],
  },
  {
    id: 'h6',
    name: '布津启明教会医院',
    type: '教会慈善医院',
    tagline: '信仰与医疗并行，接受圣水洗礼与修女温柔看护，诊费极为低廉。',
    badge: '慈善救济',
    discount: 0.6,
    bonusRecover: 0,
    treatments: [
      { id: 't1', title: '圣水洗礼与祈祷理疗', desc: '修女为您诵经祈福，并饮用经过祝圣的纯净圣水。', baseCost: 150, baseRecover: 15, tag: '圣水祈福' },
      { id: 't2', title: '教会修道院草药敷贴', desc: '采摘自圣山修道院的救济草药，温和驱散疾患。', baseCost: 800, baseRecover: 35, tag: '修道草药' },
      { id: 't3', title: '启明主教全能圣光复苏', desc: '主教亲临主持圣光祷告，神圣安抚身心与机能。', baseCost: 3500, baseRecover: 75, tag: '圣光复苏' },
    ],
  },
  {
    id: 'h7',
    name: '亚历山大三世皇帝陛下总医院',
    type: '皇家直属顶尖',
    tagline: '帝国最高医学殿堂，享有皇帝陛下御赐顶级医疗科技与国宝级药剂。',
    badge: '皇帝御赐',
    discount: 1.5,
    bonusRecover: 20,
    treatments: [
      { id: 't1', title: '皇帝御赐高能干细胞针', desc: '注入沙皇御用活化干细胞，瞬时激活全身体细胞。', baseCost: 3000, baseRecover: 45, tag: '御用干细胞' },
      { id: 't2', title: '皇家宫廷绝密长寿疗法', desc: '宫廷秘传绝密提振配方，彻底扫除累积沉疴。', baseCost: 12000, baseRecover: 80, tag: '宫廷秘方' },
      { id: 't3', title: '亚历山大皇帝神级再生理疗', desc: '启动帝国最顶尖国家医疗阵列，直接焕发全新青春。', baseCost: 30000, baseRecover: 100, tag: '神级满血' },
    ],
  },
  {
    id: 'h8',
    name: '布津俄国驻军与总督府直属医院',
    type: '军规总督直属',
    tagline: '军规级强效止痛、战术止血与军用高能兴奋剂，见效极快。',
    badge: '军规强效',
    discount: 1.1,
    bonusRecover: 12,
    treatments: [
      { id: 't1', title: '军用战术强效止痛针', desc: '打入俄军前线战术止痛剂，瞬间压制一切剧烈不适。', baseCost: 800, baseRecover: 25, tag: '战术止痛' },
      { id: 't2', title: '驻军高能合成肾上腺素', desc: '强力泵入高纯度肾上腺素，让心脏与肌肉爆发活力。', baseCost: 3200, baseRecover: 55, tag: '军用兴奋' },
      { id: 't3', title: '总督府特供军功全复原', desc: '享受沙皇驻军将军级别的全套军规医疗救治。', baseCost: 15000, baseRecover: 100, tag: '军规满血' },
    ],
  },
  {
    id: 'h9',
    name: '阿米诺斯圣潘捷莱蒙主保医院',
    type: '主保修道圣疗',
    tagline: '供奉医神圣潘捷莱蒙，传颂千年的古法主保疗愈与圣品冲剂。',
    badge: '圣者主保',
    discount: 0.8,
    bonusRecover: 8,
    treatments: [
      { id: 't1', title: '圣潘捷莱蒙圣油涂抹', desc: '涂抹经过主保圣人加持的橄榄圣油，平复经络痛楚。', baseCost: 350, baseRecover: 18, tag: '圣油涂抹' },
      { id: 't2', title: '阿米诺斯主保古法秘方浸泡', desc: '全身浸泡于千年中草药与圣泉汤池中，深层滋养。', baseCost: 2200, baseRecover: 45, tag: '古法圣泉' },
      { id: 't3', title: '主保大圣人全能医治大典', desc: '举行隆重主保医治仪式，祈得身心完满康愈。', baseCost: 8500, baseRecover: 90, tag: '圣人大愈' },
    ],
  },
];

/** 处方药房常备药品列表 */
export const PHARMACY_ITEMS: PharmacyItem[] = [
  { id: 'p1', title: '复合维生素金丸', desc: '日常补充微量元素，调理免疫。', baseCost: 300, baseRecover: 8, icon: 'pill' },
  { id: 'p2', title: '深海鱼油凝胶', desc: '保护心脑血管，养护神经。', baseCost: 1200, baseRecover: 18, icon: 'pill' },
  { id: 'p3', title: '皇家鹿茸强体冲剂', desc: '帝国王室御用滋补秘方，补气养血。', baseCost: 3500, baseRecover: 35, icon: 'pill' },
  { id: 'p4', title: '极地晶石提神口服液', desc: '提取高纯度晶石精华，强效提神醒脑。', baseCost: 10000, baseRecover: 60, icon: 'zap' },
];

const SUPPORTED_LOCALES = ['zh-CN', 'zh-TW', 'en'] as const;

const tHospital = (key: string, opts?: Record<string, unknown>): string =>
  i18n.t(`hospital:${key}` as never, opts as never) as unknown as string;

/** 默认初始门诊记录 */
export const defaultMedicalLogs = (): MedicalLog[] => [
  {
    id: '1',
    hospitalId: 'h1',
    hospitalName: '布津市立综合医院',
    kind: 'initial',
    title: '常规健康门诊检查',
    cost: 0,
    healthAdded: 0,
    time: '今日 09:00',
    timeKey: 'initial',
  },
];

/** 按任一语言下的医院名称反查医院 ID */
export const findHospitalIdByName = (name: string): string | undefined => {
  const direct = HOSPITALS.find((h) => h.id === name || h.name === name);
  if (direct) {
    return direct.id;
  }
  for (const lng of SUPPORTED_LOCALES) {
    const bundle = i18n.getResource(lng, 'hospital', 'hospitals') as Record<string, { name?: string }> | undefined;
    if (!bundle) {
      continue;
    }
    for (const [id, info] of Object.entries(bundle)) {
      if (info?.name === name) {
        return id;
      }
    }
  }
  return undefined;
};

/** 按任一语言下的药品名称反查药品 ID */
export const findPharmacyIdByTitle = (title: string): string | undefined => {
  const direct = PHARMACY_ITEMS.find((p) => p.id === title || p.title === title);
  if (direct) {
    return direct.id;
  }
  for (const lng of SUPPORTED_LOCALES) {
    const bundle = i18n.getResource(lng, 'hospital', 'pharmacy') as Record<string, { title?: string }> | undefined;
    if (!bundle) {
      continue;
    }
    for (const [id, info] of Object.entries(bundle)) {
      if (info?.title === title) {
        return id;
      }
    }
  }
  return undefined;
};

/** 按任一语言下的诊疗项目标题反查所属医院 ID 与项目 ID */
export const findTreatmentByTitle = (title: string): { hospitalId: string; treatmentId: string } | undefined => {
  for (const h of HOSPITALS) {
    const direct = h.treatments.find((tr) => tr.title === title);
    if (direct) {
      return { hospitalId: h.id, treatmentId: direct.id };
    }
  }
  for (const lng of SUPPORTED_LOCALES) {
    const bundle = i18n.getResource(lng, 'hospital', 'hospitals') as
      | Record<string, { treatments?: Record<string, { title?: string }> }>
      | undefined;
    if (!bundle) {
      continue;
    }
    for (const [hospitalId, info] of Object.entries(bundle)) {
      if (!info?.treatments) {
        continue;
      }
      for (const [treatmentId, tr] of Object.entries(info.treatments)) {
        if (tr?.title === title) {
          return { hospitalId, treatmentId };
        }
      }
    }
  }
  return undefined;
};

const parseMedicalTimeKey = (rawTime: string): MedicalLogTimeKey | undefined => {
  if (rawTime === '刚才' || rawTime === '剛才' || rawTime === 'Just now') {
    return 'justNow';
  }
  if (rawTime === '今日 09:00' || rawTime === 'Today 09:00') {
    return 'initial';
  }
  return undefined;
};

const extractPrescriptionName = (rawTitle: string): string | null => {
  const prefixes = ['处方药品: ', '處方藥品: ', 'Prescription: '];
  for (const prefix of prefixes) {
    if (rawTitle.startsWith(prefix)) {
      return rawTitle.slice(prefix.length);
    }
  }
  return null;
};

/** 将旧存档纯文本医院就诊记录迁移为结构化翻译元数据 */
export const migrateMedicalLog = (log: MedicalLog): MedicalLog => {
  const timeKey = log.timeKey ?? parseMedicalTimeKey(log.time);
  let hospitalId = log.hospitalId ?? findHospitalIdByName(log.hospitalName);
  let kind = log.kind;
  let treatmentId = log.treatmentId;
  let pharmacyId = log.pharmacyId;

  if (!kind) {
    if (
      log.title === '常规健康门诊检查' ||
      log.title === '常規健康門診檢查' ||
      log.title === 'Routine Outpatient Checkup' ||
      log.title === 'Routine Health Checkup'
    ) {
      kind = 'initial';
    } else {
      const rxName = extractPrescriptionName(log.title);
      if (rxName !== null) {
        const foundPharm = findPharmacyIdByTitle(rxName);
        if (foundPharm) {
          kind = 'pharmacy';
          pharmacyId = foundPharm;
        }
      } else {
        const foundTreatment = findTreatmentByTitle(log.title);
        if (foundTreatment) {
          kind = 'treatment';
          treatmentId = foundTreatment.treatmentId;
          hospitalId = hospitalId ?? foundTreatment.hospitalId;
        }
      }
    }
  }

  if (
    hospitalId === log.hospitalId &&
    kind === log.kind &&
    treatmentId === log.treatmentId &&
    pharmacyId === log.pharmacyId &&
    timeKey === log.timeKey
  ) {
    return log;
  }

  return {
    ...log,
    ...(hospitalId ? { hospitalId } : {}),
    ...(kind ? { kind } : {}),
    ...(treatmentId ? { treatmentId } : {}),
    ...(pharmacyId ? { pharmacyId } : {}),
    ...(timeKey ? { timeKey } : {}),
  };
};

/** 批量迁移医院就诊记录列表 */
export const migrateMedicalLogs = (logs: MedicalLog[]): { logs: MedicalLog[]; changed: boolean } => {
  let changed = false;
  const next = logs.map((item) => {
    const migrated = migrateMedicalLog(item);
    if (migrated !== item) {
      changed = true;
    }
    return migrated;
  });
  return { logs: changed ? next : logs, changed };
};

/** 读取本地医院就诊记录并自动迁移旧存档 */
export const loadMedicalLogs = (): MedicalLog[] => {
  try {
    const saved = localStorage.getItem(HOSPITAL_LOGS_KEY);
    if (!saved) {
      return defaultMedicalLogs();
    }
    const parsed = JSON.parse(saved);
    if (!Array.isArray(parsed)) {
      return defaultMedicalLogs();
    }
    const migrated = migrateMedicalLogs(parsed as MedicalLog[]);
    if (migrated.changed) {
      localStorage.setItem(HOSPITAL_LOGS_KEY, JSON.stringify(migrated.logs));
    }
    return migrated.logs;
  } catch (err) {
    console.warn('[医院] 读取就诊记录失败', err);
    return [];
  }
};

/** 返回医院信息在当前语言下的展示文本 */
export const hospitalText = (h: HospitalInfo) => ({
  name: tHospital(`hospitals.${h.id}.name`, { defaultValue: h.name }),
  type: tHospital(`hospitals.${h.id}.type`, { defaultValue: h.type }),
  tagline: tHospital(`hospitals.${h.id}.tagline`, { defaultValue: h.tagline }),
  badge: tHospital(`hospitals.${h.id}.badge`, { defaultValue: h.badge }),
});

/** 返回诊疗项目在当前语言下的展示文本 */
export const treatmentText = (h: HospitalInfo, item: TreatmentInfo) => ({
  title: tHospital(`hospitals.${h.id}.treatments.${item.id}.title`, { defaultValue: item.title }),
  desc: tHospital(`hospitals.${h.id}.treatments.${item.id}.desc`, { defaultValue: item.desc }),
  tag: tHospital(`hospitals.${h.id}.treatments.${item.id}.tag`, { defaultValue: item.tag }),
});

/** 返回处方药房商品在当前语言下的展示文本 */
export const pharmacyText = (item: Pick<PharmacyItem, 'id' | 'title' | 'desc'>) => ({
  title: tHospital(`pharmacy.${item.id}.title`, { defaultValue: item.title }),
  desc: tHospital(`pharmacy.${item.id}.desc`, { defaultValue: item.desc }),
});

/** 返回单条医院就诊记录在当前语言下的展示文本（优先使用结构化字段） */
export const medicalLogDisplay = (log: MedicalLog): { hospitalName: string; title: string; time: string } => {
  const normalized = migrateMedicalLog(log);
  const matchedHospital = normalized.hospitalId ? HOSPITALS.find((h) => h.id === normalized.hospitalId) : undefined;
  const hospitalName = matchedHospital ? hospitalText(matchedHospital).name : normalized.hospitalName;

  const time =
    normalized.timeKey === 'justNow'
      ? tHospital('logDefaults.justNow')
      : normalized.timeKey === 'initial'
        ? tHospital('logDefaults.initialTime')
        : normalized.time;

  let title = normalized.title;
  if (normalized.kind === 'initial') {
    title = tHospital('logDefaults.initialTitle');
  } else if (normalized.kind === 'pharmacy' && normalized.pharmacyId) {
    const pharm = PHARMACY_ITEMS.find((p) => p.id === normalized.pharmacyId);
    const pharmTitle = pharm ? pharmacyText(pharm).title : normalized.title;
    title = tHospital('logDefaults.prescriptionPrefix', { title: pharmTitle });
  } else if (normalized.kind === 'treatment' && normalized.treatmentId) {
    if (matchedHospital) {
      const trItem = matchedHospital.treatments.find((tr) => tr.id === normalized.treatmentId);
      if (trItem) {
        title = treatmentText(matchedHospital, trItem).title;
      }
    } else {
      const byTitle = findTreatmentByTitle(normalized.title);
      const fallbackHosp = byTitle ? HOSPITALS.find((h) => h.id === byTitle.hospitalId) : undefined;
      const fallbackItem = fallbackHosp?.treatments.find((tr) => tr.id === byTitle?.treatmentId);
      if (fallbackHosp && fallbackItem) {
        title = treatmentText(fallbackHosp, fallbackItem).title;
      }
    }
  } else {
    const rxName = extractPrescriptionName(normalized.title);
    if (rxName !== null) {
      title = tHospital('logDefaults.prescriptionPrefix', { title: rxName });
    }
  }

  return { hospitalName, title, time };
};
