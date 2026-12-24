import { beforeEach, describe, expect, it } from 'vitest';
import type { LicenseId } from './vehicles';
import {
  CURRENT_JOB_KEY,
  JOB_CATEGORY_ALL,
  JOB_HISTORY_KEY,
  JOB_POSITIONS,
  checkJobApplication,
  filterAndSortJobs,
  getCompanyInfo,
  readCurrentJobId,
  readJobHistoryIds,
  recordJobHistoryId,
} from './jobs';

describe('就业岗位筛选、存档读取与应聘校验', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('读取当前在职岗位时区分空值与在职 id，并合并履历去重', () => {
    expect(readCurrentJobId()).toBeNull();
    localStorage.setItem(CURRENT_JOB_KEY, '');
    expect(readCurrentJobId()).toBeNull();

    localStorage.setItem(CURRENT_JOB_KEY, 'j4');
    localStorage.setItem(JOB_HISTORY_KEY, JSON.stringify(['j1', 'j2']));
    expect(readCurrentJobId()).toBe('j4');
    expect(readJobHistoryIds()).toEqual(['j4', 'j1', 'j2']);

    localStorage.setItem(JOB_HISTORY_KEY, JSON.stringify(['j4', 'j1']));
    expect(readJobHistoryIds()).toEqual(['j4', 'j1']);
    expect(recordJobHistoryId(['j1', 'j2'], 'j1')).toEqual(['j1', 'j2']);
    expect(recordJobHistoryId(['j1', 'j2'], 'j3')).toEqual(['j3', 'j1', 'j2']);
  });

  it('按行业分类、关键字与薪资升降序筛选岗位', () => {
    const byCat = filterAndSortJobs(JOB_POSITIONS, { category: '政法治安', search: '', sortBy: 'salary_desc' });
    expect(byCat.every((j) => j.category === '政法治安')).toBe(true);
    for (let i = 1; i < byCat.length; i++) {
      expect(byCat[i - 1].dailySalary).toBeGreaterThanOrEqual(byCat[i].dailySalary);
    }

    const byAsc = filterAndSortJobs(JOB_POSITIONS, { category: JOB_CATEGORY_ALL, search: '', sortBy: 'salary_asc' });
    expect(byAsc[0].dailySalary).toBeLessThanOrEqual(byAsc[byAsc.length - 1].dailySalary);

    const bySearch = filterAndSortJobs(JOB_POSITIONS, { category: JOB_CATEGORY_ALL, search: '车马行', sortBy: 'default' });
    expect(bySearch.map((j) => j.id)).toEqual(['j21']);

    const byTitle = filterAndSortJobs(JOB_POSITIONS, { category: JOB_CATEGORY_ALL, search: '律政士', sortBy: 'default' });
    expect(byTitle.map((j) => j.id)).toEqual(['j14']);
  });

  it('校验应聘资格：拦截未满 16 岁、重复入职、在狱中、前科禁业与缺少马车执照', () => {
    const police = JOB_POSITIONS.find((j) => j.id === 'j2')!;
    const driver = JOB_POSITIONS.find((j) => j.id === 'j21')!;
    const base = {
      age: 20,
      currentJobId: null,
      inPrison: false,
      hasCriminalRecord: false,
      ownedLicenses: [] as LicenseId[],
    };

    expect(checkJobApplication(police, { ...base, age: 15 })).toEqual({ ok: false, reason: 'too_young' });
    expect(checkJobApplication(police, { ...base, currentJobId: 'j2' })).toEqual({ ok: false, reason: 'already_in' });
    expect(checkJobApplication(police, { ...base, inPrison: true })).toEqual({ ok: false, reason: 'in_prison' });
    expect(checkJobApplication(police, { ...base, hasCriminalRecord: true })).toEqual({ ok: false, reason: 'barred' });
    expect(checkJobApplication(driver, base)).toEqual({ ok: false, reason: 'need_license', licenseId: 'carriage' });
    expect(checkJobApplication(driver, { ...base, ownedLicenses: ['carriage'] })).toEqual({ ok: true });
  });

  it('未单独登记的招聘单位返回标准模板信息', () => {
    const fallback = getCompanyInfo('北城铁路修理厂');
    expect(fallback.name).toBe('北城铁路修理厂');
    expect(fallback.benefits.length).toBeGreaterThan(0);
  });
});
