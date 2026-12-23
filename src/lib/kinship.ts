// 亲属称谓：每位亲属记录相对当家人的关系链（「爸爸的哥哥的儿子」），称谓交给 relationship.js 计算。
// relationship.js 每次计算约 7 毫秒，族谱每次渲染要算几十上百次，因此按「关系链 + 当家人性别」缓存。
// 关系链只用下列基本称呼：上一代 爸爸 / 妈妈，下一代 儿子 / 女儿，同辈 哥哥 / 弟弟 / 姐姐 / 妹妹（反推结果里还会出现 兄弟 / 姐妹），配偶 老公 / 老婆。

import relationship from 'relationship.js';
import type { Kin } from './family';
import i18n from '../i18n';

type Gender = '男' | '女';

const UP = ['爸爸', '妈妈'];
const DOWN = ['儿子', '女儿'];
const SIBLING = ['哥哥', '弟弟', '姐姐', '妹妹', '兄弟', '姐妹'];
const SPOUSE = ['老公', '老婆'];

export const parentWord = (gender: Gender) => (gender === '女' ? '妈妈' : '爸爸');
export const childWord = (gender: Gender) => (gender === '女' ? '女儿' : '儿子');
export const spouseWord = (gender: Gender) => (gender === '女' ? '老婆' : '老公');
/** older：对方比自己年长 */
export const siblingWord = (gender: Gender, older: boolean) => (gender === '女' ? (older ? '姐姐' : '妹妹') : older ? '哥哥' : '弟弟');

export const chainSteps = (chain: string): string[] => chain.split('的').filter(Boolean);
export const joinChain = (...parts: string[]) => parts.filter(Boolean).join('的');

/** 辈分层级：上一代 +1，下一代 −1；同辈与配偶不改变层级 */
export const chainLevel = (chain: string): number =>
  chainSteps(chain).reduce((lv, s) => lv + (UP.includes(s) ? 1 : DOWN.includes(s) ? -1 : 0), 0);

/** 直系：只往上（祖先）或只往下（后代），中间不经过兄弟姐妹与配偶 */
export const isLineal = (chain: string): boolean => {
  const steps = chainSteps(chain);
  return steps.length > 0 && (steps.every((s) => UP.includes(s)) || steps.every((s) => DOWN.includes(s)));
};

const GENERATION_LABEL: Record<number, string> = {
  4: '高祖辈',
  3: '曾祖辈',
  2: '祖辈',
  1: '父辈',
  0: '平辈',
  [-1]: '子辈',
  [-2]: '孙辈',
  [-3]: '曾孙辈',
  [-4]: '玄孙辈',
};

/** 辈分名称：高祖以上统称远祖辈，玄孙以下按代数称「第 N 代孙辈」 */
export const generationLabel = (level: number): string =>
  GENERATION_LABEL[level] ?? (level > 0 ? '远祖辈' : `第 ${-level} 代孙辈`);

/** 旧存档只记录了辈分名称时，反推层级 */
export const levelOfLabel = (label: string): number => {
  const hit = Object.entries(GENERATION_LABEL).find(([, v]) => v === label);
  if (hit) return Number(hit[0]);
  if (label === '远祖辈') return 5;
  const m = label.match(/^第 (\d+) 代孙辈$/);
  return m ? -Number(m[1]) : 0;
};

const titleCache = new Map<string, string[]>();
const chainCache = new Map<string, string | null>();

const titles = (chain: string, playerGender: Gender | null): string[] => {
  const key = `${chain}|${playerGender ?? ''}`;
  let hit = titleCache.get(key);
  if (!hit) {
    hit = relationship({ text: chain, sex: playerGender === '女' ? 0 : 1 }).filter((t) => t !== '自己');
    titleCache.set(key, hit);
  }
  return hit;
};

/**
 * 关系链对应的称谓。同一条链有多个候选时（「爸爸的兄弟的儿子」→ 堂哥 / 堂弟），按对方是否比当家人年长挑选；
 * relationship.js 算不出时返回 fallback。
 */
export const relationTitle = (chain: string, playerGender: Gender | null, olderThanPlayer: boolean, fallback = '亲属'): string => {
  const list = titles(chain, playerGender);
  if (list.length === 0) return fallback;
  if (list.length === 1) return list[0];
  const elder = /[哥姐兄伯]/;
  const younger = /[弟妹叔]/;
  return list.find((t) => (olderThanPlayer ? elder.test(t) && !younger.test(t) : younger.test(t) && !elder.test(t))) ?? list[0];
};

/** 由称谓反推关系链（旧存档的成员只有称谓）；非血缘称谓（继母等）反推不出，返回 null */
export const chainOfTitle = (title: string): string | null => {
  if (!chainCache.has(title)) chainCache.set(title, relationship({ text: title, type: 'chain' })[0] ?? null);
  return chainCache.get(title) ?? null;
};

/** 由关系链得出现有规则使用的亲属类型（零花只给父母、只有兄弟姐妹可继承、旁系可能分家等） */
export const kinOfChain = (chain: string): Kin => {
  const steps = chainSteps(chain);
  const level = chainLevel(chain);
  if (steps.length === 0) return 'other';
  if (steps.every((s) => UP.includes(s))) return steps.length === 1 ? 'parent' : steps.length === 2 ? 'grandparent' : 'ancestor';
  // 父母的配偶（继父母）视为父母
  if (steps.length === 2 && UP.includes(steps[0]) && SPOUSE.includes(steps[1])) return 'parent';
  if (steps.length === 1 && SIBLING.includes(steps[0])) return 'sibling';
  if (steps.every((s) => DOWN.includes(s))) return 'grandchild';
  if (level >= 2) return 'granduncle';
  if (level === 1) return 'uncle';
  if (level === 0) return 'cousin';
  if (level === -1) return 'nephew';
  return 'other';
};

const GEN_LEVEL_KEY: Record<number, string> = {
  4: 'g4',
  3: 'g3',
  2: 'g2',
  1: 'g1',
  0: 'g0',
  [-1]: 'g_1',
  [-2]: 'g_2',
  [-3]: 'g_3',
  [-4]: 'g_4',
};

/** 辈分名称的当前语言显示（不改动内部 `generationLabel` 以兼容既有关系链与存档） */
export const generationLabelLocalized = (levelOrLabel: number | string): string => {
  const level = typeof levelOrLabel === 'number' ? levelOrLabel : levelOfLabel(levelOrLabel);
  const key = GEN_LEVEL_KEY[level];
  if (key) {
    return i18n.t(`family:generations.${key}` as never, { defaultValue: generationLabel(level) }) as string;
  }
  if (level > 0) {
    return i18n.t('family:generations.distant');
  }
  return i18n.t('family:generations.descendantN', { n: -level });
};

const RELATION_KEY_MAP: Record<string, string> = {
  '你自己': 'self',
  '父亲': 'father', '爸爸': 'father',
  '母亲': 'mother', '妈妈': 'mother',
  '继父': 'stepfather', '继母': 'stepmother',
  '祖父': 'grandfather', '爷爷': 'grandfather',
  '祖母': 'grandmother', '奶奶': 'grandmother',
  '外公': 'maternalGrandfather', '外祖父': 'maternalGrandfather', '姥爷': 'maternalGrandfather',
  '外婆': 'maternalGrandmother', '外祖母': 'maternalGrandmother', '姥姥': 'maternalGrandmother',
  '曾祖父': 'greatGrandfather', '太爷爷': 'greatGrandfather', '曾外祖父': 'greatGrandfather',
  '曾祖母': 'greatGrandmother', '太奶奶': 'greatGrandmother', '曾外祖母': 'greatGrandmother',
  '高祖父': 'greatGreatGrandfather', '高祖母': 'greatGreatGrandmother',
  '丈夫': 'husband', '老公': 'husband',
  '妻子': 'wife', '老婆': 'wife',
  '哥哥': 'olderBrother', '兄': 'olderBrother',
  '弟弟': 'youngerBrother', '弟': 'youngerBrother',
  '姐姐': 'olderSister', '姐': 'olderSister',
  '妹妹': 'youngerSister', '妹': 'youngerSister',
  '儿子': 'son', '女儿': 'daughter',
  '养子': 'adoptedSon', '养女': 'adoptedDaughter',
  '私生子': 'illegitimateSon', '私生女': 'illegitimateDaughter',
  '孙子': 'grandson', '孙女': 'granddaughter',
  '外孙': 'maternalGrandson', '外孙女': 'maternalGranddaughter',
  '曾孙': 'greatGrandson', '曾孙女': 'greatGranddaughter',
  '外曾孙': 'greatGrandson', '外曾孙女': 'greatGranddaughter',
  '玄孙': 'greatGreatGrandson', '玄孙女': 'greatGreatGranddaughter',
  '叔叔': 'uncle', '叔父': 'uncle', '小叔': 'uncle',
  '伯父': 'elderUncle', '伯伯': 'elderUncle', '大伯': 'elderUncle',
  '舅舅': 'maternalUncle', '舅父': 'maternalUncle', '大舅': 'maternalUncle', '小舅': 'maternalUncle',
  '姑姑': 'aunt', '小姑': 'aunt', '大姑': 'aunt', '姑妈': 'aunt',
  '姨妈': 'maternalAunt', '姨母': 'maternalAunt', '阿姨': 'maternalAunt', '小姨': 'maternalAunt', '大姨': 'maternalAunt',
  '叔公': 'granduncle', '叔祖父': 'granduncle', '伯公': 'granduncle', '舅公': 'granduncle',
  '姑婆': 'grandaunt', '姑祖母': 'grandaunt', '姨婆': 'grandaunt',
  '堂兄': 'cousinOlderMale', '堂哥': 'cousinOlderMale',
  '堂弟': 'cousinYoungerMale',
  '堂姐': 'cousinOlderFemale', '堂妹': 'cousinYoungerFemale',
  '表哥': 'maternalCousinOlderMale', '表兄': 'maternalCousinOlderMale',
  '姑表哥': 'maternalCousinOlderMale', '姑表兄': 'maternalCousinOlderMale',
  '舅表哥': 'maternalCousinOlderMale', '舅表兄': 'maternalCousinOlderMale',
  '姨表哥': 'maternalCousinOlderMale', '姨表兄': 'maternalCousinOlderMale',
  '表弟': 'maternalCousinYoungerMale', '姑表弟': 'maternalCousinYoungerMale',
  '舅表弟': 'maternalCousinYoungerMale', '姨表弟': 'maternalCousinYoungerMale',
  '表姐': 'maternalCousinOlderFemale', '姑表姐': 'maternalCousinOlderFemale',
  '舅表姐': 'maternalCousinOlderFemale', '姨表姐': 'maternalCousinOlderFemale',
  '表妹': 'maternalCousinYoungerFemale', '姑表妹': 'maternalCousinYoungerFemale',
  '舅表妹': 'maternalCousinYoungerFemale', '姨表妹': 'maternalCousinYoungerFemale',
  '侄子': 'nephew', '侄儿': 'nephew',
  '侄女': 'niece',
  '外甥': 'sisterSon', '外甥女': 'sisterDaughter',
  '儿媳': 'daughterInLaw', '媳妇': 'daughterInLaw',
  '女婿': 'sonInLaw',
  '嫂子': 'sisterInLaw', '大嫂': 'sisterInLaw', '弟妹': 'sisterInLaw', '弟媳': 'sisterInLaw',
  '姐夫': 'brotherInLaw', '妹夫': 'brotherInLaw',
  '伯母': 'auntByMarriage', '婶婶': 'auntByMarriage', '婶母': 'auntByMarriage', '舅妈': 'auntByMarriage', '舅母': 'auntByMarriage',
  '姑父': 'uncleByMarriage', '姑丈': 'uncleByMarriage', '姨父': 'uncleByMarriage', '姨丈': 'uncleByMarriage',
  '亲属': 'relative',
};

/** 亲属称谓的当前语言显示：zh-CN 保持原样，zh-TW / en 转换为对应语言称谓 */
export const relationLabel = (rawRelation: string): string => {
  if (!rawRelation || i18n.resolvedLanguage === 'zh-CN') {
    return rawRelation;
  }
  const direct = RELATION_KEY_MAP[rawRelation];
  if (direct) {
    return i18n.t(`family:relations.${direct}` as never, { defaultValue: rawRelation }) as string;
  }
  if (/^第 \d+ 代孙辈$/.test(rawRelation) || Object.values(GENERATION_LABEL).includes(rawRelation) || rawRelation === '远祖辈') {
    return generationLabelLocalized(rawRelation);
  }
  const possMatch = rawRelation.match(/^(.+)的(.+)$/);
  if (possMatch) {
    return i18n.t('family:relations.possessive', { name: possMatch[1], relation: relationLabel(possMatch[2]) });
  }
  // 兜底匹配罕见的 relationship.js 复合称谓
  if (rawRelation.includes('玄孙')) {
    return i18n.t(rawRelation.includes('女') ? 'family:relations.greatGreatGranddaughter' : 'family:relations.greatGreatGrandson');
  }
  if (rawRelation.includes('曾孙')) {
    return i18n.t(rawRelation.includes('女') ? 'family:relations.greatGranddaughter' : 'family:relations.greatGrandson');
  }
  if (rawRelation.includes('孙')) {
    return i18n.t(rawRelation.includes('女') ? 'family:relations.granddaughter' : 'family:relations.grandson');
  }
  if (rawRelation.includes('高祖')) {
    return i18n.t(rawRelation.includes('母') || rawRelation.includes('奶') ? 'family:relations.greatGreatGrandmother' : 'family:relations.greatGreatGrandfather');
  }
  if (rawRelation.includes('曾祖')) {
    return i18n.t(rawRelation.includes('母') || rawRelation.includes('奶') ? 'family:relations.greatGrandmother' : 'family:relations.greatGrandfather');
  }
  if (/[堂表]/.test(rawRelation)) {
    if (rawRelation.includes('兄') || rawRelation.includes('哥')) return i18n.t('family:relations.cousinOlderMale');
    if (rawRelation.includes('弟')) return i18n.t('family:relations.cousinYoungerMale');
    if (rawRelation.includes('姐')) return i18n.t('family:relations.cousinOlderFemale');
    if (rawRelation.includes('妹')) return i18n.t('family:relations.cousinYoungerFemale');
  }
  if (rawRelation.includes('侄') || rawRelation.includes('甥')) {
    return i18n.t(rawRelation.includes('女') ? 'family:relations.niece' : 'family:relations.nephew');
  }
  if (/[叔伯舅]/.test(rawRelation)) {
    return i18n.t('family:relations.uncle');
  }
  if (/[姑姨婶]/.test(rawRelation)) {
    return i18n.t('family:relations.aunt');
  }
  if (/[媳婿嫂夫]/.test(rawRelation)) {
    return i18n.t('family:relations.inLaw');
  }
  if (/[祖公婆]/.test(rawRelation)) {
    return i18n.t('family:relations.elderKin');
  }
  return i18n.t('family:relations.relative');
};
