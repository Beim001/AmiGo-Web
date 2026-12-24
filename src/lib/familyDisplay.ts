// 家族界面展示文本本地化辅助函数：保持存档与核心规则使用既有中文键，渲染时转换为当前语言。
import i18n from '../i18n';
import type { FamilyEvent, FamilyMemberView } from './family';
import { relationLabel } from './kinship';
import { classLabel } from './lineage';
import { ORPHANAGE_NAME } from './guardianship';

const tFamily = (key: string, opts?: Record<string, unknown>): string =>
  i18n.t(`family:${key}` as never, opts as never) as unknown as string;

export const guardianNameLabel = (name: string): string =>
  name === ORPHANAGE_NAME ? tFamily('orphanage') : name;

export const memberStatusLabel = (status: FamilyMemberView['status']): string => {
  if (status === '在世') {
    return tFamily('status.alive');
  }
  if (status === '已故') {
    return tFamily('status.deceased');
  }
  return tFamily('status.traveling');
};

export const kinOccupationLabel = (raw: string): string => {
  if (!raw || i18n.resolvedLanguage === 'zh-CN') {
    return raw;
  }
  const unemployed = raw.match(/^失业（原(.+)）$/);
  if (unemployed) {
    return tFamily('occFormat.unemployed', { job: kinOccupationLabel(unemployed[1]) });
  }
  const retired = raw.match(/^已退休（原(.+)）$/);
  if (retired) {
    return tFamily('occFormat.retired', { job: kinOccupationLabel(retired[1]) });
  }
  const marriedOnly = raw.match(/^已成家 · 配偶 (.+)$/);
  if (marriedOnly) {
    return tFamily('occFormat.marriedSpouse', { spouse: marriedOnly[1] });
  }
  const jobSpouse = raw.match(/^(.+) · 配偶 (.+)$/);
  if (jobSpouse) {
    return tFamily('occFormat.jobSpouse', { job: kinOccupationLabel(jobSpouse[1]), spouse: jobSpouse[2] });
  }
  return tFamily(`occupations.${raw}`, { defaultValue: raw });
};

export const memberTagLabel = (tag: string): string => {
  if (!tag || i18n.resolvedLanguage === 'zh-CN') {
    return tag;
  }
  const fromTags = tFamily(`tags.${tag}`, { defaultValue: '' });
  if (fromTags) {
    return fromTags;
  }
  const cls = classLabel(tag);
  if (cls !== tag) {
    return cls;
  }
  return tag;
};

export const memberParentsLocalized = (parents: string): string => {
  if (!parents || i18n.resolvedLanguage === 'zh-CN') {
    return parents;
  }
  const sep = i18n.t('common:listSeparator');
  return parents
    .split('、')
    .map((part) => {
      if (part === '另一位家长不详') {
        return tFamily('parentsFormat.unknown');
      }
      const m = part.match(/^(.+)（(父|母|家长)）$/);
      if (!m) {
        return part;
      }
      const roleKey = m[2] === '父' ? 'father' : m[2] === '母' ? 'mother' : 'parent';
      return tFamily('parentsFormat.item', { name: m[1], role: tFamily(`parentsFormat.${roleKey}`) });
    })
    .join(sep);
};

const STATIC_DESC_KEY: Record<string, string> = {
  '曾主持设计卡罗尼亚大铁桥，奠定了瓦伦丁家族的社会地位与技术基业。': 'valentine_m1',
  '现任家族族长，对你寄予厚望，常在机械设计与人生规划上给予悉心指点。': 'valentine_m2',
  '温柔体贴，精通草药与医学，时刻关怀你的健康与身心状态。': 'valentine_m3',
  '性格豪爽不羁，常年穿梭于各大洲贸易港口，时不时寄回稀奇古怪的海外珍品。': 'valentine_m4',
  '活泼开朗，充满艺术天赋，擅长油画与音乐，是家里的开心果。': 'valentine_m6',
  '罗兰叔叔的儿子，极具发明头脑，常常偷偷拆装家里的齿轮钟表。': 'valentine_m7',
  '家族的长辈。': 'elder',
  '和你一起流落街头，靠零工与乞讨度日。': 'beggarFather',
  '你的父亲。': 'father',
  '为了让孩子们吃上饭，四处帮工。': 'beggarMother',
  '你的母亲。': 'mother',
  '你的手足。': 'sibling',
};

export const memberDescLocalized = (desc: string): string => {
  if (!desc || i18n.resolvedLanguage === 'zh-CN') {
    return desc;
  }
  const staticKey = STATIC_DESC_KEY[desc];
  if (staticKey) {
    return tFamily(`memberDesc.${staticKey}`);
  }
  const playerMatch = desc.match(/^出身(.+)之家的(.+)家族(儿子|女儿|子嗣)。$/);
  if (playerMatch) {
    const key = playerMatch[3] === '儿子' ? 'playerSon' : playerMatch[3] === '女儿' ? 'playerDaughter' : 'playerChild';
    return tFamily(`memberDesc.${key}`, { classLabel: classLabel(playerMatch[1]), surname: playerMatch[2] });
  }
  const spouseMatch = desc.match(/^(\d+) 年 (\d+) 月与你缔结婚姻，携手经营(.+)家族的新一代。$/);
  if (spouseMatch) {
    return tFamily('memberDesc.spouse', { year: spouseMatch[1], month: spouseMatch[2], surname: spouseMatch[3] });
  }
  const bornDirect = desc.match(/^生于 (\d+) 年 (\d+) 月，(.+)家族的新一代。(.*)$/);
  if (bornDirect) {
    return appendLifeClauses(
      tFamily('memberDesc.bornDirect', { year: bornDirect[1], month: bornDirect[2], surname: bornDirect[3] }),
      bornDirect[4],
    );
  }
  const bornSub = desc.match(/^生于 (\d+) 年 (\d+) 月，(.+) 的孩子。(.*)$/);
  if (bornSub) {
    return appendLifeClauses(
      tFamily('memberDesc.bornSub', { year: bornSub[1], month: bornSub[2], parent: bornSub[3] }),
      bornSub[4],
    );
  }
  const bornSimple = desc.match(/^生于 (\d+) 年 (\d+) 月。$/);
  if (bornSimple) {
    return tFamily('memberDesc.bornSimple', { year: bornSimple[1], month: bornSimple[2] });
  }
  const predRetired = desc.match(/^上一代当家人，(\d+) 年 (\d+) 月传位后退居幕后。$/);
  if (predRetired) {
    return tFamily('memberDesc.predRetired', { year: predRetired[1], month: predRetired[2] });
  }
  const predPassed = desc.match(/^上一代当家人，(\d+) 年 (\d+) 月辞世，享年 (\d+) 岁。$/);
  if (predPassed) {
    return tFamily('memberDesc.predPassed', { year: predPassed[1], month: predPassed[2], age: predPassed[3] });
  }
  const spouseOf = desc.match(/^(.+) 的配偶。$/);
  if (spouseOf) {
    return tFamily('memberDesc.spouseOf', { name: spouseOf[1] });
  }
  return desc;
};

const appendLifeClauses = (base: string, tail: string): string => {
  if (!tail) {
    return base;
  }
  let out = base;
  const married = tail.match(/(\d+) 年与 (.+?) 成婚。/);
  if (married) {
    out += tFamily('memberDesc.marriedClause', { year: married[1], spouse: married[2] });
  }
  const kids = tail.match(/育有 (\d+) 个孩子。/);
  if (kids) {
    out += tFamily('memberDesc.kidsClause', { count: kids[1] });
  }
  return out;
};

export const chronicleLocalized = (ev: FamilyEvent): { title: string; desc: string } => {
  if (i18n.resolvedLanguage === 'zh-CN') {
    return { title: ev.title, desc: ev.desc };
  }
  if (ev.title === '皇家工匠勋章') {
    return { title: tFamily('chronicles.ancestral0Title'), desc: tFamily('chronicles.ancestral0Desc') };
  }
  if (ev.title === '主导首都给排水改造') {
    return { title: tFamily('chronicles.ancestral1Title'), desc: tFamily('chronicles.ancestral1Desc') };
  }
  if (ev.title === '创立瓦伦丁科技基金') {
    return { title: tFamily('chronicles.ancestral2Title'), desc: tFamily('chronicles.ancestral2Desc') };
  }
  if (ev.title === '缔结婚姻') {
    const m = ev.desc.match(/^你与 (.+?) 在帝国民政署登记结婚，(.+?)家族迎来新成员。$/);
    if (m) {
      return { title: tFamily('chronicles.marryTitle'), desc: tFamily('chronicles.marryDesc', { spouse: m[1], surname: m[2] }) };
    }
  }
  if (ev.title === '解除婚姻') {
    const m = ev.desc.match(/^你与 (.+?) 在帝国民政署办理了离婚手续。$/);
    if (m) {
      return { title: tFamily('chronicles.divorceTitle'), desc: tFamily('chronicles.divorceDesc', { spouse: m[1] }) };
    }
  }
  if (ev.title === '丧偶') {
    const m = ev.desc.match(/^(.+?) 离开了人世，享年 (\d+) 岁。$/);
    if (m) {
      return { title: tFamily('chronicles.widowedTitle'), desc: tFamily('chronicles.widowedDesc', { spouse: m[1], age: m[2] }) };
    }
  }
  if (ev.title === '喜得双胞胎' || ev.title === '喜得千金' || ev.title === '喜得麟儿') {
    const m = ev.desc.match(/^(.+?) 降生，(.+?)家族又添(一|两)员。$/);
    const titleKey = ev.title === '喜得双胞胎' ? 'twinsTitle' : ev.title === '喜得千金' ? 'daughterTitle' : 'sonTitle';
    if (m) {
      const sep = i18n.t('common:listSeparator');
      const names = m[1].split('、').join(sep);
      return {
        title: tFamily(`chronicles.${titleKey}`),
        desc: tFamily(m[3] === '两' ? 'chronicles.birthTwoDesc' : 'chronicles.birthOneDesc', { names, surname: m[2] }),
      };
    }
  }
  if (ev.title === '领养子嗣') {
    const m = ev.desc.match(/^领养了 (\d+) 岁的(男孩|女孩) (.+?)，(.+?)家族又添一员。$/);
    if (m) {
      return {
        title: tFamily('chronicles.adoptTitle'),
        desc: tFamily(m[2] === '女孩' ? 'chronicles.adoptGirlDesc' : 'chronicles.adoptBoyDesc', { age: m[1], name: m[3], surname: m[4] }),
      };
    }
  }
  const promoTitle = ev.title.match(/^跻身(.+)$/);
  if (promoTitle) {
    const m = ev.desc.match(/^(.+?)家族由(.+?)晋升为(.+?)。(.*)$/);
    if (m) {
      return {
        title: tFamily('chronicles.promoteTitle', { toClass: classLabel(promoTitle[1]) }),
        desc: tFamily('chronicles.promoteDesc', { surname: m[1], fromClass: classLabel(m[2]), toClass: classLabel(m[3]), reason: m[4] }),
      };
    }
  }
  if (ev.title === '家道中落') {
    const m = ev.desc.match(/^(.+?)家族资产长期缩水，由(.+?)跌回(.+?)。$/);
    if (m) {
      return {
        title: tFamily('chronicles.demoteTitle'),
        desc: tFamily('chronicles.demoteDesc', { surname: m[1], fromClass: classLabel(m[2]), toClass: classLabel(m[3]) }),
      };
    }
  }
  if (ev.title === '贵族与皇室特权废除') {
    const m = ev.desc.match(/^阿米诺斯苏维埃人民共和国成立后废除旧爵位与特权，(.+?)家族由(.+?)降为平民。$/);
    if (m) {
      return {
        title: tFamily('chronicles.abolishNobilityTitle'),
        desc: tFamily('chronicles.abolishNobilityDesc', { surname: m[1], fromClass: classLabel(m[2]) }),
      };
    }
  }
  if (ev.title === '分家') {
    const m = ev.desc.match(/^(.+?) (.+?) 长期对当家人不满，携一支族人分家出走。$/);
    if (m) {
      return {
        title: tFamily('chronicles.splitTitle'),
        desc: tFamily('chronicles.splitDesc', { relation: relationLabel(m[1]), name: m[2] }),
      };
    }
  }
  const arrangeTitle = ev.title.match(/^为(.+)包办婚事$/);
  if (arrangeTitle) {
    const m = ev.desc.match(/^(.+?)（(\d+) 岁）奉家主之命与 (.+?)（(.+?)）成婚。$/);
    if (m) {
      return {
        title: tFamily('chronicles.arrangeTitle', { name: arrangeTitle[1] }),
        desc: tFamily('chronicles.arrangeDesc', { name: m[1], age: m[2], spouse: m[3], occupation: kinOccupationLabel(m[4]) }),
      };
    }
  }
  const childMarried = ev.title.match(/^(.+) 成家$/);
  if (childMarried) {
    const m = ev.desc.match(/^(.+?) 与 (.+?)（(.+?)）结为夫妻。$/);
    if (m) {
      return {
        title: tFamily('chronicles.childMarriedTitle', { name: childMarried[1] }),
        desc: tFamily('chronicles.childMarriedDesc', { name: m[1], spouse: m[2], occupation: kinOccupationLabel(m[3]) }),
      };
    }
  }
  const contentTitle = ev.title.match(/^(.+) 婚后和睦$/);
  if (contentTitle) {
    const m = ev.desc.match(/^(.+?) 与 (.+?) 日久生情，对这门亲事渐渐满意。$/);
    if (m) {
      return {
        title: tFamily('chronicles.arrangedContentTitle', { name: contentTitle[1] }),
        desc: tFamily('chronicles.arrangedContentDesc', { name: m[1], spouse: m[2] }),
      };
    }
  }
  const divTitle = ev.title.match(/^(.+) 离婚$/);
  if (divTitle) {
    const m = ev.desc.match(/^(.+?) 始终不满家里包办的婚事，与 (.+?) 离婚。$/);
    if (m) {
      return {
        title: tFamily('chronicles.arrangedDivorceTitle', { name: divTitle[1] }),
        desc: tFamily('chronicles.arrangedDivorceDesc', { name: m[1], spouse: m[2] }),
      };
    }
  }
  const estTitle = ev.title.match(/^(.+) 与家族生分$/);
  if (estTitle) {
    const m = ev.desc.match(/^(.+?) 常吹枕边风，(.+?) 对家族越来越疏远。$/);
    if (m) {
      return {
        title: tFamily('chronicles.arrangedEstrangedTitle', { name: estTitle[1] }),
        desc: tFamily('chronicles.arrangedEstrangedDesc', { spouse: m[1], name: m[2] }),
      };
    }
  }
  const gcTitle = ev.title.match(/^(.+) 喜得(双胞胎|千金|麟儿)$/);
  if (gcTitle) {
    const m = ev.desc.match(/^(.+?) 降生，是你的(.+?)。$/);
    if (m) {
      const sep = i18n.t('common:listSeparator');
      const key = gcTitle[2] === '双胞胎' ? 'grandchildTwinsTitle' : gcTitle[2] === '千金' ? 'grandchildDaughterTitle' : 'grandchildSonTitle';
      const rels = m[2].split('、').map((r) => relationLabel(r)).join(sep);
      return {
        title: tFamily(`chronicles.${key}`, { parent: gcTitle[1] }),
        desc: tFamily('chronicles.grandchildDesc', { names: m[1].split('、').join(sep), relations: rels }),
      };
    }
  }
  if (ev.title === '逼宫') {
    const m = ev.desc.match(/^(.+?) (.+?) 野心勃勃，联合族人逼宫，(.+?)（(\d+) 岁）被迫退位。$/);
    if (m) {
      return {
        title: tFamily('chronicles.coupTitle'),
        desc: tFamily('chronicles.coupDesc', { relation: relationLabel(m[1]), heir: m[2], pred: m[3], age: m[4] }),
      };
    }
  }
  if (ev.title === '传位') {
    const m = ev.desc.match(/^(.+?)（(\d+) 岁）退居幕后，把家业传给(.+?) (.+?)。$/);
    if (m) {
      return {
        title: tFamily('chronicles.retireTitle'),
        desc: tFamily('chronicles.retireDesc', { pred: m[1], age: m[2], relation: relationLabel(m[3]), heir: m[4] }),
      };
    }
  }
  if (ev.title === '传承家业') {
    const m = ev.desc.match(/^(.+?) 辞世，享年 (\d+) 岁。(.+?) (.+?) 继承家业，成为新一代当家人。$/);
    if (m) {
      return {
        title: tFamily('chronicles.inheritTitle'),
        desc: tFamily('chronicles.inheritDesc', { pred: m[1], age: m[2], relation: relationLabel(m[3]), heir: m[4] }),
      };
    }
  }
  return { title: ev.title, desc: ev.desc };
};
