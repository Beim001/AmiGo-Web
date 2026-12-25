import React from 'react';
import { Award, Briefcase, Building2, CheckCircle2, Compass, Crown, FileText } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { CURRENCY } from '../../data/seasons';
import { CompanyInfo, JOB_POSITIONS, JobPosition, companyText, jobText } from '../../lib/jobs';
import { JobIcon } from './JobIcon';

/** 招聘单位详情视图属性 */
export interface CompanyDetailViewProps {
  company: CompanyInfo;
  currentJobId: string | null;
  onBackToHall: () => void;
  onSelectJob: (job: JobPosition) => void;
  onApply: (job: JobPosition) => void;
}

/** 招聘单位详情与在招岗位列表 */
export const CompanyDetailView: React.FC<CompanyDetailViewProps> = ({
  company,
  currentJobId,
  onBackToHall,
  onSelectJob,
  onApply,
}) => {
  const { t } = useTranslation('job');
  const companyView = companyText(company);
  const openings = JOB_POSITIONS.filter((j) => j.department === company.name);

  return (
    <div className="space-y-4 animate-in fade-in duration-200">
      <div className="flex items-center gap-2 text-xs text-gray-400 font-mono">
        <button onClick={onBackToHall} className="hover:text-blue-300 underline cursor-pointer">
          {t('hall')}
        </button>
        <span>/</span>
        <span className="text-white font-bold">{companyView.name}</span>
      </div>

      <div className="bg-gradient-to-b from-[#25293c] to-[#1c1f2d] border-2 border-black rounded-3xl p-5 shadow-[0_6px_0_#000] space-y-4 relative overflow-hidden">
        <div className="absolute -right-4 -bottom-4 w-32 h-32 rounded-full border-4 border-blue-500/10 bg-blue-500/5 flex flex-col items-center justify-center text-blue-400/20 rotate-[-12deg] pointer-events-none select-none">
          <Building2 size={48} />
          <span className="text-[9px] font-black tracking-widest mt-1">{t('company.registered')}</span>
        </div>

        <div className="flex items-start justify-between gap-3 border-b border-black/60 pb-4 relative z-10">
          <div className="flex items-center gap-3.5">
            <div className="w-14 h-14 rounded-2xl bg-blue-500/15 border-2 border-blue-500/40 flex items-center justify-center text-blue-400 flex-shrink-0 shadow-[0_4px_12px_rgba(59,130,246,0.2)]">
              <Building2 size={28} />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-white font-black text-lg sm:text-xl tracking-wide">{companyView.name}</h2>
                <span className="bg-blue-500/20 text-blue-300 border border-blue-500/50 text-[10px] font-black px-2.5 py-0.5 rounded-full flex items-center gap-1 shadow-sm">
                  <Award size={11} />
                  <span>{companyView.type}</span>
                </span>
              </div>
              <div className="text-gray-400 text-xs font-mono mt-1 flex items-center gap-1">
                <Compass size={13} className="text-blue-400 flex-shrink-0" />
                <span>{t('company.address', { location: companyView.location })}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 bg-[#131520] p-3 rounded-2xl border-2 border-black font-mono text-center relative z-10 shadow-inner">
          <div className="p-1">
            <div className="text-[10px] text-gray-400 font-sans font-bold">{t('company.established')}</div>
            <div className="text-white font-black text-sm sm:text-base mt-0.5">{companyView.established}</div>
          </div>
          <div className="p-1 border-x border-black/80">
            <div className="text-[10px] text-gray-400 font-sans font-bold">{t('company.scale')}</div>
            <div className="text-sky-300 font-black text-sm sm:text-base mt-0.5">{companyView.scale}</div>
          </div>
          <div className="p-1">
            <div className="text-[10px] text-gray-400 font-sans font-bold">{t('company.capital')}</div>
            <div className="text-amber-400 font-black text-sm sm:text-base mt-0.5">{companyView.registeredCapital}</div>
          </div>
        </div>
      </div>

      <div className="bg-[#232635] border-2 border-black rounded-2xl p-4 shadow-[0_3px_0_#000] space-y-2.5">
        <div className="text-amber-400 font-black text-xs flex items-center gap-1.5">
          <FileText size={16} />
          <span>{t('company.background')}</span>
        </div>
        <p className="text-gray-200 text-xs sm:text-sm leading-relaxed font-sans bg-[#181a24] p-3.5 rounded-xl border border-black/60 shadow-inner">
          {companyView.desc}
        </p>
      </div>

      <div className="bg-[#232635] border-2 border-black rounded-2xl p-4 shadow-[0_3px_0_#000] space-y-2.5">
        <div className="text-emerald-400 font-black text-xs flex items-center gap-1.5">
          <Crown size={16} />
          <span>{t('company.benefits')}</span>
        </div>
        <div className="flex flex-wrap gap-2">
          {companyView.benefits.map((b, i) => (
            <span
              key={i}
              className="bg-emerald-950/40 text-emerald-300 text-xs px-3 py-1.5 rounded-xl border border-emerald-500/50 font-bold flex items-center gap-1.5 shadow-[0_2px_0_#000]"
            >
              <CheckCircle2 size={13} className="text-emerald-400" />
              <span>{b}</span>
            </span>
          ))}
        </div>
      </div>

      <div className="space-y-3 pt-1">
        <div className="flex items-center justify-between text-xs font-black text-gray-300 px-1">
          <span className="flex items-center gap-1.5">
            <Briefcase size={16} className="text-blue-400" />
            <span>{t('company.openings', { name: companyView.name })}</span>
          </span>
          <span className="text-[11px] font-mono text-blue-300 font-bold bg-blue-950/60 px-2 py-0.5 rounded-lg border border-blue-500/40">
            {t('company.openingCount', { count: openings.length })}
          </span>
        </div>

        <div className="space-y-2.5">
          {openings.map((job) => {
            const isCurrent = currentJobId === job.id;
            const jt = jobText(job);
            return (
              <div
                key={job.id}
                onClick={() => onSelectJob(job)}
                className="bg-[#232635] border-2 border-black rounded-2xl p-3.5 shadow-[0_3px_0_#000] flex items-center justify-between gap-3 hover:bg-[#282c3e] hover:border-blue-400/80 cursor-pointer transition-all"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-[#181a24] border border-black flex items-center justify-center text-blue-400 flex-shrink-0 shadow-inner">
                    <JobIcon name={job.iconName} />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-white font-black text-sm sm:text-base truncate">{jt.title}</span>
                      <span className={`text-[9px] font-bold px-1.5 py-0.2 rounded border ${job.badgeColor}`}>{jt.badge}</span>
                    </div>
                    <div className="text-gray-400 text-[10px] font-mono mt-0.5">
                      {t('threshold')}
                      <span className="text-blue-300 font-bold">{jt.reqSkill}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3 flex-shrink-0">
                  <div className="text-right">
                    <div className="text-amber-400 font-mono font-black text-base">
                      {job.dailySalary} {CURRENCY.symbol}
                    </div>
                    <div className="text-gray-400 text-[9px] font-mono">{t('monthlyFormula')}</div>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onApply(job);
                    }}
                    disabled={isCurrent}
                    className={`px-3 py-1.5 rounded-xl border-2 border-black font-black text-xs cursor-pointer shadow-[0_2px_0_#000] active:translate-y-0.5 ${
                      isCurrent ? 'bg-gray-700 text-gray-400 border-black cursor-default' : 'bg-blue-600 hover:bg-blue-500 text-white'
                    }`}
                  >
                    {isCurrent ? t('working') : t('apply')}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
