// 法院诉讼（第 67.6 题，用户 2026-11-18 确认）：维基没有帝国时期司法的记载，以下为架空设定。
// - 案件来源：入狱后可上诉（冲撞贵族入狱胜诉另获贵族赔偿；其他罪名证据确凿，胜诉率更低）；
//   冲撞贵族时跪地赔罪挨了鞭子，可起诉贵族伤人；被骗、被欠薪、遭抢劫后可起诉追回损失。
// - 诉讼费 COURT_FEE；胜诉率 = 40% + 声望 ÷ 2%，对手是贵族时减半、其他罪名上诉 ×0.4；
//   可加请律政士 LAWYER_FEE，胜诉率 +20%；最高 90%。
// - 每个案件只能开庭一次。败诉只损失费用；上诉败诉刑期 +1 个月。
// - 上诉胜诉：当即出狱，不留前科。上诉案只在服刑期间有效；起诉案 SUIT_EXPIRE_MONTHS 个月内有效（诉讼时效）。
// - 案件只跟着本人：传承后清除，重置人生清空。

import { loadStored, saveStored } from './storage';
import i18n from '../i18n';
import { crimeLabel } from './prison';
import { CURRENCY } from '../data/seasons';

export const COURT_FEE = 1_000;
export const LAWYER_FEE = 5_000;
export const LAWYER_BONUS = 0.2;
export const BASE_WIN_CHANCE = 0.4;
export const MAX_WIN_CHANCE = 0.9;
/** 对手是贵族时胜诉率减半 */
export const NOBLE_FACTOR = 0.5;
/** 冲撞贵族以外的罪名证据确凿，上诉胜诉率 ×0.4 */
export const GUILTY_APPEAL_FACTOR = 0.4;
/** 冲撞贵族上诉胜诉时贵族的赔偿 */
export const NOBLE_APPEAL_COMPENSATION = 5_000;
/** 上诉败诉加刑（月） */
export const APPEAL_LOSS_EXTRA_MONTHS = 1;
export const SUIT_EXPIRE_MONTHS = 12;
export const NOBLE_CLASH_CRIME = '冲撞贵族';

export type CaseKind = 'appeal' | 'suit';

export interface CourtCase {
  id: string;
  kind: CaseKind;
  /** 案由 */
  title: string;
  /** 对方 */
  defendant: string;
  /** 对方是否贵族 */
  noble: boolean;
  /** 胜诉可得的赔偿或追回的钱 */
  claim: number;
  /** 上诉案：对应的罪名 */
  crime?: string;
  year: number;
  month: number;
}

export type VerdictKey = 'appealWonComp' | 'appealWon' | 'appealLost' | 'suitWon' | 'suitLost';

export interface CaseVerdict {
  id: string;
  title: string;
  won: boolean;
  text: string;
  year: number;
  month: number;
  /** 结构化判决元数据，随语言切换实时回译 */
  kind?: CaseKind;
  rawTitle?: string;
  defendant?: string;
  crime?: string;
  claim?: number;
  verdictKey?: VerdictKey;
  extraMonths?: number;
  symbol?: string;
}

/** 推演事件里可起诉的结果 */
export interface LawsuitOutcome {
  title: string;
  defendant: string;
  claim: number;
  noble?: boolean;
}

export const COURT_CASES_KEY = 'amigo_court_cases';
export const COURT_HISTORY_KEY = 'amigo_court_history';
const HISTORY_LIMIT = 10;

const monthIndex = (year: number, month: number) => year * 12 + month;

const isCase = (c: unknown): c is CourtCase => {
  const x = c as Partial<CourtCase>;
  return !!x && typeof x.id === 'string' && (x.kind === 'appeal' || x.kind === 'suit') && typeof x.title === 'string' && typeof x.claim === 'number';
};
export const loadCases = (): CourtCase[] => {
  const raw = loadStored<unknown>(COURT_CASES_KEY, []);
  return Array.isArray(raw) ? raw.filter(isCase) : [];
};
export const saveCases = (cases: CourtCase[]) => saveStored(COURT_CASES_KEY, cases);
export const loadHistory = (): CaseVerdict[] => {
  const raw = loadStored<unknown>(COURT_HISTORY_KEY, []);
  if (!Array.isArray(raw)) {
    return [];
  }
  const migrated = migrateVerdicts(raw as CaseVerdict[]);
  if (migrated.changed) {
    saveStored(COURT_HISTORY_KEY, migrated.verdicts);
  }
  return migrated.verdicts;
};
export const pushHistory = (v: CaseVerdict) => saveStored(COURT_HISTORY_KEY, [v, ...loadHistory()].slice(0, HISTORY_LIMIT));

/** 入狱时生成的上诉案 */
export const appealCase = (crime: string, year: number, month: number): CourtCase => {
  const noble = crime === NOBLE_CLASH_CRIME;
  return {
    id: `appeal_${year}_${month}_${crime}`,
    kind: 'appeal',
    title: `上诉：${crime}`,
    defendant: noble ? '受冲撞的贵族' : '帝国检察署',
    noble,
    claim: noble ? NOBLE_APPEAL_COMPENSATION : 0,
    crime,
    year,
    month,
  };
};

/** 推演事件结果生成的起诉案 */
export const suitCase = (s: LawsuitOutcome, year: number, month: number, salt = ''): CourtCase => ({
  id: `suit_${year}_${month}_${s.title}${salt}`,
  kind: 'suit',
  title: s.title,
  defendant: s.defendant,
  noble: !!s.noble,
  claim: s.claim,
  year,
  month,
});

/** 加入案件（同一 id 不重复） */
export const addCase = (cases: CourtCase[], c: CourtCase) => (cases.some((x) => x.id === c.id) ? cases : [...cases, c]);

/** 仍然有效的案件：上诉案只在服刑期间、罪名一致时有效；起诉案 12 个月内有效 */
export const activeCases = (cases: CourtCase[], prisonCrime: string | null, year: number, month: number) =>
  cases.filter((c) =>
    c.kind === 'appeal' ? prisonCrime !== null && c.crime === prisonCrime : monthIndex(year, month) - monthIndex(c.year, c.month) < SUIT_EXPIRE_MONTHS,
  );

/** 胜诉率 */
export const winChance = (c: CourtCase, reputation: number, lawyer: boolean) => {
  let chance = BASE_WIN_CHANCE + Math.max(0, reputation) / 200;
  if (c.noble) chance *= NOBLE_FACTOR;
  if (c.kind === 'appeal' && c.crime !== NOBLE_CLASH_CRIME) chance *= GUILTY_APPEAL_FACTOR;
  if (lawyer) chance += LAWYER_BONUS;
  return Math.min(MAX_WIN_CHANCE, chance);
};

export const caseCost = (lawyer: boolean) => COURT_FEE + (lawyer ? LAWYER_FEE : 0);

/** 开庭：返回是否胜诉 */
export const tryCase = (c: CourtCase, reputation: number, lawyer: boolean, rng: () => number = Math.random) => rng() < winChance(c, reputation, lawyer);

const SUPPORTED_COURT_LOCALES = ['zh-CN', 'zh-TW', 'en'] as const;

const KNOWN_CRIMES = ['走私', '偷窃', '斗殴', '伪造票据', '冲撞贵族', '侵占财物', '聚众赌博'] as const;

const SUIT_TITLE_KEY: Record<string, string> = {
  起诉贵族伤人: 'noble_assault',
  起诉诈骗: 'fraud',
  起诉欠薪: 'wage_theft',
  起诉抢劫: 'robbery',
};

const DEFENDANT_KEY: Record<string, string> = {
  受冲撞的贵族: 'noble_clash',
  帝国检察署: 'prosecutor',
  鞭打你的贵族: 'whipping_noble',
  兜售假认购证的骗子: 'swindler',
  拖欠工钱的东家: 'employer',
  落网的劫匪: 'robber',
};

const findRawCrimeByLocalized = (localized: string): string => {
  if ((KNOWN_CRIMES as readonly string[]).includes(localized)) {
    return localized;
  }
  for (const lng of SUPPORTED_COURT_LOCALES) {
    const crimes = i18n.getResource(lng, 'prison', 'crimes') as Record<string, string> | undefined;
    if (!crimes) {
      continue;
    }
    for (const [raw, text] of Object.entries(crimes)) {
      if (text === localized) {
        return raw;
      }
    }
  }
  return localized;
};

const findRawSuitTitle = (localized: string): string | undefined => {
  if (localized in SUIT_TITLE_KEY) {
    return localized;
  }
  for (const lng of SUPPORTED_COURT_LOCALES) {
    const suits = i18n.getResource(lng, 'court', 'suits') as Record<string, string> | undefined;
    if (!suits) {
      continue;
    }
    for (const [raw, key] of Object.entries(SUIT_TITLE_KEY)) {
      if (suits[key] === localized) {
        return raw;
      }
    }
  }
  return undefined;
};

const findRawDefendant = (localized: string): string => {
  if (localized in DEFENDANT_KEY) {
    return localized;
  }
  for (const lng of SUPPORTED_COURT_LOCALES) {
    const defs = i18n.getResource(lng, 'court', 'defendants') as Record<string, string> | undefined;
    if (!defs) {
      continue;
    }
    for (const [raw, key] of Object.entries(DEFENDANT_KEY)) {
      if (defs[key] === localized) {
        return raw;
      }
    }
  }
  return localized;
};

/** 返回当前语言下的案件标题与对手名称 */
export const courtCaseText = (c: Pick<CourtCase, 'kind' | 'title' | 'defendant' | 'crime'>): { title: string; defendant: string } => {
  const translate = i18n.t.bind(i18n) as unknown as (key: string, opts?: Record<string, unknown>) => string;
  const title =
    c.kind === 'appeal' && c.crime
      ? translate('court:appealTitle', { crime: crimeLabel(c.crime) })
      : SUIT_TITLE_KEY[c.title]
        ? translate(`court:suits.${SUIT_TITLE_KEY[c.title]}`, { defaultValue: c.title })
        : c.title;
  const defKey = DEFENDANT_KEY[c.defendant];
  const defendant = defKey ? translate(`court:defendants.${defKey}`, { defaultValue: c.defendant }) : c.defendant;
  return { title, defendant };
};

/** 按结构化案件与胜负结果构建支持多语言回译的判决记录 */
export const buildVerdict = (
  c: CourtCase,
  won: boolean,
  year: number,
  month: number,
  symbol: string = CURRENCY.symbol,
): CaseVerdict => {
  const verdictKey: VerdictKey =
    c.kind === 'appeal'
      ? won
        ? c.claim > 0
          ? 'appealWonComp'
          : 'appealWon'
        : 'appealLost'
      : won
        ? 'suitWon'
        : 'suitLost';

  const base: CaseVerdict = {
    id: c.id,
    title: c.title,
    won,
    text: '',
    year,
    month,
    kind: c.kind,
    rawTitle: c.title,
    defendant: c.defendant,
    ...(c.crime ? { crime: c.crime } : {}),
    claim: c.claim,
    verdictKey,
    ...(verdictKey === 'appealLost' ? { extraMonths: APPEAL_LOSS_EXTRA_MONTHS } : {}),
    symbol,
  };
  const localized = verdictDisplay(base);
  return { ...base, title: localized.title, text: localized.text };
};

/** 将旧存档纯文本判决记录（含简/繁/英）迁移为结构化翻译元数据 */
export const migrateVerdict = (v: CaseVerdict): CaseVerdict => {
  if (v.verdictKey && v.kind) {
    return v;
  }

  let kind = v.kind;
  let crime = v.crime;
  let rawTitle = v.rawTitle;
  let defendant = v.defendant;
  let claim = v.claim;
  let verdictKey = v.verdictKey;
  let extraMonths = v.extraMonths;
  let symbol = v.symbol;

  const appealTitleMatch =
    v.title.match(/^上[诉訴]：(.+)$/) ||
    v.title.match(/^Appeal:\s*(.+)$/i);
  if (appealTitleMatch) {
    kind = 'appeal';
    crime = crime ?? findRawCrimeByLocalized(appealTitleMatch[1].trim());
    rawTitle = rawTitle ?? `上诉：${crime}`;
  } else {
    const matchedSuit = findRawSuitTitle(v.title);
    if (matchedSuit) {
      kind = 'suit';
      rawTitle = rawTitle ?? matchedSuit;
    } else if (v.id.startsWith('appeal_')) {
      kind = 'appeal';
      const parts = v.id.split('_');
      if (parts.length >= 4 && !crime) {
        crime = parts.slice(3).join('_');
        rawTitle = rawTitle ?? `上诉：${crime}`;
      }
    } else if (v.id.startsWith('suit_')) {
      kind = 'suit';
      rawTitle = rawTitle ?? v.title;
    }
  }

  const appealWonCompMatch =
    v.text.match(/^上[诉訴][胜勝][诉訴]，[当當]庭[释釋]放，不留前科，(.+?)[赔賠][偿償]\s*([\d,]+)\s*([^\s。]+)$/) ||
    v.text.match(/^Appeal (?:won|succeeded)!\s*Released immediately with (?:no|a clean) (?:criminal )?record[;.]\s*(.+?)\s+pays\s+([\d,]+)\s+([^\s.]+)(?:\s+in damages)?\.?$/i);
  const appealWonMatch =
    /^上[诉訴][胜勝][诉訴]，[当當]庭[释釋]放，不留前科$/.test(v.text) ||
    /^Appeal (?:won|succeeded)!\s*Released immediately with (?:no|a clean) (?:criminal )?record\.?$/i.test(v.text);
  const appealLostMatch =
    v.text.match(/^上[诉訴]被[驳駁]回，刑期加\s*(\d+)\s*[个個]月$/) ||
    v.text.match(/^Appeal dismissed;\s*sentence extended by\s*(\d+)\s*month\(s\)\.?$/i);
  const suitWonMatch =
    v.text.match(/^[胜勝][诉訴]，(.+?)[赔賠][偿償]\s*([\d,]+)\s*([^\s。]+)$/) ||
    v.text.match(/^(?:Case won|Won the case)!\s*(.+?)\s+pays\s+([\d,]+)\s+([^\s.]+)(?:\s+in damages)?\.?$/i);
  const suitLostMatch =
    /^[败敗][诉訴]，白花了[诉訴][讼訟][费費]$/.test(v.text) ||
    /^(?:Case lost|Lost the case);\s*(?:filing|court) fees forfeited\.?$/i.test(v.text);

  if (appealWonCompMatch) {
    kind = 'appeal';
    verdictKey = 'appealWonComp';
    defendant = defendant ?? findRawDefendant(appealWonCompMatch[1].trim());
    claim = claim ?? parseInt(appealWonCompMatch[2].replace(/,/g, ''), 10);
    symbol = symbol ?? appealWonCompMatch[3];
  } else if (appealWonMatch) {
    kind = 'appeal';
    verdictKey = 'appealWon';
  } else if (appealLostMatch) {
    kind = 'appeal';
    verdictKey = 'appealLost';
    extraMonths = extraMonths ?? parseInt(appealLostMatch[1], 10);
  } else if (suitWonMatch) {
    kind = 'suit';
    verdictKey = 'suitWon';
    defendant = defendant ?? findRawDefendant(suitWonMatch[1].trim());
    claim = claim ?? parseInt(suitWonMatch[2].replace(/,/g, ''), 10);
    symbol = symbol ?? suitWonMatch[3];
  } else if (suitLostMatch) {
    kind = 'suit';
    verdictKey = 'suitLost';
  }

  if (
    kind === v.kind &&
    crime === v.crime &&
    rawTitle === v.rawTitle &&
    defendant === v.defendant &&
    claim === v.claim &&
    verdictKey === v.verdictKey &&
    extraMonths === v.extraMonths &&
    symbol === v.symbol
  ) {
    return v;
  }

  return {
    ...v,
    ...(kind ? { kind } : {}),
    ...(crime ? { crime } : {}),
    ...(rawTitle ? { rawTitle } : {}),
    ...(defendant ? { defendant } : {}),
    ...(claim !== undefined ? { claim } : {}),
    ...(verdictKey ? { verdictKey } : {}),
    ...(extraMonths !== undefined ? { extraMonths } : {}),
    ...(symbol ? { symbol } : {}),
  };
};

/** 批量迁移法院历史判决列表 */
export const migrateVerdicts = (verdicts: CaseVerdict[]): { verdicts: CaseVerdict[]; changed: boolean } => {
  let changed = false;
  const next = verdicts.map((item) => {
    const migrated = migrateVerdict(item);
    if (migrated !== item) {
      changed = true;
    }
    return migrated;
  });
  return { verdicts: changed ? next : verdicts, changed };
};

/** 返回判决记录在当前语言下的标题与判决正文 */
export const verdictDisplay = (v: CaseVerdict): { title: string; text: string } => {
  const normalized = migrateVerdict(v);
  const translate = i18n.t.bind(i18n) as unknown as (key: string, opts?: Record<string, unknown>) => string;
  const caseInfo = normalized.kind
    ? courtCaseText({
        kind: normalized.kind,
        title: normalized.rawTitle ?? normalized.title,
        defendant: normalized.defendant ?? '',
        crime: normalized.crime,
      })
    : { title: normalized.title, defendant: normalized.defendant ?? '' };

  if (!normalized.verdictKey) {
    return { title: caseInfo.title, text: normalized.text };
  }

  const symbol = normalized.symbol ?? CURRENCY.symbol;
  const amount = `${(normalized.claim ?? 0).toLocaleString()} ${symbol}`;
  let text = normalized.text;
  if (normalized.verdictKey === 'appealWonComp') {
    text = translate('court:verdict.appealWonComp', { defendant: caseInfo.defendant, amount });
  } else if (normalized.verdictKey === 'appealWon') {
    text = translate('court:verdict.appealWon');
  } else if (normalized.verdictKey === 'appealLost') {
    text = translate('court:verdict.appealLost', { months: normalized.extraMonths ?? APPEAL_LOSS_EXTRA_MONTHS });
  } else if (normalized.verdictKey === 'suitWon') {
    text = translate('court:verdict.suitWon', { defendant: caseInfo.defendant, amount });
  } else if (normalized.verdictKey === 'suitLost') {
    text = translate('court:verdict.suitLost');
  }

  return { title: caseInfo.title, text };
};
