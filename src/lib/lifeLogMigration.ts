import i18n from '../i18n';
import { BANK_LIST, RATE_EVENTS } from './bank';
import { migrateVerdict, type CaseVerdict } from './court';
import { DISEASES } from './disease';
import { HEIRLOOMS } from './heirlooms';
import { HOSPITALS, PHARMACY_ITEMS, findTreatmentByTitle } from './hospital';
import { CHILD_JOBS, SOCIAL_CLASSES } from './lineage';
import { SIM_EVENTS } from './simEvents';
import { INITIAL_STOCKS } from './stockMarket';
import { TRAITS } from './traits';
import { LICENSES, VEHICLES } from './vehicles';
import { HISTORICAL_VISAS, TRAVEL_OUTCOME_STATS } from './visa';
import { RELIEFS } from './welfare';
import type { LifeLogEntry, LifeLogI18n } from './lifeLog';

const COURT_LOG_KEYS = new Set(['courtWon', 'courtLost', 'courtWonLawyer', 'courtLostLawyer']);

const findJobIdByChineseTitle = (title: string): string | undefined => {
  const jobs = i18n.getResource('zh-CN', 'job', 'jobs') as Record<string, { title?: string }> | undefined;
  if (!jobs) {
    return undefined;
  }
  for (const [id, item] of Object.entries(jobs)) {
    if (item?.title === title) {
      return id;
    }
  }
  return undefined;
};

const findPropertyIdByChineseTitle = (title: string): string | undefined => {
  const props = i18n.getResource('zh-CN', 'housing', 'properties') as Record<string, { title?: string }> | undefined;
  if (!props) {
    return undefined;
  }
  for (const [id, item] of Object.entries(props)) {
    if (item?.title === title) {
      return id;
    }
  }
  return undefined;
};

const findImmigrationCountryCode = (country: string): string | undefined => {
  const countries = i18n.getResource('zh-CN', 'immigration', 'countries') as Record<string, string> | undefined;
  if (!countries) {
    return undefined;
  }
  for (const [code, name] of Object.entries(countries)) {
    if (name === country) {
      return code;
    }
  }
  return undefined;
};

const findImmigrationProgramId = (cardName: string): string | undefined => {
  const programs = i18n.getResource('zh-CN', 'immigration', 'programs') as Record<string, { cardName?: string }> | undefined;
  if (!programs) {
    return undefined;
  }
  for (const [id, item] of Object.entries(programs)) {
    if (item?.cardName === cardName) {
      return id;
    }
  }
  return undefined;
};

const findDiseaseId = (name: string): string | undefined => DISEASES.find((d) => d.name === name)?.id;

const findClassId = (label: string): string | undefined => SOCIAL_CLASSES.find((c) => c.label === label)?.id;

const findBankId = (shortName: string): string | undefined =>
  BANK_LIST.find((b) => b.shortName === shortName || b.name === shortName)?.id;

const findHeirloomId = (name: string): string | undefined => HEIRLOOMS.find((h) => h.name === name)?.id;

const findStockId = (name: string): string | undefined => INITIAL_STOCKS.find((s) => s.name === name)?.id;

const findVisaStoryIndex = (countryCode: string, story: string): { storyCode: string; storyIdx: number } | undefined => {
  const storyCode = countryCode in TRAVEL_OUTCOME_STATS ? countryCode : 'QNG';
  const items = i18n.getResource('zh-CN', 'visa', `stories.${storyCode}.items`) as string[] | undefined;
  if (!Array.isArray(items)) {
    return undefined;
  }
  const idx = items.indexOf(story);
  return idx >= 0 ? { storyCode, storyIdx: idx } : undefined;
};

/** 从旧存档推演事件日志中还原结构化引用 */
const inferSimEventI18n = (title: string, desc: string): LifeLogI18n | undefined => {
  const def = SIM_EVENTS.find((ev) => ev.headline === title);
  if (!def) {
    return undefined;
  }
  const sepIdx = desc.indexOf('：');
  if (sepIdx <= 0) {
    return undefined;
  }
  const optLabel = desc.slice(0, sepIdx);
  const outcomeText = desc.slice(sepIdx + 1);
  const optionIndex = def.options.findIndex((opt) => opt.label === optLabel);
  if (optionIndex < 0) {
    return undefined;
  }
  if (optionIndex === 0) {
    return { simEvent: { id: def.id, optionIndex: 0, succeeded: null, jailed: false, symbol: '₽' } };
  }
  const opt = def.options[1];
  const successText = opt.success?.text ?? '';
  const failureText = opt.failure?.text ?? '';
  const jailTail = opt.failure?.jail?.text ?? '';
  if (outcomeText === successText) {
    return { simEvent: { id: def.id, optionIndex: 1, succeeded: true, jailed: false, symbol: '₽' } };
  }
  if (outcomeText === failureText) {
    return { simEvent: { id: def.id, optionIndex: 1, succeeded: false, jailed: false, symbol: '₽' } };
  }
  if (jailTail && outcomeText === `${failureText}${jailTail}`) {
    return { simEvent: { id: def.id, optionIndex: 1, succeeded: false, jailed: true, symbol: '₽' } };
  }
  return undefined;
};

/** 将旧存档中无结构化 i18n 字段的纯文本人生日志推断为结构化键与参数；无法识别时返回 undefined */
export const inferLegacyLifeLogI18n = (entry: Pick<LifeLogEntry, 'title' | 'desc'>): LifeLogI18n | undefined => {
  const { title, desc } = entry;

  const simMatch = inferSimEventI18n(title, desc);
  if (simMatch) {
    return simMatch;
  }

  // 出生登记
  if (title === '出生登记') {
    const m = desc.match(/^出生于(.+?)之家（(.+?)家族），性别(男|女)，特质：(.+?)。$/);
    if (m) {
      const classId = findClassId(m[1]);
      const traitIds = m[4]
        .split('、')
        .map((name) => TRAITS.find((tr) => tr.name === name)?.id)
        .filter((id): id is string => Boolean(id));
      return {
        key: 'birthRegistered',
        params: {
          classLabel: m[1],
          ...(classId ? { classId } : {}),
          surname: m[2],
          gender: m[3],
          traits: m[4],
          ...(traitIds.length > 0 ? { traitIds: traitIds.join(',') } : {}),
        },
      };
    }
  }

  // 整十岁生日、健康告急、时局、辞世、改名、变更法定性别、慈善捐款
  const decadeMatch = title.match(/^(\d+) 岁$/);
  if (decadeMatch && desc === `迎来 ${decadeMatch[1]} 岁生日。`) {
    return { key: 'decadeBirthday', params: { age: Number(decadeMatch[1]) } };
  }
  if (title === '健康告急') {
    const m = desc.match(/^健康跌至 (\d+)，需要尽快休养或就医。$/);
    if (m) {
      return { key: 'healthCritical', params: { health: Number(m[1]) } };
    }
  }
  const crisisMatch = title.match(/^时局：(.+)$/);
  if (crisisMatch) {
    const ev = RATE_EVENTS.find((e) => e.title === crisisMatch[1]);
    if (ev) {
      return {
        key: 'crisisEntered',
        params: { rateEventYear: ev.fromYear, title: ev.title, desc: ev.desc },
      };
    }
  }
  if (title === '辞世') {
    const m = desc.match(/^(.+) 离开了人世，享年 (\d+) 岁。$/);
    if (m) {
      return { key: 'died', params: { name: m[1], age: Number(m[2]) } };
    }
  }
  if (title === '改名') {
    const m = desc.match(/^改名为「(.+)」。$/);
    if (m) {
      return { key: 'renamed', params: { name: m[1] } };
    }
  }
  if (title === '变更法定性别') {
    const m = desc.match(/^法定性别由「(男|女)」更正为「(男|女)」。$/);
    if (m) {
      return { key: 'genderChanged', params: { fromGender: m[1], toGender: m[2] } };
    }
  }
  if (title === '慷慨解囊') {
    const m = desc.match(/^向慈善会捐款 ([\d,]+) ([^\s。]+)。$/);
    if (m) {
      return { key: 'charityDonated', params: { amount: m[1], symbol: m[2] } };
    }
  }

  // 银行开户与贷款
  const bankOpenMatch = title.match(/^在(.+)开户$/);
  if (bankOpenMatch) {
    const dm = desc.match(/^卡号 (.+)。$/);
    const bankId = findBankId(bankOpenMatch[1]);
    if (dm && bankId) {
      return { key: 'bankOpen', params: { bank: bankOpenMatch[1], bankId, card: dm[1] } };
    }
  }
  const bankLoanMatch = title.match(/^向(.+)贷款$/);
  if (bankLoanMatch) {
    const dm = desc.match(/^借入 ([\d,]+) ([^\s。]+)。$/);
    const bankId = findBankId(bankLoanMatch[1]);
    if (dm && bankId) {
      return { key: 'bankLoan', params: { bank: bankLoanMatch[1], bankId, amount: dm[1], symbol: dm[2] } };
    }
  }

  // 房产相关
  const propBoughtMatch = title.match(/^购入房产「(.+)」$/);
  if (propBoughtMatch) {
    const dm = desc.match(/^位于(.+)，花费 ([\d,]+) ([^\s。]+)。$/);
    if (dm) {
      const propertyId = findPropertyIdByChineseTitle(propBoughtMatch[1]);
      return {
        key: 'propertyBought',
        params: {
          ...(propertyId ? { propertyId } : {}),
          title: propBoughtMatch[1],
          district: dm[1],
          price: dm[2],
          symbol: dm[3],
        },
      };
    }
  }
  const propSoldMatch = title.match(/^出售房产「(.+)」$/);
  if (propSoldMatch) {
    const propertyId = findPropertyIdByChineseTitle(propSoldMatch[1]);
    const arrearsM = desc.match(/^扣除交易税费并结清欠费 ([\d,]+) ([^\s]+)后到账 ([\d,]+) ([^\s。]+)。$/);
    if (arrearsM) {
      return {
        key: 'propertySoldWithArrears',
        params: {
          ...(propertyId ? { propertyId } : {}),
          title: propSoldMatch[1],
          arrears: arrearsM[1],
          refund: arrearsM[3],
          symbol: arrearsM[4],
        },
      };
    }
    const plainM = desc.match(/^扣除交易税费后到账 ([\d,]+) ([^\s。]+)。$/);
    if (plainM) {
      return {
        key: 'propertySold',
        params: {
          ...(propertyId ? { propertyId } : {}),
          title: propSoldMatch[1],
          refund: plainM[1],
          symbol: plainM[2],
        },
      };
    }
  }
  const propArrearsMatch = title.match(/^结清「(.+)」的欠费$/);
  if (propArrearsMatch) {
    const dm = desc.match(/^补交居家开销 ([\d,]+) ([^\s。]+)。$/);
    if (dm) {
      const propertyId = findPropertyIdByChineseTitle(propArrearsMatch[1]);
      return {
        key: 'propertyArrearsPaid',
        params: { ...(propertyId ? { propertyId } : {}), title: propArrearsMatch[1], arrears: dm[1], symbol: dm[2] },
      };
    }
  }
  const propRentedMatch = title.match(/^租住「(.+)」$/);
  if (propRentedMatch) {
    const dm = desc.match(/^位于(.+)，月租 ([\d,]+) ([^\s。]+)。$/);
    if (dm) {
      const propertyId = findPropertyIdByChineseTitle(propRentedMatch[1]);
      return {
        key: 'propertyRented',
        params: {
          ...(propertyId ? { propertyId } : {}),
          title: propRentedMatch[1],
          district: dm[1],
          rent: dm[2],
          symbol: dm[3],
        },
      };
    }
  }
  const propRepossessedMatch = title.match(/^房产「(.+)」被收回$/);
  if (propRepossessedMatch) {
    const dm = desc.match(/^拖欠居家开销超过 (\d+) 个月（共 ([\d,]+) ([^\s）]+)），房产被收回抵债。$/);
    if (dm) {
      const propertyId = findPropertyIdByChineseTitle(propRepossessedMatch[1]);
      return {
        key: 'propertyRepossessed',
        params: {
          ...(propertyId ? { propertyId } : {}),
          title: propRepossessedMatch[1],
          months: Number(dm[1]),
          arrears: dm[2],
          symbol: dm[3],
        },
      };
    }
  }

  // 职业与童工
  const hiredMatch = title.match(/^入职「(.+)」$/);
  if (hiredMatch) {
    const dm = desc.match(/^进入(.+)任职，日薪 ([\d,]+) ([^\s。]+)。$/);
    if (dm) {
      const jobId = findJobIdByChineseTitle(hiredMatch[1]);
      return {
        key: 'jobHired',
        params: {
          ...(jobId ? { jobId } : {}),
          job: hiredMatch[1],
          department: dm[1],
          salary: dm[2],
          symbol: dm[3],
        },
      };
    }
  }
  const resignedMatch = title.match(/^辞去「(.+)」$/);
  if (resignedMatch) {
    const dm = desc.match(/^离开(.+)，暂时待业。$/);
    if (dm) {
      const jobId = findJobIdByChineseTitle(resignedMatch[1]);
      return {
        key: 'jobResigned',
        params: { ...(jobId ? { jobId } : {}), job: resignedMatch[1], department: dm[1] },
      };
    }
  }
  const childStartMatch = title.match(/^开始做童工：(.+)$/);
  if (childStartMatch) {
    const cj = CHILD_JOBS.find((j) => j.title === childStartMatch[1]);
    if (cj) {
      return { key: 'childJobStarted', params: { childJobId: cj.id, job: cj.title, desc: cj.desc } };
    }
  }
  if (title === '结束童工生涯') {
    const dm = desc.match(/^不再做「(.+)」，可以正式求职了。$/);
    if (dm) {
      const cj = CHILD_JOBS.find((j) => j.title === dm[1]);
      return { key: 'childJobEnded', params: { ...(cj ? { childJobId: cj.id } : {}), job: dm[1] } };
    }
  }

  // 股市相关
  const stockProfitMatch = title.match(/^股票大赚：(.+)$/);
  if (stockProfitMatch) {
    const dm = desc.match(/^卖出 ([\d,]+) 股，盈利 ([\d,]+) ([^\s。]+)。$/);
    if (dm) {
      const stockId = findStockId(stockProfitMatch[1]);
      return {
        key: 'stockBigProfit',
        params: {
          ...(stockId ? { stockId } : {}),
          stock: stockProfitMatch[1],
          shares: dm[1],
          amount: dm[2],
          symbol: dm[3],
        },
      };
    }
  }
  const stockLossMatch = title.match(/^股票重亏：(.+)$/);
  if (stockLossMatch) {
    const dm = desc.match(/^卖出 ([\d,]+) 股，亏损 ([\d,]+) ([^\s。]+)。$/);
    if (dm) {
      const stockId = findStockId(stockLossMatch[1]);
      return {
        key: 'stockBigLoss',
        params: {
          ...(stockId ? { stockId } : {}),
          stock: stockLossMatch[1],
          shares: dm[1],
          amount: dm[2],
          symbol: dm[3],
        },
      };
    }
  }
  if (title === '开立证券账户') {
    const dm = desc.match(/^开户资格：(.+)。$/);
    if (dm) {
      return { key: 'stockOpened', params: { background: dm[1] } };
    }
  }
  if (title === '一键卖出全部股票') {
    const pm = desc.match(/^收回 ([\d,]+) ([^\s]+)，赚了 ([\d,]+) ([^\s。]+)。$/);
    if (pm) {
      return { key: 'stockQuickSellProfit', params: { revenue: pm[1], amount: pm[3], symbol: pm[4] } };
    }
    const lm = desc.match(/^收回 ([\d,]+) ([^\s]+)，亏了 ([\d,]+) ([^\s。]+)。$/);
    if (lm) {
      return { key: 'stockQuickSellLoss', params: { revenue: lm[1], amount: lm[3], symbol: lm[4] } };
    }
  }

  // 护照、签证、出访、移民
  if (title === '申领护照') {
    const dm = desc.match(/^护照编号 (.+)。$/);
    if (dm) {
      return { key: 'passportIssued', params: { passportNo: dm[1] } };
    }
  }
  const visaMatch = title.match(/^获得(.+)签证$/);
  if (visaMatch) {
    const dm = desc.match(/^(.+)，有效期至 (.+)。$/);
    if (dm) {
      const matchedVisa = HISTORICAL_VISAS.find((v) => v.country === visaMatch[1] && v.visaType === dm[1]);
      return {
        key: 'visaGranted',
        params: {
          ...(matchedVisa ? { visaCountryCode: matchedVisa.countryCode, visaId: matchedVisa.id } : {}),
          country: visaMatch[1],
          visaType: dm[1],
          expire: dm[2],
        },
      };
    }
  }
  const travelMatch = title.match(/^出访(.+)$/);
  if (travelMatch) {
    const matchedCountry = HISTORICAL_VISAS.find((v) => v.country === travelMatch[1]);
    if (matchedCountry) {
      const storyRef = findVisaStoryIndex(matchedCountry.countryCode, desc);
      return {
        key: 'travelAbroad',
        params: {
          visaCountryCode: matchedCountry.countryCode,
          ...(storyRef ? { storyCode: storyRef.storyCode, storyIdx: storyRef.storyIdx } : {}),
          country: travelMatch[1],
          story: desc,
        },
      };
    }
  }
  const residencyMatch = title.match(/^获得(.+)永久居留$/);
  if (residencyMatch) {
    const dm = desc.match(/^(.+)，卡号 (.+)。$/);
    if (dm) {
      const immCountryCode = findImmigrationCountryCode(residencyMatch[1]);
      const programId = findImmigrationProgramId(dm[1]);
      return {
        key: 'residencyGranted',
        params: {
          ...(immCountryCode ? { immCountryCode } : {}),
          ...(programId ? { programId } : {}),
          country: residencyMatch[1],
          cardName: dm[1],
          cardNo: dm[2],
        },
      };
    }
  }
  const natMatch = title.match(/^入籍(.+)$/);
  if (natMatch && desc === `完成宣誓，正式加入${natMatch[1]}国籍。`) {
    const immCountryCode = findImmigrationCountryCode(natMatch[1]);
    return {
      key: 'naturalized',
      params: { ...(immCountryCode ? { immCountryCode } : {}), country: natMatch[1] },
    };
  }

  // 医院、疾病、疫苗、保养
  if (title === '转危为安') {
    const dm = desc.match(/^在(.+)接受「(.+)」，健康 (\d+) → (\d+)。$/);
    if (dm) {
      const hosp = HOSPITALS.find((h) => h.name === dm[1]);
      const rawTreatment = dm[2];
      let pharmacyId: string | undefined;
      let treatmentId: string | undefined;
      if (rawTreatment.startsWith('处方药品: ')) {
        const pName = rawTreatment.slice('处方药品: '.length);
        pharmacyId = PHARMACY_ITEMS.find((p) => p.title === pName)?.id;
      } else {
        treatmentId = findTreatmentByTitle(rawTreatment)?.treatmentId;
      }
      return {
        key: 'hospitalRecovery',
        params: {
          ...(hosp ? { hospitalId: hosp.id } : {}),
          hospital: dm[1],
          treatment: rawTreatment,
          ...(treatmentId ? { treatmentId } : {}),
          ...(pharmacyId ? { pharmacyId } : {}),
          from: Number(dm[3]),
          to: Number(dm[4]),
        },
      };
    }
  }
  const curedMatch = title.match(/^治愈(.+)$/);
  if (curedMatch) {
    const diseaseId = findDiseaseId(curedMatch[1]);
    if (desc === '简洁模式自动就医。') {
      return {
        key: 'diseaseCuredSimple',
        params: { ...(diseaseId ? { diseaseId } : {}), disease: curedMatch[1] },
      };
    }
    const dm = desc.match(/^在(.+)就医痊愈。$/);
    if (dm) {
      const hosp = HOSPITALS.find((h) => h.name === dm[1]);
      return {
        key: 'diseaseCured',
        params: {
          ...(diseaseId ? { diseaseId } : {}),
          disease: curedMatch[1],
          ...(hosp ? { hospitalId: hosp.id } : {}),
          hospital: dm[1],
        },
      };
    }
  }
  const contractedMatch = title.match(/^患上(.+)$/);
  if (contractedMatch) {
    const diseaseId = findDiseaseId(contractedMatch[1]);
    if (desc === '这种病不会自愈，须尽快就医。') {
      return {
        key: 'diseaseContractedNoHeal',
        params: { ...(diseaseId ? { diseaseId } : {}), disease: contractedMatch[1] },
      };
    }
    const dm = desc.match(/^约 (\d+) 个月可自愈。$/);
    if (dm) {
      return {
        key: 'diseaseContractedSelfHeal',
        params: { ...(diseaseId ? { diseaseId } : {}), disease: contractedMatch[1], months: Number(dm[1]) },
      };
    }
  }
  const recoveredMatch = title.match(/^(.+)痊愈$/);
  if (recoveredMatch && desc === '熬过病痛，身体逐渐康复。') {
    const diseaseId = findDiseaseId(recoveredMatch[1]);
    if (diseaseId) {
      return { key: 'diseaseRecovered', params: { diseaseId, disease: recoveredMatch[1] } };
    }
  }
  const immunityMatch = title.match(/^获得(.+)抗体$/);
  if (immunityMatch && desc === '痊愈后身体产生了抗体，不会再患这种病。') {
    const diseaseId = findDiseaseId(immunityMatch[1]);
    if (diseaseId) {
      return { key: 'immunityGained', params: { diseaseId, disease: immunityMatch[1] } };
    }
  }
  const vaccineKidsMatch = title.match(/^孩子们接种(.+)疫苗$/);
  if (vaccineKidsMatch) {
    const dm = desc.match(/^为 (\d+) 个孩子接种，花费 ([\d,]+) ([^\s。]+)。$/);
    const diseaseId = findDiseaseId(vaccineKidsMatch[1]);
    if (dm && diseaseId) {
      return {
        key: 'vaccineKids',
        params: { diseaseId, disease: vaccineKidsMatch[1], count: Number(dm[1]), total: dm[2], symbol: dm[3] },
      };
    }
  }
  const vaccineMatch = title.match(/^接种(.+)疫苗$/);
  if (vaccineMatch) {
    const diseaseId = findDiseaseId(vaccineMatch[1]);
    if (diseaseId) {
      if (desc === '接种成功，获得了抗体。') {
        return { key: 'vaccineSuccess', params: { diseaseId, disease: vaccineMatch[1] } };
      }
      if (desc === '简洁模式自动接种，获得了抗体。') {
        return { key: 'vaccineSuccessSimple', params: { diseaseId, disease: vaccineMatch[1] } };
      }
      if (desc === '这次接种没有产生抗体。') {
        return { key: 'vaccineFailed', params: { diseaseId, disease: vaccineMatch[1] } };
      }
    }
  }
  if (title === '保养调理') {
    const dm = desc.match(/^为(.+)做了一次保养，这次没有明显效果。$/);
    if (dm) {
      return { key: 'maintenanceNoEffect', params: { who: dm[1] === '你' ? '__self__' : dm[1] } };
    }
  }
  const maintMatch = title.match(/^保养获得「(.+)」$/);
  if (maintMatch) {
    const dm = desc.match(/^(.+)通过保养获得了「(.+)」，生育年龄上限延长。$/);
    const traitId = TRAITS.find((tr) => tr.name === maintMatch[1])?.id;
    if (dm) {
      return {
        key: 'maintenanceGained',
        params: {
          who: dm[1] === '你' ? '__self__' : dm[1],
          trait: maintMatch[1],
          ...(traitId ? { traitId } : {}),
        },
      };
    }
  }

  // 传家宝与拍卖会
  const auctionMatch = title.match(/^拍得传家宝：(.+)$/);
  if (auctionMatch) {
    const heirloomId = findHeirloomId(auctionMatch[1]);
    const buyoutM = desc.match(/^在北城拍卖会以 ([\d,]+) ([^\s]+) 一口价买下。$/);
    if (buyoutM) {
      return {
        key: 'auctionBuyout',
        params: {
          ...(heirloomId ? { heirloomId } : {}),
          name: auctionMatch[1],
          paid: buyoutM[1],
          symbol: buyoutM[2],
        },
      };
    }
    const wonM = desc.match(/^在北城拍卖会以 ([\d,]+) ([^\s]+) 落槌拍得。$/);
    if (wonM) {
      return {
        key: 'auctionWon',
        params: {
          ...(heirloomId ? { heirloomId } : {}),
          name: auctionMatch[1],
          paid: wonM[1],
          symbol: wonM[2],
        },
      };
    }
  }
  const heirloomGainMatch = title.match(/^获得传家宝：(.+)$/);
  if (heirloomGainMatch) {
    const heirloomId = findHeirloomId(heirloomGainMatch[1]);
    if (heirloomId) {
      return {
        key: 'heirloomGained',
        params: { heirloomId, name: heirloomGainMatch[1], desc },
      };
    }
  }

  // 监狱与法院
  const jailedMatch = title.match(/^因(.+)入狱$/);
  if (jailedMatch) {
    const dm = desc.match(/^被判入狱 (\d+) 个月，丢掉了工作，声望 (-?\d+)。可以到法院上诉。$/);
    if (dm) {
      return {
        key: 'jailed',
        params: { crime: jailedMatch[1], months: Number(dm[1]), rep: Number(dm[2]) },
      };
    }
  }
  if (title === '打点出狱') {
    const dm = desc.match(/^花 (.+) 打点狱卒，提前出狱，留下前科（(\d+) 年）。$/);
    if (dm) {
      return { key: 'prisonReleasedEarly', params: { cost: dm[1], years: Number(dm[2]) } };
    }
  }
  if (title === '打点狱卒') {
    const dm = desc.match(/^花 (.+) 减刑 (\d+) 个月。$/);
    if (dm) {
      return { key: 'prisonReduced', params: { cost: dm[1], months: Number(dm[2]) } };
    }
  }
  if (title === '刑满出狱') {
    const dm = desc.match(/^因(.+)服刑 (\d+) 个月期满出狱，留下前科（(\d+) 年）。$/);
    if (dm) {
      return {
        key: 'prisonCompleted',
        params: { crime: dm[1], sentence: Number(dm[2]), years: Number(dm[3]) },
      };
    }
  }
  const courtTitleMatch = title.match(/^(.+)(胜诉|败诉)$/);
  if (courtTitleMatch) {
    const dm = desc.match(/^(.+)（花费 ([^，）]+)(，请了律政士)?）。$/);
    if (dm) {
      const won = courtTitleMatch[2] === '胜诉';
      const withLawyer = Boolean(dm[3]);
      const baseTitle = courtTitleMatch[1];
      const verdictText = dm[1];
      const migrated = migrateVerdict({
        id: '',
        title: baseTitle,
        won,
        text: verdictText,
        year: 0,
        month: 0,
      });
      if (migrated.verdictKey && migrated.kind) {
        return {
          key: won ? (withLawyer ? 'courtWonLawyer' : 'courtWon') : withLawyer ? 'courtLostLawyer' : 'courtLost',
          params: {
            title: baseTitle,
            text: verdictText,
            cost: dm[2],
            courtCaseKind: migrated.kind,
            courtRawTitle: migrated.rawTitle ?? baseTitle,
            ...(migrated.defendant ? { courtDefendant: migrated.defendant } : {}),
            ...(migrated.crime ? { courtCrime: migrated.crime } : {}),
            ...(migrated.claim !== undefined ? { courtClaim: migrated.claim } : {}),
            verdictKey: migrated.verdictKey,
            ...(migrated.extraMonths !== undefined ? { extraMonths: migrated.extraMonths } : {}),
            ...(migrated.symbol ? { symbol: migrated.symbol } : {}),
          },
        };
      }
    }
  }

  // 婚姻、家庭、阶层与传承
  const marryMatch = title.match(/^与 (.+) 结婚$/);
  if (marryMatch) {
    const dm = desc.match(/^(男|女) · (\d+) 岁 · (.+)，在帝国民政署登记结婚。$/);
    if (dm) {
      return {
        key: 'marry',
        params: { name: marryMatch[1], gender: dm[1], age: Number(dm[2]), occupation: dm[3] },
      };
    }
  }
  const divorceMatch = title.match(/^与 (.+) 离婚$/);
  if (divorceMatch && desc === '在帝国民政署办理了离婚手续。') {
    return { key: 'divorce', params: { name: divorceMatch[1] } };
  }
  if (title === '喜得双胞胎' || title === '喜得千金' || title === '喜得麟儿') {
    const dm = desc.match(/^(.+) 降生。$/);
    if (dm) {
      const key = title === '喜得双胞胎' ? 'twinsBorn' : title === '喜得千金' ? 'daughterBorn' : 'sonBorn';
      return { key, params: { names: dm[1] } };
    }
  }
  const promoMatch = title.match(/^家族跻身(.+)$/);
  if (promoMatch) {
    const classId = findClassId(promoMatch[1]);
    if (classId) {
      const promoFromMap: Record<string, string> = {
        commoner: 'beggar',
        modest: 'commoner',
        middle: 'modest',
        merchant: 'middle',
        noble: 'merchant',
      };
      const promotionFrom = promoFromMap[classId];
      return {
        key: 'classPromoted',
        params: {
          classId,
          classLabel: promoMatch[1],
          ...(promotionFrom ? { promotionFrom } : {}),
          reason: desc,
        },
      };
    }
  }
  const demoteMatch = title.match(/^家道中落，跌回(.+)$/);
  if (demoteMatch && desc === '家族资产长期缩水。') {
    const classId = findClassId(demoteMatch[1]);
    if (classId) {
      return { key: 'classDemoted', params: { classId, classLabel: demoteMatch[1] } };
    }
  }
  if (title === '监护托管') {
    const dm = desc.match(/^(.+)代为管理一半家产 ([\d,]+) ([^\s，]+)，成年后返还。$/);
    if (dm) {
      return { key: 'guardianshipStart', params: { guardian: dm[1], held: dm[2], symbol: dm[3] } };
    }
  }
  if (title === '领回托管资产') {
    const dm = desc.match(/^成年了！(.+)返还托管资产 ([\d,]+) ([^\s。]+)。?$/);
    if (dm) {
      return { key: 'guardianshipReturned', params: { guardian: dm[1], held: dm[2], symbol: dm[3] } };
    }
  }
  if (title === '赡养义务结束') {
    const dm = desc.match(/^对(.+)的赡养义务已结束。?$/);
    if (dm) {
      return { key: 'guardianshipEnded', params: { guardian: dm[1] } };
    }
  }
  if (title === '继承家业') {
    const coupM = desc.match(/^联合族人逼宫，迫使 (.+) 退位，接过了家业。$/);
    if (coupM) {
      return { key: 'inheritCoup', params: { player: coupM[1], relation: '' } };
    }
    const retireM = desc.match(/^(.+) 退居幕后，作为(.+)接过了家业。$/);
    if (retireM) {
      return { key: 'inheritRetire', params: { player: retireM[1], relation: retireM[2] } };
    }
    const deathM = desc.match(/^(.+) 辞世后，作为(.+)继承了家业。$/);
    if (deathM) {
      return { key: 'inheritDeath', params: { player: deathM[1], relation: deathM[2] } };
    }
  }

  // 福利、执照与车马
  const welfareMatch = title.match(/^领取(.+)$/);
  if (welfareMatch) {
    const rel = RELIEFS.find((r) => r.name === welfareMatch[1]);
    if (rel) {
      const cashM = desc.match(/\+([\d,]+) ([^\s）]+)/);
      const healthM = desc.match(/健康 \+(\d+)/);
      if (healthM) {
        return { key: 'welfareHealth', params: { reliefId: rel.id, name: rel.name, amount: Number(healthM[1]) } };
      }
      if (cashM) {
        return {
          key: 'welfareCash',
          params: { reliefId: rel.id, name: rel.name, amount: cashM[1], symbol: cashM[2] },
        };
      }
    }
  }
  const licenseMatch = title.match(/^考取(.+)$/);
  if (licenseMatch) {
    const lic = LICENSES.find((l) => l.name === licenseMatch[1]);
    const dm = desc.match(/^交考试费 (.+)，取得.+。$/);
    if (lic && dm) {
      return { key: 'licensePassed', params: { licenseId: lic.id, name: lic.name, fee: dm[1] } };
    }
  }
  const vehBuyMatch = title.match(/^购入(.+)$/);
  if (vehBuyMatch) {
    const veh = VEHICLES.find((v) => v.name === vehBuyMatch[1]);
    if (veh) {
      const repM = desc.match(/^花费 (.+)，声望 \+(\d+)。$/);
      if (repM) {
        return {
          key: 'vehicleBoughtRep',
          params: { vehicleId: veh.id, name: veh.name, price: repM[1], rep: Number(repM[2]) },
        };
      }
      const plainM = desc.match(/^花费 (.+)。$/);
      if (plainM) {
        return { key: 'vehicleBought', params: { vehicleId: veh.id, name: veh.name, price: plainM[1] } };
      }
    }
  }
  const vehSellMatch = title.match(/^出售(.+)$/);
  if (vehSellMatch) {
    const veh = VEHICLES.find((v) => v.name === vehSellMatch[1]);
    const dm = desc.match(/^转卖到账 (.+)。$/);
    if (veh && dm) {
      return { key: 'vehicleSold', params: { vehicleId: veh.id, name: veh.name, refund: dm[1] } };
    }
  }

  return undefined;
};

/** 补全法院日志中缺失的结构化判决字段（兼容此前已写入带 key 但未存 verdictKey 的记录） */
export const enrichCourtLifeLogParams = (
  key: string,
  params: Record<string, string | number>,
): { params: Record<string, string | number>; verdict?: CaseVerdict } => {
  if (!COURT_LOG_KEYS.has(key)) {
    return { params };
  }
  const won = key === 'courtWon' || key === 'courtWonLawyer';
  if (typeof params.courtCaseKind === 'string' && typeof params.verdictKey === 'string') {
    const verdict: CaseVerdict = {
      id: '',
      title: String(params.title ?? ''),
      won,
      text: String(params.text ?? ''),
      year: 0,
      month: 0,
      kind: params.courtCaseKind as CaseVerdict['kind'],
      rawTitle: typeof params.courtRawTitle === 'string' ? params.courtRawTitle : String(params.title ?? ''),
      defendant: typeof params.courtDefendant === 'string' ? params.courtDefendant : undefined,
      crime: typeof params.courtCrime === 'string' ? params.courtCrime : undefined,
      claim: typeof params.courtClaim === 'number' ? params.courtClaim : undefined,
      verdictKey: params.verdictKey as CaseVerdict['verdictKey'],
      extraMonths: typeof params.extraMonths === 'number' ? params.extraMonths : undefined,
      symbol: typeof params.symbol === 'string' ? params.symbol : undefined,
    };
    return { params, verdict };
  }

  const migrated = migrateVerdict({
    id: '',
    title: String(params.title ?? ''),
    won,
    text: String(params.text ?? ''),
    year: 0,
    month: 0,
  });
  if (!migrated.verdictKey || !migrated.kind) {
    return { params };
  }
  return { params, verdict: migrated };
};

/** 批量迁移旧存档无 i18n 字段的人生日志，返回迁移后的列表与是否发生变更 */
export const migrateLifeLogEntries = (
  entries: LifeLogEntry[],
): { entries: LifeLogEntry[]; changed: boolean } => {
  let changed = false;
  const next = entries.map((entry) => {
    if (entry.i18n) {
      return entry;
    }
    const inferred = inferLegacyLifeLogI18n(entry);
    if (!inferred) {
      return entry;
    }
    changed = true;
    return { ...entry, i18n: inferred };
  });
  return { entries: changed ? next : entries, changed };
};
