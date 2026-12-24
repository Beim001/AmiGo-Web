import { afterEach, describe, expect, it } from 'vitest';
import { DEFAULT_LANGUAGE, changeLanguage } from '../i18n';
import {
  BASE_WIN_CHANCE,
  COURT_HISTORY_KEY,
  CaseVerdict,
  LAWYER_BONUS,
  MAX_WIN_CHANCE,
  NOBLE_APPEAL_COMPENSATION,
  NOBLE_CLASH_CRIME,
  SUIT_EXPIRE_MONTHS,
  activeCases,
  addCase,
  appealCase,
  buildVerdict,
  caseCost,
  loadHistory,
  suitCase,
  tryCase,
  verdictDisplay,
  winChance,
} from './court';
import { SIM_EVENTS, resolveOption } from './simEvents';

describe('胜诉率（第 67.6 题）', () => {
  const suit = suitCase({ title: '起诉欠薪', defendant: '东家', claim: 4000 }, 1880, 5);

  it('40% + 声望 ÷ 2%，最高 90%；请律政士 +20%', () => {
    expect(winChance(suit, 0, false)).toBeCloseTo(BASE_WIN_CHANCE);
    expect(winChance(suit, 40, false)).toBeCloseTo(0.6);
    expect(winChance(suit, 40, true)).toBeCloseTo(0.6 + LAWYER_BONUS);
    expect(winChance(suit, 100, true)).toBe(MAX_WIN_CHANCE);
    expect(caseCost(true)).toBeGreaterThan(caseCost(false));
  });

  it('对手是贵族时减半；其他罪名上诉更难', () => {
    const noble = appealCase(NOBLE_CLASH_CRIME, 1880, 5);
    const theft = appealCase('偷窃', 1880, 5);
    expect(noble.noble).toBe(true);
    expect(noble.claim).toBe(NOBLE_APPEAL_COMPENSATION);
    expect(winChance(noble, 0, false)).toBeCloseTo(0.2);
    expect(winChance(theft, 0, false)).toBeCloseTo(0.16);
    expect(theft.claim).toBe(0);
  });

  it('按胜诉率开庭', () => {
    expect(tryCase(suit, 0, false, () => 0.39)).toBe(true);
    expect(tryCase(suit, 0, false, () => 0.41)).toBe(false);
  });
});

describe('案件有效期', () => {
  it('上诉案只在服刑期间、罪名一致时有效', () => {
    const a = appealCase('偷窃', 1880, 5);
    expect(activeCases([a], '偷窃', 1880, 6)).toEqual([a]);
    expect(activeCases([a], null, 1880, 6)).toEqual([]);
    expect(activeCases([a], '走私', 1880, 6)).toEqual([]);
  });

  it(`起诉案 ${SUIT_EXPIRE_MONTHS} 个月内有效；同一案件不重复加入`, () => {
    const s = suitCase({ title: '起诉抢劫', defendant: '劫匪', claim: 1000 }, 1880, 5);
    expect(activeCases([s], null, 1881, 4)).toEqual([s]);
    expect(activeCases([s], null, 1881, 5)).toEqual([]);
    expect(addCase([s], s)).toHaveLength(1);
  });
});

describe('与推演事件联动', () => {
  const ev = (id: string) => SIM_EVENTS.find((e) => e.id === id)!;

  it('冲撞贵族跪地赔罪后可起诉贵族伤人', () => {
    expect(resolveOption(ev('noble_clash').options[0]).lawsuit).toMatchObject({ title: '起诉贵族伤人', noble: true, claim: 3000 });
  });

  it('被骗、欠薪、抢劫受损后可起诉', () => {
    expect(resolveOption(ev('swindled').options[1], () => 0.99).lawsuit?.claim).toBe(5000);
    expect(resolveOption(ev('wage_theft').options[0]).lawsuit?.title).toBe('起诉欠薪');
    expect(resolveOption(ev('robbery').options[0]).lawsuit?.title).toBe('起诉抢劫');
    expect(resolveOption(ev('robbery').options[1], () => 0).lawsuit).toBeUndefined();
  });
});

describe('法院判决记录结构化保存与旧存档多语言回译', () => {
  afterEach(async () => {
    localStorage.clear();
    await changeLanguage(DEFAULT_LANGUAGE);
  });

  it('新判决记录随语言切换实时更新', async () => {
    const appeal = appealCase(NOBLE_CLASH_CRIME, 1880, 5);
    const verdict = buildVerdict(appeal, true, 1880, 5, '₽');
    expect(verdict.verdictKey).toBe('appealWonComp');

    await changeLanguage('en');
    const enView = verdictDisplay(verdict);
    expect(enView.title).not.toMatch(/[\u4e00-\u9fff]/);
    expect(enView.text).not.toMatch(/[\u4e00-\u9fff]/);
    expect(enView.text).toContain('5,000 ₽');

    await changeLanguage('zh-TW');
    const twView = verdictDisplay(verdict);
    expect(twView.title).toContain('上訴');
    expect(twView.text).toContain('賠償');
  });

  it('旧存档纯文本中文与英文判决记录在读取时自动迁移并实时回译', async () => {
    const legacy: CaseVerdict[] = [
      {
        id: 'suit_1880_5_wage',
        title: '起诉欠薪',
        won: true,
        text: '胜诉，拖欠工钱的东家赔偿 4,000 ₽',
        year: 1880,
        month: 5,
      },
      {
        id: 'appeal_1881_2_theft',
        title: 'Appeal: Theft',
        won: false,
        text: 'Appeal dismissed; sentence extended by 1 month(s)',
        year: 1881,
        month: 2,
      },
      {
        id: 'appeal_1882_3_noble',
        title: 'Appeal: Affronting a Noble',
        won: true,
        text: 'Appeal won! Released immediately with no criminal record; The Offended Noble pays 5,000 ₽ in damages',
        year: 1882,
        month: 3,
      },
    ];
    localStorage.setItem(COURT_HISTORY_KEY, JSON.stringify(legacy));

    const loaded = loadHistory();
    expect(loaded[0]).toMatchObject({ kind: 'suit', verdictKey: 'suitWon', claim: 4000 });
    expect(loaded[1]).toMatchObject({ kind: 'appeal', crime: '偷窃', verdictKey: 'appealLost', extraMonths: 1 });
    expect(loaded[2]).toMatchObject({ kind: 'appeal', crime: '冲撞贵族', verdictKey: 'appealWonComp', claim: 5000 });

    await changeLanguage('en');
    expect(verdictDisplay(loaded[0]).title).not.toMatch(/[\u4e00-\u9fff]/);
    expect(verdictDisplay(loaded[0]).text).toContain('4,000 ₽');
    expect(verdictDisplay(loaded[0]).text).not.toMatch(/[\u4e00-\u9fff]/);

    await changeLanguage('zh-CN');
    expect(verdictDisplay(loaded[1]).title).toBe('上诉：偷窃');
    expect(verdictDisplay(loaded[1]).text).toBe('上诉被驳回，刑期加 1 个月');
    expect(verdictDisplay(loaded[2]).title).toBe('上诉：冲撞贵族');
    expect(verdictDisplay(loaded[2]).text).toContain('受冲撞的贵族赔偿 5,000 ₽');
  });
});
