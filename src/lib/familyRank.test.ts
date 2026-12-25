import { describe, expect, it } from 'vitest';
import {
  DEFAULT_COHESION,
  HEIRLOOM_INFLUENCE_PER_ITEM,
  effectiveFamilyInfluence,
  familyCohesion,
  familyScore,
  heirloomInfluenceBonus,
} from './familyRank';

describe('家族凝聚力', () => {
  it('取在世亲属好感的平均值，不计当家人与已故家人', () => {
    expect(
      familyCohesion([
        { isPlayer: true, status: '在世', affinity: 100 },
        { status: '在世', affinity: 60 },
        { status: '在世', affinity: 75 },
        { status: '已故', affinity: 0 },
      ]),
    ).toBe(68);
  });

  it('没有在世亲属时按默认值', () => {
    expect(familyCohesion([{ isPlayer: true, status: '在世', affinity: 100 }])).toBe(DEFAULT_COHESION);
  });
});

describe('家族排行影响力与传家宝件数加成', () => {
  it('每件传家宝提升家族排行影响力并在 100 封顶', () => {
    expect(heirloomInfluenceBonus(0)).toBe(0);
    expect(heirloomInfluenceBonus(4)).toBe(4 * HEIRLOOM_INFLUENCE_PER_ITEM);
    expect(effectiveFamilyInfluence(50, 3)).toBe(50 + 3 * HEIRLOOM_INFLUENCE_PER_ITEM);
    expect(effectiveFamilyInfluence(95, 10)).toBe(100);

    const base = familyScore({ surname: '测试', classLabel: '中产', cohesion: 60, wealth: 100_000, influence: 40 });
    const boosted = familyScore({
      surname: '测试',
      classLabel: '中产',
      cohesion: 60,
      wealth: 100_000,
      influence: effectiveFamilyInfluence(40, 5),
    });
    expect(boosted).toBeGreaterThan(base);
  });
});
