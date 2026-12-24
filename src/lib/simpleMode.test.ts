import { describe, expect, it } from 'vitest';
import { recommendJobs, runSimpleAutoMaintenance } from './simpleMode';
import { seededRng } from './appearance';
import type { Child, FamilyState } from './family';
import { FERTILITY_TRAITS, MAINTENANCE_COST, SIMPLE_MAINTENANCE_RESERVE } from './traits';

const JOBS = Array.from({ length: 18 }, (_, i) => ({ id: `j${i}`, dailySalary: (i + 1) * 100 }));
const salaries = (classId: string, seed = 'm') => recommendJobs(JOBS, classId, seededRng(seed)).map((j) => j.dailySalary);

describe('简洁模式推荐工作', () => {
  it('按家族阶层从对应的薪资档位推荐：穷人家低薪、中产中等、富贵人家高薪', () => {
    expect(Math.max(...salaries('beggar'))).toBeLessThanOrEqual(600);
    expect(Math.max(...salaries('commoner'))).toBeLessThanOrEqual(600);
    expect(salaries('middle').every((s) => s > 600 && s <= 1200)).toBe(true);
    expect(Math.min(...salaries('noble'))).toBeGreaterThan(1200);
  });

  it('每次推荐 3 个不同的岗位，按工资从高到低排列', () => {
    const list = salaries('modest');
    expect(new Set(list).size).toBe(3);
    expect([...list].sort((a, b) => b - a)).toEqual(list);
  });

  it('同一个种子（同一个月）推荐结果不变', () => {
    expect(salaries('commoner', '1880_5')).toEqual(salaries('commoner', '1880_5'));
  });
});

const makeChild = (overrides: Partial<Child> & { id: string; name: string; birthYear: number }): Child => ({
  gender: '男',
  birthMonth: 1,
  lifespan: 90,
  traits: [],
  ...overrides,
});

const makeFamily = (children: Child[], spouseTraits?: string[]): FamilyState => ({
  affinity: {},
  lastInteraction: {},
  spouse: spouseTraits
    ? {
        name: '配偶甲',
        gender: '女',
        birthYear: 1850,
        occupation: '职员',
        marriedYear: 1870,
        marriedMonth: 1,
        traits: spouseTraits,
      }
    : null,
  children,
  events: [],
});

describe('简洁模式自动保养', () => {
  it('覆盖本人、配偶与子女、孙辈、曾孙辈、玄孙辈等所有世代在世成年直系后代', () => {
    const gen4 = makeChild({ id: 'gen4', name: '玄孙', birthYear: 1930 });
    const gen3 = makeChild({ id: 'gen3', name: '曾孙', birthYear: 1910, kids: [gen4] });
    const gen2 = makeChild({ id: 'gen2', name: '孙女', birthYear: 1890, gender: '女', kids: [gen3] });
    const gen1 = makeChild({ id: 'gen1', name: '长子', birthYear: 1870, kids: [gen2] });
    const family = makeFamily([gen1], []);

    const result = runSimpleAutoMaintenance({
      family,
      playerTraits: [],
      selfLabel: '你',
      coins: 500_000,
      gameYear: 1950,
      gameMonth: 6,
      maintenanceLog: {},
      rng: () => 0,
    });

    const expectedMonthKey = 1950 * 12 + 6;
    expect(result.count).toBe(6);
    expect(result.cost).toBe(6 * MAINTENANCE_COST);
    expect(result.coins).toBe(500_000 - 6 * MAINTENANCE_COST);
    expect(result.playerTraits).toContain('vigorous');
    expect(result.family.spouse?.traits).toContain('vigorous');

    const updatedGen1 = result.family.children[0];
    const updatedGen2 = updatedGen1.kids?.[0];
    const updatedGen3 = updatedGen2?.kids?.[0];
    const updatedGen4 = updatedGen3?.kids?.[0];
    expect(updatedGen1.traits).toContain('vigorous');
    expect(updatedGen2?.traits).toContain('vigorous');
    expect(updatedGen3?.traits).toContain('vigorous');
    expect(updatedGen4?.traits).toContain('vigorous');

    expect(result.maintained).toEqual({
      self: expectedMonthKey,
      spouse: expectedMonthKey,
      gen1: expectedMonthKey,
      gen2: expectedMonthKey,
      gen3: expectedMonthKey,
      gen4: expectedMonthKey,
    });
    expect(result.gains.map((g) => g.key)).toEqual(['self', 'spouse', 'gen1', 'gen2', 'gen3', 'gen4']);
  });

  it('中间世代已故、已满特质或本月已保养时仍继续深入更低世代', () => {
    const monthKey = 1960 * 12 + 3;
    const gen4Eligible = makeChild({ id: 'gen4_ok', name: '在世玄孙', birthYear: 1940 });
    const gen4Minor = makeChild({ id: 'gen4_minor', name: '未成年玄孙', birthYear: 1946 });
    const gen3Maxed = makeChild({
      id: 'gen3_maxed',
      name: '满特质曾孙',
      birthYear: 1920,
      traits: [...FERTILITY_TRAITS],
      kids: [gen4Eligible, gen4Minor],
    });
    const gen2Logged = makeChild({
      id: 'gen2_logged',
      name: '本月已保养孙辈',
      birthYear: 1900,
      kids: [gen3Maxed],
    });
    const gen1Deceased = makeChild({
      id: 'gen1_dead',
      name: '已故长子',
      birthYear: 1860,
      lifespan: 70,
      kids: [gen2Logged],
    });
    const family = makeFamily([gen1Deceased]);

    const result = runSimpleAutoMaintenance({
      family,
      playerTraits: [...FERTILITY_TRAITS],
      selfLabel: '你',
      coins: 200_000,
      gameYear: 1960,
      gameMonth: 3,
      maintenanceLog: { gen2_logged: monthKey },
      rng: () => 0,
    });

    expect(result.count).toBe(1);
    expect(Object.keys(result.maintained)).toEqual(['gen4_ok']);
    expect(result.gains).toEqual([{ key: 'gen4_ok', who: '在世玄孙', traitId: 'vigorous' }]);
    const updatedGen4Eligible = result.family.children[0].kids?.[0].kids?.[0].kids?.[0];
    const updatedGen4Minor = result.family.children[0].kids?.[0].kids?.[0].kids?.[1];
    expect(updatedGen4Eligible?.traits).toContain('vigorous');
    expect(updatedGen4Minor?.traits).toEqual([]);
  });

  it('现金不足覆盖全部后代时按世代广度优先并保留最低现金储备', () => {
    const gen3A = makeChild({ id: 'gen3_a', name: '曾孙甲', birthYear: 1920 });
    const gen2A = makeChild({ id: 'gen2_a', name: '孙甲', birthYear: 1900, kids: [gen3A] });
    const gen1A = makeChild({ id: 'gen1_a', name: '长子', birthYear: 1880, kids: [gen2A] });
    const gen1B = makeChild({ id: 'gen1_b', name: '次子', birthYear: 1882 });
    const family = makeFamily([gen1A, gen1B]);

    // 仅够保养 3 人：应按世代顺序依次保养 gen1_a、gen1_b、gen2_a，跳过 gen3_a
    const budget = SIMPLE_MAINTENANCE_RESERVE + 3 * MAINTENANCE_COST;
    const result = runSimpleAutoMaintenance({
      family,
      playerTraits: [...FERTILITY_TRAITS],
      selfLabel: '你',
      coins: budget,
      gameYear: 1940,
      gameMonth: 1,
      maintenanceLog: {},
      rng: () => 0,
    });

    expect(result.count).toBe(3);
    expect(result.coins).toBe(SIMPLE_MAINTENANCE_RESERVE);
    expect(result.gains.map((g) => g.key)).toEqual(['gen1_a', 'gen1_b', 'gen2_a']);
    expect(result.maintained.gen3_a).toBeUndefined();
  });

  it('不保养后代的配偶，只覆盖直系后代节点', () => {
    const gen1 = makeChild({
      id: 'gen1',
      name: '长子',
      birthYear: 1880,
      traits: [...FERTILITY_TRAITS],
      spouse: {
        name: '儿媳',
        gender: '女',
        birthYear: 1882,
        occupation: '职员',
        marriedYear: 1900,
        marriedMonth: 1,
        traits: [],
      },
    });
    const family = makeFamily([gen1]);

    const result = runSimpleAutoMaintenance({
      family,
      playerTraits: [...FERTILITY_TRAITS],
      selfLabel: '你',
      coins: 200_000,
      gameYear: 1910,
      gameMonth: 1,
      maintenanceLog: {},
      rng: () => 0,
    });

    expect(result.count).toBe(0);
    expect(result.family).toBe(family);
    expect(result.family.children[0].spouse?.traits).toEqual([]);
  });

  it('保养未触发新特质时仍扣费并记入本月记录，且不无故克隆 family 引用', () => {
    const gen3 = makeChild({ id: 'gen3', name: '曾孙', birthYear: 1920 });
    const gen2 = makeChild({ id: 'gen2', name: '孙', birthYear: 1900, traits: [...FERTILITY_TRAITS], kids: [gen3] });
    const gen1 = makeChild({ id: 'gen1', name: '子', birthYear: 1880, traits: [...FERTILITY_TRAITS], kids: [gen2] });
    const family = makeFamily([gen1]);

    const result = runSimpleAutoMaintenance({
      family,
      playerTraits: [...FERTILITY_TRAITS],
      selfLabel: '你',
      coins: 200_000,
      gameYear: 1940,
      gameMonth: 8,
      maintenanceLog: {},
      rng: () => 0.99,
    });

    expect(result.count).toBe(1);
    expect(result.cost).toBe(MAINTENANCE_COST);
    expect(result.coins).toBe(200_000 - MAINTENANCE_COST);
    expect(result.gains).toEqual([]);
    expect(result.maintained).toEqual({ gen3: 1940 * 12 + 8 });
    expect(result.family).toBe(family);

    // 同月再次运行不再重复扣费
    const rerunSameMonth = runSimpleAutoMaintenance({
      family: result.family,
      playerTraits: result.playerTraits,
      selfLabel: '你',
      coins: result.coins,
      gameYear: 1940,
      gameMonth: 8,
      maintenanceLog: result.maintained,
      rng: () => 0,
    });
    expect(rerunSameMonth.count).toBe(0);
    expect(rerunSameMonth.coins).toBe(result.coins);

    // 下个月允许再次自动保养
    const nextMonth = runSimpleAutoMaintenance({
      family: result.family,
      playerTraits: result.playerTraits,
      selfLabel: '你',
      coins: result.coins,
      gameYear: 1940,
      gameMonth: 9,
      maintenanceLog: result.maintained,
      rng: () => 0,
    });
    expect(nextMonth.count).toBe(1);
    expect(nextMonth.gains).toEqual([{ key: 'gen3', who: '曾孙', traitId: 'vigorous' }]);
  });
});
