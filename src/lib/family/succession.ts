import {
  chainOfTitle,
  chainLevel,
  levelOfLabel,
  kinOfChain,
  relationTitle,
  generationLabel,
  childWord,
  parentWord,
  spouseWord,
  siblingWord,
  joinChain,
  isLineal,
} from '../kinship';
import {
  CHILD_INITIAL_AFFINITY,
  CHILD_STAGES,
  Child,
  FamilyMemberDef,
  FamilyMemberView,
  FamilyState,
  Gender,
  HEIR_MIN_AGE,
  HeirCandidate,
  Predecessor,
  SPOUSE_INITIAL_AFFINITY,
  Spouse,
  ageAt,
  childLifespan,
  getConsignedHeirloomIds,
  getCurios,
  getHeirlooms,
  getOrigin,
  spouseLifespan,
} from './types';
import { chainOfDef, findDescendantPath } from './tree';

/** 子女与孙辈始终可作为继承候选人；更远后代仅在无在世子女、孙辈时出现 */
export const HEIR_MAX_DEPTH = 2;

/** 传承时清理已故、非直系且与新当家人相差超过该代数的远房旁支，防止存档无限增长 */
export const PRUNE_LEVEL_DISTANCE = 2;

/** 列出当前可继承家业的候选人（在世子女、孙辈或最近一代后代，以及年满 HEIR_MIN_AGE 的兄弟姐妹） */
export const listHeirs = (members: FamilyMemberView[]): HeirCandidate[] => {
  const alive = members.filter((m) => !m.isPlayer && m.status !== '已故' && m.gender);
  const depths = alive.filter((m) => m.depth !== undefined).map((m) => m.depth!);
  const reach = depths.length === 0 ? 0 : Math.max(HEIR_MAX_DEPTH, Math.min(...depths));
  const descendants = alive.filter((m) => m.depth !== undefined && m.depth <= reach);
  const siblings = alive.filter((m) => m.kin === 'sibling' && m.age >= HEIR_MIN_AGE);
  return [...descendants, ...siblings].map((m) => ({
    id: m.id,
    name: m.name,
    gender: m.gender as Gender,
    age: m.age,
    relation: m.relation,
    kind: m.depth === 1 ? 'child' : m.depth !== undefined ? 'grandchild' : 'sibling',
    traits: m.traitIds,
  }));
};

/**
 * 以指定继承人为新当家人重排族谱关系链并清理已故远房旁支。
 * 外部资产（现金、存款、房产、股票）由调用方保留。
 */
export const succeed = (
  state: FamilyState,
  members: FamilyMemberView[],
  heirId: string,
  predecessor: Predecessor,
  year: number,
  month: number,
  retire?: { lifespan: number; coup?: boolean },
): { state: FamilyState; heir: HeirCandidate } => {
  const heir = listHeirs(members).find((h) => h.id === heirId);
  if (!heir) {
    throw new Error('继承人不符合条件');
  }
  const origin = getOrigin(state);
  const H = heir.age;
  const shift = predecessor.age - H;
  const ageOf = (c: Child) => ageAt(c.birthYear, c.birthMonth, year, month);
  const defs: FamilyMemberDef[] = [];

  const chainDef = (base: Omit<FamilyMemberDef, 'kin' | 'relation' | 'generation' | 'chain'>, chain: string): FamilyMemberDef => {
    const label = generationLabel(chainLevel(chain));
    return { ...base, chain, kin: kinOfChain(chain), relation: label, generation: label };
  };
  const descendantDef = (c: Child, chain: string): FamilyMemberDef =>
    chainDef(
      {
        id: c.id,
        name: c.name,
        gender: c.gender,
        ageOffset: ageOf(c) - H,
        appearance: c.appearance,
        traitIds: c.traits,
        lifespan: childLifespan(c),
        occupationByAge: CHILD_STAGES,
        defaultAffinity: CHILD_INITIAL_AFFINITY,
        avatarBg: c.gender === '女' ? '#c06a8a' : '#4a7aa8',
        desc: `生于 ${c.birthYear} 年 ${c.birthMonth} 月。`,
        traits: ['家族成员'],
      },
      chain,
    );
  const spouseDef = (sp: Spouse, chain: string, desc: string): FamilyMemberDef =>
    chainDef(
      {
        id: `sp_${sp.name}_${sp.birthYear}`,
        name: sp.name,
        gender: sp.gender,
        appearance: sp.appearance,
        traitIds: sp.traits,
        ageOffset: year - sp.birthYear - H,
        lifespan: spouseLifespan(sp),
        occupationByAge: [[0, sp.occupation]],
        defaultAffinity: SPOUSE_INITIAL_AFFINITY,
        avatarBg: '#b2586a',
        desc,
        traits: ['长辈'],
      },
      chain,
    );
  const predecessorDef = (chain: string): FamilyMemberDef =>
    chainDef(
      {
        id: `late_${year}_${month}`,
        name: predecessor.name,
        gender: predecessor.gender,
        ageOffset: shift,
        appearance: predecessor.appearance,
        traitIds: predecessor.traits,
        lifespan: retire ? Math.max(retire.lifespan, predecessor.age + 1) : predecessor.age,
        occupationByAge: [[0, retire ? '退居幕后' : predecessor.occupation]],
        defaultAffinity: 100,
        avatarBg: '#525a66',
        desc: retire
          ? `上一代当家人，${year} 年 ${month} 月传位后退居幕后。`
          : `上一代当家人，${year} 年 ${month} 月辞世，享年 ${predecessor.age} 岁。`,
        traits: ['先代当家'],
      },
      chain,
    );

  const branch = (c: Child, chain: string) => {
    defs.push(descendantDef(c, chain));
    (c.kids ?? []).forEach((k) => branch(k, joinChain(chain, childWord(k.gender))));
  };

  const fromPredecessor = (toPred: string) => {
    origin.members
      .filter((d) => d.id !== heir.id)
      .forEach((d) => {
        const old = chainOfDef(d);
        const ageOffset = d.ageOffset + shift;
        if (old === null) {
          defs.push({
            ...d,
            ageOffset,
            relation: `${predecessor.name}的${d.relation}`,
            generation: generationLabel(levelOfLabel(d.generation) + chainLevel(toPred)),
            kin: 'other',
          });
        } else {
          defs.push(chainDef({ ...d, ageOffset }, joinChain(toPred, old)));
        }
      });
  };

  let nextChildren: Child[] = [];
  let nextSpouse: Spouse | null = null;
  let heirIllegitimate = false;
  if (heir.kind === 'sibling') {
    const toPred = siblingWord(predecessor.gender, predecessor.age > H);
    fromPredecessor(toPred);
    defs.push(predecessorDef(toPred));
    state.children.forEach((c) => branch(c, joinChain(toPred, childWord(c.gender))));
  } else {
    const path = findDescendantPath(state.children, heir.id);
    if (!path) {
      throw new Error('继承人不在后代中');
    }
    const last = path.length - 1;
    const up: string[] = [];
    up[last] = '';
    for (let i = last - 1; i >= 0; i--) {
      up[i] = joinChain(up[i + 1], parentWord(path[i].gender));
    }
    const toPred = joinChain(up[0], parentWord(predecessor.gender));
    fromPredecessor(toPred);
    defs.push(predecessorDef(toPred));

    const ps = state.spouse;
    if (ps) {
      if (path[0].otherParentName === ps.name) {
        defs.push(spouseDef(ps, joinChain(up[0], parentWord(ps.gender)), `${predecessor.name} 的配偶。`));
      } else if (last === 0) {
        defs.push({
          ...spouseDef(ps, '', `${predecessor.name} 的配偶。`),
          chain: undefined,
          kin: 'parent',
          relation: ps.gender === '女' ? '继母' : '继父',
          generation: generationLabel(1),
        });
      } else {
        defs.push(spouseDef(ps, joinChain(toPred, spouseWord(ps.gender)), `${predecessor.name} 的配偶。`));
      }
    }

    state.children
      .filter((c) => c.id !== path[0].id)
      .forEach((c) => branch(c, joinChain(up[0], siblingWord(c.gender, ageOf(c) > ageOf(path[0])))));

    for (let i = 0; i < last; i++) {
      const p = path[i];
      defs.push(descendantDef(p, up[i]));
      if (p.spouse) {
        const bio = path[i + 1].otherParentName === p.spouse.name;
        defs.push(
          spouseDef(
            p.spouse,
            bio ? joinChain(up[i + 1], parentWord(p.spouse.gender)) : joinChain(up[i], spouseWord(p.spouse.gender)),
            `${p.name} 的配偶。`,
          ),
        );
      }
      (p.kids ?? [])
        .filter((k) => k.id !== path[i + 1].id)
        .forEach((k) => branch(k, joinChain(up[i + 1], siblingWord(k.gender, ageOf(k) > ageOf(path[i + 1])))));
    }

    const self = path[last];
    heirIllegitimate = last === 0 && !!self.illegitimate;
    nextSpouse = self.spouse && year - self.spouse.birthYear < spouseLifespan(self.spouse) ? self.spouse : null;
    nextChildren = (self.kids ?? []).map((k) => ({
      ...k,
      otherParentName: self.spouse?.name ?? k.otherParentName,
      otherParentGender: self.spouse?.gender ?? k.otherParentGender,
    }));
  }

  const kept = defs
    .map((d) => {
      if (!d.chain) {
        return d;
      }
      const title = relationTitle(d.chain, heir.gender, d.ageOffset > 0, '');
      const chain = (title && chainOfTitle(title)) || d.chain;
      return { ...d, chain, relation: title || d.relation };
    })
    .filter((d) => {
      const alive = H + d.ageOffset < d.lifespan;
      const level = d.chain ? chainLevel(d.chain) : levelOfLabel(d.generation);
      return alive || (d.chain !== undefined && isLineal(d.chain)) || Math.abs(level) <= PRUNE_LEVEL_DISTANCE;
    });

  return {
    heir,
    state: {
      playerIllegitimate: heirIllegitimate,
      baseClassId: state.baseClassId,
      affinity: {},
      lastInteraction: {},
      spouse: nextSpouse,
      formerSpouses: [],
      children: nextChildren,
      lover: null,
      discontent: {},
      splitBranches: state.splitBranches ?? [],
      heirlooms: getHeirlooms(state),
      curios: getCurios(state),
      consignedHeirloomIds: getConsignedHeirloomIds(state),
      jobs: Object.fromEntries(Object.entries(state.jobs ?? {}).filter(([id]) => id !== heir.id)),
      origin: { ...origin, members: kept },
      events: [
        ...state.events,
        retire?.coup
          ? { year, month, title: '逼宫', desc: `${heir.relation} ${heir.name} 野心勃勃，联合族人逼宫，${predecessor.name}（${predecessor.age} 岁）被迫退位。` }
          : retire
          ? { year, month, title: '传位', desc: `${predecessor.name}（${predecessor.age} 岁）退居幕后，把家业传给${heir.relation} ${heir.name}。` }
          : { year, month, title: '传承家业', desc: `${predecessor.name} 辞世，享年 ${predecessor.age} 岁。${heir.relation} ${heir.name} 继承家业，成为新一代当家人。` },
      ],
    },
  };
};
