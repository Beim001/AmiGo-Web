import React from 'react';
import { Briefcase, LogOut, UserCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { CURRENCY } from '../../data/seasons';
import { CompanyInfo, JobPosition, getCompanyInfo, jobText } from '../../lib/jobs';
import { JobIcon } from './JobIcon';

/** 履职记录视图属性 */
export interface JobResumeViewProps {
  currentJob: JobPosition | null;
  currentJobId: string | null;
  historyJobs: JobPosition[];
  onSelectJob: (job: JobPosition) => void;
  onSelectCompany: (company: CompanyInfo) => void;
  onApply: (job: JobPosition) => void;
  onResign: () => void;
}

/** 个人履职历史标签页 */
export const JobResumeView: React.FC<JobResumeViewProps> = ({
  currentJob,
  currentJobId,
  historyJobs,
  onSelectJob,
  onSelectCompany,
  onApply,
  onResign,
}) => {
  const { t } = useTranslation('job');

  return (
    <div className="space-y-3.5 animate-in fade-in duration-200">
      <div className="bg-[#232635] border-2 border-black rounded-2xl p-4 shadow-[0_3px_0_#000] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-blue-500/20 border border-blue-500/40 flex items-center justify-center text-blue-400 flex-shrink-0">
            <Briefcase size={20} />
          </div>
          <div>
            <h3 className="text-white font-black text-base">{t('historyTitle')}</h3>
            <p className="text-gray-400 text-xs font-mono">{t('historyCount', { count: historyJobs.length })}</p>
          </div>
        </div>

        {currentJob ? (
          <span className="bg-emerald-500/20 text-emerald-300 border border-emerald-500/50 text-xs font-black px-3 py-1 rounded-full flex items-center gap-1.5">
            <UserCheck size={14} />
            <span>{t('onDuty', { job: jobText(currentJob).title })}</span>
          </span>
        ) : (
          <span className="bg-gray-700 text-gray-300 text-xs font-bold px-3 py-1 rounded-full">{t('unemployed')}</span>
        )}
      </div>

      <div className="space-y-2.5">
        {historyJobs.length > 0 ? (
          historyJobs.map((job) => {
            const isCurrent = currentJobId === job.id;
            const jt = jobText(job);
            return (
              <div
                key={job.id}
                className={`border-2 border-black rounded-2xl p-4 shadow-[0_3px_0_#000] space-y-3 transition-all ${
                  isCurrent ? 'bg-gradient-to-r from-[#21273a] to-[#262c42] border-blue-500/70' : 'bg-[#232635]'
                }`}
              >
                <div className="flex items-start justify-between gap-3 border-b border-black/50 pb-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-11 h-11 rounded-xl border-2 border-black flex items-center justify-center flex-shrink-0 shadow-inner ${
                        isCurrent ? 'bg-blue-500/20 text-blue-300' : 'bg-[#181a24] text-gray-400'
                      }`}
                    >
                      <JobIcon name={job.iconName} />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="text-white font-black text-base truncate">{jt.title}</h4>
                        {isCurrent ? (
                          <span className="bg-emerald-500/20 text-emerald-300 border border-emerald-500/50 font-black text-[10px] px-2 py-0.5 rounded-full flex items-center gap-1">
                            <UserCheck size={11} />
                            <span>{t('currentTag')}</span>
                          </span>
                        ) : (
                          <span className="bg-gray-700/60 text-gray-400 border border-gray-600/50 text-[10px] font-bold px-2 py-0.5 rounded-full">
                            {t('formerTag')}
                          </span>
                        )}
                      </div>
                      <button
                        onClick={() => onSelectCompany(getCompanyInfo(job.department))}
                        className="text-blue-400 hover:text-blue-300 text-xs font-mono mt-0.5 hover:underline text-left block truncate"
                      >
                        {t('department', { department: jt.department })}
                      </button>
                    </div>
                  </div>

                  <div className="text-right flex-shrink-0">
                    <div className="text-amber-400 font-mono font-black text-base">
                      {job.dailySalary} {CURRENCY.symbol}
                    </div>
                    <div className="text-gray-400 text-[9px] font-mono">{t('dailySalary')}</div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <div className="text-xs text-gray-400 font-mono">
                    {t('skill')}
                    <span className="text-gray-200">{jt.reqSkill}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => onSelectJob(job)}
                      className="bg-[#181a24] hover:bg-[#1f2230] text-gray-200 border border-black/80 px-3 py-1.5 rounded-xl font-bold text-xs shadow-[0_2px_0_#000] cursor-pointer whitespace-nowrap shrink-0"
                    >
                      {t('detailButton')}
                    </button>
                    {isCurrent ? (
                      <button
                        onClick={onResign}
                        className="bg-red-950/40 hover:bg-red-900/60 text-red-400 border border-red-500/50 px-3 py-1.5 rounded-xl font-bold text-xs shadow-[0_2px_0_#000] cursor-pointer flex items-center gap-1 whitespace-nowrap shrink-0"
                      >
                        <LogOut size={13} className="shrink-0" />
                        <span>{t('resign')}</span>
                      </button>
                    ) : (
                      <button
                        onClick={() => onApply(job)}
                        className="bg-blue-600 hover:bg-blue-500 text-white border border-black px-3 py-1.5 rounded-xl font-black text-xs shadow-[0_2px_0_#000] cursor-pointer whitespace-nowrap shrink-0"
                      >
                        {t('rejoin')}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        ) : (
          <div className="bg-[#232635] border-2 border-black rounded-2xl p-8 text-center text-gray-400 space-y-2">
            <Briefcase size={32} className="mx-auto text-gray-500" />
            <div className="text-white font-bold text-sm">{t('noHistory')}</div>
            <p className="text-xs text-gray-400 font-mono">{t('noHistoryHint')}</p>
          </div>
        )}
      </div>
    </div>
  );
};
