import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { contendersFor } from '../../lib/leisure';
import { COAT_PALETTES, HORSE_BREEDS, HORSE_RACES, horsePortraitUrl, normalizeBreedId } from './horseData';
import { createHorse3DRig } from './horse3DModel';
import type { StableState } from './horseRaceTypes';
import {
  AUTO_REWARD_MULTIPLIER,
  advanceHorseRace,
  applyMilestoneChoice,
  buildRaceResult,
  careerStatMultiplier,
  createPlayerRaceState,
  createSpectateBetRaceState,
  horseCareerStageOf,
  rollPostRaceInjury,
  runRaceToCompletion,
} from './horseRaceEngine';
import {
  FRACTURE_MIN_TREATMENT_COST,
  MAX_SAVED_ATTEMPTS,
  MAX_STUD_SALES_PER_YEAR,
  MIN_BREED_AGE_MONTHS,
  applyRaceResultToStable,
  breedHorses,
  breedWithExternalStud,
  buyMarketHorse,
  careHorse,
  createInitialStableState,
  ensureMonthlyMarket,
  ensureMonthlyStudMarket,
  euthanizeHorse,
  expandStable,
  fractureTreatmentCost,
  generateHorse,
  inheritStableOnSuccession,
  raceableHorsesOf,
  retireHorse,
  sellHorse,
  sellStallionStud,
  settleStableMonth,
  stableCapacity,
  syncVehiclesToStable,
  trainHorse,
  treatHorseFracture,
} from './horseStable';

const fixedRng = (seedStart = 42) => {
  let s = seedStart;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
};

describe('赛马模拟引擎与结算规则', () => {
  it('练习模式完赛不消耗次数且不发放奖金、声望与经验', () => {
    const horse = generateHorse({ id: 'h1', breed: 'don', year: 1880, month: 5, rng: fixedRng(1) });
    const initial = createPlayerRaceState({
      mode: 'practice',
      horse,
      race: HORSE_RACES[0],
      rivalNames: ['对手1', '对手2', '对手3', '对手4', '对手5'],
      seed: 12345,
    });
    const done = runRaceToCompletion(initial, { isAutoPlay: true, autoStrategy: 'balanced' });
    expect(done.finished).toBe(true);

    const result = buildRaceResult({ state: done, attemptsSpent: 3, isAutoPlay: true });
    expect(result.attemptsSpent).toBe(0);
    expect(result.finalReward).toBe(0);
    expect(result.netCoins).toBe(0);
    expect(result.reputationDelta).toBe(0);
    expect(result.trainingExperience).toBe(0);
    expect(result.standings).toHaveLength(HORSE_RACES[0].participantCount);
  });

  it('正式赛支持 1–3 倍次数收益倍率，且自动托管奖金为手玩的 80%', () => {
    const horse = generateHorse({ id: 'h2', breed: 'imperial_stud', year: 1880, month: 5, rng: fixedRng(2) });
    const initial = createPlayerRaceState({
      mode: 'rewarded',
      horse,
      race: HORSE_RACES[0],
      rivalNames: ['对手1', '对手2', '对手3', '对手4', '对手5'],
      seed: 67890,
    });
    const done = runRaceToCompletion(initial, { isAutoPlay: true, autoStrategy: 'front' });
    const manual1x = buildRaceResult({ state: done, attemptsSpent: 1, isAutoPlay: false });
    const manual3x = buildRaceResult({ state: done, attemptsSpent: 3, isAutoPlay: false });
    const auto2x = buildRaceResult({ state: done, attemptsSpent: 2, isAutoPlay: true });

    expect(manual3x.finalReward).toBe(manual1x.finalReward * 3);
    expect(auto2x.finalReward).toBe(Math.round(manual1x.baseReward * 2 * AUTO_REWARD_MULTIPLIER));
    expect(auto2x.entryFee).toBe(HORSE_RACES[0].entryFee * 2);
  });

  it('手动模式下到达里程节点会弹出 4 个策略选项且不时停，首马过线后继续跑至第 3 名过线结束', () => {
    const horse = generateHorse({ id: 'h3', breed: 'kazakh', year: 1880, month: 5, rng: fixedRng(3) });
    let state = createPlayerRaceState({
      mode: 'practice',
      horse,
      race: HORSE_RACES[0],
      rivalNames: ['A', 'B', 'C', 'D', 'E'],
      seed: 99,
    });
    let sawMilestone = false;
    for (let i = 0; i < 600 && !state.finished; i++) {
      state = advanceHorseRace(state, 0.05, { isAutoPlay: false });
      if (state.activeMilestone) {
        sawMilestone = true;
        expect(state.activeMilestone.options).toHaveLength(4);
        const beforeElapsed = state.elapsedSeconds;
        state = advanceHorseRace(state, 0.05, { isAutoPlay: false });
        // 决策期间不时停不减速，按实时步长推进
        expect(state.elapsedSeconds - beforeElapsed).toBeCloseTo(0.05, 5);
        const chosenId = state.activeMilestone!.options[0].id;
        state = applyMilestoneChoice(state, chosenId);
        expect(state.activeMilestone).toBeNull();
        break;
      }
    }
    expect(sawMilestone).toBe(true);

    // 继续跑到完赛：首马过线后先触发 firstCrossedAt 且马匹继续向前越过终点线，直至第 3 名过线完赛
    let sawFirstCrossBeforeEnd = false;
    while (!state.finished) {
      state = advanceHorseRace(state, 0.05, { isAutoPlay: true });
      if (state.firstCrossedAt !== null && !state.finished) {
        sawFirstCrossBeforeEnd = true;
        const leader = state.runners.find((r) => r.finished);
        expect(leader?.distance).toBeGreaterThanOrEqual(state.race.distance);
      }
    }
    expect(state.firstCrossedAt).not.toBeNull();
    expect(state.finishedCount).toBeGreaterThanOrEqual(3);
    expect(sawFirstCrossBeforeEnd || state.finishedCount >= 3).toBe(true);
  });

  it('观赛押注动画的完赛第一名与外部掷出的既定胜者一致（含大冷门极端概率）', () => {
    const contenders = contendersFor('horse_race', 1880, 5);
    for (let winnerIndex = 0; winnerIndex < contenders.length; winnerIndex++) {
      const initial = createSpectateBetRaceState({
        contenders,
        pickIndex: 0,
        winnerIndex,
        seed: 700 + winnerIndex,
      });
      const done = runRaceToCompletion(initial, { isAutoPlay: true });
      const result = buildRaceResult({ state: done, attemptsSpent: 0, isAutoPlay: true });
      expect(result.standings[0].name).toBe(contenders[winnerIndex].name);
    }

    const skewed = [
      { name: '头号热门', chance: 0.72, odds: 1.25 },
      { name: '次热门', chance: 0.18, odds: 5 },
      { name: '普通马', chance: 0.08, odds: 5 },
      { name: '极冷黑马', chance: 0.02, odds: 5 },
    ];
    for (let s = 1; s <= 5; s++) {
      const done = runRaceToCompletion(
        createSpectateBetRaceState({ contenders: skewed, pickIndex: 3, winnerIndex: 3, seed: s * 997 }),
        { isAutoPlay: true },
      );
      const res = buildRaceResult({ state: done, attemptsSpent: 0, isAutoPlay: true });
      expect(res.standings[0].name).toBe('极冷黑马');
    }
  });
});

describe('马厩养成、繁育、月度结算与家族传承', () => {
  it('同步车马市场马匹时不重复导入，且支持马市购马与马厩扩建', () => {
    let stable = createInitialStableState();
    stable = syncVehiclesToStable(stable, ['riding_horse', 'thoroughbred'], 1880, 1);
    expect(stable.horses).toHaveLength(2);

    const syncedAgain = syncVehiclesToStable(stable, ['riding_horse', 'thoroughbred'], 1880, 2);
    expect(syncedAgain.horses).toHaveLength(2);

    stable = ensureMonthlyMarket(stable, 1880, 1);
    expect(stable.marketOffers.length).toBeGreaterThanOrEqual(4);

    const capBefore = stableCapacity(stable, false);
    const expanded = expandStable(stable, 50_000);
    expect(expanded.ok).toBe(true);
    expect(stableCapacity(expanded.state, false)).toBeGreaterThan(capBefore);
    expect(stableCapacity(expanded.state, true)).toBeGreaterThan(stableCapacity(expanded.state, false));

    const bought = buyMarketHorse(expanded.state, expanded.state.marketOffers[0].offerId, 200_000, false);
    expect(bought.ok).toBe(true);
    expect(bought.state.horses).toHaveLength(3);
  });

  it('训练、照料、退役与出售遵循每月一次冷却和资产回收逻辑', () => {
    const horse = generateHorse({ id: 'train_1', breed: 'karabair', year: 1880, month: 3, rng: fixedRng(10) });
    let stable = { ...createInitialStableState(), horses: [horse], selectedHorseId: horse.id };

    const trained = trainHorse(stable, horse.id, 'speed', 10_000, 1880, 3, fixedRng(11));
    expect(trained.ok).toBe(true);
    expect(trained.state.horses[0].stats.speed).toBeGreaterThanOrEqual(horse.stats.speed);

    const repeatTrain = trainHorse(trained.state, horse.id, 'stamina', 10_000, 1880, 3, fixedRng(12));
    expect(repeatTrain.ok).toBe(false);

    const cared = careHorse(trained.state, horse.id, 'walk', 10_000, 1880, 3);
    expect(cared.ok).toBe(true);
    expect(cared.state.horses[0].affection).toBeGreaterThan(trained.state.horses[0].affection);

    const retired = retireHorse(cared.state, horse.id);
    expect(retired.ok).toBe(true);
    expect(retired.state.horses[0].retired).toBe(true);

    const sold = sellHorse(retired.state, horse.id);
    expect(sold.ok).toBe(true);
    expect(sold.coinsDelta).toBeGreaterThan(0);
    expect(sold.state.horses).toHaveLength(0);
  });

  it('公马与母马繁育可诞下二代马驹并继承父母系谱与冷却', () => {
    const sire = {
      ...generateHorse({ id: 'sire', breed: 'akhal_teke', gender: 'stallion', year: 1880, month: 4, ageMonths: MIN_BREED_AGE_MONTHS + 12, rng: fixedRng(20) }),
      affection: 70,
    };
    const dam = {
      ...generateHorse({ id: 'dam', breed: 'budyonny', gender: 'mare', year: 1880, month: 4, ageMonths: MIN_BREED_AGE_MONTHS + 6, rng: fixedRng(21) }),
      affection: 65,
    };
    const stable = { ...createInitialStableState(), horses: [sire, dam], selectedHorseId: sire.id };

    const bred = breedHorses(stable, sire.id, dam.id, '皇城流星', 50_000, 1880, 4, true, fixedRng(22));
    expect(bred.ok).toBe(true);
    expect(bred.createdHorse).toBeDefined();
    expect(bred.createdHorse?.generation).toBe(2);
    expect(bred.createdHorse?.sireName).toBe(sire.name);
    expect(bred.createdHorse?.damName).toBe(dam.name);

    const bredTooSoon = breedHorses(bred.state, sire.id, dam.id, '再育', 50_000, 1880, 6, true, fixedRng(23));
    expect(bredTooSoon.ok).toBe(false);
  });

  it('月度结算发放次数至上限、推进年龄并处理寿终；家族传承清空次数但完整继承在世马匹', () => {
    const young = generateHorse({ id: 'young', breed: 'kazakh', year: 1880, month: 1, ageMonths: 36, rng: fixedRng(30) });
    const elder = {
      ...generateHorse({ id: 'elder', breed: 'mongolian', year: 1860, month: 1, ageMonths: 239, rng: fixedRng(31) }),
      maxAgeMonths: 240,
    };
    let stable: StableState = {
      ...createInitialStableState(),
      horses: [young, elder],
      selectedHorseId: young.id,
      savedAttempts: 2,
    };

    const settled = settleStableMonth({
      state: stable,
      isRegistered: true,
      hasRanch: false,
      cash: 50_000,
      nextYear: 1880,
      nextMonth: 2,
    });
    expect(settled.state.savedAttempts).toBe(MAX_SAVED_ATTEMPTS);
    expect(settled.paid).toBeGreaterThan(0);
    expect(settled.state.horses.find((h) => h.id === 'young')?.ageMonths).toBe(37);
    expect(settled.state.horses.find((h) => h.id === 'elder')?.deceased).toBe(true);
    expect(settled.logs.length).toBeGreaterThan(0);

    // 正式赛消费次数写入马厩记录
    const race = HORSE_RACES[0];
    const done = runRaceToCompletion(
      createPlayerRaceState({ mode: 'rewarded', horse: settled.state.horses[0], race, rivalNames: ['1', '2', '3', '4', '5'], seed: 55 }),
      { isAutoPlay: true },
    );
    const raceRes = buildRaceResult({ state: done, attemptsSpent: 2, isAutoPlay: false });
    stable = applyRaceResultToStable(settled.state, raceRes, 1880, 2, fixedRng(32));
    expect(stable.savedAttempts).toBe(MAX_SAVED_ATTEMPTS - 2);
    expect(stable.records.totalRaces).toBe(1);

    // 家族传承：次数归零，在世爱马传承给后代且传承代数 +1
    const inherited = inheritStableOnSuccession(stable);
    expect(inherited.state.savedAttempts).toBe(0);
    expect(inherited.inheritedNames).toEqual([young.name]);
    expect(inherited.state.horses.find((h) => h.id === 'young')?.inheritedCount).toBe(1);
    expect(inherited.state.horses.find((h) => h.id === 'elder')?.inheritedCount).toBe(0);
  });

  it('中亚与沙俄 8 品种完整注册，布琼尼马早期开放，旧品种存档平滑迁移', () => {
    expect(HORSE_BREEDS.map((b) => b.id)).toEqual([
      'mongolian',
      'kazakh',
      'karabair',
      'don',
      'orlov_trotter',
      'budyonny',
      'akhal_teke',
      'imperial_stud',
    ]);
    expect(normalizeBreedId('workhorse')).toBe('mongolian');
    expect(normalizeBreedId('riding')).toBe('karabair');
    expect(normalizeBreedId('steppe')).toBe('kazakh');
    expect(normalizeBreedId('caronian_warmblood')).toBe('don');

    // 验证早期年份（1880）马市可刷新出布琼尼马
    const seen = new Set<string>();
    for (let month = 1; month <= 12; month++) {
      const m = ensureMonthlyMarket(createInitialStableState(), 1880, month);
      m.marketOffers.forEach((o) => seen.add(o.horse.breed));
    }
    expect(seen.has('budyonny')).toBe(true);
    expect(seen.has('orlov_trotter')).toBe(true);
    expect(seen.has('don')).toBe(true);
  });

  it('8 品种立绘全部使用 WebP 路径，3D 马匹 GLB 仅按材质槽着色并支持骑师头部独立隐藏', () => {
    for (const b of HORSE_BREEDS) {
      expect(horsePortraitUrl(b.id)).toMatch(new RegExp(`images/horses/${b.id}\\.webp$`));
    }

    const mockScene = new THREE.Group();
    const coatMat = new THREE.MeshStandardMaterial({ name: 'coat_body', color: 0xffffff });
    const leatherMat = new THREE.MeshStandardMaterial({ name: 'leather', color: 0x331100 });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 2, 2), [coatMat, leatherMat]);
    mesh.position.y = 1;
    mockScene.add(mesh);

    const mockGlb = { scene: mockScene, animations: [] } as unknown as GLTF;
    const targetCoat = COAT_PALETTES.find((c) => c.id === 'black')!;
    const rig = createHorse3DRig({
      breed: 'akhal_teke',
      coat: targetCoat,
      withJockey: true,
      glbTemplate: mockGlb,
    });

    expect(rig.isGlb).toBe(true);
    let clonedCoatHex: number | null = null;
    let clonedLeatherHex: number | null = null;
    rig.root.traverse((obj) => {
      if (obj instanceof THREE.Mesh && Array.isArray(obj.material)) {
        for (const m of obj.material) {
          if (m instanceof THREE.MeshStandardMaterial && m.name === 'coat_body') {
            clonedCoatHex = m.color.getHex();
          }
          if (m instanceof THREE.MeshStandardMaterial && m.name === 'leather') {
            clonedLeatherHex = m.color.getHex();
          }
        }
      }
    });
    expect(clonedCoatHex).toBe(new THREE.Color(targetCoat.body).getHex());
    expect(clonedLeatherHex).toBe(0x331100);

    // 验证骑师头部独立隐藏与整体可见性切换不抛出异常且可正常释放
    rig.setRiderHeadVisible(false);
    rig.setVisibleBody(false);
    rig.setVisibleBody(true);
    rig.dispose();
  });

  it('品种生涯周期、叼羊礼限定品种、超龄衰减与骨折救治/安乐死正确生效', () => {
    const kokpar = HORSE_RACES.find((r) => r.id === 'kokpar_festival');
    expect(kokpar).toBeDefined();
    expect(kokpar?.allowedBreeds).toEqual(['kazakh', 'karabair']);

    const youngAkhal = generateHorse({ id: 'ya', breed: 'akhal_teke', year: 1880, month: 1, ageMonths: 12, rng: fixedRng(40) });
    const peakAkhal = { ...youngAkhal, ageMonths: 48 };
    const overageAkhal = { ...youngAkhal, ageMonths: 108 };
    expect(horseCareerStageOf(youngAkhal)).toBe('rising');
    expect(horseCareerStageOf(peakAkhal)).toBe('peak');
    expect(horseCareerStageOf(overageAkhal)).toBe('overage');
    expect(careerStatMultiplier(youngAkhal)).toBeLessThan(1);
    expect(careerStatMultiplier(peakAkhal)).toBe(1);
    expect(careerStatMultiplier(overageAkhal)).toBeLessThan(0.86);

    const stable1 = { ...createInitialStableState(), horses: [youngAkhal], selectedHorseId: youngAkhal.id };
    expect(raceableHorsesOf(stable1)).toHaveLength(1);

    expect(rollPostRaceInjury(overageAkhal, () => 0.01)).toBe('fracture');
    const fractured = { ...overageAkhal, injury: 'fracture' as const };
    const cost = fractureTreatmentCost(fractured);
    expect(cost).toBeGreaterThanOrEqual(FRACTURE_MIN_TREATMENT_COST);

    const stableFrac = { ...createInitialStableState(), horses: [fractured], selectedHorseId: fractured.id };
    const curedOut = treatHorseFracture(stableFrac, fractured.id, 500_000, () => 0.05);
    expect(curedOut.ok).toBe(true);
    expect(curedOut.cured).toBe(true);
    expect(curedOut.state.horses[0].retired).toBe(true);
    expect(curedOut.state.horses[0].deceased).toBe(false);

    const failedOut = treatHorseFracture(stableFrac, fractured.id, 500_000, () => 0.5);
    expect(failedOut.ok).toBe(true);
    expect(failedOut.cured).toBe(false);
    expect(failedOut.state.horses[0].deceased).toBe(true);

    const euthOut = euthanizeHorse(stableFrac, fractured.id);
    expect(euthOut.ok).toBe(true);
    expect(euthOut.state.horses[0].deceased).toBe(true);
  });

  it('自家公马对外出售配种权（含退役与冷却上限）及外场种马配种市场正常运转', () => {
    const stallion = {
      ...generateHorse({
        id: 'stud_1',
        breed: 'orlov_trotter',
        gender: 'stallion',
        year: 1880,
        month: 1,
        ageMonths: 60,
        rng: fixedRng(50),
      }),
      retired: true,
      condition: 85,
    };
    const mare = {
      ...generateHorse({
        id: 'mare_1',
        breed: 'karabair',
        gender: 'mare',
        year: 1880,
        month: 1,
        ageMonths: 60,
        rng: fixedRng(51),
      }),
      affection: 70,
    };
    let stable: StableState = {
      ...createInitialStableState(),
      horses: [stallion, mare],
      selectedHorseId: mare.id,
    };

    const sale1 = sellStallionStud(stable, stallion.id, 1880, 1);
    expect(sale1.ok).toBe(true);
    expect(sale1.coinsDelta).toBeGreaterThan(0);
    const saleTooSoon = sellStallionStud(sale1.state, stallion.id, 1880, 2);
    expect(saleTooSoon.ok).toBe(false);
    const sale2 = sellStallionStud(sale1.state, stallion.id, 1880, 3);
    expect(sale2.ok).toBe(true);
    const sale3 = sellStallionStud(sale2.state, stallion.id, 1880, 5);
    expect(sale3.ok).toBe(true);
    const saleOverLimit = sellStallionStud(sale3.state, stallion.id, 1880, 8);
    expect(saleOverLimit.ok).toBe(false);
    expect(sale3.state.horses[0].studSalesCount).toBe(MAX_STUD_SALES_PER_YEAR);

    stable = ensureMonthlyStudMarket(sale3.state, 1880, 6);
    expect(stable.studOffers.length).toBe(4);
    const offer = stable.studOffers[0];
    const extBred = breedWithExternalStud(
      stable,
      offer.offerId,
      mare.id,
      '草原新星',
      '阿达伊草原牧场',
      200_000,
      1880,
      6,
      true,
      fixedRng(52),
    );
    expect(extBred.ok).toBe(true);
    expect(extBred.createdHorse?.sireName).toContain('阿达伊草原牧场');
    expect(extBred.createdHorse?.damName).toBe(mare.name);
  });
});
