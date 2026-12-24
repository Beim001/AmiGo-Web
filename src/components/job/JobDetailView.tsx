import React from 'react';
import { Building2, Check, ChevronLeft, FileText, Stamp } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { CURRENCY } from '../../data/seasons';
import { CompanyInfo, JobPosition, getCompanyInfo, jobText } from '../../lib/jobs';
import { JobIcon } from './JobIcon';

/** 岗位详情视图属性 */
export interface JobDetailViewProps {
  job: JobPosition;
  currentJobId: string | null;
  onBack: () => void;
  onApply: (job: JobPosition) => void;
  onSelectCompany: (company: CompanyInfo) => void;
}

/** 单个岗位的详细说明、职责清单与入职入口 */
export const JobDetailView: React.FC<JobDetailViewProps> = ({
  job,
  currentJobId,
  onBack,
  onApply,
  onSelectCompany,
}) => {
  const { t } = useTranslation('job');
  const detailView = jobText(job);
  const isCurrent = currentJobId === job.id;

  return (
    <div className="space-y-3.5 animate-in fade-in duration-200">
      <div className="flex items-center gap-2 text-xs text-gray-400 font-mono">
        <button onClick={onBack} className="hover:text-blue-300 underline cursor-pointer">
          {t('hall')}
        </button>
        <span>/</span>
        <span className="text-white font-bold">{t('detail.title', { title: detailView.title })}</span>
      </div>

      <div className="bg-[#232635] border-2 border-black rounded-2xl p-4 shadow-[0_4px_0_#000] space-y-3 relative overflow-hidden">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-12 h-12 rounded-2xl bg-blue-500/10 border-2 border-blue-500/40 flex items-center justify-center text-blue-400 flex-shrink-0 shadow-inner">
              <JobIcon name={job.iconName} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-white font-black text-base sm:text-lg">{detailView.title}</h2>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${job.badgeColor}`}>{detailView.badge}</span>
              </div>
              <div className="text-gray-400 text-xs font-mono mt-0.5">
                {t('detail.meta', { category: detailView.category, skill: detailView.reqSkill })}
              </div>
            </div>
          </div>

          <div className="text-right flex-shrink-0">
            <div className="text-amber-400 font-mono font-black text-lg">
              {job.dailySalary.toLocaleString()} {CURRENCY.symbol}
            </div>
            <div className="text-gray-400 text-[10px] font-mono">{t('detail.dailySalary')}</div>
          </div>
        </div>

        <div className="pt-1 border-t border-black/60 flex items-center justify-between gap-3">
          <span className="text-gray-400 text-xs">{isCurrent ? t('detail.statusWorking') : t('detail.statusOpen')}</span>
          <button
            onClick={() => onApply(job)}
            disabled={isCurrent}
            className={`px-5 py-2 rounded-xl border-2 border-black font-black text-xs shadow-[0_3px_0_#000] active:translate-y-0.5 cursor-pointer transition-all ${
              isCurrent ? 'bg-gray-700 text-gray-400 border-black cursor-default shadow-none' : 'bg-blue-600 hover:bg-blue-500 text-white'
            }`}
          >
            {isCurrent ? t('detail.working') : t('detail.sign')}
          </button>
        </div>
      </div>

      <div
        onClick={() => onSelectCompany(getCompanyInfo(job.department))}
        className="bg-[#232635] hover:bg-[#2a2d3e] border-2 border-black rounded-2xl p-4 shadow-[0_3px_0_#000] flex items-center justify-between gap-3 cursor-pointer transition-all group"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 border-2 border-amber-500/40 flex items-center justify-center text-amber-400 flex-shrink-0">
            <Building2 size={20} />
          </div>
          <div className="min-w-0">
            <div className="text-gray-400 text-[10px] font-mono">{t('detail.employer')}</div>
            <div className="text-white font-black text-sm sm:text-base group-hover:text-blue-300 transition-colors flex items-center gap-1.5">
              <span>{detailView.department}</span>
              <span className="text-xs bg-blue-500/20 text-blue-300 border border-blue-500/40 px-1.5 py-0.2 rounded font-normal">
                {t('detail.certified')}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 text-blue-400 font-bold text-xs flex-shrink-0 group-hover:translate-x-1 transition-transform">
          <span>{t('detail.company')}</span>
          <ChevronLeft size={16} className="rotate-180" />
        </div>
      </div>

      <div className="bg-[#232635] border-2 border-black rounded-2xl p-4 shadow-[0_3px_0_#000] space-y-3">
        <div className="text-amber-400 font-bold text-xs flex items-center gap-1.5">
          <FileText size={15} />
          <span>{t('detail.duties')}</span>
        </div>

        <p className="text-gray-200 text-xs leading-relaxed font-sans bg-[#181a24] p-3 rounded-xl border border-black/60">
          {detailView.desc}
        </p>

        <div className="space-y-1.5 pt-1">
          <div className="text-gray-400 font-bold text-xs">{t('detail.dutyList')}</div>
          <div className="space-y-1 text-xs text-gray-200">
            {detailView.responsibilities.map((resp, i) => (
              <div key={i} className="flex items-center gap-2 bg-[#181a24] p-2 rounded-xl border border-black/60">
                <Check size={14} className="text-emerald-400 flex-shrink-0" />
                <span>{resp}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="bg-[#191c28] border-2 border-black rounded-2xl p-4 space-y-3 relative overflow-hidden shadow-[0_3px_0_#000]">
        <div className="absolute right-3 bottom-2 w-20 h-20 rounded-full border-4 border-red-500/30 bg-red-950/20 flex flex-col items-center justify-center text-red-400/50 rotate-[-15deg] pointer-events-none select-none">
          <div className="text-[8px] font-black">{t('detail.stampOffice')}</div>
          <Stamp size={18} className="my-0.5" />
          <div className="text-[8px] font-black">{t('detail.stampApproved')}</div>
        </div>

        <div className="flex items-center gap-2 text-blue-300 font-bold text-xs border-b border-black/60 pb-2">
          <Stamp size={15} />
          <span>{t('detail.memoTitle')}</span>
        </div>

        <div className="text-gray-300 text-xs leading-relaxed space-y-1">
          <div>{t('detail.memo1')}</div>
          <div>{t('detail.memo2')}</div>
        </div>
      </div>
    </div>
  );
};
