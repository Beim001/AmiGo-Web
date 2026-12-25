import { stableAppearance } from '../appearance';
import {
  chainOfTitle,
  chainLevel,
  levelOfLabel,
  kinOfChain,
  relationTitle,
  generationLabel,
  childWord,
  joinChain,
} from '../kinship';
import {
  CHILD_INITIAL_AFFINITY,
  CHILD_STAGES,
  Child,
  FamilyMemberDef,
  FamilyMemberView,
  FamilyState,
  FamilyViewParams,
  Gender,
  Kin,
  KinJob,
  PLAYER_MEMBER_ID,
  SPOUSE_INITIAL_AFFINITY,
  SPOUSE_MEMBER_ID,
  ageAt,
  childAmbition,
  childLifespan,
  defTraitIds,
  getOrigin,
  kinJobOf,
} from './types';

const kinJobText = (job: KinJob): string => {
  if (job.status === 'employed') {
    return job.title;
  }
  if (job.status === 'unemployed') {
    return `失业（原${job.title}）`;
  }
  return `已退休（原${job.title}）`;
};

const kinIncome = (job: KinJob | undefined): number | undefined => {
  if (!job) {
    return undefined;
  }
  return job.status === 'employed' ? job.income : 0;
};

const parentLabel = (gender: string | null | undefined): string => {
  if (gender === '女') {
    return '母';
  }
  if (gender === '男') {
    return '父';
  }
  return '家长';
};

const occupationFor = (stages: Array<[number, string]>, age: number): string =>
  stages.filter(([min]) => age >= min).pop()?.[1] ?? stages[0][1];

/** 按亲属类型、性别和与主角的年龄差生成中文称谓 */
export const relationFor = (kin: Kin, gender: Gender, ageOffset: number, fallback = '亲属'): string => {
  const f = gender === '女';
  switch (kin) {
    case 'ancestor':
      return f ? '曾祖母' : '曾祖父';
    case 'grandparent':
      return f ? '祖母' : '祖父';
    case 'granduncle':
      return f ? '姑祖母' : '叔祖父';
    case 'parent':
      return f ? '母亲' : '父亲';
    case 'uncle':
      return f ? '姑姑' : '叔叔';
    case 'sibling':
      return ageOffset > 0 ? (f ? '姐姐' : '哥哥') : f ? '妹妹' : '弟弟';
    case 'grandchild':
      return f ? '孙女' : '孙子';
    case 'cousin':
      return ageOffset > 0 ? (f ? '堂姐' : '堂兄') : f ? '堂妹' : '堂弟';
    case 'nephew':
      return f ? '侄女' : '侄子';
    default:
      return fallback;
  }
};

/** 拼装子嗣的父母信息字符串 */
export const describeParents = (child: Child, playerName: string, playerGender: string | null): string =>
  `${playerName}（${parentLabel(playerGender)}）、` +
  (child.otherParentName ? `${child.otherParentName}（${parentLabel(child.otherParentGender)}）` : '另一位家长不详');

/** 读取族谱成员相对当家人的关系链；旧存档缺省时按称谓反推，非血缘称谓返回 null */
export const chainOfDef = (def: FamilyMemberDef): string | null => def.chain ?? chainOfTitle(def.relation);

/** 展平后代树中的全部成员（包含已故成员） */
export const allDescendants = (children: Child[]): Child[] =>
  children.flatMap((c) => [c, ...allDescendants(c.kids ?? [])]);

/** 在后代树中按 id 查找，返回从直系子女到目标成员的路径；未找到返回 null */
export const findDescendantPath = (children: Child[], id: string): Child[] | null => {
  for (const c of children) {
    if (c.id === id) {
      return [c];
    }
    const sub = findDescendantPath(c.kids ?? [], id);
    if (sub) {
      return [c, ...sub];
    }
  }
  return null;
};

/** 在后代树中按 id 查找单个后代 */
export const findDescendant = (state: FamilyState, id: string): Child | undefined =>
  findDescendantPath(state.children, id)?.at(-1);

/** 按 id 不可变更新后代树中的目标成员；无变化时返回原数组引用 */
export const updateDescendant = (children: Child[], id: string, fn: (c: Child) => Child): Child[] => {
  let changed = false;
  const next = children.map((c) => {
    let updated = c;
    if (c.id === id) {
      updated = fn(c);
    } else if (c.kids?.length) {
      const kids = updateDescendant(c.kids, id, fn);
      if (kids !== c.kids) {
        updated = { ...c, kids };
      }
    }
    if (updated !== c) {
      changed = true;
    }
    return updated;
  });
  return changed ? next : children;
};

/** 从后代树中移除指定 id 集合及其子支系（用于分家独立） */
export const removeDescendants = (children: Child[], ids: Set<string>): Child[] =>
  children
    .filter((c) => !ids.has(c.id))
    .map((c) => (c.kids?.length ? { ...c, kids: removeDescendants(c.kids, ids) } : c));

/** 组装完整族谱视图（原始长辈与旁系、当家人、配偶及全部世代后代） */
export const buildFamilyMembers = (state: FamilyState, params: FamilyViewParams): FamilyMemberView[] => {
  const { playerName, playerGender, playerAge, playerOccupation, gameYear, gameMonth } = params;
  const origin = getOrigin(state);
  const affinityOf = (id: string, fallback: number) => state.affinity[id] ?? fallback;
  const pg = playerGender === '男' || playerGender === '女' ? playerGender : null;

  const members: FamilyMemberView[] = origin.members.map((def) => {
    const rawAge = playerAge + def.ageOffset;
    const deceased = rawAge >= def.lifespan;
    const age = deceased ? def.lifespan : Math.max(0, rawAge);
    const chain = chainOfDef(def);
    const level = chain !== null ? chainLevel(chain) : levelOfLabel(def.generation);
    const job = deceased ? undefined : kinJobOf(state, def.id, def.name);
    return {
      id: def.id,
      name: def.name,
      gender: def.gender,
      kin: chain !== null ? kinOfChain(chain) : def.kin,
      relation: chain !== null ? relationTitle(chain, pg, def.ageOffset > 0, def.relation) : def.relation,
      generation: chain !== null ? generationLabel(level) : def.generation,
      level,
      age,
      status: deceased ? '已故' : def.traveling ? '远游' : '在世',
      appearance: def.appearance ?? stableAppearance(`${def.id}_${def.name}`, def.gender),
      occupation: job ? kinJobText(job) : occupationFor(def.occupationByAge, age),
      income: kinIncome(job),
      affinity: affinityOf(def.id, def.defaultAffinity),
      avatarBg: def.avatarBg,
      desc: def.desc,
      traits: def.traits,
      traitIds: defTraitIds(def),
    };
  });

  members.push({
    id: PLAYER_MEMBER_ID,
    name: playerName,
    gender: pg,
    relation: '你自己',
    generation: '平辈',
    level: 0,
    age: playerAge,
    status: '在世',
    occupation: playerOccupation,
    affinity: 100,
    avatarBg: '#a68245',
    desc: `出身${origin.classLabel}之家的${origin.surname}家族${playerGender === '女' ? '女儿' : playerGender === '男' ? '儿子' : '子嗣'}。`,
    traits: ['当家人'],
    isPlayer: true,
  });

  if (state.spouse) {
    const s = state.spouse;
    const job = kinJobOf(state, SPOUSE_MEMBER_ID, s.name);
    members.push({
      id: SPOUSE_MEMBER_ID,
      name: s.name,
      gender: s.gender,
      relation: s.gender === '女' ? '妻子' : '丈夫',
      generation: '平辈',
      level: 0,
      age: Math.max(0, gameYear - s.birthYear),
      status: '在世',
      occupation: job ? kinJobText(job) : s.occupation,
      income: kinIncome(job),
      affinity: affinityOf(SPOUSE_MEMBER_ID, SPOUSE_INITIAL_AFFINITY),
      avatarBg: '#b2586a',
      desc: `${s.marriedYear} 年 ${s.marriedMonth} 月与你缔结婚姻，携手经营${origin.surname}家族的新一代。`,
      traits: ['伴侣', '家庭支柱'],
      traitIds: s.traits,
      appearance: s.appearance ?? stableAppearance(`spouse_${s.name}_${s.birthYear}`, s.gender),
    });
  }

  let generationNow: Array<{ c: Child; chain: string; parent: Child | null }> = state.children.map((c) => ({
    c,
    chain: childWord(c.gender),
    parent: null,
  }));
  for (let depth = 1; generationNow.length > 0; depth++) {
    const next: typeof generationNow = [];
    for (const { c, chain, parent } of generationNow) {
      const rawAge = ageAt(c.birthYear, c.birthMonth, gameYear, gameMonth);
      const life = childLifespan(c);
      const dead = rawAge >= life;
      const age = dead ? life : rawAge;
      const kids = c.kids ?? [];
      const direct = depth === 1;
      const job = dead ? undefined : kinJobOf(state, c.id, c.name);
      const occupation = job ? kinJobText(job) : occupationFor(CHILD_STAGES, age);
      const directRelation = c.adopted
        ? c.gender === '女'
          ? '养女'
          : '养子'
        : c.illegitimate
        ? c.gender === '女'
          ? '私生女'
          : '私生子'
        : c.gender === '女'
        ? '女儿'
        : '儿子';
      members.push({
        id: c.id,
        name: c.name,
        gender: c.gender,
        ...(direct ? {} : { kin: 'grandchild' as Kin }),
        relation: direct ? directRelation : relationTitle(chain, pg, false, generationLabel(-depth)),
        generation: generationLabel(-depth),
        level: -depth,
        depth,
        age,
        status: dead ? '已故' : '在世',
        occupation: c.spouse ? `${job ? `${occupation} · ` : '已成家 · '}配偶 ${c.spouse.name}` : occupation,
        income: kinIncome(job),
        married: !!c.spouse,
        ...(c.arranged ? { arranged: c.arranged } : {}),
        affinity: affinityOf(c.id, CHILD_INITIAL_AFFINITY),
        avatarBg: c.gender === '女' ? '#c06a8a' : '#4a7aa8',
        desc: direct
          ? `生于 ${c.birthYear} 年 ${c.birthMonth} 月，${origin.surname}家族的新一代。${c.spouse ? `${c.spouse.marriedYear} 年与 ${c.spouse.name} 成婚。` : ''}${kids.length ? `育有 ${kids.length} 个孩子。` : ''}`
          : `生于 ${c.birthYear} 年 ${c.birthMonth} 月，${parent!.name} 的孩子。${c.spouse ? `${c.spouse.marriedYear} 年与 ${c.spouse.name} 成婚。` : ''}${kids.length ? `育有 ${kids.length} 个孩子。` : ''}`,
        traits: ['家族新生代'],
        ...(direct ? { isChild: true } : {}),
        parents: direct
          ? describeParents(c, playerName, playerGender)
          : `${parent!.name}（${parent!.gender === '女' ? '母' : '父'}）${c.otherParentName ? `、${c.otherParentName}（${c.otherParentGender === '女' ? '母' : '父'}）` : ''}`,
        traitIds: c.traits,
        antibodies: c.antibodies,
        ...(direct ? { ambition: childAmbition(c, gameYear, gameMonth) } : {}),
        appearance: c.appearance ?? stableAppearance(c.id, c.gender),
      });
      kids.forEach((k) => next.push({ c: k, chain: joinChain(chain, childWord(k.gender)), parent: c }));
    }
    generationNow = next;
  }

  return members;
};
