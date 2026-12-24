import { afterEach, describe, expect, it } from 'vitest';
import { DEFAULT_LANGUAGE, changeLanguage } from '../i18n';
import { advanceMonth, type MonthInput } from './monthTick';
import { INITIAL_FAMILY_STATE, LEGACY_ORIGIN, abolishNobility, addHeirloom, getHeirlooms } from './family';
import { BANK_LIST, bankTxText, buildDefaultAccounts, isBankLiquidated, liquidateRussianBanks, settleMonthlyInterest } from './bank';
import { loadMarket } from './stockMarket';
import { checkPromotion } from './lineage';
import { JOB_POSITIONS, checkJobApplication } from './jobs';
import { heirloomById, heirloomSourceForEvent, heirloomText } from './heirlooms';
import { crimeLabel } from './prison';
import { chronicleLocalized } from './familyDisplay';
import { resolveLifeLogText } from './lifeLog';
import i18n from '../i18n';
import {
  CRIME_DRAFT_EVASION,
  CRIME_EAGLE_UPRISING,
  CRIME_GNATIS_PROTEST,
  CRIME_REVOLUTION_1905,
  EAGLE_HEIRLOOM_ID,
  HISTORICAL_EVENTS,
  WW1_MEDAL_HEIRLOOM_ID,
  WW1_SERVICE_HEALTH_LOSS,
  WW1_SERVICE_MONTHS,
  WW1_SERVICE_REWARD_COINS,
  WW1_SERVICE_REWARD_REP,
  autoHistoricalOptionId,
  createMilitaryService,
  eraLabel,
  evaluateHistoricalTrigger,
  hasBlockingHistoricalEvent,
  historicalEventAt,
  historicalEventById,
  historicalEventText,
  historicalOptionBlocked,
  historicalOptionLabelById,
  historicalOptionText,
  historicalOptionsFor,
  historicalResultText,
  isSovietEra,
  militaryBlockText,
  militaryOccupationLabel,
  nextUpcomingHistoricalEvent,
  resolveHistoricalOption,
} from './historicalEvents';

const QUIET = () => 0.999;

const bornFor = (age: number, nextYear: number) => nextYear - (age - 8);

const commonerFamily = {
  ...INITIAL_FAMILY_STATE,
  origin: { ...LEGACY_ORIGIN, classId: 'commoner', classLabel: '平民', isValentine: false },
};

const royalFamily = {
  ...INITIAL_FAMILY_STATE,
  origin: { ...LEGACY_ORIGIN, classId: 'royal', classLabel: '皇族', surname: '纳海', isValentine: false },
  lover: {
    name: '安娜',
    gender: '女' as const,
    birthYear: 1890,
    occupation: '演员',
    sinceYear: 1915,
    sinceMonth: 1,
  },
};

const makeInput = (over: Partial<MonthInput> = {}): MonthInput => {
  const nextYear = over.nextYear ?? 1878;
  const nextMonth = over.nextMonth ?? 9;
  const prevYear = nextMonth === 1 ? nextYear - 1 : nextYear;
  const prevMonth = nextMonth === 1 ? 12 : nextMonth - 1;
  return {
    year: prevYear,
    month: prevMonth,
    nextYear,
    nextMonth,
    isRegistered: true,
    birthRegisteredYear: bornFor(28, nextYear),
    currentAge: 28,
    playerName: '伊万·测试',
    gender: '男',
    playerOccupation: '待业',
    playerTraits: [],
    appearance: null,
    godMode: false,
    playerLifespan: 90,
    coins: 100_000,
    health: 80,
    reputation: 20,
    family: commonerFamily,
    disease: null,
    antibodies: [],
    guardianship: null,
    hasAuction: false,
    pendingSimEventIds: [],
    simRecent: {},
    bankAccounts: buildDefaultAccounts(0, 0),
    market: loadMarket(),
    properties: null,
    rental: null,
    vehicles: [],
    licenses: [],
    coachman: null,
    prison: null,
    historicalRecords: [],
    militaryService: null,
    job: null,
    childJob: null,
    ...over,
  };
};

describe('历史大事件触发、去重与资格判定', () => {
  it('全部 8 件历史大事件按预定年月定位且绕过每月 50% 随机概率必触发', () => {
    expect(HISTORICAL_EVENTS).toHaveLength(8);
    expect(historicalEventAt(1878, 9)?.id).toBe('gnatis_1878');
    expect(historicalEventAt(1880, 4)?.id).toBe('eagle_uprising_1880');
    expect(historicalEventAt(1905, 5)?.id).toBe('revolution_1905');
    expect(historicalEventAt(1914, 11)?.id).toBe('ww1_conscription_1914');
    expect(historicalEventAt(1915, 6)?.id).toBe('deportation_1915');
    expect(historicalEventAt(1917, 11)?.id).toBe('independence_1917');
    expect(historicalEventAt(1918, 3)?.id).toBe('provisional_soviet_1918');
    expect(historicalEventAt(1920, 2)?.id).toBe('empire_fall_1920');

    // QUIET 恒返回 0.999，正常日常事件不会出现，但历史大事件必须触发并解锁 witness 成就
    const r = advanceMonth(makeInput({ nextYear: 1878, nextMonth: 9 }), QUIET);
    expect(r.simEvent?.defId).toBe('gnatis_1878');
    expect(r.achievements).toContain('witness');

    // 已记录的历史大事件不再重复触发
    const dup = advanceMonth(
      makeInput({
        nextYear: 1878,
        nextMonth: 9,
        historicalRecords: [
          {
            eventId: 'gnatis_1878',
            year: 1878,
            month: 9,
            mode: 'resolved',
            optionId: 'watch',
            outcomeVariant: 'safe',
            summary: '已旁观',
            playerName: '伊万·测试',
            age: 28,
          },
        ],
      }),
      QUIET,
    );
    // 已在待处理队列中的历史事件也不重复触发
    const pendingDup = advanceMonth(
      makeInput({ nextYear: 1878, nextMonth: 9, pendingSimEventIds: ['gnatis_1878'] }),
      QUIET,
    );
    expect(pendingDup.simEvent).toBeNull();

    // 已在服役中遇到征兵事件记为 already_serving 新闻
    expect(
      evaluateHistoricalTrigger(historicalEventById('ww1_conscription_1914')!, {
        age: 28,
        gender: '男',
        classId: 'commoner',
        coins: 5000,
        inMilitaryService: true,
      }),
    ).toEqual({ interactive: false, reason: 'already_serving' });
  });

  it('未满 16 岁、狱中服刑或非适龄征兵人群只生成新闻纪事，不弹出可阻塞卡片', () => {
    const minor = advanceMonth(
      makeInput({ nextYear: 1878, nextMonth: 9, birthRegisteredYear: bornFor(14, 1878), currentAge: 14 }),
      QUIET,
    );
    expect(minor.simEvent).toBeNull();
    expect(minor.historicalRecord?.eventId).toBe('gnatis_1878');
    expect(minor.historicalRecord?.mode).toBe('news');
    expect(minor.historicalRecord?.outcomeVariant).toBe('underage');

    const jailed = advanceMonth(
      makeInput({
        nextYear: 1914,
        nextMonth: 11,
        prison: { crime: '偷窃', sentence: 3, monthsLeft: 2, year: 1914, month: 9 },
      }),
      QUIET,
    );
    expect(jailed.simEvent).toBeNull();
    expect(jailed.historicalRecord?.eventId).toBe('ww1_conscription_1914');
    expect(jailed.historicalRecord?.outcomeVariant).toBe('in_prison');

    const female = advanceMonth(makeInput({ nextYear: 1914, nextMonth: 11, gender: '女' }), QUIET);
    expect(female.simEvent).toBeNull();
    expect(female.historicalRecord?.eventId).toBe('ww1_conscription_1914');
    expect(female.historicalRecord?.outcomeVariant).toBe('not_conscripted');

    const elder = advanceMonth(
      makeInput({ nextYear: 1914, nextMonth: 11, birthRegisteredYear: bornFor(50, 1914), currentAge: 50 }),
      QUIET,
    );
    expect(elder.simEvent).toBeNull();
    expect(elder.historicalRecord?.outcomeVariant).toBe('not_conscripted');
  });

  it('1915.06 强制迁移与 1918.03 临时人民苏维埃只记新闻，不产生选项或数值变动', () => {
    const dep = advanceMonth(makeInput({ nextYear: 1915, nextMonth: 6 }), QUIET);
    expect(dep.simEvent).toBeNull();
    expect(dep.historicalRecord).toMatchObject({ eventId: 'deportation_1915', mode: 'news' });
    expect(dep.repDelta).toBe(0);

    const prov = advanceMonth(makeInput({ nextYear: 1918, nextMonth: 3 }), QUIET);
    expect(prov.simEvent).toBeNull();
    expect(prov.historicalRecord).toMatchObject({ eventId: 'provisional_soviet_1918', mode: 'news' });
    expect(prov.repDelta).toBe(0);
  });
});

describe('历史大事件选项与跨模块结算', () => {
  it('1878.09 格纳提斯运动：游行三分支、抵制、旁观与富商以上资助结社资格', () => {
    const def = historicalEventById('gnatis_1878')!;
    const commonerCtx = { age: 25, gender: '男', classId: 'commoner', coins: 50_000 };
    const merchantCtx = { age: 25, gender: '男', classId: 'merchant', coins: 50_000 };

    expect(historicalOptionsFor(def, commonerCtx).some((o) => o.id === 'fund_society')).toBe(false);
    expect(historicalOptionsFor(def, merchantCtx).some((o) => o.id === 'fund_society')).toBe(true);
    expect(autoHistoricalOptionId(def, merchantCtx)).toBe('watch');

    const marchOk = resolveHistoricalOption(def, 'march', commonerCtx, () => 0.1)!;
    expect(marchOk.succeeded).toBe(true);
    expect(marchOk.reputation).toBe(5);

    // 第一次 >= 0.5 失败，第二次 < 0.5 负伤，第二次 >= 0.5 入狱
    const rollsInjury = [0.7, 0.2];
    const marchInjury = resolveHistoricalOption(def, 'march', commonerCtx, () => rollsInjury.shift()!)!;
    expect(marchInjury.health).toBe(-20);
    expect(marchInjury.jail).toBeUndefined();

    const rollsJail = [0.7, 0.8];
    const marchJail = resolveHistoricalOption(def, 'march', commonerCtx, () => rollsJail.shift()!)!;
    expect(marchJail.jail).toEqual({ crime: CRIME_GNATIS_PROTEST, months: 3 });

    const fund = resolveHistoricalOption(def, 'fund_society', merchantCtx)!;
    expect(fund.coins).toBe(-20_000);
    expect(fund.reputation).toBe(3);
    expect(fund.grantSecretSociety).toBe(true);
  });

  it('1880.04 神鹰军大起义：18–40 岁参战获神鹰军徽或重伤入狱、资助查抄与避难扣 10% 现金', () => {
    const def = historicalEventById('eagle_uprising_1880')!;
    const youngCtx = { age: 25, gender: '男', classId: 'commoner', coins: 200_000 };
    const oldCtx = { age: 45, gender: '男', classId: 'commoner', coins: 200_000 };

    expect(historicalOptionsFor(def, youngCtx).some((o) => o.id === 'join_army')).toBe(true);
    expect(historicalOptionsFor(def, oldCtx).some((o) => o.id === 'join_army')).toBe(false);
    expect(heirloomById(EAGLE_HEIRLOOM_ID)?.name).toBe('神鹰军徽');
    expect(heirloomSourceForEvent('eagle_uprising_1880')).toBe('神鹰军大起义');

    const armyWin = resolveHistoricalOption(def, 'join_army', youngCtx, () => 0.1)!;
    expect(armyWin.reputation).toBe(10);
    expect(armyWin.heirloom).toBe(EAGLE_HEIRLOOM_ID);

    const armyLose = resolveHistoricalOption(def, 'join_army', youngCtx, () => 0.9)!;
    expect(armyLose.health).toBe(-40);
    expect(armyLose.jail).toEqual({ crime: CRIME_EAGLE_UPRISING, months: 12 });

    const raid = resolveHistoricalOption(def, 'fund_uprising', youngCtx, () => 0.95)!;
    expect(raid.reputation).toBe(5);
    expect(raid.extraAmount).toBe(15_000);
    expect(raid.coins).toBe(-65_000);

    const flee = resolveHistoricalOption(def, 'flee', youngCtx)!;
    expect(flee.coins).toBe(-20_000);
    expect(flee.health).toBe(0);
  });

  it('1905.05 再革命运动与 1917.11 尼唐脱俄结算准确', () => {
    const rev = historicalEventById('revolution_1905')!;
    const ctx = { age: 30, gender: '男', classId: 'commoner', coins: 10_000 };
    expect(resolveHistoricalOption(rev, 'join_revolt', ctx, () => 0.1)?.reputation).toBe(8);
    expect(resolveHistoricalOption(rev, 'join_revolt', ctx, () => 0.5)?.jail).toEqual({
      crime: CRIME_REVOLUTION_1905,
      months: 6,
    });

    const ind = historicalEventById('independence_1917')!;
    expect(resolveHistoricalOption(ind, 'support_eagle', ctx)?.reputation).toBe(3);
    expect(resolveHistoricalOption(ind, 'support_soviet', ctx)?.reputation).toBe(3);
    expect(resolveHistoricalOption(ind, 'neutral', ctx)?.reputation).toBe(0);
    expect(autoHistoricalOptionId(ind, ctx)).toBe('neutral');
  });

  it('1914.11 一战征兵：强制拦截、贵族免费免役、逃役前科与 12 个月服役退伍授勋全流程', () => {
    const def = historicalEventById('ww1_conscription_1914')!;
    const commonerCtx = { age: 26, gender: '男', classId: 'commoner', coins: 5_000 };
    const richCtx = { age: 26, gender: '男', classId: 'commoner', coins: 20_000 };
    const nobleCtx = { age: 26, gender: '男', classId: 'noble', coins: 0 };

    expect(evaluateHistoricalTrigger(def, commonerCtx)).toEqual({ interactive: true });
    expect(hasBlockingHistoricalEvent([{ defId: 'ww1_conscription_1914' }])).toBe(true);
    expect(hasBlockingHistoricalEvent([{ defId: 'gnatis_1878' }])).toBe(false);

    // 贵族免费免役，平民现金不足时无法花钱免役
    const commonerExempt = historicalOptionsFor(def, commonerCtx).find((o) => o.id === 'exempt')!;
    expect(historicalOptionBlocked(commonerExempt, commonerCtx.coins)).not.toBeNull();
    const nobleExempt = historicalOptionsFor(def, nobleCtx).find((o) => o.id === 'exempt')!;
    expect(historicalOptionBlocked(nobleExempt, nobleCtx.coins)).toBeNull();
    expect(resolveHistoricalOption(def, 'exempt', nobleCtx)?.coins).toBe(0);
    expect(resolveHistoricalOption(def, 'exempt', richCtx)?.coins).toBe(-10_000);

    // 简洁模式自动策略：贵族免役 -> 有钱免役 -> 没钱应征
    expect(autoHistoricalOptionId(def, nobleCtx)).toBe('exempt');
    expect(autoHistoricalOptionId(def, richCtx)).toBe('exempt');
    expect(autoHistoricalOptionId(def, commonerCtx)).toBe('enlist');

    // 逃役留下前科与声望惩罚
    const evade = resolveHistoricalOption(def, 'evade', commonerCtx)!;
    expect(evade.criminalRecord).toEqual({ crime: CRIME_DRAFT_EVASION });
    expect(evade.reputation).toBe(-3);

    // 服役期间禁止求职，且月度结算无工资、健康额外 -3
    const svc = createMilitaryService(def.id, 1914, 11);
    expect(svc.monthsLeft).toBe(WW1_SERVICE_MONTHS);
    expect(
      checkJobApplication(JOB_POSITIONS[0], {
        age: 26,
        currentJobId: null,
        inPrison: false,
        inMilitaryService: true,
        hasCriminalRecord: false,
        ownedLicenses: [],
      }),
    ).toEqual({ ok: false, reason: 'in_military' });

    const normalMonth = advanceMonth(
      makeInput({ nextYear: 1915, nextMonth: 1, health: 80, job: { dailySalary: 1000 } }),
      QUIET,
    );
    const servingMonth = advanceMonth(
      makeInput({ nextYear: 1915, nextMonth: 1, health: 80, job: { dailySalary: 1000 }, militaryService: svc }),
      QUIET,
    );
    expect(servingMonth.salary).toBe(0);
    expect(servingMonth.health).toBe(normalMonth.health - WW1_SERVICE_HEALTH_LOSS);
    expect(servingMonth.militaryService?.monthsLeft).toBe(WW1_SERVICE_MONTHS - 1);

    // 期满退伍：发放犒赏、声望，低随机值时荣获帝国军功勋章
    const lastMonthSvc = { ...svc, monthsLeft: 1 };
    const discharged = advanceMonth(
      makeInput({ nextYear: 1915, nextMonth: 11, health: 80, militaryService: lastMonthSvc }),
      () => 0.05,
    );
    expect(discharged.militaryService).toBeNull();
    expect(discharged.netChange).toBeGreaterThanOrEqual(WW1_SERVICE_REWARD_COINS);
    expect(discharged.repDelta).toBeGreaterThanOrEqual(WW1_SERVICE_REWARD_REP);
    expect(getHeirlooms(discharged.family).some((h) => h.id === WW1_MEDAL_HEIRLOOM_ID)).toBe(true);
    expect(discharged.logs.some(([, title]) => title === '期满退伍归来')).toBe(true);

    // 若已持有帝国军功勋章，再次退伍授勋不会重复添加传家宝或叠加传家宝声望
    const alreadyOwnedFamily = addHeirloom(commonerFamily, {
      id: WW1_MEDAL_HEIRLOOM_ID,
      source: '参军',
      year: 1900,
      month: 1,
      repGranted: true,
    });
    const dischargedOwned = advanceMonth(
      makeInput({
        nextYear: 1915,
        nextMonth: 11,
        health: 80,
        family: alreadyOwnedFamily,
        militaryService: lastMonthSvc,
      }),
      () => 0.05,
    );
    expect(getHeirlooms(dischargedOwned.family).filter((h) => h.id === WW1_MEDAL_HEIRLOOM_ID)).toHaveLength(1);
    expect(dischargedOwned.repDelta).toBe(WW1_SERVICE_REWARD_REP);
  });
});

describe('1920.02 帝国覆亡与阿苏初期变革', () => {
  it('1920.02 贵族与皇族自动降为平民、清算俄资银行存款并封锁后续封爵与俄行计息', () => {
    expect(isSovietEra(1920, 1)).toBe(false);
    expect(isSovietEra(1920, 2)).toBe(true);
    expect(isBankLiquidated('russia_invest', 1920, 1)).toBe(false);
    expect(isBankLiquidated('russia_invest', 1920, 2)).toBe(true);
    expect(isBankLiquidated('joint_bank', 1920, 2)).toBe(true);
    expect(isBankLiquidated('aminoac', 1920, 2)).toBe(false);

    const accounts = buildDefaultAccounts(50_000, 0);
    accounts.russia_invest = { opened: true, cardNo: 'RUS-1', deposit: 300_000, loan: 20_000, transactions: [] };
    accounts.joint_bank = { opened: true, cardNo: 'JNT-1', deposit: 500_000, loan: 0, transactions: [] };

    const r = advanceMonth(
      makeInput({
        nextYear: 1920,
        nextMonth: 2,
        family: royalFamily,
        bankAccounts: accounts,
      }),
      QUIET,
    );

    expect(r.family.origin?.classId).toBe('commoner');
    expect(r.family.baseClassId).toBe('commoner');
    expect(r.family.lover).toBeNull();
    expect(r.sovietReform).toEqual({
      demotedFromClassId: 'royal',
      liquidatedDeposit: 800_000,
      liquidatedLoan: 20_000,
    });
    expect(r.bankAccounts.russia_invest.deposit).toBe(0);
    expect(r.bankAccounts.russia_invest.loan).toBe(0);
    expect(r.bankAccounts.russia_invest.closed).toBe(true);
    expect(r.bankAccounts.joint_bank.deposit).toBe(0);
    expect(r.bankAccounts.joint_bank.closed).toBe(true);
    expect(r.bankAccounts.aminoac.deposit).toBeGreaterThanOrEqual(50_000);
    expect(r.historicalRecord?.eventId).toBe('empire_fall_1920');
    expect(r.historicalRecord?.mode).toBe('regime_change');
    // 同时清算存款与贷款时，两项说明均须完整记录
    expect(r.historicalRecord?.summary).toContain('800,000');
    expect(r.historicalRecord?.summary).toContain('20,000');

    // 1920.02 超高净资产皇族当月降为平民且不会同月反升，1920.03 起仅允许升至富商为止
    const ultraRichRoyal = advanceMonth(
      makeInput({
        nextYear: 1920,
        nextMonth: 2,
        coins: 500_000_000,
        reputation: 90,
        family: royalFamily,
        bankAccounts: accounts,
      }),
      QUIET,
    );
    expect(ultraRichRoyal.family.origin?.classId).toBe('commoner');

    // 主角在 1920.02 当月恰好寿终辞世时，废爵与银行清算仍须同步完成
    const diedAtFall = advanceMonth(
      makeInput({
        nextYear: 1920,
        nextMonth: 2,
        playerLifespan: 28,
        family: royalFamily,
        bankAccounts: accounts,
      }),
      QUIET,
    );
    expect(diedAtFall.died).toBe(true);
    expect(diedAtFall.family.origin?.classId).toBe('commoner');
    expect(diedAtFall.bankAccounts.russia_invest.closed).toBe(true);
    expect(diedAtFall.historicalRecord?.eventId).toBe('empire_fall_1920');

    // 进入阿苏时期后，富商不再受封为贵族，已清算俄资银行不再计息
    expect(checkPromotion('merchant', 200_000_000, 80, 1920, 1)?.to).toBe('noble');
    expect(checkPromotion('merchant', 200_000_000, 80, 1920, 2)).toBeUndefined();
    expect(checkPromotion('middle', 10_000_000, 40, 1920, 3)?.to).toBe('merchant');

    const postInterest = settleMonthlyInterest(r.bankAccounts, 100_000, 1920, 3, () => 0.5);
    expect(postInterest.accounts.russia_invest.deposit).toBe(0);
    expect(postInterest.accounts.joint_bank.deposit).toBe(0);

    // 普通平民在 1920.02 不会被重复废爵
    const commonerCheck = abolishNobility(commonerFamily, 1920, 2);
    expect(commonerCheck.changed).toBe(false);

    // 清算函数幂等
    const secondLiq = liquidateRussianBanks(r.bankAccounts, 1920, 3);
    expect(secondLiq.depositCleared).toBe(0);
    expect(secondLiq.loanCleared).toBe(0);
  });

  it('历史节点预告只返回下一个未发生事件并在 1920.02 后结束预告', () => {
    expect(nextUpcomingHistoricalEvent(1870, 1, [])?.year).toBe(1878);
    expect(nextUpcomingHistoricalEvent(1878, 9, [])?.year).toBe(1880);
    expect(nextUpcomingHistoricalEvent(1920, 2, [])).toBeNull();
  });
});

describe('历史大事件三语本地化与无中文泄漏校验', () => {
  afterEach(async () => {
    await changeLanguage(DEFAULT_LANGUAGE);
  });

  it('英文环境下全部历史大事件、选项、结果、罪名、传家宝与日志均无中文残留', async () => {
    await changeLanguage('en');
    const cjk = /[\u4e00-\u9fff]/;

    expect(eraLabel(1880, 1)).not.toMatch(cjk);
    expect(eraLabel(1920, 2)).not.toMatch(cjk);
    expect(militaryBlockText()).not.toMatch(cjk);
    expect(militaryOccupationLabel()).not.toMatch(cjk);
    expect(heirloomText(EAGLE_HEIRLOOM_ID).name).not.toMatch(cjk);
    expect(heirloomText(EAGLE_HEIRLOOM_ID).origin).not.toMatch(cjk);

    for (const crime of [CRIME_GNATIS_PROTEST, CRIME_EAGLE_UPRISING, CRIME_REVOLUTION_1905, CRIME_DRAFT_EVASION]) {
      expect(crimeLabel(crime), `en crime ${crime}`).not.toMatch(cjk);
    }

    const richNobleCtx = { age: 25, gender: '男', classId: 'noble', coins: 200_000 };
    const commonerCtx = { age: 25, gender: '男', classId: 'commoner', coins: 200_000 };
    for (const ev of HISTORICAL_EVENTS) {
      const t = historicalEventText(ev);
      expect(t.title, `en title ${ev.id}`).not.toMatch(cjk);
      expect(t.headline, `en headline ${ev.id}`).not.toMatch(cjk);
      expect(t.desc, `en desc ${ev.id}`).not.toMatch(cjk);
      expect(t.summary, `en summary ${ev.id}`).not.toMatch(cjk);

      for (const ctx of [richNobleCtx, commonerCtx]) {
        for (const opt of historicalOptionsFor(ev, ctx)) {
          const ot = historicalOptionText(ev, opt);
          expect(ot.label, `en opt ${ev.id}.${opt.id}`).not.toMatch(cjk);
          expect(ot.hint, `en hint ${ev.id}.${opt.id}`).not.toMatch(cjk);
          const res = resolveHistoricalOption(ev, opt.id, ctx, () => 0.05);
          if (res) {
            const rt = historicalResultText(ev, res.optionId, res.outcomeVariant, res.text, res.extraAmount);
            expect(rt, `en result ${ev.id}.${opt.id}`).not.toMatch(cjk);
          }
        }
      }
    }

    const tLog = i18n.getFixedT('en', 'log');
    const resolvedLog = resolveLifeLogText(
      {
        title: '占位',
        desc: '占位',
        i18n: {
          historicalEvent: {
            id: 'eagle_uprising_1880',
            optionId: 'join_army',
            outcomeVariant: 'success',
            symbol: '₽',
          },
        },
      },
      tLog,
    );
    expect(resolvedLog.title).not.toMatch(cjk);
    expect(resolvedLog.desc).not.toMatch(cjk);

    const reformLog = resolveLifeLogText(
      {
        title: '占位',
        desc: '占位',
        i18n: {
          key: 'historicalEmpireFall',
          params: {
            demotedFromClassId: 'royal',
            liquidatedDeposit: '800,000',
            liquidatedLoan: '20,000',
            hasDepositLoss: 1,
            hasLoanCleared: 1,
            symbol: '₽',
          },
        },
      },
      tLog,
    );
    expect(reformLog.title).not.toMatch(cjk);
    expect(reformLog.desc).not.toMatch(cjk);
    expect(reformLog.desc).toContain('800,000');
    expect(reformLog.desc).toContain('20,000');

    // 带金额或月数占位符的选项通过公共函数回译时不应残留未替换占位符
    const paidLabelChecks: Array<[string, string, string | undefined]> = [
      ['gnatis_1878', 'boycott', 'safe'],
      ['gnatis_1878', 'fund_society', 'safe'],
      ['eagle_uprising_1880', 'fund_uprising', 'success'],
      ['ww1_conscription_1914', 'enlist', 'safe'],
      ['ww1_conscription_1914', 'exempt', 'exempt_paid'],
      ['ww1_conscription_1914', 'exempt', 'exempt_free'],
    ];
    for (const [evId, optId, variant] of paidLabelChecks) {
      const label = historicalOptionLabelById(historicalEventById(evId)!, optId, variant, '₽');
      expect(label).not.toMatch(cjk);
      expect(label).not.toContain('{{');
    }

    const abolished = abolishNobility(royalFamily, 1920, 2);
    const chr = chronicleLocalized(abolished.state.events[abolished.state.events.length - 1]);
    expect(chr.title).not.toMatch(cjk);
    expect(chr.desc.replace('纳海', '')).not.toMatch(cjk);

    const liq = liquidateRussianBanks(
      {
        ...buildDefaultAccounts(0, 0),
        russia_invest: { opened: true, cardNo: 'R1', deposit: 1000, loan: 0, transactions: [] },
      },
      1920,
      2,
    );
    const rusBank = BANK_LIST.find((b) => b.id === 'russia_invest')!;
    expect(bankTxText(liq.accounts.russia_invest.transactions[0], rusBank).title).not.toMatch(cjk);
  });
});
