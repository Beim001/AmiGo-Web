import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Briefcase, Building2, ChevronLeft, Medal } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { CURRENCY } from '../data/seasons';
import { addLifeLog } from '../lib/lifeLog';
import { MIN_WORK_AGE } from '../lib/monthly';
import { CHILD_JOBS, CHILD_JOB_KEY, childJobText, readChildJob } from '../lib/lineage';
import { loadLicenses, licenseById, licenseName } from '../lib/vehicles';
import { isInPrison, prisonBlockText, hasActiveRecord, barredJobCategoryLabel } from '../lib/prison';
import { isInMilitaryService, militaryBlockText } from '../lib/historicalEvents';
import {
  CURRENT_JOB_KEY,
  CompanyInfo,
  JOB_CATEGORY_ALL,
  JOB_HISTORY_KEY,
  JOB_POSITIONS,
  JobPosition,
  JobSortBy,
  checkJobApplication,
  companyText,
  filterAndSortJobs,
  jobText,
  readCurrentJobId,
  recordJobHistoryId,
} from '../lib/jobs';
import { CurrencyIcon } from './CurrencyIcon';
import { JobIcon } from './job/JobIcon';
import { CompanyDetailView } from './job/CompanyDetailView';
import { JobDetailView } from './job/JobDetailView';
import { JobHallView } from './job/JobHallView';
import { JobResumeView } from './job/JobResumeView';

export type { JobPosition, CompanyInfo, JobSortBy } from '../lib/jobs';
export {
  JOB_POSITIONS,
  COMPANY_DATA,
  getCompanyInfo,
  jobCategoryLabel,
  departmentLabel,
  jobText,
  companyText,
  CURRENT_JOB_KEY,
  JOB_HISTORY_KEY,
  readCurrentJobId,
  readJobHistoryIds,
} from '../lib/jobs';

/** 就业招聘弹窗属性 */
export interface JobModalProps {
  onClose: () => void;
  coins: number;
  setCoins: React.Dispatch<React.SetStateAction<number>>;
  age: number;
  childLaborAllowed?: boolean;
  inMilitaryService?: boolean;
  gameYear: number;
  gameMonth: number;
}

/** 就业招聘弹窗：协调招聘大厅、履职历史与岗位/单位详情视图 */
export const JobModal: React.FC<JobModalProps> = ({
  onClose,
  coins,
  age,
  childLaborAllowed = false,
  inMilitaryService,
  gameYear,
  gameMonth,
}) => {
  const servingInArmy = inMilitaryService ?? isInMilitaryService();
  const { t } = useTranslation('job');
  const [childJobId, setChildJobId] = useState<string | null>(() => readChildJob()?.id ?? null);
  const [activeTab, setActiveTab] = useState<'hall' | 'resume'>('hall');
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState(JOB_CATEGORY_ALL);
  const [sortBy, setSortBy] = useState<JobSortBy>('default');
  const [toast, setToast] = useState<string | null>(null);
  const [selectedJobDetail, setSelectedJobDetail] = useState<JobPosition | null>(null);
  const [selectedCompanyDetail, setSelectedCompanyDetail] = useState<CompanyInfo | null>(null);
  const [currentJobId, setCurrentJobId] = useState<string | null>(readCurrentJobId);
  const [jobHistoryIds, setJobHistoryIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(JOB_HISTORY_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch (err) {
      console.warn('[就业] 解析履历存档失败', err);
      return [];
    }
  });

  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(JOB_HISTORY_KEY, JSON.stringify(jobHistoryIds));
    } catch (err) {
      console.warn('[就业] 写入履历失败', err);
    }
  }, [jobHistoryIds]);

  const historyJobs = useMemo(
    () => jobHistoryIds.map((id) => JOB_POSITIONS.find((j) => j.id === id)).filter((j): j is JobPosition => j !== undefined),
    [jobHistoryIds],
  );

  const showToast = (msg: string) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast(msg);
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 2500);
  };

  const currentJob = JOB_POSITIONS.find((j) => j.id === currentJobId) || null;

  const filteredJobs = useMemo(
    () => filterAndSortJobs(JOB_POSITIONS, { category: selectedCategory, search, sortBy }),
    [selectedCategory, search, sortBy],
  );

  const handleToggleChildJob = (jobId: string, active: boolean) => {
    if (!active && servingInArmy) {
      showToast(`🎖️ ${militaryBlockText()}`);
      return;
    }
    const nextId = active ? null : jobId;
    setChildJobId(nextId);
    try {
      if (nextId) {
        localStorage.setItem(CHILD_JOB_KEY, nextId);
      } else {
        localStorage.removeItem(CHILD_JOB_KEY);
      }
    } catch (err) {
      console.warn('[就业] 保存童工状态失败', err);
    }
    const target = CHILD_JOBS.find((j) => j.id === jobId);
    if (!target) {
      return;
    }
    const jt = childJobText(target);
    if (!active) {
      addLifeLog('事业', `开始做童工：${target.title}`, target.desc, undefined, {
        key: 'childJobStarted',
        params: { childJobId: target.id, job: target.title, desc: target.desc },
      });
    }
    showToast(
      active
        ? t('child.quit', { job: jt.title })
        : t('child.started', { job: jt.title, salary: target.salary, symbol: CURRENCY.symbol }),
    );
  };

  const handleApply = (job: JobPosition) => {
    const jt = jobText(job);
    const check = checkJobApplication(job, {
      age,
      currentJobId,
      inPrison: isInPrison(),
      inMilitaryService: servingInArmy,
      hasCriminalRecord: hasActiveRecord(gameYear, gameMonth),
      ownedLicenses: loadLicenses(),
    });
    if (!check.ok) {
      if (check.reason === 'too_young') {
        showToast(t('toast.tooYoung', { min: MIN_WORK_AGE, age }));
      } else if (check.reason === 'already_in') {
        showToast(t('toast.alreadyIn', { job: jt.title }));
      } else if (check.reason === 'in_prison') {
        showToast(`⛓️ ${prisonBlockText()}`);
      } else if (check.reason === 'in_military') {
        showToast(`🎖️ ${militaryBlockText()}`);
      } else if (check.reason === 'barred') {
        showToast(t('toast.barred', { category: barredJobCategoryLabel() }));
      } else if (check.reason === 'need_license') {
        const lic = licenseById(check.licenseId);
        showToast(t('toast.needLicense', { job: jt.title, license: lic ? licenseName(lic) : t('license') }));
      }
      return;
    }

    setCurrentJobId(job.id);
    try {
      localStorage.setItem(CURRENT_JOB_KEY, job.id);
    } catch (err) {
      console.warn('[就业] 写入在职岗位失败', err);
    }

    setJobHistoryIds((prev) => recordJobHistoryId(prev, job.id));

    setSelectedJobDetail(null);
    addLifeLog('事业', `入职「${job.title}」`, `进入${job.department}任职，日薪 ${job.dailySalary} ${CURRENCY.symbol}。`, undefined, {
      key: 'jobHired',
      params: { jobId: job.id, job: job.title, department: job.department, salary: job.dailySalary, symbol: CURRENCY.symbol },
    });
    showToast(t('toast.hired', { department: jt.department, job: jt.title }));
  };

  const handleResign = () => {
    if (!currentJob) {
      return;
    }
    setCurrentJobId(null);
    try {
      localStorage.setItem(CURRENT_JOB_KEY, '');
    } catch (err) {
      console.warn('[就业] 写入待业状态失败', err);
    }
    addLifeLog('事业', `辞去「${currentJob.title}」`, `离开${currentJob.department}，暂时待业。`, undefined, {
      key: 'jobResigned',
      params: { jobId: currentJob.id, job: currentJob.title, department: currentJob.department },
    });
    showToast(t('toast.resigned'));
  };

  return (
    <div className="absolute inset-0 bg-[#12141c] flex flex-col z-50 animate-in slide-in-from-bottom-4 duration-200 overflow-hidden font-sans">
      {toast && (
        <div className="absolute top-14 left-1/2 -translate-x-1/2 z-50 bg-amber-400 text-black font-black text-xs px-4 py-2 rounded-xl border-2 border-black shadow-[0_4px_0_#000] animate-in fade-in slide-in-from-top-2 duration-200 text-center max-w-[90%] truncate">
          {toast}
        </div>
      )}

      <div className="bg-[#1e2330] border-b-2 border-black p-3 flex items-center justify-between shadow-md flex-shrink-0">
        <button
          onClick={() => {
            if (selectedCompanyDetail) {
              setSelectedCompanyDetail(null);
            } else if (selectedJobDetail) {
              setSelectedJobDetail(null);
            } else {
              onClose();
            }
          }}
          className="bg-[#2a2e3f] hover:bg-[#353a4e] text-white p-1.5 rounded-xl border-2 border-black shadow-[0_2px_0_#000] cursor-pointer active:translate-y-0.5 transition-all flex items-center gap-1 text-xs font-bold"
        >
          <ChevronLeft size={20} />
          {(selectedJobDetail || selectedCompanyDetail) && <span className="hidden sm:inline">{t('back')}</span>}
        </button>

        <div className="flex items-center gap-2 min-w-0 px-2">
          <div className="p-1.5 bg-blue-500/20 border-2 border-blue-500/50 rounded-xl text-blue-400 flex-shrink-0">
            {selectedCompanyDetail ? (
              <Building2 size={18} />
            ) : selectedJobDetail ? (
              <JobIcon name={selectedJobDetail.iconName} />
            ) : (
              <Briefcase size={18} />
            )}
          </div>
          <span className="text-white font-black text-sm sm:text-base tracking-wider drop-shadow-[0_1px_0_#000] truncate">
            {selectedCompanyDetail
              ? t('companyTitle', { name: companyText(selectedCompanyDetail).name })
              : selectedJobDetail
              ? t('jobTitle', { title: jobText(selectedJobDetail).title })
              : t('title')}
          </span>
        </div>

        <div className="bg-[#12141c] border-2 border-black px-2.5 py-1 rounded-xl flex items-center gap-1 shadow-[0_2px_0_#000] flex-shrink-0">
          <CurrencyIcon size={14} className="text-amber-400" />
          <span className="text-amber-300 font-mono font-black text-xs">
            {coins.toLocaleString()} {CURRENCY.symbol}
          </span>
        </div>
      </div>

      {!selectedJobDetail && !selectedCompanyDetail && (
        <div className="bg-[#181a26] border-b border-black/80 px-3 py-2 flex items-center gap-2 flex-shrink-0">
          <button
            onClick={() => setActiveTab('hall')}
            className={`flex-1 py-1.5 px-3 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition-all border-2 border-black shadow-[0_2px_0_#000] active:translate-y-0.5 cursor-pointer ${
              activeTab === 'hall' ? 'bg-blue-500 text-white font-black' : 'bg-[#212433] text-gray-400 hover:text-white'
            }`}
          >
            <Briefcase size={14} />
            <span>{t('hall')}</span>
          </button>
          <button
            onClick={() => setActiveTab('resume')}
            className={`flex-1 py-1.5 px-3 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition-all border-2 border-black shadow-[0_2px_0_#000] active:translate-y-0.5 cursor-pointer ${
              activeTab === 'resume' ? 'bg-blue-500 text-white font-black' : 'bg-[#212433] text-gray-400 hover:text-white'
            }`}
          >
            <Medal size={14} />
            <span>{t('history')}</span>
          </button>
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-3 space-y-3 custom-scrollbar bg-[#181a24]">
        {selectedCompanyDetail ? (
          <CompanyDetailView
            company={selectedCompanyDetail}
            currentJobId={currentJobId}
            onBackToHall={() => {
              setSelectedCompanyDetail(null);
              setSelectedJobDetail(null);
            }}
            onSelectJob={(job) => {
              setSelectedJobDetail(job);
              setSelectedCompanyDetail(null);
            }}
            onApply={handleApply}
          />
        ) : selectedJobDetail ? (
          <JobDetailView
            job={selectedJobDetail}
            currentJobId={currentJobId}
            onBack={() => setSelectedJobDetail(null)}
            onApply={handleApply}
            onSelectCompany={setSelectedCompanyDetail}
          />
        ) : activeTab === 'hall' ? (
          <JobHallView
            age={age}
            childLaborAllowed={childLaborAllowed}
            childJobId={childJobId}
            onToggleChildJob={handleToggleChildJob}
            currentJob={currentJob}
            currentJobId={currentJobId}
            search={search}
            onSearchChange={setSearch}
            selectedCategory={selectedCategory}
            onCategoryChange={setSelectedCategory}
            sortBy={sortBy}
            onSortByChange={setSortBy}
            filteredJobs={filteredJobs}
            onSelectJob={setSelectedJobDetail}
            onSelectCompany={setSelectedCompanyDetail}
            onApply={handleApply}
          />
        ) : (
          <JobResumeView
            currentJob={currentJob}
            currentJobId={currentJobId}
            historyJobs={historyJobs}
            onSelectJob={setSelectedJobDetail}
            onSelectCompany={setSelectedCompanyDetail}
            onApply={handleApply}
            onResign={handleResign}
          />
        )}
      </div>
    </div>
  );
};
