import { randomTraits, inheritTraits, fertilityMultiplier, twinChanceFor, fertileMaxAge } from '../traits';
import { randomFullName, MALE_GIVEN_NAMES, FEMALE_GIVEN_NAMES } from '../names';
import { inheritAntibodies } from '../disease';
import { Appearance, randomAppearance, inheritAppearance, rollBeauty, applyBeauty } from '../appearance';
import i18n from '../../i18n';
import {
  ADOPTION_MARRIED_YEARS,
  AMBITION_BASE_MAX,
  BIRTH_CHANCE,
  CHILD_INITIAL_AFFINITY,
  Child,
  FamilyMemberView,
  FamilyState,
  Gender,
  ILLEGITIMATE_CHANCE,
  KIN_LIFESPAN_MAX,
  KIN_LIFESPAN_MIN,
  MARRIAGE_MIN_AGE,
  MATCHMAKING_AFFINITY_PENALTY,
  MATCHMAKING_MAX_DEPTH,
  MATCHMAKING_MIN_AGE,
  MAX_CHILDREN,
  SPOUSE_CANDIDATE_COUNT,
  SPOUSE_MEMBER_ID,
  Spouse,
  SpouseCandidate,
  TWIN_CHANCE,
  ageAt,
  defTraitIds,
  getFormerSpouses,
  getOrigin,
  pick,
  rollKinLifespan,
} from './types';
import { findDescendant, updateDescendant } from './tree';

/** 名字池已统一到 names.ts，保留别名以维持既有调用兼容 */
export const MALE_NAMES = MALE_GIVEN_NAMES;
export const FEMALE_NAMES = FEMALE_GIVEN_NAMES;

const SPOUSE_SURNAMES = ['彼得罗夫', '卡里莫夫', '霍夫曼', '杜邦', '罗西', '诺维科夫', '施密特', '拉希多夫'];
const SPOUSE_OCCUPATIONS = [
  '学堂教师',
  '裁缝铺店主',
  '医院护理员',
  '商行账房',
  '邮局书记员',
  '钟表匠',
  '画师',
  '药剂师',
  '纺织厂工头',
  '报社编辑',
];

/**
 * 生成结婚或情人候选人。
 * 传入 oppositeOf 时只生成异性（用于结婚登记）；不传时男女均可能出现（用于贵族情人）。
 */
export const generateSpouseCandidates = (
  playerAge: number,
  rng: () => number = Math.random,
  count = SPOUSE_CANDIDATE_COUNT,
  oppositeOf: Gender | null = null,
): SpouseCandidate[] => {
  const candidates: SpouseCandidate[] = [];
  const usedNames = new Set<string>();
  for (let attempt = 0; candidates.length < count && attempt < count * 20; attempt++) {
    const gender: Gender = oppositeOf ? (oppositeOf === '男' ? '女' : '男') : rng() < 0.5 ? '男' : '女';
    const name = randomFullName(gender, pick(SPOUSE_SURNAMES, rng), rng, usedNames);
    if (usedNames.has(name)) {
      continue;
    }
    usedNames.add(name);
    const age = Math.max(MARRIAGE_MIN_AGE, playerAge + Math.floor(rng() * 11) - 5);
    const traits = randomTraits(rng);
    candidates.push({
      name,
      gender,
      age,
      occupation: pick(SPOUSE_OCCUPATIONS, rng),
      traits: rollBeauty([], [], rng) ? [...traits, 'beauty'] : traits,
    });
  }
  return candidates;
};

/** 生成配偶外貌；拥有「倾国倾城」特质时采用预设外貌 */
export const spouseAppearance = (
  candidate: { gender: Gender; traits?: string[] },
  rng: () => number = Math.random,
): Appearance =>
  applyBeauty(
    candidate.traits ?? [],
    (candidate.traits ?? []).includes('beauty'),
    randomAppearance(candidate.gender, rng),
    candidate.gender,
    rng,
  ).appearance;

/** 与指定候选人缔结婚姻并写入家族大事记 */
export const marry = (
  state: FamilyState,
  candidate: SpouseCandidate,
  year: number,
  month: number,
  rng: () => number = Math.random,
): FamilyState => {
  const rolledLifespan = candidate.age + 30 + Math.floor(rng() * 30);
  return {
    ...state,
    spouse: {
      appearance: spouseAppearance(candidate, rng),
      lifespan: Math.min(KIN_LIFESPAN_MAX, Math.max(KIN_LIFESPAN_MIN, rolledLifespan)),
      name: candidate.name,
      gender: candidate.gender,
      birthYear: year - candidate.age,
      occupation: candidate.occupation,
      marriedYear: year,
      marriedMonth: month,
      traits: candidate.traits ?? [],
    },
    events: [
      ...state.events,
      { year, month, title: '缔结婚姻', desc: `你与 ${candidate.name} 在帝国民政署登记结婚，${getOrigin(state).surname}家族迎来新成员。` },
    ],
  };
};

/** 解除当前婚姻，将前配偶移入前任列表并重置配偶好感与互动记录 */
export const divorce = (state: FamilyState, year: number, month: number): FamilyState => {
  if (!state.spouse) {
    return state;
  }
  const { [SPOUSE_MEMBER_ID]: _affinity, ...affinity } = state.affinity;
  const { [SPOUSE_MEMBER_ID]: _interaction, ...lastInteraction } = state.lastInteraction;
  return {
    ...state,
    spouse: null,
    formerSpouses: [...getFormerSpouses(state), { ...state.spouse, divorcedYear: year, divorcedMonth: month }],
    affinity,
    lastInteraction,
    events: [...state.events, { year, month, title: '解除婚姻', desc: `你与 ${state.spouse.name} 在帝国民政署办理了离婚手续。` }],
  };
};

/** 计算与现任配偶的已婚年数 */
export const marriedYears = (state: FamilyState, year: number, month: number): number =>
  state.spouse ? (year * 12 + month - (state.spouse.marriedYear * 12 + state.spouse.marriedMonth)) / 12 : 0;

/** 校验当前是否满足领养条件；不满足时返回原因文案 */
export const adoptionBlocked = (state: FamilyState, year: number, month: number): string | null => {
  const s = state.spouse;
  if (!s) {
    return i18n.t('family:adoptBlocked.unmarried');
  }
  if (state.children.length >= MAX_CHILDREN) {
    return i18n.t('family:adoptBlocked.maxChildren', { max: MAX_CHILDREN });
  }
  if (state.children.some((c) => !c.adopted && c.otherParentName === s.name)) {
    return i18n.t('family:adoptBlocked.hasBio', { spouse: s.name });
  }
  const y = marriedYears(state, year, month);
  if (y < ADOPTION_MARRIED_YEARS) {
    return i18n.t('family:adoptBlocked.years', { years: ADOPTION_MARRIED_YEARS, left: Math.ceil(ADOPTION_MARRIED_YEARS - y) });
  }
  return null;
};

/** 领养 0 至 10 岁子女并写入家族大事记 */
export const adoptChild = (
  state: FamilyState,
  year: number,
  month: number,
  rng: () => number = Math.random,
): { state: FamilyState; child: Child } => {
  const surname = getOrigin(state).surname;
  const gender: Gender = rng() < 0.5 ? '男' : '女';
  const age = Math.floor(rng() * 11);
  const usedNames = new Set(state.children.map((c) => c.name));
  const beauty = applyBeauty(randomTraits(rng), rollBeauty([], [], rng), randomAppearance(gender, rng), gender, rng);
  const child: Child = {
    id: `adopt_${year}_${month}_${state.children.length + 1}`,
    name: randomFullName(gender, surname, rng, usedNames),
    gender,
    birthYear: year - age,
    birthMonth: month,
    ...(state.spouse ? { otherParentName: state.spouse.name, otherParentGender: state.spouse.gender } : {}),
    traits: beauty.traits,
    appearance: beauty.appearance,
    lifespan: rollKinLifespan(rng),
    ambition: Math.floor(rng() * (AMBITION_BASE_MAX + 1)),
    adopted: true,
  };
  return {
    child,
    state: {
      ...state,
      children: [...state.children, child],
      events: [
        ...state.events,
        { year, month, title: '领养子嗣', desc: `领养了 ${age} 岁的${gender === '女' ? '女孩' : '男孩'} ${child.name}，${surname}家族又添一员。` },
      ],
    },
  };
};

/** 校验能否为该族人安排强制相亲；允许时返回 null */
export const canArrangeMarriage = (member: FamilyMemberView): string | null => {
  if (member.depth === undefined || member.depth > MATCHMAKING_MAX_DEPTH) {
    return i18n.t('family:arrangeBlocked.depth');
  }
  if (member.status === '已故') {
    return i18n.t('family:arrangeBlocked.deceased');
  }
  if (member.married) {
    return i18n.t('family:arrangeBlocked.married');
  }
  if (member.age < MATCHMAKING_MIN_AGE) {
    return i18n.t('family:arrangeBlocked.minAge', { age: MATCHMAKING_MIN_AGE });
  }
  return null;
};

/** 为指定后代包办婚事，费用由调用方扣除 */
export const arrangeMarriage = (
  state: FamilyState,
  memberId: string,
  year: number,
  month: number,
  rng: () => number = Math.random,
): { state: FamilyState; spouse: Spouse } | null => {
  const target = findDescendant(state, memberId);
  if (!target || target.spouse) {
    return null;
  }
  const age = ageAt(target.birthYear, target.birthMonth, year, month);
  const cand = generateSpouseCandidates(age, rng, 1, target.gender)[0];
  if (!cand) {
    return null;
  }
  const spouse: Spouse = {
    name: cand.name,
    gender: cand.gender,
    birthYear: year - cand.age,
    occupation: cand.occupation,
    marriedYear: year,
    marriedMonth: month,
    traits: cand.traits ?? [],
    lifespan: rollKinLifespan(rng),
    appearance: spouseAppearance(cand, rng),
  };
  const affinity = state.affinity[memberId] ?? CHILD_INITIAL_AFFINITY;
  return {
    spouse,
    state: {
      ...state,
      children: updateDescendant(state.children, memberId, (c) => ({ ...c, spouse, arranged: 'pending' })),
      affinity: { ...state.affinity, [memberId]: Math.max(0, affinity - MATCHMAKING_AFFINITY_PENALTY) },
      events: [
        ...state.events,
        { year, month, title: `为${target.name}包办婚事`, desc: `${target.name}（${age} 岁）奉家主之命与 ${cand.name}（${cand.occupation}）成婚。` },
      ],
    },
  };
};

/** 生育结算结果 */
export interface BirthResult {
  state: FamilyState;
  child: Child | null;
  children: Child[];
}

interface OtherParent {
  name: string;
  gender: Gender;
  traits?: string[];
  antibodies?: string[];
  appearance?: Appearance;
}

const giveBirth = (
  state: FamilyState,
  year: number,
  month: number,
  count: number,
  rng: () => number,
  other: OtherParent | null,
  playerTraits: string[] = [],
  illegitimate = false,
  playerAntibodies: string[] = [],
  playerAppearance?: Appearance,
): BirthResult => {
  const surname = getOrigin(state).surname;
  const usedNames = new Set(state.children.map((c) => c.name));
  const grandparentTraits = getOrigin(state).members.filter((d) => d.kin === 'parent').flatMap(defTraitIds);
  const born: Child[] = [];
  for (let k = 0; k < count; k++) {
    const gender: Gender = rng() < 0.5 ? '男' : '女';
    const index = state.children.length + born.length + 1;
    const name = randomFullName(gender, surname, rng, usedNames);
    usedNames.add(name);
    const beauty = applyBeauty(
      inheritTraits(playerTraits, other?.traits ?? [], rng, grandparentTraits),
      rollBeauty(playerTraits, other?.traits ?? [], rng),
      inheritAppearance(playerAppearance, other?.appearance, gender, rng),
      gender,
      rng,
    );
    born.push({
      id: `child_${year}_${month}_${index}`,
      name,
      gender,
      birthYear: year,
      birthMonth: month,
      ...(other ? { otherParentName: other.name, otherParentGender: other.gender } : {}),
      ...(illegitimate ? { illegitimate: true } : {}),
      lifespan: rollKinLifespan(rng),
      antibodies: inheritAntibodies(playerAntibodies, other?.antibodies ?? [], rng),
      ambition: Math.floor(rng() * (AMBITION_BASE_MAX + 1)),
      traits: beauty.traits,
      appearance: beauty.appearance,
    });
  }
  const title = illegitimate ? '私生子女降生' : count === 2 ? '喜得双胞胎' : `喜得${born[0].gender === '女' ? '千金' : '麟儿'}`;
  return {
    child: born[0],
    children: born,
    state: {
      ...state,
      children: [...state.children, ...born],
      events: illegitimate
        ? state.events
        : [
            ...state.events,
            { year, month, title, desc: `${born.map((c) => c.name).join('、')} 降生，${surname}家族又添${count === 2 ? '两' : '一'}员。` },
          ],
    },
  };
};

/** 婚内月度生育判定（受异性约束、生育年龄上限、特质倍率与同房倍数影响） */
export const tryHaveChild = (
  state: FamilyState,
  playerAge: number,
  year: number,
  month: number,
  rng: () => number = Math.random,
  playerTraits: string[] = [],
  playerGender: string | null = null,
  playerAntibodies: string[] = [],
  chanceMultiplier = 1,
  playerAppearance?: Appearance,
): BirthResult => {
  const none = { state, child: null, children: [] };
  const s = state.spouse;
  if (!s) {
    return none;
  }
  if (playerGender && s.gender === playerGender) {
    return none;
  }
  const spouseAge = year - s.birthYear;
  if (
    playerAge > fertileMaxAge(playerGender, playerTraits) ||
    spouseAge > fertileMaxAge(s.gender, s.traits) ||
    state.children.length >= MAX_CHILDREN
  ) {
    return none;
  }
  if (rng() >= BIRTH_CHANCE * fertilityMultiplier(playerTraits, s.traits) * chanceMultiplier) {
    return none;
  }
  const twins = rng() < twinChanceFor(TWIN_CHANCE, playerTraits, s.traits) && state.children.length + 2 <= MAX_CHILDREN;
  return giveBirth(state, year, month, twins ? 2 : 1, rng, s, playerTraits, false, playerAntibodies, playerAppearance);
};

/** 开发测试用：忽略婚姻与年龄约束立即新增子嗣 */
export const addChildForTesting = (
  state: FamilyState,
  year: number,
  month: number,
  twins = false,
  rng: () => number = Math.random,
  playerTraits: string[] = [],
): BirthResult => giveBirth(state, year, month, twins ? 2 : 1, rng, state.spouse, playerTraits);

/** 判断角色是否具备结识情人的资格（贵族或皇族且已婚成年） */
export const canTakeLover = (classId: string, married: boolean, age: number): boolean =>
  (classId === 'noble' || classId === 'royal') && married && age >= MARRIAGE_MIN_AGE;

/** 结识新情人 */
export const takeLover = (state: FamilyState, candidate: SpouseCandidate, year: number, month: number): FamilyState => ({
  ...state,
  lover: {
    name: candidate.name,
    gender: candidate.gender,
    birthYear: year - candidate.age,
    occupation: candidate.occupation,
    traits: candidate.traits ?? [],
    sinceYear: year,
    sinceMonth: month,
  },
});

/** 断绝情人关系 */
export const endLover = (state: FamilyState): FamilyState => ({ ...state, lover: null });

/** 情人月度生育判定（同性情人不生育，与婚生子女共享人数上限） */
export const tryIllegitimateChild = (
  state: FamilyState,
  playerAge: number,
  year: number,
  month: number,
  rng: () => number = Math.random,
  playerTraits: string[] = [],
  playerGender: string | null = null,
  playerAntibodies: string[] = [],
  playerAppearance?: Appearance,
): BirthResult => {
  const none = { state, child: null, children: [] };
  const l = state.lover;
  if (l && playerGender && l.gender === playerGender) {
    return none;
  }
  if (
    !l ||
    playerAge > fertileMaxAge(playerGender, playerTraits) ||
    year - l.birthYear > fertileMaxAge(l.gender, l.traits) ||
    state.children.length >= MAX_CHILDREN
  ) {
    return none;
  }
  if (rng() >= ILLEGITIMATE_CHANCE * fertilityMultiplier(playerTraits, l.traits)) {
    return none;
  }
  return giveBirth(state, year, month, 1, rng, l, playerTraits, true, playerAntibodies, playerAppearance);
};
