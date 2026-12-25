import React from 'react';
import { CheckCircle2, FileCheck, Search, SlidersHorizontal, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { CURRENCY } from '../../data/seasons';
import { CHILD_JOBS, childJobText } from '../../lib/lineage';
import { MIN_WORK_AGE, WORK_DAYS_PER_MONTH } from '../../lib/monthly';
import {
  CompanyInfo,
  JOB_CATEGORIES,
  JOB_CATEGORY_ALL,
  JobPosition,
  JobSortBy,
  getCompanyInfo,
  jobCategoryLabel,
  jobText,
} from '../../lib/jobs';
import { JobIcon } from './JobIcon';

/** 招募岗位大厅视图属性 */
export interface JobHallViewProps {
  age: number;
  childLaborAllowed: boolean;
  childJobId: string | null;
  onToggleChildJob: (jobId: string, active: boolean) => void;
  currentJob: JobPosition | null;
  currentJobId: string | null;
  search: string;
  onSearchChange: (value: string) => void;
  selectedCategory: string;
  onCategoryChange: (category: string) => void;
  sortBy: JobSortBy;
  onSortByChange: (sortBy: JobSortBy) => void;
  filteredJobs: JobPosition[];
  onSelectJob: (job: JobPosition) => void;
  onSelectCompany: (company: CompanyInfo) => void;
  onApply: (job: JobPosition) => void;
}

/** 招聘大厅标签页：童工专区、当前在职状态栏、筛选栏与岗位列表 */
export const JobHallView: React.FC<JobHallViewProps> = ({
  age,
  childLaborAllowed,
  childJobId,
  onToggleChildJob,
  currentJob,
  currentJobId,
  search,
  onSearchChange,
  selectedCategory,
  onCategoryChange,
  sortBy,
  onSortByChange,
  filteredJobs,
  onSelectJob,
  onSelectCompany,
  onApply,
}) => {
  const { t } = useTranslation('job');

  return (
    <div className="space-y-3">
      {age < MIN_WORK_AGE && (
        <div className="bg-[#2a2219] border-2 border-amber-700/70 rounded-2xl p-3 shadow-[0_2px_0_#000] space-y-2">
          <div className="text-amber-300 font-black text-xs">{t('child.title', { age })}</div>
          {childLaborAllowed ? (
            <>
              <p className="text-amber-100/80 text-[11px] font-bold leading-relaxed">{t('child.desc', { min: MIN_WORK_AGE })}</p>
              {CHILD_JOBS.map((j) => {
                const active = childJobId === j.id;
                const jt = childJobText(j);
                return (
                  <div
                    key={j.id}
                    className={`flex items-center justify-between gap-2.5 p-2.5 rounded-xl border ${
                      active ? 'bg-amber-900/50 border-amber-400' : 'bg-[#1f1a14] border-black'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-white font-black text-xs leading-snug">{jt.title}</div>
                      <div className="text-gray-400 text-[10px] font-bold leading-snug line-clamp-2 mt-0.5">{jt.desc}</div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-amber-300 font-mono font-black text-[11px]">
                        {t('child.salary', { salary: j.salary, symbol: CURRENCY.symbol })}
                      </div>
                      <div className="text-red-400 text-[10px] font-bold">{t('child.health', { cost: j.healthCost })}</div>
                    </div>
                    <button
                      onClick={() => onToggleChildJob(j.id, active)}
                      className={`text-[10px] font-black px-2.5 py-1 rounded-lg border border-black shrink-0 whitespace-nowrap cursor-pointer ${
                        active ? 'bg-gray-600 text-white' : 'bg-amber-400 text-black'
                      }`}
                    >
                      {active ? t('child.quitButton') : t('child.work')}
                    </button>
                  </div>
                );
              })}
            </>
          ) : (
            <p className="text-amber-100/80 text-[11px] font-bold">{t('child.notNeeded', { min: MIN_WORK_AGE })}</p>
          )}
        </div>
      )}

      {currentJob && (
        <div className="bg-[#1f2231] border-2 border-black rounded-2xl px-3 py-2 shadow-[0_2px_0_#000] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-2 h-2 rounded-full bg-emerald-400 flex-shrink-0 animate-pulse" />
            <span className="text-gray-300 font-bold text-xs truncate">
              {t('current')}
              <span className="text-white font-black">{jobText(currentJob).title}</span>
            </span>
            <span className="text-amber-400 font-mono font-bold text-xs flex-shrink-0">
              {t('perDay', { salary: currentJob.dailySalary, symbol: CURRENCY.symbol })}
            </span>
          </div>

          <span className="text-[10px] font-black text-emerald-300 bg-emerald-950/80 border border-emerald-500/50 px-2 py-1 rounded-lg flex-shrink-0">
            {age >= MIN_WORK_AGE
              ? t('monthly', {
                  salary: (currentJob.dailySalary * WORK_DAYS_PER_MONTH).toLocaleString(),
                  symbol: CURRENCY.symbol,
                })
              : t('notPaid', { min: MIN_WORK_AGE })}
          </span>
        </div>
      )}

      <div className="bg-[#1f2231] border-2 border-black rounded-2xl p-3 shadow-[0_3px_0_#000] space-y-2.5">
        <div className="relative flex items-center">
          <Search size={15} className="absolute left-3 text-gray-400 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={t('search')}
            className="w-full bg-[#131520] text-white text-xs font-bold pl-9 pr-8 py-2 rounded-xl border-2 border-black focus:border-blue-400 focus:outline-none transition-colors"
          />
          {search && (
            <button
              onClick={() => onSearchChange('')}
              className="absolute right-2.5 p-0.5 text-gray-400 hover:text-white cursor-pointer rounded-full hover:bg-white/10"
            >
              <X size={14} />
            </button>
          )}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 pt-0.5">
          <div className="flex flex-wrap items-center gap-1.5 flex-1 min-w-0">
            {JOB_CATEGORIES.map((cat) => (
              <button
                key={cat}
                onClick={() => onCategoryChange(cat)}
                className={`px-2.5 py-1 rounded-xl text-[11px] sm:text-xs font-bold border transition-all flex-shrink-0 cursor-pointer whitespace-nowrap shadow-[0_2px_0_#000] active:translate-y-0.5 ${
                  selectedCategory === cat
                    ? 'bg-blue-500 text-white border-black font-black'
                    : 'bg-[#131520] text-gray-400 border-black hover:text-white'
                }`}
              >
                {cat === JOB_CATEGORY_ALL ? t('all') : jobCategoryLabel(cat)}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 flex-shrink-0 justify-end">
            <SlidersHorizontal size={13} className="text-gray-400 shrink-0" />
            <select
              value={sortBy}
              onChange={(e) => onSortByChange(e.target.value as JobSortBy)}
              className="bg-[#131520] text-xs font-bold text-gray-200 border border-black rounded-xl px-2.5 py-1 focus:outline-none focus:border-blue-400 cursor-pointer"
            >
              <option value="default">{t('sorts.default')}</option>
              <option value="salary_desc">{t('sorts.salary_desc')}</option>
              <option value="salary_asc">{t('sorts.salary_asc')}</option>
            </select>
          </div>
        </div>
      </div>

      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2 text-xs font-black text-gray-400 px-1">
          <span className="shrink-0">{t('listTitle', { count: filteredJobs.length })}</span>
          <span className="text-[10px] font-mono text-gray-500 text-right truncate">{t('listHint')}</span>
        </div>

        {filteredJobs.length === 0 ? (
          <div className="bg-[#232635] border-2 border-black rounded-2xl p-8 text-center text-gray-400 text-xs font-bold space-y-2">
            <Search size={24} className="mx-auto text-gray-500" />
            <div>{t('noMatch', { search })}</div>
            <button
              onClick={() => {
                onSearchChange('');
                onCategoryChange(JOB_CATEGORY_ALL);
              }}
              className="text-blue-400 text-xs font-bold underline cursor-pointer"
            >
              {t('resetSearch')}
            </button>
          </div>
        ) : (
          filteredJobs.map((job) => {
            const isCurrent = currentJobId === job.id;
            const jt = jobText(job);

            return (
              <div
                key={job.id}
                onClick={() => onSelectJob(job)}
                className={`bg-[#232635] border-2 border-black rounded-2xl p-3 shadow-[0_3px_0_#000] space-y-2 transition-all cursor-pointer hover:bg-[#282c3e] ${
                  isCurrent ? 'ring-2 ring-amber-400 border-amber-400/80' : 'hover:border-blue-400/60'
                }`}
              >
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex items-start gap-2.5 min-w-0 flex-1">
                    <div className="w-9 h-9 rounded-xl bg-[#181a24] border border-black flex items-center justify-center text-blue-400 flex-shrink-0 shadow-inner mt-0.5">
                      <JobIcon name={job.iconName} />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-white font-black text-sm leading-snug">{jt.title}</span>
                        <span className={`text-[9px] font-bold px-1.5 py-0.2 rounded border whitespace-nowrap ${job.badgeColor}`}>
                          {jt.badge}
                        </span>
                        {isCurrent && (
                          <span className="bg-amber-400 text-black text-[9px] font-black px-1.5 py-0.2 rounded border border-black flex items-center gap-0.5 whitespace-nowrap">
                            <CheckCircle2 size={10} />
                            <span>{t('working')}</span>
                          </span>
                        )}
                      </div>
                      <div className="text-gray-400 text-[10px] font-mono mt-1 flex flex-wrap items-center gap-x-1 gap-y-0.5 leading-snug">
                        <span
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectCompany(getCompanyInfo(job.department));
                          }}
                          className="text-blue-300 hover:text-blue-200 underline cursor-pointer font-bold"
                        >
                          {jt.department}
                        </span>
                        <span>·</span>
                        <span className="whitespace-nowrap">{jt.category}</span>
                      </div>
                    </div>
                  </div>

                  <div className="text-right flex-shrink-0">
                    <div className="text-amber-400 font-mono font-black text-sm sm:text-base whitespace-nowrap">
                      {job.dailySalary.toLocaleString()} {CURRENCY.symbol}
                    </div>
                    <div className="text-gray-400 text-[9px] font-mono whitespace-nowrap">{t('monthlyFormula')}</div>
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-black/40 pt-2 text-xs gap-2">
                  <span className="text-gray-400 text-[10px] font-mono leading-snug min-w-0">
                    {t('threshold')}
                    <span className="text-blue-300 font-bold">{jt.reqSkill}</span>
                  </span>

                  <div className="flex items-center gap-1.5 flex-shrink-0" onClick={(e) => e.stopPropagation()}>
                    <button
                      onClick={() => onSelectJob(job)}
                      className="bg-[#181a24] hover:bg-[#2b2f42] text-gray-200 text-xs font-bold px-2 py-1 rounded-xl border border-black shadow-[0_2px_0_#000] active:translate-y-0.5 cursor-pointer flex items-center gap-1 whitespace-nowrap shrink-0"
                    >
                      <FileCheck size={12} className="shrink-0" />
                      <span>{t('jobDetail')}</span>
                    </button>

                    <button
                      onClick={() => onApply(job)}
                      disabled={isCurrent}
                      className={`px-3 py-1 rounded-xl border-2 border-black font-black text-xs shadow-[0_2px_0_#000] cursor-pointer active:translate-y-0.5 whitespace-nowrap shrink-0 transition-all ${
                        isCurrent ? 'bg-gray-700 text-gray-400 border-black cursor-default shadow-none' : 'bg-blue-600 hover:bg-blue-500 text-white'
                      }`}
                    >
                      {isCurrent ? t('working') : t('apply')}
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
