// 每月结算（纯函数）：输入本月开始时的状态快照，返回下个月的新状态与需要执行的副作用清单。
// 不读写 localStorage、不调用 React setter：App 负责采集输入（含从存档读出的房产、租住、岗位、股市等）并执行结果。
// 所有随机数都来自参数 rng，且调用顺序固定，测试时传入固定序列即可复现。
//
// 结算顺序：房租与租住 → 月薪与童工 → 俸禄或零花 → 银行利息 → 股市 → 疾病与健康（含寿终）
// → 家族（生育、情人、家人生老病死、好感衰减、逼宫、礼物喜好、分家、监护）→ 声望 → 阶层升降 → 推演事件 → 拍卖会 → 人生日志

import i18n from '../i18n';
import { classById, classLabel, childJobText, checkPromotion, checkDemotion, CHILD_LABOR_MAX_AGE, ChildJob } from './lineage';
import { BASE_STIPEND, monthlySalary, nextHealth, effectiveComfort } from './monthly';
import { familyAllowance } from './allowance';
import { BankAccounts, settleMonthlyInterest, currentRateEvent, RateEvent, totalsOf, liquidateRussianBanks } from './bank';
import { advanceMarket, MarketState, TRADING_DAYS_PER_MONTH } from './stockMarket';
import { ActiveDisease, progressDisease, diseaseInfo, diseaseById, diseaseLabel, immunityAfterRecovery } from './disease';
import {
  FamilyState,
  tryHaveChild,
  tryIllegitimateChild,
  monthlyFamilyLife,
  buildFamilyMembers,
  monthlyFamilyDrift,
  checkCoup,
  getOrigin,
  getHeirlooms,
  getCurios,
  getConsignedHeirloomIds,
  addHeirloom,
  promoteFamily,
  demoteFamily,
  abolishNobility,
  INTIMACY_MULTIPLIER,
  LOVER_UPKEEP,
  SPLIT_CASH_SHARE,
} from './family';
import { salaryMultiplier, depositInterestMultiplier, diseaseTraitMultiplier, decayReduction } from './traits';
import { REP, HIGH_SALARY, clampReputation } from './reputation';
import { driftGiftTastes, giftTasteLabel, CHILD_AGE as GIFT_CHILD_AGE } from './gifts';
import { Guardianship, monthlyGuardianship, ORPHANAGE_NAME } from './guardianship';
import { relationLabel } from './kinship';
import { chronicleLocalized, guardianNameLabel } from './familyDisplay';
import { familyNetWorth } from './familyRank';
import { monthlyKinJobs, kinIncomeTotal } from './kinJobs';
import { Auction, AUCTION_CHANCE, generateAuction, isInvited, heirloomsValue, curiosValue, heirloomById, heirloomReputationOf } from './heirlooms';
import { SimEventInstance, rollMonthlyEvent } from './simEvents';
import {
  HistoricalEventRecord,
  MilitaryServiceState,
  WW1_MEDAL_HEIRLOOM_ID,
  WW1_SERVICE_HEALTH_LOSS,
  evaluateHistoricalTrigger,
  historicalEventAt,
  historicalEventText,
  historicalNewsText,
  serveMilitaryMonth,
} from './historicalEvents';
import { LifeLogI18n, LogCategory } from './lifeLog';
import type { Appearance } from './appearance';
import { CURRENCY } from '../data/seasons';
import { settleUpkeep, livesIn, REPOSSESS_AFTER_MONTHS } from './homeUpkeep';
import { settleGarage, VehicleId, LicenseId, Coachman } from './vehicles';
import { PrisonState, CriminalRecord, PRISON_HEALTH_LOSS, CRIMINAL_RECORD_YEARS, serveMonth, recordOnRelease, lowerFamilyAffinity } from './prison';
import { settleStableMonth } from '../features/horse-racing/horseStable';
import type { StableState } from '../features/horse-racing/horseRaceTypes';

/** 名下房产（只用到结算相关字段，其余字段原样保留） */
export interface OwnedProperty {
  isRentedOut?: boolean;
  rentPerMonth?: number;
  totalRentCollected?: number;
  isPrimaryResidence?: boolean;
  comfortBonus?: number;
  currentValue?: number;
  purchasePrice?: number;
  upkeepArrears?: number;
  upkeepArrearsMonths?: number;
  [key: string]: unknown;
}

export interface MonthInput {
  /** 推进前的游戏年月 */
  year: number;
  month: number;
  /** 推进后的游戏年月（由调用方算好，并已检查过赛季截止年份） */
  nextYear: number;
  nextMonth: number;
  isRegistered: boolean;
  birthRegisteredYear: number;
  /** 推进前的年龄（家人视图、零花按当前年龄计算） */
  currentAge: number;
  playerName: string;
  gender: string | null;
  playerOccupation: string;
  playerTraits: string[];
  appearance: Appearance | null;
  /** 测试兑换码：健康保持 100、不会寿终 */
  godMode: boolean;
  playerLifespan: number | null;
  coins: number;
  health: number;
  reputation: number;
  family: FamilyState;
  disease: ActiveDisease | null;
  antibodies: string[];
  guardianship: Guardianship | null;
  /** 当前是否有拍卖会（有且本月不开新的则结束） */
  hasAuction: boolean;
  /** 还没处理的推演事件 */
  pendingSimEventIds: string[];
  /** 各推演事件最近一次出现的时间（冷却用） */
  simRecent: Record<string, number>;
  bankAccounts: BankAccounts;
  market: MarketState;
  properties: OwnedProperty[] | null;
  rental: { monthlyRent?: number; comfortBonus?: number } | null;
  /** 家族马匹、车辆、马场与车夫，当家人持有的执照（第 67.4 题） */
  vehicles: VehicleId[];
  licenses: LicenseId[];
  coachman: Coachman | null;
  /** 正在服刑（第 67.7 题） */
  prison: PrisonState | null;
  /** 已历经的历史大事件记录 */
  historicalRecords?: HistoricalEventRecord[];
  /** 正在前线服役的兵役状态 */
  militaryService?: MilitaryServiceState | null;
  job: { dailySalary?: number | null } | null;
  childJob: ChildJob | null;
  /** 家族马厩状态（缺省时跳过马厩月度结算） */
  horseStable?: StableState;
}

/** 人生日志条目；when 缺省时按存档中的当前游戏年月记录 */
export type LogEntry = [category: LogCategory, title: string, desc: string, when?: { year: number; month: number; age?: number }, i18n?: LifeLogI18n];

export interface MonthResult {
  ageNextMonth: number;
  /** 本月提示（拼接进提示条） */
  notes: string[];
  /** 依次执行：先 Math.max(0, coins + netChange)，再 Math.max(0, … + familyCash)，两次各自截断为 0 */
  netChange: number;
  familyCash: number;
  repDelta: number;
  health: number;
  disease: ActiveDisease | null;
  /** 本月痊愈并获得的抗体 */
  newAntibody: string | null;
  /** 家族状态没有变化时与输入为同一对象 */
  family: FamilyState;
  /** undefined 表示不更新监护状态 */
  guardianship: Guardianship | null | undefined;
  pendingCoup: string | null;
  /** 服刑状态：刑满为 null；undefined 表示不在狱中 */
  prison: PrisonState | null | undefined;
  /** 本月出狱时留下的前科 */
  criminalRecord: CriminalRecord | null;
  /** 车夫辞工或逃跑时为 null；undefined 表示不变 */
  coachman: Coachman | null | undefined;
  /** 有房租入账、欠费变化或房产被收回时需要写回的房产列表 */
  properties: OwnedProperty[] | null;
  /** 童工因年满 16 岁或阶层不再允许而结束 */
  childJobEnded: boolean;
  /** 月薪与童工收入合计（大于 0 时累计打工统计） */
  salary: number;
  bankAccounts: BankAccounts;
  market: MarketState;
  /** 新出现的推演事件；没有时给出「本月无事发生」文案（未登记时两者都为 null） */
  simEvent: SimEventInstance | null;
  simQuiet: string | null;
  /** 本月自动归档的历史大事件记录（仅新闻、未成年/狱中闻讯、或 1920 政权更迭） */
  historicalRecord: HistoricalEventRecord | null;
  /** 兵役月度进度：退伍为 null，未服役为 undefined */
  militaryService: MilitaryServiceState | null | undefined;
  /** 1920.02 阿苏建立初期变革摘要 */
  sovietReform: { demotedFromClassId: string | null; liquidatedDeposit: number; liquidatedLoan: number } | null;
  /** open：开办拍卖会（传家宝不足时由普通古玩补足）；close：上个月的拍卖会结束；none：不变 */
  auction: { action: 'open'; next: Auction; invited: boolean } | { action: 'close' } | { action: 'none' };
  /** 本月刚进入的历史大事件（利率上浮） */
  enteredEvent: RateEvent | null;
  died: boolean;
  logs: LogEntry[];
  achievements: string[];
  /** 结算后的马厩状态（仅当输入包含 horseStable 时返回） */
  horseStable?: StableState;
}

export const advanceMonth = (input: MonthInput, rng: () => number = Math.random): MonthResult => {
  const {
    year: gameYear,
    month: gameMonth,
    nextYear: nextY,
    nextMonth: nextM,
    isRegistered,
    birthRegisteredYear,
    currentAge,
    playerName,
    gender,
    playerOccupation,
    playerTraits,
    appearance,
    godMode,
    playerLifespan,
    coins,
    health,
    reputation,
    family,
    disease,
    antibodies,
    guardianship,
  } = input;
  const familyClass = classById(getOrigin(family).classId);
  const logs: LogEntry[] = [];
  const achievements: string[] = [];
  const addLifeLog = (...entry: LogEntry) => logs.push(entry);

  const ageNextMonth = isRegistered ? Math.max(0, 8 + nextY - birthRegisteredYear) : 8;
  const notes: string[] = [];

  // 1. 名下出租房产租金收益、自住舒适度与居家开销（第 76 题）
  let propertyRentIncome = 0;
  let comfortBonusTotal = 0;
  let primaryComfort = 0;
  let props: OwnedProperty[] | null = null;
  let propsUpdated = false;
  if (input.properties) {
    props = input.properties.map((p) => ({ ...p }));
    props.forEach((p) => {
      if (p.isRentedOut && (p.rentPerMonth ?? 0) > 0) {
        propertyRentIncome += p.rentPerMonth!;
        p.totalRentCollected = (p.totalRentCollected || 0) + p.rentPerMonth!;
        propsUpdated = true;
      }
      if (livesIn(p)) primaryComfort += p.comfortBonus || 5;
    });
    comfortBonusTotal += primaryComfort;
  }

  // 2. 租住支出
  let rentExpense = 0;
  if (input.rental && input.rental.monthlyRent) {
    rentExpense = input.rental.monthlyRent;
    comfortBonusTotal += input.rental.comfortBonus || 2;
  }
  if (propertyRentIncome > 0) {
    notes.push(i18n.t('game:monthNotes.rentIncome', { amount: propertyRentIncome.toLocaleString() }));
  }
  if (rentExpense > 0) {
    notes.push(i18n.t('game:monthNotes.rentExpense', { amount: rentExpense.toLocaleString() }));
  }

  // 3. 在职月薪（第 2、3 题：日薪 × 22，年满 16 岁才发）；「勤勉」特质月薪 +10%
  // 狱中与服役期间均无法工作领薪；狱中也没有俸禄与零花
  const inPrison = isRegistered && !!input.prison;
  const inMilitaryService = isRegistered && !inPrison && !!input.militaryService;
  const job = inPrison || inMilitaryService ? null : input.job;
  let salary = isRegistered && !inPrison && !inMilitaryService ? Math.round(monthlySalary(job?.dailySalary, ageNextMonth) * salaryMultiplier(playerTraits)) : 0;

  // 3b. 童工（第 19 题：乞丐、平民家庭 8–15 岁）；年满 16 岁自动结束
  let childLaborDamage = 0;
  let childJobEnded = false;
  const childJob = isRegistered && !inPrison && !inMilitaryService ? input.childJob : null;
  if (childJob) {
    if (ageNextMonth > CHILD_LABOR_MAX_AGE || !familyClass.childLabor) {
      childJobEnded = true;
      notes.push(i18n.t('game:monthNotes.childJobEnded', { job: childJobText(childJob).title }));
      addLifeLog('事业', `结束童工生涯`, `不再做「${childJob.title}」，可以正式求职了。`, { year: nextY, month: nextM, age: ageNextMonth }, { key: 'childJobEnded', params: { childJobId: childJob.id, job: childJob.title } });
    } else {
      salary += childJob.salary;
      childLaborDamage = childJob.healthCost;
      notes.push(i18n.t('game:monthNotes.childSalary', { amount: childJob.salary.toLocaleString() }));
    }
  }
  if (salary > 0) {
    notes.push(i18n.t('game:monthNotes.salary', { amount: salary.toLocaleString() }));
  }

  // 3c. 俸禄与零花（第 36 题）：在职（正式工作或童工）的月份发俸禄，否则由父母按收入、年龄与好感度给零花
  let baseIncome = 0;
  if (isRegistered && salary > 0) {
    baseIncome = BASE_STIPEND;
    notes.unshift(i18n.t('game:monthNotes.stipend', { amount: BASE_STIPEND.toLocaleString() }));
  } else if (inPrison) {
    notes.unshift(i18n.t('game:monthNotes.prisonNoAllowance'));
  } else if (isRegistered) {
    const allowance = familyAllowance(family, { playerName, playerGender: gender, playerAge: currentAge, playerOccupation, gameYear, gameMonth }, ageNextMonth, familyClass.id);
    baseIncome = allowance.total;
    notes.unshift(allowance.total > 0 ? i18n.t('game:monthNotes.allowance', { amount: allowance.total.toLocaleString() }) : i18n.t('game:monthNotes.noAllowance'));
  }

  // 3d. 居家开销（第 76 题）：付不起的部分记为欠费，拖欠超过半年收回房产；自住房没付上时没有取暖照明，舒适度加成作废
  let upkeepPaid = 0;
  if (props) {
    const upkeep = settleUpkeep(props, coins + baseIncome + propertyRentIncome - rentExpense + salary, nextY);
    upkeepPaid = upkeep.paid;
    props = upkeep.properties;
    if (upkeep.changed) propsUpdated = true;
    if (upkeep.paid > 0) {
      notes.push(i18n.t('game:monthNotes.upkeepPaid', { amount: upkeep.paid.toLocaleString() }));
    }
    if (upkeep.newArrears > 0) {
      notes.push(i18n.t('game:monthNotes.upkeepArrears', { added: upkeep.newArrears.toLocaleString(), total: upkeep.totalArrears.toLocaleString() }));
    }
    if (upkeep.homeUnpaid) {
      comfortBonusTotal -= primaryComfort;
      notes.push(i18n.t('game:monthNotes.upkeepCold'));
    }
    upkeep.repossessed.forEach((p) => {
      const propId = typeof p.propertyId === 'string' ? p.propertyId : '';
      const rawTitle = typeof p.title === 'string' ? p.title : i18n.t('game:monthNotes.defaultProperty');
      const localizedTitle = propId
        ? (i18n.t(`housing:properties.${propId}.title` as never, { defaultValue: rawTitle }) as unknown as string)
        : rawTitle;
      notes.push(i18n.t('game:monthNotes.repossessed', { title: localizedTitle, months: REPOSSESS_AFTER_MONTHS }));
      addLifeLog(
        '财富',
        `房产「${rawTitle}」被收回`,
        `拖欠居家开销超过 ${REPOSSESS_AFTER_MONTHS} 个月（共 ${(p.upkeepArrears || 0).toLocaleString()} ${CURRENCY.symbol}），房产被收回抵债。`,
        { year: nextY, month: nextM, age: ageNextMonth },
        { key: 'propertyRepossessed', params: { ...(propId ? { propertyId: propId } : {}), title: rawTitle, months: REPOSSESS_AFTER_MONTHS, arrears: (p.upkeepArrears || 0).toLocaleString(), symbol: CURRENCY.symbol } },
      );
    });
  }
  const properties = propsUpdated ? props : null;

  // 3e. 车马（第 67.4 题）：马场分红；马匹车辆按价格 1% 付保养、车夫工钱或口粮；付不起本月只能步行；能出行时健康恢复 +1
  const vehicle = settleGarage(
    { vehicles: input.vehicles, licenses: input.licenses, coachman: input.coachman, cash: coins + baseIncome + propertyRentIncome - rentExpense + salary - upkeepPaid, year: nextY },
    rng,
  );
  notes.push(...vehicle.notes);
  vehicle.logs.forEach(([title, desc, i18n]) => addLifeLog('财富', title, desc, { year: nextY, month: nextM, age: ageNextMonth }, i18n));
  const garageNet = vehicle.ranchIncome - vehicle.paid;

  // 3f. 赛马马厩月度结算：发放正式赛次数、马匹成长衰老与草料维护费
  let stablePaid = 0;
  let nextHorseStable: StableState | undefined;
  if (input.horseStable) {
    const stableCash = coins + baseIncome + propertyRentIncome - rentExpense + salary - upkeepPaid + garageNet;
    const stableResult = settleStableMonth({
      state: input.horseStable,
      isRegistered,
      hasRanch: input.vehicles.includes('ranch'),
      cash: Math.max(0, stableCash),
      nextYear: nextY,
      nextMonth: nextM,
    });
    stablePaid = stableResult.paid;
    nextHorseStable = stableResult.state;
    notes.push(...stableResult.notes);
    stableResult.logs.forEach(([title, desc, logI18n]) =>
      addLifeLog('成长', title, desc, { year: nextY, month: nextM, age: ageNextMonth }, logI18n),
    );
  }

  // 4. 银行存贷款利息（1920.02 帝国覆亡时先清算俄资银行，再结算存余银行利息）
  const existingHistoricalIds = new Set((input.historicalRecords ?? []).map((r) => r.eventId));
  const scheduledHistorical = isRegistered ? historicalEventAt(nextY, nextM) : undefined;
  const shouldFireHistorical = Boolean(
    scheduledHistorical &&
      !existingHistoricalIds.has(scheduledHistorical.id) &&
      !input.pendingSimEventIds.includes(scheduledHistorical.id),
  );
  const bankLiquidation =
    shouldFireHistorical && scheduledHistorical?.id === 'empire_fall_1920'
      ? liquidateRussianBanks(input.bankAccounts, nextY, nextM)
      : null;
  const accountsForInterest = bankLiquidation ? bankLiquidation.accounts : input.bankAccounts;

  const cashBeforeInterest = Math.max(0, coins + baseIncome + propertyRentIncome - rentExpense + salary - upkeepPaid + garageNet - stablePaid);
  const interest = settleMonthlyInterest(accountsForInterest, cashBeforeInterest, nextY, nextM, rng, depositInterestMultiplier(playerTraits));
  if (interest.depositInterest > 0) {
    notes.push(i18n.t('game:monthNotes.depositInterest', { amount: interest.depositInterest.toLocaleString() }));
  }
  if (interest.loanInterest > 0) {
    notes.push(i18n.t('game:monthNotes.loanInterest', { amount: interest.loanInterest.toLocaleString() }));
  }
  if (interest.capitalized > 0) {
    notes.push(i18n.t('game:monthNotes.capitalized', { amount: interest.capitalized.toLocaleString(), symbol: CURRENCY.symbol }));
  }
  const bankTotals = totalsOf(interest.accounts);

  let netChange = baseIncome + propertyRentIncome - rentExpense + salary - upkeepPaid + garageNet - stablePaid - interest.cashPaid;

  // 5. 股市推进（第 4 题：每月 20 个交易日）
  const market = advanceMarket(input.market, TRADING_DAYS_PER_MONTH, rng);

  // 6. 健康：住房舒适度恢复 − 年龄自然衰减（第 1 题：A）
  //    未满 18 岁没有自己的住处时住在父母家；老年住房加成打折
  //    父母家的条件由家族阶层决定（乞丐家庭没有家）；疾病与童工额外损耗健康
  const comfort = isRegistered ? effectiveComfort(comfortBonusTotal, ageNextMonth, familyClass.parentHomeComfort) : comfortBonusTotal;
  let diseaseDamage = 0;
  let nextDisease = disease;
  let newAntibody: string | null = null;
  if (isRegistered) {
    const currentDisease = diseaseInfo(disease);
    const sick = progressDisease(disease, ageNextMonth, familyClass.diseaseMultiplier * diseaseTraitMultiplier(playerTraits), rng, antibodies);
    nextDisease = sick.active;
    diseaseDamage = sick.damage;
    const when = { year: nextY, month: nextM, age: ageNextMonth };
    if (sick.contracted) {
      notes.push(i18n.t('game:monthNotes.contracted', { disease: diseaseLabel(sick.contracted.id) }));
      addLifeLog(
        '健康',
        `患上${sick.contracted.name}`,
        sick.contracted.selfHealMonths === null ? '这种病不会自愈，须尽快就医。' : `约 ${sick.contracted.selfHealMonths} 个月可自愈。`,
        when,
        sick.contracted.selfHealMonths === null
          ? { key: 'diseaseContractedNoHeal', params: { disease: sick.contracted.name, diseaseId: sick.contracted.id } }
          : { key: 'diseaseContractedSelfHeal', params: { disease: sick.contracted.name, diseaseId: sick.contracted.id, months: sick.contracted.selfHealMonths } },
      );
    }
    if (sick.recovered) {
      const recoveredLabel = diseaseLabel(sick.recovered.id);
      notes.push(i18n.t('game:monthNotes.recovered', { disease: recoveredLabel }));
      addLifeLog('健康', `${sick.recovered.name}痊愈`, '熬过病痛，身体逐渐康复。', when, {
        key: 'diseaseRecovered',
        params: { disease: sick.recovered.name, diseaseId: sick.recovered.id },
      });
      // 传染病痊愈后按概率获得抗体
      if (!antibodies.includes(sick.recovered.id) && immunityAfterRecovery(sick.recovered.id, rng)) {
        newAntibody = sick.recovered.id;
        const diseaseName = diseaseById(sick.recovered.id)?.name ?? sick.recovered.id;
        addLifeLog('健康', `获得${diseaseName}抗体`, '痊愈后身体产生了抗体，不会再患这种病。', when, {
          key: 'immunityGained',
          params: { disease: diseaseName, diseaseId: sick.recovered.id },
        });
        notes.push(i18n.t('game:monthNotes.immunity', { disease: recoveredLabel }));
      }
    } else if (sick.damage > 0 && currentDisease) {
      notes.push(i18n.t('game:monthNotes.diseaseDamage', { disease: diseaseLabel(currentDisease.id), damage: sick.damage }));
    }
  }
  // 第 51 题：到达寿命即寿终正寝，医疗只能延缓衰减
  const reachedLifespan = !godMode && isRegistered && playerLifespan !== null && ageNextMonth >= playerLifespan;
  if (reachedLifespan) {
    notes.push(i18n.t('game:monthNotes.lifespan'));
  }
  const newHealth =
    godMode && isRegistered
      ? 100
      : reachedLifespan
        ? 0
        : isRegistered
          ? nextHealth(
              health,
              comfort,
              ageNextMonth,
              diseaseDamage +
                childLaborDamage +
                (inPrison ? PRISON_HEALTH_LOSS : 0) +
                (inMilitaryService ? WW1_SERVICE_HEALTH_LOSS : 0) -
                decayReduction(playerTraits, ageNextMonth) -
                vehicle.healthBonus,
            )
          : Math.min(100, health + comfort);
  if (isRegistered) {
    const delta = newHealth - health;
    if (delta !== 0) {
      notes.push(i18n.t('game:monthNotes.healthDelta', { delta: `${delta > 0 ? '+' : ''}${delta}` }));
    }
  }

  // 7. 家族：生育（含特质）、情人、好感衰减与分家、监护托管
  const logWhenFamily = { year: nextY, month: nextM, age: ageNextMonth };
  let fam = family;
  // 本月家族相关的现金变动
  let familyCash = 0;
  let repDelta = 0;
  let nextGuardianship: Guardianship | null | undefined = undefined;
  let pendingCoup: string | null = null;
  if (isRegistered && newHealth > 0) {
    // 第 60 题：本月同房时生育概率提高
    const birth = tryHaveChild(fam, ageNextMonth, nextY, nextM, rng, playerTraits, gender, antibodies, fam.intimacyMonth === gameYear * 12 + gameMonth ? INTIMACY_MULTIPLIER : 1, appearance ?? undefined);
    if (birth.child) {
      fam = birth.state;
      repDelta += REP.child * birth.children.length;
      const sep = i18n.t('common:listSeparator');
      notes.push(
        birth.children.length === 2
          ? i18n.t('game:monthNotes.twinsBorn', { names: birth.children.map((c) => c.name).join(sep) })
          : i18n.t('game:monthNotes.childBorn', { name: birth.child.name }),
      );
      const childNames = birth.children.map((c) => c.name).join('、');
      addLifeLog(
        '大事',
        birth.children.length === 2 ? '喜得双胞胎' : `喜得${birth.child.gender === '女' ? '千金' : '麟儿'}`,
        `${childNames} 降生。`,
        logWhenFamily,
        { key: birth.children.length === 2 ? 'twinsBorn' : birth.child.gender === '女' ? 'daughterBorn' : 'sonBorn', params: { names: childNames } },
      );
      if (birth.children.length === 2) achievements.push('twins');
    }

    // 贵族情人：每月供养；3% 概率生下私生子女
    if (fam.lover) {
      const upkeep = LOVER_UPKEEP[familyClass.id] ?? LOVER_UPKEEP.noble;
      if (coins + netChange < upkeep) {
        notes.push(i18n.t('game:monthNotes.loverEnded', { name: fam.lover.name }));
        fam = { ...fam, lover: null };
      } else {
        familyCash -= upkeep;
        notes.push(i18n.t('game:monthNotes.loverUpkeep', { amount: upkeep.toLocaleString() }));
        const secret = tryIllegitimateChild(fam, ageNextMonth, nextY, nextM, rng, playerTraits, gender, antibodies, appearance ?? undefined);
        if (secret.child) {
          fam = secret.state;
          notes.push(
            secret.child.gender === '女'
              ? i18n.t('game:monthNotes.secretDaughter', { name: secret.child.name })
              : i18n.t('game:monthNotes.secretSon', { name: secret.child.name }),
          );
          addLifeLog(
            '大事',
            `私生${secret.child.gender === '女' ? '女' : '子'}降生`,
            `与 ${secret.child.otherParentName} 所生的 ${secret.child.name} 降生。`,
            logWhenFamily,
            { key: secret.child.gender === '女' ? 'illegitimateDaughter' : 'illegitimateSon', params: { parent: secret.child.otherParentName ?? '', name: secret.child.name } },
          );
        }
      }
    }

    // 家人的生老病死与成家（第 52 题）：配偶寿终则丧偶；成年子女成家、生育孙辈
    const life = monthlyFamilyLife(fam, nextY, nextM, rng, playerTraits, gender);
    fam = life.state;
    life.notes.forEach((n) => {
      const locTitle = n.i18n?.key
        ? (i18n.t(`log:entries.${n.i18n.key}.title` as never, { ...(n.i18n.params ?? {}), defaultValue: chronicleLocalized({ year: nextY, month: nextM, title: n.title, desc: n.desc }).title }) as unknown as string)
        : chronicleLocalized({ year: nextY, month: nextM, title: n.title, desc: n.desc }).title;
      notes.push(`👪 ${locTitle}`);
      addLifeLog('大事', n.title, n.desc, logWhenFamily, n.i18n);
    });

    // 好感度衰减与分家（按推进前的月份判断本月是否互动过）
    const membersNow = buildFamilyMembers(fam, { playerName, playerGender: gender, playerAge: currentAge, playerOccupation, gameYear, gameMonth });
    const drift = monthlyFamilyDrift(fam, membersNow, gameYear, gameMonth);
    fam = drift.state;
    // 狱中每月在世家人好感 -1（第 67.7 题）
    if (inPrison) fam = lowerFamilyAffinity(fam, membersNow);

    // 逼宫（第 59 题）：富商、贵族家族中野心高且不满的成年子嗣
    const coup = checkCoup(fam, membersNow, getOrigin(fam).classId);
    fam = coup.state;
    coup.warnings.forEach((w) => notes.push(w));
    if (coup.coupBy) pendingCoup = coup.coupBy;

    // 礼物喜好：成年家人每月有小概率改变喜好（第 35 题）
    const tasteDrift = driftGiftTastes(
      fam.giftTastes ?? {},
      membersNow.filter((m) => !m.isPlayer && m.status !== '已故' && m.age >= GIFT_CHILD_AGE),
      rng,
    );
    if (tasteDrift.changed.length > 0) {
      fam = { ...fam, giftTastes: tasteDrift.tastes };
      tasteDrift.changed.forEach((c) => {
        const m = membersNow.find((x) => x.id === c.id);
        if (m) {
          notes.push(i18n.t('game:monthNotes.tasteChanged', { relation: relationLabel(m.relation), name: m.name, from: giftTasteLabel(c.from), to: giftTasteLabel(c.to) }));
        }
      });
    }
    drift.splits.forEach((b) => {
      const share = Math.round(Math.max(0, coins + netChange + familyCash) * SPLIT_CASH_SHARE);
      familyCash -= share;
      notes.push(i18n.t('game:monthNotes.familySplit', { relation: relationLabel(b.relation), name: b.name, share: share.toLocaleString(), symbol: CURRENCY.symbol }));
      addLifeLog(
        '大事',
        `${b.relation} ${b.name} 分家`,
        `长期对当家人不满，携一支族人分家出走，分走 ${share.toLocaleString()} ${CURRENCY.symbol}。`,
        logWhenFamily,
        { key: 'familySplit', params: { relation: b.relation, name: b.name, share: share.toLocaleString(), symbol: CURRENCY.symbol } },
      );
    });

    // 未成年继承的监护：成年返还托管资产，之后赡养监护人
    if (guardianship) {
      const guardianAlive =
        guardianship.guardianName === ORPHANAGE_NAME || membersNow.some((m) => m.name === guardianship.guardianName && m.status !== '已故');
      const step = monthlyGuardianship(guardianship, ageNextMonth, guardianAlive, coins + netChange + familyCash);
      nextGuardianship = step.guardianship;
      familyCash += step.returned - step.support;
      if (step.note) {
        notes.push(step.note);
        addLifeLog(
          '财富',
          step.returned > 0 ? '领回托管资产' : '赡养义务结束',
          step.note,
          logWhenFamily,
          step.returned > 0
            ? { key: 'guardianshipReturned', params: { guardian: guardianship.guardianName, held: step.returned.toLocaleString(), symbol: CURRENCY.symbol } }
            : { key: 'guardianshipEnded', params: { guardian: guardianship.guardianName } },
        );
      }
      if (step.support > 0) {
        notes.push(i18n.t('game:monthNotes.guardianSupport', { guardian: guardianNameLabel(guardianship.guardianName), amount: step.support.toLocaleString() }));
      }
    }

    // 声望：高薪岗位每年 +1
    if (nextM === 1 && salary >= HIGH_SALARY) repDelta += REP.highSalaryYearly;

    // 家人的工作（第 73 题）：换工作、失业、再就业、退休；历史大事件期间为失业潮
    const work = monthlyKinJobs(fam, buildFamilyMembers(fam, { playerName, playerGender: gender, playerAge: currentAge, playerOccupation, gameYear, gameMonth }), nextY, rng);
    fam = work.state;
    work.notes.forEach((n) => notes.push(`💼 ${n}`));
  }
  // 7b. 1920.02 帝国覆亡与阿苏初期变革：无论当月是否辞世均同步执行废爵与归档，确保与俄资银行清算状态一致
  let historicalRecord: HistoricalEventRecord | null = null;
  let sovietReform: MonthResult['sovietReform'] = null;
  if (isRegistered && shouldFireHistorical && scheduledHistorical?.id === 'empire_fall_1920') {
    const abolition = abolishNobility(fam, nextY, nextM);
    fam = abolition.state;
    const liquidatedDeposit = bankLiquidation?.depositCleared ?? 0;
    const liquidatedLoan = bankLiquidation?.loanCleared ?? 0;
    sovietReform = {
      demotedFromClassId: abolition.changed ? abolition.previousClassId : null,
      liquidatedDeposit,
      liquidatedLoan,
    };
    achievements.push('witness');
    const summaryParts: string[] = [scheduledHistorical.summary];
    if (abolition.changed) {
      summaryParts.push(`原${abolition.previousClassLabel}特权被废除，家族降为平民。`);
    }
    if (liquidatedDeposit > 0) {
      summaryParts.push(`俄资银行停业清算，存款 ${liquidatedDeposit.toLocaleString()} ${CURRENCY.symbol} 归零。`);
    }
    if (liquidatedLoan > 0) {
      summaryParts.push(`俄资银行停业清算，原有贷款 ${liquidatedLoan.toLocaleString()} ${CURRENCY.symbol} 一并核销。`);
    }
    historicalRecord = {
      eventId: scheduledHistorical.id,
      year: nextY,
      month: nextM,
      mode: 'regime_change',
      outcomeVariant: 'regime_change',
      ...(abolition.changed ? { demotedFromClassId: abolition.previousClassId } : {}),
      liquidatedDeposit,
      liquidatedLoan,
      summary: summaryParts.join(''),
      playerName,
      age: ageNextMonth,
    };
    notes.push(i18n.t('game:monthNotes.empireFall'));
    addLifeLog(
      '大事',
      scheduledHistorical.headline,
      summaryParts.join(''),
      logWhenFamily,
      {
        key: 'historicalEmpireFall',
        params: {
          demotedFromClassId: abolition.changed ? abolition.previousClassId : '',
          liquidatedDeposit: liquidatedDeposit.toLocaleString(),
          liquidatedLoan: liquidatedLoan.toLocaleString(),
          hasDepositLoss: liquidatedDeposit > 0 ? 1 : 0,
          hasLoanCleared: liquidatedLoan > 0 ? 1 : 0,
          symbol: CURRENCY.symbol,
        },
      },
    );
  }

  // 7c. 兵役月度推进：满 12 个月后退伍发犒赏、声望并按概率授勋
  let militaryService: MilitaryServiceState | null | undefined;
  if (inMilitaryService && input.militaryService && newHealth > 0) {
    const served = serveMilitaryMonth(input.militaryService, rng);
    militaryService = served.service;
    if (served.discharged) {
      netChange += served.rewardCoins;
      repDelta += served.rewardRep;
      let medalGranted = false;
      if (served.medalAwarded && !getHeirlooms(fam).some((h) => h.id === WW1_MEDAL_HEIRLOOM_ID)) {
        medalGranted = true;
        fam = addHeirloom(fam, {
          id: WW1_MEDAL_HEIRLOOM_ID,
          source: '参军',
          year: nextY,
          month: nextM,
          keeper: '当家人',
          repGranted: true,
        });
        repDelta += heirloomReputationOf(WW1_MEDAL_HEIRLOOM_ID);
        const medalDef = heirloomById(WW1_MEDAL_HEIRLOOM_ID);
        if (medalDef) {
          addLifeLog('大事', `获得传家宝：${medalDef.name}`, medalDef.desc, logWhenFamily, {
            key: 'heirloomGained',
            params: { heirloomId: medalDef.id, name: medalDef.name, desc: medalDef.desc },
          });
        }
      }
      notes.push(
        i18n.t(medalGranted ? 'game:monthNotes.militaryDischargedMedal' : 'game:monthNotes.militaryDischarged', {
          coins: served.rewardCoins.toLocaleString(),
          rep: served.rewardRep,
          symbol: CURRENCY.symbol,
        }),
      );
      addLifeLog(
        '大事',
        '期满退伍归来',
        medalGranted
          ? `完成 ${input.militaryService.totalMonths} 个月卡罗尼亚仆从军服役，获犒赏 ${served.rewardCoins.toLocaleString()} ${CURRENCY.symbol}、声望 +${served.rewardRep}，并获颁帝国军功勋章。`
          : `完成 ${input.militaryService.totalMonths} 个月卡罗尼亚仆从军服役，获犒赏 ${served.rewardCoins.toLocaleString()} ${CURRENCY.symbol}、声望 +${served.rewardRep}。`,
        logWhenFamily,
        {
          key: medalGranted ? 'militaryDischargedMedal' : 'militaryDischarged',
          params: {
            months: input.militaryService.totalMonths,
            coins: served.rewardCoins.toLocaleString(),
            rep: served.rewardRep,
            symbol: CURRENCY.symbol,
          },
        },
      );
    } else {
      notes.push(i18n.t('game:monthNotes.militaryLeft', { months: served.service!.monthsLeft }));
    }
  }

  // 阶层提升（第 32 题）：家族资产净值与声望达到门槛时晋升一级；1920.02 当月刚废除爵位时不立即反升
  if (isRegistered && newHealth > 0 && !sovietReform?.demotedFromClassId) {
    const netWorthNow = familyNetWorth(
      Math.max(0, coins + netChange + familyCash),
      bankTotals.deposit,
      bankTotals.loan,
      guardianship?.held ?? 0,
      heirloomsValue(getHeirlooms(fam)) + curiosValue(getCurios(fam)),
      kinIncomeTotal(buildFamilyMembers(fam, { playerName, playerGender: gender, playerAge: currentAge, playerOccupation, gameYear, gameMonth })),
    );
    const promo = checkPromotion(getOrigin(fam).classId, netWorthNow, clampReputation(reputation + repDelta), nextY, nextM);
    if (promo) {
      const toCls = classById(promo.to);
      fam = promoteFamily(fam, toCls.id, toCls.label, nextY, nextM, promo.reason);
      notes.push(i18n.t('game:monthNotes.promoted', { classLabel: classLabel(toCls.id) }));
      addLifeLog('大事', `家族跻身${toCls.label}`, promo.reason, logWhenFamily, {
        key: 'classPromoted',
        params: { classId: toCls.id, classLabel: toCls.label, promotionFrom: promo.from, reason: promo.reason },
      });
    } else {
      // 阶层降级（第 46 题）：晋升上来的阶层，资产连续 12 个月低于门槛一半则降一级
      const dem = checkDemotion(getOrigin(fam).classId, netWorthNow, fam.demotionStreak ?? 0, fam.baseClassId);
      if (dem.demote) {
        const toCls = classById(dem.demote.to);
        fam = demoteFamily(fam, toCls.id, toCls.label, nextY, nextM);
        notes.push(i18n.t('game:monthNotes.demoted', { classLabel: classLabel(toCls.id) }));
        addLifeLog('大事', `家道中落，跌回${toCls.label}`, '家族资产长期缩水。', logWhenFamily, {
          key: 'classDemoted',
          params: { classId: toCls.id, classLabel: toCls.label },
        });
      } else if ((fam.demotionStreak ?? 0) !== dem.streak) {
        fam = { ...fam, demotionStreak: dem.streak };
      }
    }
  }
  if (salary > 0) achievements.push('first_salary');
  if (interest.event) achievements.push('witness');

  const mStr = nextM < 10 ? `0${nextM}` : `${nextM}`;
  const enteredEvent = interest.event && interest.event !== currentRateEvent(gameYear) ? interest.event : null;
  const logWhen = { year: nextY, month: nextM, age: ageNextMonth };

  // 8. 推演事件：到达历史大事件年月时必触发历史事件，其余月份按 50% 概率抽取日常推演
  let simEvent: SimEventInstance | null = null;
  let simQuiet: string | null = null;
  const activeMilitaryAfterTick = militaryService === undefined ? input.militaryService ?? null : militaryService;
  if (isRegistered && newHealth > 0 && shouldFireHistorical && scheduledHistorical && scheduledHistorical.id !== 'empire_fall_1920') {
    achievements.push('witness');
    const trigger = evaluateHistoricalTrigger(scheduledHistorical, {
      age: ageNextMonth,
      gender,
      classId: getOrigin(fam).classId,
      coins: Math.max(0, coins + netChange + familyCash),
      inPrison,
      inMilitaryService: Boolean(activeMilitaryAfterTick),
    });
    if (trigger.interactive) {
      simEvent = {
        uid: `hist_${scheduledHistorical.id}_${nextY}_${nextM}`,
        defId: scheduledHistorical.id,
        year: nextY,
        month: nextM,
      };
      notes.push(i18n.t('game:monthNotes.historicalEvent', { title: historicalEventText(scheduledHistorical).title }));
    } else {
      const summary = historicalNewsText(scheduledHistorical, trigger.reason);
      historicalRecord = {
        eventId: scheduledHistorical.id,
        year: nextY,
        month: nextM,
        mode: 'news',
        outcomeVariant: trigger.reason,
        summary,
        playerName,
        age: ageNextMonth,
      };
      notes.push(i18n.t('game:monthNotes.historicalNews', { title: historicalEventText(scheduledHistorical).title }));
      addLifeLog('大事', scheduledHistorical.headline, summary, logWhen, {
        key: 'historicalNews',
        params: { eventId: scheduledHistorical.id, reason: trigger.reason },
      });
    }
  } else if (isRegistered && newHealth > 0 && !inPrison && !historicalRecord) {
    simEvent = rollMonthlyEvent(
      { age: ageNextMonth, classId: getOrigin(fam).classId, employed: !!job, coins, hasChildren: fam.children.length > 0, ownedHeirlooms: getHeirlooms(fam).map((h) => h.id) },
      nextY,
      nextM,
      rng,
      input.simRecent,
      input.pendingSimEventIds,
    );
    if (simEvent) {
      notes.push(i18n.t('game:monthNotes.newEvent'));
    } else {
      simQuiet = i18n.t('game:monthNotes.quietMonth', { date: `${nextY}.${mStr}` });
      notes.push(i18n.t('game:monthNotes.quietNote'));
    }
  }

  // 8b. 拍卖会：每月随机开办；上个月的拍卖会到期结束
  let auction: MonthResult['auction'] = { action: 'none' };
  if (isRegistered && newHealth > 0 && rng() < AUCTION_CHANCE) {
    const invited = isInvited(getOrigin(fam).classId, reputation);
    const next = generateAuction(
      nextY,
      nextM,
      getHeirlooms(fam).map((h) => h.id),
      invited,
      rng,
      getConsignedHeirloomIds(fam),
    );
    auction = { action: 'open', next, invited };
    notes.push(invited ? i18n.t('game:monthNotes.auctionInvited') : i18n.t('game:monthNotes.auctionTicket'));
  } else if (input.hasAuction) {
    auction = { action: 'close' };
  }

  // 9. 人生日志：整十岁生日、健康告急、时局剧变、辞世
  if (isRegistered) {
    if (nextM === 1 && ageNextMonth > 0 && ageNextMonth % 10 === 0) {
      addLifeLog('成长', `${ageNextMonth} 岁`, `迎来 ${ageNextMonth} 岁生日。`, logWhen, { key: 'decadeBirthday', params: { age: ageNextMonth } });
    }
    if (health >= 30 && newHealth > 0 && newHealth < 30) {
      addLifeLog('健康', '健康告急', `健康跌至 ${newHealth}，需要尽快休养或就医。`, logWhen, { key: 'healthCritical', params: { health: newHealth } });
    }
    if (enteredEvent) {
      addLifeLog('大事', `时局：${enteredEvent.title}`, enteredEvent.desc, logWhen, {
        key: 'crisisEntered',
        params: { rateEventYear: enteredEvent.fromYear, title: enteredEvent.title, desc: enteredEvent.desc },
      });
    }
    if (newHealth <= 0) {
      addLifeLog('大事', '辞世', `${playerName} 离开了人世，享年 ${ageNextMonth} 岁。`, logWhen, { key: 'died', params: { name: playerName, age: ageNextMonth } });
    }
  }

  // 9. 服刑（第 67.7 题）：剩余刑期减一；在世且刑满出狱时留下前科并解锁成就
  let prison: PrisonState | null | undefined;
  let criminalRecord: CriminalRecord | null = null;
  if (inPrison && input.prison && newHealth > 0) {
    const served = serveMonth(input.prison);
    prison = served.prison;
    if (served.released) {
      criminalRecord = recordOnRelease(input.prison.crime, nextY, nextM);
      achievements.push('jail_survivor');
      notes.push(i18n.t('game:monthNotes.prisonReleased'));
      addLifeLog(
        '大事',
        '刑满出狱',
        `因${input.prison.crime}服刑 ${input.prison.sentence} 个月期满出狱，留下前科（${CRIMINAL_RECORD_YEARS} 年）。`,
        logWhen,
        { key: 'prisonCompleted', params: { crime: input.prison.crime, sentence: input.prison.sentence, years: CRIMINAL_RECORD_YEARS } },
      );
    } else {
      notes.push(i18n.t('game:monthNotes.prisonLeft', { months: served.prison!.monthsLeft }));
    }
  }

  return {
    ageNextMonth,
    notes,
    netChange,
    familyCash,
    repDelta,
    health: newHealth,
    disease: nextDisease,
    newAntibody,
    family: fam,
    guardianship: nextGuardianship,
    pendingCoup,
    properties,
    coachman: vehicle.coachman === input.coachman ? undefined : vehicle.coachman,
    prison,
    criminalRecord,
    childJobEnded,
    salary,
    bankAccounts: interest.accounts,
    market,
    simEvent,
    simQuiet,
    historicalRecord,
    militaryService,
    sovietReform,
    auction,
    enteredEvent,
    died: isRegistered && newHealth <= 0,
    logs,
    achievements,
    horseStable: nextHorseStable,
  };
};
