// 人生日志（undefined.md 第 14–17 题）
// - 只记录人生里程碑；分类：成长、事业、财富、出行、健康、大事
// - 不设上限；重置人生时随 amigo_* 存档一起清空
// - 各功能模块直接调用 addLifeLog，日期与年龄从存档读取，无需额外传参

import type { TFunction } from 'i18next';
import i18n from '../i18n';
import { diseaseLabel } from './disease';
import { BANK_LIST, RATE_EVENTS, bankText, rateEventText } from './bank';
import { CHILD_JOBS, ClassId, childJobText, classLabel, promotionReason } from './lineage';
import { curioText, heirloomText } from './heirlooms';
import { traitText } from './traits';
import { crimeLabel } from './prison';
import { RELIEFS, reliefText } from './welfare';
import { LICENSES, VEHICLES, licenseName, vehicleText } from './vehicles';
import { LEISURES, leisureText } from './leisure';
import { stockNameByIdOrRaw } from './stockMarket';
import { relationLabel } from './kinship';
import { guardianNameLabel, kinOccupationLabel } from './familyDisplay';
import { verdictDisplay } from './court';
import {
  historicalEventById,
  historicalEventText,
  historicalNewsText,
  historicalOptionLabelById,
  historicalResultText,
} from './historicalEvents';
import { enrichCourtLifeLogParams, inferLegacyLifeLogI18n, migrateLifeLogEntries } from './lifeLogMigration';

export { inferLegacyLifeLogI18n, migrateLifeLogEntries } from './lifeLogMigration';

const JOB_DEPT_KEY: Record<string, string> = {
  j1: 'foreign_affairs', j2: 'police', j3: 'customs', j4: 'stock_exchange', j5: 'far_east_railway',
  j6: 'amur_mine', j7: 'northern_forestry', j8: 'bujin_hospital', j9: 'songhua_hydro', j10: 'royal_academy',
  j11: 'imperial_daily', j12: 'first_textile', j13: 'strait_shipping', j14: 'bar_association', j15: 'anti_smuggling',
  j16: 'municipal_archives', j17: 'baishan_academy', j18: 'underground_arena', j19: 'far_east_coal', j20: 'royal_refinery',
  j21: 'north_carriage', j22: 'royal_stud', j23: 'royal_stud',
};

export type LogCategory = '成长' | '事业' | '财富' | '出行' | '健康' | '大事';
export const LOG_CATEGORIES: LogCategory[] = ['成长', '事业', '财富', '出行', '健康', '大事'];

export const LIFE_LOG_KEY = 'amigo_life_log';
/** 日志更新时派发的浏览器事件，日志页据此刷新 */
export const LIFE_LOG_EVENT = 'amigo-life-log';

export interface SimEventLogRef {
  id: string;
  optionIndex: number;
  succeeded: boolean | null;
  jailed?: boolean;
  symbol?: string;
}

export interface HistoricalEventLogRef {
  id: string;
  optionId: string;
  outcomeVariant: string;
  extraAmount?: number;
  symbol?: string;
}

export interface LifeLogI18n {
  /** 位于 `log:entries.<key>` 下的标题与正文模板键 */
  key?: string;
  /** 推演事件的结构化引用（位于 `log:simEvents.<id>`） */
  simEvent?: SimEventLogRef;
  /** 历史大事件的结构化引用（位于 `movement:events.<id>`） */
  historicalEvent?: HistoricalEventLogRef;
  /** 传入 i18next 的插值参数 */
  params?: Record<string, string | number>;
}

export interface LifeLogEntry {
  id: string;
  year: number;
  month: number;
  age: number;
  category: LogCategory;
  title: string;
  desc: string;
  /** 新日志携带的结构化翻译信息；旧存档缺失此字段时回退显示 title / desc */
  i18n?: LifeLogI18n;
}

export const readLifeLog = (): LifeLogEntry[] => {
  try {
    const saved = JSON.parse(localStorage.getItem(LIFE_LOG_KEY) || '[]');
    if (!Array.isArray(saved)) {
      return [];
    }
    const migrated = migrateLifeLogEntries(saved as LifeLogEntry[]);
    if (migrated.changed) {
      try {
        localStorage.setItem(LIFE_LOG_KEY, JSON.stringify(migrated.entries));
      } catch (err) {
        console.warn('[日志] 写回迁移后的旧存档日志失败', err);
      }
    }
    return migrated.entries;
  } catch (err) {
    console.warn('[日志] 读取人生日志失败', err);
    return [];
  }
};

const readNumber = (key: string, fallback: number) => {
  try {
    const v = Number(localStorage.getItem(key));
    return Number.isFinite(v) && v > 0 ? v : fallback;
  } catch (err) {
    console.warn(`[日志] 读取数值存档 ${key} 失败`, err);
    return fallback;
  }
};

/** 写入一条日志（仅在已办理出生登记时记录） */
export const addLifeLog = (
  category: LogCategory,
  title: string,
  desc: string,
  when?: { year: number; month: number; age?: number },
  i18nMeta?: LifeLogI18n,
) => {
  try {
    if (localStorage.getItem('amigo_is_registered') !== 'true') {
      return;
    }
    const year = when?.year ?? readNumber('amigo_game_year', 1870);
    const month = when?.month ?? readNumber('amigo_game_month', 1);
    const age = when?.age ?? 8 + (year - readNumber('amigo_birth_registered_year', year));
    const entry: LifeLogEntry = {
      id: `${year}_${month}_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      year,
      month,
      age,
      category,
      title,
      desc,
      ...(i18nMeta ? { i18n: i18nMeta } : {}),
    };
    localStorage.setItem(LIFE_LOG_KEY, JSON.stringify([...readLifeLog(), entry]));
    window.dispatchEvent(new Event(LIFE_LOG_EVENT));
  } catch (err) {
    console.warn('[日志] 写入人生日志失败', err);
  }
};

/** 将单条日志解析为当前语言的标题与正文；缺失结构化键的旧存档尝试自动推断，无法识别时回退原文 */
export const resolveLifeLogText = (
  entry: Pick<LifeLogEntry, 'title' | 'desc' | 'i18n'>,
  t: TFunction<'log'>,
): { title: string; desc: string } => {
  const translate = t as unknown as (key: string, opts?: Record<string, unknown>) => string;
  const meta = entry.i18n ?? inferLegacyLifeLogI18n(entry);
  if (!meta) {
    return { title: entry.title, desc: entry.desc };
  }

  if (meta.historicalEvent) {
    const { id, optionId, outcomeVariant, extraAmount, symbol = '₽' } = meta.historicalEvent;
    const def = historicalEventById(id);
    if (!def) {
      return { title: entry.title, desc: entry.desc };
    }
    const eventText = historicalEventText(def);
    const optLabel = historicalOptionLabelById(def, optionId, outcomeVariant, symbol);
    const outcomeText = historicalResultText(def, optionId, outcomeVariant, '', extraAmount);
    const desc = optLabel && outcomeText ? translate('simFormat', { option: optLabel, result: outcomeText }) : entry.desc;
    return { title: eventText.headline, desc };
  }

  if (meta.simEvent) {
    const { id, optionIndex, succeeded, jailed, symbol = '₽' } = meta.simEvent;
    const base = `simEvents.${id}`;
    const headline = translate(`${base}.headline`, { defaultValue: '' });
    if (!headline) {
      return { title: entry.title, desc: entry.desc };
    }
    const optLabel = translate(`${base}.opt${optionIndex}`, { symbol, defaultValue: '' });
    const outcomeKey = optionIndex === 0 ? `${base}.r0` : succeeded ? `${base}.r1s` : `${base}.r1f`;
    let outcomeText = translate(outcomeKey, { symbol, defaultValue: '' });
    if (jailed && optionIndex === 1 && !succeeded) {
      const jailExtra = translate(`${base}.r1j`, { symbol, defaultValue: '' });
      if (jailExtra) {
        outcomeText = `${outcomeText}${jailExtra}`;
      }
    }
    const desc = optLabel && outcomeText ? translate('simFormat', { option: optLabel, result: outcomeText }) : entry.desc;
    return { title: headline, desc };
  }

  if (meta.key) {
    const params: Record<string, string | number> = { ...(meta.params ?? {}) };
    if (params.gender === '男' || params.gender === '女') {
      params.gender = translate(params.gender === '女' ? 'gender.female' : 'gender.male');
    }
    if (params.fromGender === '男' || params.fromGender === '女') {
      params.fromGender = translate(params.fromGender === '女' ? 'gender.female' : 'gender.male');
    }
    if (params.toGender === '男' || params.toGender === '女') {
      params.toGender = translate(params.toGender === '女' ? 'gender.female' : 'gender.male');
    }
    if (params.who === '__self__') {
      params.who = translate('self');
    }
    if (typeof params.diseaseId === 'string' && params.diseaseId) {
      params.disease = diseaseLabel(params.diseaseId);
    }
    if (typeof params.classId === 'string' && params.classId) {
      params.classLabel = classLabel(params.classId);
    }
    if (typeof params.promotionFrom === 'string' && params.promotionFrom) {
      params.reason = promotionReason(params.promotionFrom as ClassId, String(params.reason ?? ''));
    }
    if (typeof params.bankId === 'string' && params.bankId) {
      const bank = BANK_LIST.find((b) => b.id === params.bankId);
      if (bank) {
        params.bank = bankText(bank).shortName;
      }
    }
    if (typeof params.rateEventYear === 'number') {
      const ev = RATE_EVENTS.find((e) => e.fromYear === params.rateEventYear);
      if (ev) {
        const et = rateEventText(ev);
        params.title = et.title;
        params.event = et.title;
        params.desc = et.desc;
      }
    }
    if (typeof params.heirloomId === 'string' && params.heirloomId) {
      const ht = heirloomText(params.heirloomId);
      params.name = ht.name;
      if (!params.desc || meta.key === 'heirloomGained') {
        params.desc = ht.desc;
      }
    }
    if (typeof params.curioId === 'string' && params.curioId) {
      const ct = curioText(params.curioId);
      params.name = ct.name;
    }
    if (typeof params.traitId === 'string' && params.traitId) {
      params.trait = traitText(params.traitId).name;
    }
    if (typeof params.traitIds === 'string' && params.traitIds) {
      const sep = i18n.t('common:listSeparator');
      params.traits = params.traitIds
        .split(',')
        .filter(Boolean)
        .map((id) => traitText(id).name)
        .join(sep);
    }
    if (typeof params.childJobId === 'string' && params.childJobId) {
      const cj = CHILD_JOBS.find((j) => j.id === params.childJobId);
      if (cj) {
        const ct = childJobText(cj);
        params.job = ct.title;
        params.desc = ct.desc;
      }
    }
    if (typeof params.crime === 'string' && params.crime) {
      params.crime = crimeLabel(params.crime);
    }
    if (typeof params.reliefId === 'string' && params.reliefId) {
      const rel = RELIEFS.find((r) => r.id === params.reliefId);
      if (rel) {
        params.name = reliefText(rel).name;
      }
    }
    if (typeof params.licenseId === 'string' && params.licenseId) {
      const lic = LICENSES.find((l) => l.id === params.licenseId);
      if (lic) {
        params.name = licenseName(lic);
      }
    }
    if (typeof params.vehicleId === 'string' && params.vehicleId) {
      const veh = VEHICLES.find((v) => v.id === params.vehicleId);
      if (veh) {
        params.name = vehicleText(veh).name;
      }
    }
    if (typeof params.leisureId === 'string' && params.leisureId) {
      const lei = LEISURES.find((l) => l.id === params.leisureId);
      if (lei) {
        params.venue = leisureText(lei).name;
      }
    }
    const i18nAny = i18n.t.bind(i18n) as unknown as (key: string, opts?: Record<string, unknown>) => unknown;
    if (typeof params.hospitalId === 'string' && params.hospitalId) {
      params.hospital = String(i18nAny(`hospital:hospitals.${params.hospitalId}.name`, { defaultValue: params.hospital ?? '' }));
      if (typeof params.treatmentId === 'string' && params.treatmentId) {
        params.treatment = String(i18nAny(`hospital:hospitals.${params.hospitalId}.treatments.${params.treatmentId}.title`, { defaultValue: params.treatment ?? '' }));
      }
    }
    if (typeof params.pharmacyId === 'string' && params.pharmacyId) {
      const pTitle = String(i18nAny(`hospital:pharmacy.${params.pharmacyId}.title`, { defaultValue: '' }));
      if (pTitle) {
        params.treatment = String(i18nAny('hospital:logDefaults.prescriptionPrefix', { title: pTitle, defaultValue: params.treatment ?? '' }));
      }
    }
    if (typeof params.visaCountryCode === 'string' && params.visaCountryCode) {
      params.country = String(i18nAny(`visa:countries.${params.visaCountryCode}`, { defaultValue: params.country ?? '' }));
    }
    if (typeof params.visaId === 'string' && params.visaId) {
      params.visaType = String(i18nAny(`visa:visas.${params.visaId}.visaType`, { defaultValue: params.visaType ?? '' }));
    }
    if (typeof params.storyCode === 'string' && typeof params.storyIdx === 'number') {
      const items = i18nAny(`visa:stories.${params.storyCode}.items`, { returnObjects: true });
      if (Array.isArray(items) && typeof items[params.storyIdx] === 'string') {
        params.story = items[params.storyIdx] as string;
      }
    }
    if (typeof params.immCountryCode === 'string' && params.immCountryCode) {
      params.country = String(i18nAny(`immigration:countries.${params.immCountryCode}`, { defaultValue: params.country ?? '' }));
    }
    if (typeof params.programId === 'string' && params.programId) {
      params.cardName = String(i18nAny(`immigration:programs.${params.programId}.cardName`, { defaultValue: params.cardName ?? '' }));
    }
    if (typeof params.stockId === 'string' && params.stockId) {
      params.stock = stockNameByIdOrRaw(params.stockId);
    }
    if (typeof params.jobId === 'string' && params.jobId) {
      params.job = String(i18nAny(`job:jobs.${params.jobId}.title`, { defaultValue: params.job ?? '' }));
      const deptKey = JOB_DEPT_KEY[params.jobId];
      if (deptKey) {
        params.department = String(i18nAny(`job:departments.${deptKey}`, { defaultValue: params.department ?? '' }));
      }
    }
    if (typeof params.propertyId === 'string' && params.propertyId) {
      params.title = String(i18nAny(`housing:properties.${params.propertyId}.title`, { defaultValue: params.title ?? '' }));
      params.district = String(i18nAny(`housing:properties.${params.propertyId}.district`, { defaultValue: params.district ?? '' }));
    }
    if (meta.key === 'historicalNews' && typeof params.eventId === 'string') {
      const def = historicalEventById(params.eventId);
      if (def) {
        const reason = (params.reason as 'news' | 'underage' | 'in_prison' | 'not_conscripted' | 'already_serving' | 'regime_change') || 'news';
        return {
          title: historicalEventText(def).headline,
          desc: historicalNewsText(def, reason),
        };
      }
    }
    if (meta.key === 'historicalEmpireFall') {
      const def = historicalEventById('empire_fall_1920');
      const title = def ? historicalEventText(def).headline : entry.title;
      const parts: string[] = [def ? historicalEventText(def).summary : ''];
      if (typeof params.demotedFromClassId === 'string' && params.demotedFromClassId) {
        parts.push(
          i18n.t('movement:reform.demoted', {
            fromClass: classLabel(params.demotedFromClassId),
          }),
        );
      }
      if (Number(params.hasDepositLoss) > 0) {
        parts.push(
          i18n.t('movement:reform.depositLiquidated', {
            amount: String(params.liquidatedDeposit ?? '0'),
            symbol: String(params.symbol ?? '₽'),
          }),
        );
      }
      if (Number(params.hasLoanCleared) > 0 || (params.hasLoanCleared === undefined && params.liquidatedLoan && params.liquidatedLoan !== '0')) {
        parts.push(
          i18n.t('movement:reform.loanLiquidated', {
            amount: String(params.liquidatedLoan),
            symbol: String(params.symbol ?? '₽'),
          }),
        );
      }
      return { title, desc: parts.filter(Boolean).join(' ') };
    }
    if (typeof params.relation === 'string' && params.relation) {
      params.relation = relationLabel(params.relation);
    }
    if (typeof params.relations === 'string' && params.relations) {
      const sep = i18n.t('common:listSeparator');
      params.relations = params.relations.split('、').map((r) => relationLabel(r)).join(sep);
    }
    if (typeof params.occupation === 'string' && params.occupation) {
      params.occupation = kinOccupationLabel(params.occupation);
    }
    if (typeof params.guardian === 'string' && params.guardian) {
      params.guardian = guardianNameLabel(params.guardian);
    }
    const courtEnriched = enrichCourtLifeLogParams(meta.key, params);
    if (courtEnriched.verdict) {
      const display = verdictDisplay(courtEnriched.verdict);
      params.title = display.title;
      params.text = display.text;
    }
    const title = translate(`entries.${meta.key}.title`, { ...params, defaultValue: '' });
    const desc = translate(`entries.${meta.key}.desc`, { ...params, defaultValue: '' });
    if (title || desc) {
      return { title: title || entry.title, desc: desc || entry.desc };
    }
  }

  return { title: entry.title, desc: entry.desc };
};

export const clearLifeLog = () => {
  try {
    localStorage.removeItem(LIFE_LOG_KEY);
    window.dispatchEvent(new Event(LIFE_LOG_EVENT));
  } catch (err) {
    console.warn('[日志] 清空人生日志失败', err);
  }
};
