import { inheritTraits, fertilityMultiplier, twinChanceFor, fertileMaxAge } from '../traits';
import type { LifeLogI18n } from '../lifeLog';
import { randomFullName } from '../names';
import { inheritAntibodies } from '../disease';
import { inheritAppearance, rollBeauty, applyBeauty } from '../appearance';
import { relationTitle, generationLabel, childWord, joinChain, relationLabel } from '../kinship';
import i18n from '../../i18n';
import {
  AFFINITY_DECAY_PER_MONTH,
  AFFINITY_GAIN,
  ARRANGED_CONTENT_AFFINITY,
  ARRANGED_CONTENT_CHANCE,
  ARRANGED_DIVORCE_AFFINITY,
  ARRANGED_DIVORCE_CHANCE,
  ARRANGED_ESTRANGE_CHANCE,
  BIRTH_CHANCE,
  CHILD_INITIAL_AFFINITY,
  CHILD_MARRY_CHANCE,
  CHILD_MARRY_MAX_AGE,
  CHILD_MARRY_MIN_AGE,
  COUP_AFFINITY,
  COUP_AMBITION,
  COUP_CLASSES,
  COUP_MONTHS,
  Child,
  DISCONTENT_THRESHOLD,
  ESTRANGED_AFFINITY_DECAY,
  FAMILY_NOTE_MAX_DEPTH,
  FamilyMemberView,
  FamilyState,
  Gender,
  InteractionKind,
  Kin,
  MAX_GRANDCHILDREN_PER_CHILD,
  SPLIT_AFTER_MONTHS,
  SplitBranch,
  TWIN_CHANCE,
  ageAt,
  childLifespan,
  getFormerSpouses,
  getOrigin,
  hashFamilyId,
  rollKinLifespan,
  spouseLifespan,
  yearMonthKey,
} from './types';
import { allDescendants, removeDescendants } from './tree';
import { generateSpouseCandidates, spouseAppearance } from './marriage';

/** 月度家族生老病死与成家生育结算结果 */
export interface FamilyLifeResult {
  state: FamilyState;
  notes: Array<{ title: string; desc: string; i18n?: LifeLogI18n }>;
}

/** 每月推进配偶寿终、各代成年后代成家、包办婚姻结局与生育 */
export const monthlyFamilyLife = (
  state: FamilyState,
  year: number,
  month: number,
  rng: () => number = Math.random,
  playerTraits: string[] = [],
  playerGender: string | null = null,
): FamilyLifeResult => {
  const notes: Array<{ title: string; desc: string; record: boolean; i18n?: LifeLogI18n }> = [];
  let next = state;
  const surname = getOrigin(state).surname;
  const pg = playerGender === '男' || playerGender === '女' ? playerGender : null;

  const s = state.spouse;
  if (s && year - s.birthYear >= spouseLifespan(s)) {
    next = {
      ...next,
      spouse: null,
      formerSpouses: [...getFormerSpouses(next), { ...s, divorcedYear: year, divorcedMonth: month, widowed: true }],
      events: [...next.events, { year, month, title: '丧偶', desc: `${s.name} 离开了人世，享年 ${year - s.birthYear} 岁。` }],
    };
    notes.push({
      title: `${s.name} 离世`,
      desc: `配偶 ${s.name} 享年 ${year - s.birthYear} 岁。`,
      record: false,
      i18n: { key: 'spouseDied', params: { name: s.name, age: year - s.birthYear } },
    });
  }

  const usedNames = new Set<string>(allDescendants(state.children).map((c) => c.name));
  const affinityDelta: Record<string, number> = {};
  const addAffinity = (id: string, delta: number) => {
    affinityDelta[id] = (affinityDelta[id] ?? 0) + delta;
  };

  const live = (c: Child, depth: number, chain: string, parentTraits: string[]): Child => {
    const age = ageAt(c.birthYear, c.birthMonth, year, month);
    let child = c;
    if (age < childLifespan(c)) {
      if (!child.spouse && age >= CHILD_MARRY_MIN_AGE && age < CHILD_MARRY_MAX_AGE && rng() < CHILD_MARRY_CHANCE) {
        const cand = generateSpouseCandidates(age, rng, 1, child.gender)[0];
        if (cand) {
          child = {
            ...child,
            spouse: {
              name: cand.name,
              gender: cand.gender,
              birthYear: year - cand.age,
              occupation: cand.occupation,
              marriedYear: year,
              marriedMonth: month,
              traits: cand.traits ?? [],
              lifespan: rollKinLifespan(rng),
              appearance: spouseAppearance(cand, rng),
            },
          };
          notes.push({
            title: `${c.name} 成家`,
            desc: `${c.name} 与 ${cand.name}（${cand.occupation}）结为夫妻。`,
            record: depth <= FAMILY_NOTE_MAX_DEPTH,
            i18n: { key: 'childMarried', params: { name: c.name, spouse: cand.name, occupation: cand.occupation } },
          });
        }
      }

      if (child.spouse && child.arranged === 'pending') {
        const r = rng();
        if (r < ARRANGED_CONTENT_CHANCE) {
          child = { ...child, arranged: 'content' };
          addAffinity(c.id, ARRANGED_CONTENT_AFFINITY);
          notes.push({
            title: `${c.name} 婚后和睦`,
            desc: `${c.name} 与 ${child.spouse!.name} 日久生情，对这门亲事渐渐满意。`,
            record: true,
            i18n: { key: 'childArrangedContent', params: { name: c.name, spouse: child.spouse!.name } },
          });
        } else if (r < ARRANGED_CONTENT_CHANCE + ARRANGED_DIVORCE_CHANCE) {
          notes.push({
            title: `${c.name} 离婚`,
            desc: `${c.name} 始终不满家里包办的婚事，与 ${child.spouse!.name} 离婚。`,
            record: true,
            i18n: { key: 'childArrangedDivorce', params: { name: c.name, spouse: child.spouse!.name } },
          });
          child = { ...child, spouse: undefined, arranged: undefined };
          addAffinity(c.id, -ARRANGED_DIVORCE_AFFINITY);
        } else if (r < ARRANGED_CONTENT_CHANCE + ARRANGED_DIVORCE_CHANCE + ARRANGED_ESTRANGE_CHANCE) {
          child = { ...child, arranged: 'estranged' };
          notes.push({
            title: `${c.name} 与家族生分`,
            desc: `${child.spouse!.name} 常吹枕边风，${c.name} 对家族越来越疏远。`,
            record: true,
            i18n: { key: 'childArrangedEstranged', params: { name: c.name, spouse: child.spouse!.name } },
          });
        }
      }

      if (child.spouse && child.arranged === 'estranged') {
        addAffinity(c.id, -ESTRANGED_AFFINITY_DECAY);
      }

      const sp = child.spouse;
      const kids = child.kids ?? [];
      if (
        sp &&
        kids.length < MAX_GRANDCHILDREN_PER_CHILD &&
        age <= fertileMaxAge(child.gender, child.traits) &&
        year - sp.birthYear <= fertileMaxAge(sp.gender, sp.traits) &&
        year - sp.birthYear < spouseLifespan(sp) &&
        rng() < BIRTH_CHANCE * fertilityMultiplier(child.traits, sp.traits)
      ) {
        const twins = rng() < twinChanceFor(TWIN_CHANCE, child.traits, sp.traits) && kids.length + 2 <= MAX_GRANDCHILDREN_PER_CHILD;
        const born: Child[] = [];
        for (let k = 0; k < (twins ? 2 : 1); k++) {
          const gender: Gender = rng() < 0.5 ? '男' : '女';
          const name = randomFullName(gender, surname, rng, usedNames);
          usedNames.add(name);
          const beauty = applyBeauty(
            inheritTraits(child.traits ?? [], sp.traits ?? [], rng, parentTraits),
            rollBeauty(child.traits ?? [], sp.traits ?? [], rng),
            inheritAppearance(child.appearance, sp.appearance, gender, rng),
            gender,
            rng,
          );
          born.push({
            id: `gc_${year}_${month}_${hashFamilyId(child.id).toString(36)}_${kids.length + k + 1}`,
            name,
            gender,
            birthYear: year,
            birthMonth: month,
            otherParentName: sp.name,
            otherParentGender: sp.gender,
            lifespan: rollKinLifespan(rng),
            antibodies: inheritAntibodies(child.antibodies ?? [], sp.antibodies ?? [], rng),
            traits: beauty.traits,
            appearance: beauty.appearance,
          });
        }
        child = { ...child, kids: [...kids, ...born] };
        const bornNames = born.map((b) => b.name).join('、');
        const bornRelations = born
          .map((b) => relationTitle(joinChain(chain, childWord(b.gender)), pg, false, generationLabel(-depth - 1)))
          .join('、');
        notes.push({
          title: `${c.name} 喜得${twins ? '双胞胎' : born[0].gender === '女' ? '千金' : '麟儿'}`,
          desc: `${bornNames} 降生，是你的${bornRelations}。`,
          record: depth <= FAMILY_NOTE_MAX_DEPTH,
          i18n: {
            key: twins ? 'grandchildTwins' : born[0].gender === '女' ? 'grandchildDaughter' : 'grandchildSon',
            params: { parent: c.name, names: bornNames, relations: bornRelations },
          },
        });
      }
    }

    const grand = [...(child.traits ?? []), ...(child.spouse?.traits ?? [])];
    const oldKids = child.kids ?? [];
    const newKids = oldKids.map((k) =>
      k.birthYear === year && k.birthMonth === month ? k : live(k, depth + 1, joinChain(chain, childWord(k.gender)), grand),
    );
    return newKids.some((k, i) => k !== oldKids[i]) ? { ...child, kids: newKids } : child;
  };

  const children = next.children.map((c) =>
    live(c, 1, childWord(c.gender), [
      ...playerTraits,
      ...(state.spouse && c.otherParentName === state.spouse.name ? state.spouse.traits ?? [] : []),
    ]),
  );
  if (children.some((c, i) => c !== next.children[i])) {
    next = {
      ...next,
      children,
      events: [...next.events, ...notes.filter((n) => n.record).map((n) => ({ year, month, title: n.title, desc: n.desc }))],
    };
  }
  if (Object.keys(affinityDelta).length > 0) {
    const affinity = { ...next.affinity };
    for (const [id, d] of Object.entries(affinityDelta)) {
      affinity[id] = Math.max(0, Math.min(100, (affinity[id] ?? CHILD_INITIAL_AFFINITY) + d));
    }
    next = { ...next, affinity };
  }
  return {
    state: next,
    notes: notes.filter((n) => n.record || n.title.includes('离世')).map(({ title, desc, i18n: logI18n }) => ({ title, desc, i18n: logI18n })),
  };
};

/** 逼宫月度检查结果 */
export interface CoupCheck {
  state: FamilyState;
  coupBy: string | null;
  warnings: string[];
}

/** 每月判定富商、贵族家族中是否存在高野心且低好感的成年子嗣发动逼宫 */
export const checkCoup = (state: FamilyState, members: FamilyMemberView[], classId: string): CoupCheck => {
  if (!COUP_CLASSES.includes(classId)) {
    const cleared = state.coupStreak && Object.keys(state.coupStreak).length ? { ...state, coupStreak: {} } : state;
    return { state: cleared, coupBy: null, warnings: [] };
  }
  const prev = state.coupStreak ?? {};
  const streak: Record<string, number> = {};
  const warnings: string[] = [];
  let coupBy: string | null = null;
  for (const m of members) {
    if (!m.isChild || m.status === '已故' || m.age < 18) {
      continue;
    }
    const ambition = m.ambition ?? 0;
    if (ambition >= COUP_AMBITION && m.affinity <= COUP_AFFINITY) {
      const n = (prev[m.id] ?? 0) + 1;
      streak[m.id] = n;
      if (n === 1) {
        warnings.push(i18n.t('family:coupWarnings.start', { relation: relationLabel(m.relation), name: m.name }));
      }
      if (n === COUP_MONTHS - 1) {
        warnings.push(i18n.t('family:coupWarnings.imminent', { relation: relationLabel(m.relation), name: m.name }));
      }
      if (n >= COUP_MONTHS && !coupBy) {
        coupBy = m.id;
      }
    }
  }
  return { state: { ...state, coupStreak: coupBy ? {} : streak }, coupBy, warnings };
};

const SPLITTABLE_KINS: Kin[] = ['sibling', 'uncle', 'granduncle', 'cousin', 'nephew', 'other'];

/** 好感度衰减与分家结算结果 */
export interface DriftResult {
  state: FamilyState;
  splits: SplitBranch[];
}

/**
 * 每月结算未互动成年族人的好感衰减与长期不满分家（须传入推进前的年月与族谱）。
 */
export const monthlyFamilyDrift = (state: FamilyState, members: FamilyMemberView[], year: number, month: number): DriftResult => {
  const key = yearMonthKey(year, month);
  const affinity = { ...state.affinity };
  const discontent = { ...(state.discontent ?? {}) };
  const splitIds = new Set<string>();
  const splits: SplitBranch[] = [];

  for (const m of members) {
    if (m.isPlayer || m.status === '已故' || m.age < 18) {
      continue;
    }
    let value = m.affinity;
    if (state.lastInteraction[m.id] !== key) {
      value = Math.max(0, value - AFFINITY_DECAY_PER_MONTH);
      affinity[m.id] = value;
    }
    discontent[m.id] = value < DISCONTENT_THRESHOLD ? (discontent[m.id] ?? 0) + 1 : 0;
    const splittable = m.isChild || m.arranged === 'estranged' || (m.kin !== undefined && SPLITTABLE_KINS.includes(m.kin));
    if (splittable && discontent[m.id] >= SPLIT_AFTER_MONTHS) {
      splitIds.add(m.id);
      splits.push({ name: m.name, relation: m.relation, year, month });
    }
  }

  if (splits.length === 0) {
    return { state: { ...state, affinity, discontent }, splits };
  }
  const origin = getOrigin(state);
  splitIds.forEach((id) => {
    delete affinity[id];
    delete discontent[id];
  });
  return {
    splits,
    state: {
      ...state,
      affinity,
      discontent,
      origin: { ...origin, members: origin.members.filter((d) => !splitIds.has(d.id)) },
      children: removeDescendants(state.children, splitIds),
      splitBranches: [...(state.splitBranches ?? []), ...splits],
      events: [
        ...state.events,
        ...splits.map((b) => ({ year, month, title: '分家', desc: `${b.relation} ${b.name} 长期对当家人不满，携一支族人分家出走。` })),
      ],
    },
  };
};

/** 校验本月能否与该族人互动；允许时返回 null */
export const canInteract = (state: FamilyState, member: FamilyMemberView, year: number, month: number): string | null => {
  if (member.isPlayer) {
    return i18n.t('family:interactBlocked.self');
  }
  if (member.status === '已故') {
    return i18n.t('family:interactBlocked.deceased', { name: member.name });
  }
  if (state.lastInteraction[member.id] === yearMonthKey(year, month)) {
    return i18n.t('family:interactBlocked.alreadyMonth', { name: member.name });
  }
  return null;
};

/** 校验特定互动动作（切磋、请教、赠礼）的前置条件；允许时返回 null */
export const canDoInteraction = (member: FamilyMemberView, kind: InteractionKind, playerAge: number): string | null => {
  if (kind === 'spar' && member.status === '远游') {
    return i18n.t('family:interactBlocked.traveling', { name: member.name });
  }
  if (kind === 'consult' && member.age <= playerAge) {
    return i18n.t('family:interactBlocked.consultOlder');
  }
  return null;
};

/** 应用一次家族互动，增加好感度并记录当月互动状态 */
export const applyInteraction = (
  state: FamilyState,
  member: FamilyMemberView,
  kind: InteractionKind,
  year: number,
  month: number,
  bonus = 0,
  gain: number = AFFINITY_GAIN[kind],
): FamilyState => ({
  ...state,
  affinity: { ...state.affinity, [member.id]: Math.min(100, member.affinity + gain + bonus) },
  lastInteraction: { ...state.lastInteraction, [member.id]: yearMonthKey(year, month) },
});
