import { describe, expect, it } from 'vitest';
import {
  ACHIEVEMENTS,
  HEIRLOOM_COLLECTOR_COUNT,
  NEET_MIN_AGE,
  achievementText,
  activeAchievementsForSeason,
  earnsAncientCodex,
  earnsHeirloomCollector,
  earnsLicensedDriver,
  earnsNeet,
  earnsZhanguoBilingual,
  isAchievementActiveInSeason,
} from './achievements';
import { currentSeason } from '../data/seasons';
import { SCRIPTURE_HEIRLOOM_IDS, ZHANGUO_HEIRLOOM_IDS } from './heirlooms';

describe('成就「啃老族」', () => {
  it(`年满 ${NEET_MIN_AGE} 岁去世、这一世从没工作过才解锁`, () => {
    expect(earnsNeet(NEET_MIN_AGE, null, 0)).toBe(true);
    expect(earnsNeet(NEET_MIN_AGE - 1, null, 0)).toBe(false);
  });

  it('领过月薪或童工收入的不算（旧存档只有累计工作月数也能识别）', () => {
    expect(earnsNeet(80, 1900 * 12 + 1, 0)).toBe(false);
    expect(earnsNeet(80, null, 3)).toBe(false);
  });
});

describe('传家宝、典籍与车马成就判定', () => {
  it('全部成就 ID 唯一且带参数的成就文案正确插值', () => {
    const ids = new Set(ACHIEVEMENTS.map((item) => item.id));
    expect(ids.size).toBe(ACHIEVEMENTS.length);

    const collector = ACHIEVEMENTS.find((item) => item.id === 'heirloom_collector')!;
    expect(achievementText(collector).desc).toContain(String(HEIRLOOM_COLLECTOR_COUNT));
  });

  it(`家族同时藏有至少 ${HEIRLOOM_COLLECTOR_COUNT} 件去重有效传家宝才解锁「传世珍藏」`, () => {
    expect(earnsHeirloomCollector(['valentine_watch', 'valentine_deed', 'valentine_badge', 'army_medal'])).toBe(false);
    expect(
      earnsHeirloomCollector([
        'valentine_watch',
        'valentine_watch',
        'valentine_deed',
        'valentine_badge',
        'unknown_id',
        'army_medal',
      ]),
    ).toBe(false);
    expect(
      earnsHeirloomCollector([
        'valentine_watch',
        'valentine_deed',
        'valentine_badge',
        'army_medal',
        'persian_vase',
      ]),
    ).toBe(true);
  });

  it('集齐两版《战国传》解锁「双语互证」，集齐全部 4 部典籍解锁「百代藏书」', () => {
    expect(earnsZhanguoBilingual(['zhanguo_shuyi'])).toBe(false);
    expect(earnsZhanguoBilingual(['zhanguo_old_aminoac'])).toBe(false);
    expect(earnsZhanguoBilingual([...ZHANGUO_HEIRLOOM_IDS])).toBe(true);

    expect(earnsAncientCodex([...ZHANGUO_HEIRLOOM_IDS, 'dongtu_architecture'])).toBe(false);
    expect(earnsAncientCodex([...SCRIPTURE_HEIRLOOM_IDS])).toBe(true);
  });

  it('持照且购置非产业类车马座驾才解锁「御驾有道」', () => {
    expect(earnsLicensedDriver([], ['riding_horse'])).toBe(false);
    expect(earnsLicensedDriver(['carriage'], [])).toBe(false);
    expect(earnsLicensedDriver(['carriage'], ['ranch'])).toBe(false);
    expect(earnsLicensedDriver(['carriage'], ['riding_horse'])).toBe(true);
    expect(earnsLicensedDriver(['car'], ['car'])).toBe(true);
  });

  it('S1 截止于 1920.01，且「寿比南山（eighty）」在 S1 暂不计入、S2 起生效', () => {
    const s1 = currentSeason();
    expect(s1.endGameYear).toBe(1920);
    expect(s1.endGameMonth).toBe(1);
    expect(isAchievementActiveInSeason('eighty', 'S1')).toBe(false);
    expect(isAchievementActiveInSeason('eighty', 'S2')).toBe(true);
    expect(activeAchievementsForSeason('S1').some((a) => a.id === 'eighty')).toBe(false);
    expect(activeAchievementsForSeason('S2').some((a) => a.id === 'eighty')).toBe(true);
  });
});
