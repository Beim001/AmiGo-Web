import { CURRENCY } from '../data/seasons';
import React from 'react';
import { Store, Calendar, Sparkles } from 'lucide-react';
import { CharacterAvatar, CharacterAvatarProps } from './CharacterAvatar';
import type { Appearance } from '../lib/appearance';
import { isSovietEra, type MilitaryServiceState } from '../lib/historicalEvents';
import { useTranslation } from 'react-i18next';
import { genderLabel } from '../i18n';

const AgeIcon = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" className="drop-shadow-sm">
    <path d="M6 4h12M6 20h12" stroke="black" strokeWidth="3" strokeLinecap="round"/>
    <path d="M7 4h10v4.5l-4 5 4 5V20H7v-1.5l4-5-4-5V4z" fill="#bae6fd" stroke="black" strokeWidth="2" strokeLinejoin="round"/>
    <path d="M9 4v3.5l3 3.75 3-3.75V4H9z" fill="#fde047" />
    <path d="M9 20v-2.5l3-3.75 3 3.75V20H9z" fill="#fde047" />
    <circle cx="12" cy="15" r="1.5" fill="#fde047" />
  </svg>
);

const HealthIcon = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" className="drop-shadow-sm">
    <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" fill="#ef4444" stroke="black" strokeWidth="2" strokeLinejoin="round"/>
    <path d="M6.5 8a2.5 2.5 0 0 1 2.5-2.5" stroke="white" strokeWidth="2.5" strokeLinecap="round" fill="none"/>
  </svg>
);

const WealthIcon = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" className="drop-shadow-sm">
    <circle cx="12" cy="13" r="9" fill="#d97706" stroke="black" strokeWidth="2"/>
    <circle cx="12" cy="11" r="9" fill="#fde047" stroke="black" strokeWidth="2"/>
    <path d="M12 6v10M10 8h3a2 2 0 0 1 0 4h-2a2 2 0 0 0 0 4h3" stroke="#b45309" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
  </svg>
);

const ChildIcon = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" className="drop-shadow-sm">
    <circle cx="12" cy="9" r="6" fill="#fed7aa" stroke="black" strokeWidth="2"/>
    <path d="M6 15c0-2.5 2.5-4 6-4s6 1.5 6 4v5H6v-5z" fill="#bfdbfe" stroke="black" strokeWidth="2" strokeLinejoin="round"/>
    <path d="M10 10q2 2 4 0" stroke="black" strokeWidth="1.5" fill="none" strokeLinecap="round"/>
    <circle cx="9.5" cy="8" r="1.2" fill="black"/>
    <circle cx="14.5" cy="8" r="1.2" fill="black"/>
    <path d="M12 3v1" stroke="black" strokeWidth="2" strokeLinecap="round"/>
  </svg>
);

const GenderIcon = ({ gender }: { gender?: string | null }) => {
  if (gender === '女') {
    return (
      <svg viewBox="0 0 24 24" width="22" height="22" className="drop-shadow-sm">
        <circle cx="12" cy="9" r="5.5" fill="#f472b6" stroke="black" strokeWidth="2"/>
        <circle cx="10" cy="7.5" r="1.5" fill="white"/>
        <path d="M12 14.5v6.5M9 18h6" stroke="black" strokeWidth="2.5" strokeLinecap="round"/>
        <path d="M12 15v5.5M9.5 18h5" stroke="#fbcfe8" strokeWidth="1.5" strokeLinecap="round"/>
      </svg>
    );
  }
  if (gender === '男') {
    return (
      <svg viewBox="0 0 24 24" width="22" height="22" className="drop-shadow-sm">
        <circle cx="9.5" cy="14.5" r="5.5" fill="#60a5fa" stroke="black" strokeWidth="2"/>
        <circle cx="8" cy="13" r="1.5" fill="white"/>
        <path d="M14 10L20 4M15 4h5v5" stroke="black" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
        <path d="M14.3 9.7L19.5 4.5M15.8 4.7h3.7v3.7" stroke="#bfdbfe" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" className="drop-shadow-sm">
      <circle cx="12" cy="8" r="5" fill="#e879f9" stroke="black" strokeWidth="2"/>
      <circle cx="10.5" cy="6.5" r="1.2" fill="white"/>
      <path d="M5 20c0-3.5 3-5.5 7-5.5s7 2 7 5.5v1H5v-1z" fill="#c084fc" stroke="black" strokeWidth="2" strokeLinejoin="round"/>
      <path d="M8.5 7a2 2 0 0 1 2-2" stroke="white" strokeWidth="1.5" strokeLinecap="round" fill="none"/>
    </svg>
  );
};

const StatCard = ({ title, value, unit, color, icon, onClick, className = '' }: { title: string, value: string, unit: string, color: string, icon: React.ReactNode, onClick?: () => void, className?: string }) => (
  <div 
    onClick={onClick}
    className={`${color} border-2 border-black rounded-xl p-3 flex items-center gap-2.5 shadow-[0_4px_0_#000] relative overflow-hidden ${onClick ? 'cursor-pointer active:scale-95 hover:brightness-110 transition-all' : ''} ${className}`}
  >
    <div className="absolute -right-2 -bottom-2 opacity-20 rotate-12 scale-[2.5] pointer-events-none">
      {icon}
    </div>
    <div className="flex items-center justify-center relative z-10 w-9 h-9">
      {icon}
    </div>
    <div className="flex flex-col relative z-10">
      <span className="text-white text-[11px] font-extrabold drop-shadow-[0_1px_0_#000]">{title}</span>
      <span className="text-white font-black text-xl leading-none mt-1 drop-shadow-[0_1.5px_0_#000]">{value}<span className="text-[11px] text-white/90 ml-0.5 font-bold drop-shadow-none">{unit}</span></span>
    </div>
  </div>
);

/** 角色立绘：兼容旧调用（只传服装），新调用可传外貌、年龄与性别（第 61 题） */
export const CartoonCharacter = (props: CharacterAvatarProps) => <CharacterAvatar {...props} />;

export interface RoleTabProps {
  /** 外貌（第 61 题） */
  appearance?: Appearance | null;
  onOpenShop?: () => void;
  onOpenBank?: () => void;
  onOpenWealthChart?: () => void;
  onOpenHospital?: () => void;
  onOpenGender?: () => void;
  onOpenCalendar?: () => void;
  onNextMonth?: () => void;
  onGoToBirthRegistration?: () => void;
  equippedClothing: string;
  coins: number;
  health?: number;
  gameYear?: number;
  gameMonth?: number;
  isRegistered?: boolean;
  gender?: string | null;
  age?: number;
  childrenCount?: number;
  /** 当前所患疾病名称 */
  diseaseName?: string;
  /** 正在服役的兵役状态 */
  militaryService?: MilitaryServiceState | null;
  /** 打开传承界面（角色去世后） */
  onOpenSuccession?: () => void;
}

export const RoleTab: React.FC<RoleTabProps> = ({
  onOpenShop,
  onOpenBank,
  onOpenWealthChart,
  onOpenHospital,
  onOpenGender,
  onOpenCalendar,
  onNextMonth,
  onGoToBirthRegistration,
  equippedClothing,
  coins,
  health = 100,
  gameYear = 1870,
  gameMonth = 1,
  isRegistered = false,
  gender,
  age = 8,
  appearance = null,
  childrenCount = 0,
  diseaseName,
  militaryService = null,
  onOpenSuccession,
}) => {
  const { t } = useTranslation('role');
  const formattedMonth = gameMonth < 10 ? `0${gameMonth}` : `${gameMonth}`;
  const isDeceased = isRegistered && health <= 0;
  const sovietEra = isSovietEra(gameYear, gameMonth);

  return (
    <div className="flex-1 overflow-y-auto bg-[#252632] pb-6 flex flex-col relative">
      <div className="relative w-full h-16 z-20 mb-12 drop-shadow-[0_4px_4px_rgba(0,0,0,0.25)] flex-shrink-0">
        <div className="absolute inset-0 flex">
          {[...Array(6)].map((_, i) => (
            <div key={i} className={`flex-1 h-full ${i % 2 === 0 ? 'bg-[#0f4b99]' : 'bg-[#1553a6]'} relative`}>
              <div className={`absolute -bottom-4 left-0 w-full h-8 rounded-b-full ${i % 2 === 0 ? 'bg-[#0f4b99]' : 'bg-[#1553a6]'}`}></div>
            </div>
          ))}
        </div>
        <div className="absolute inset-0 flex items-center justify-center pt-2 z-10">
          <span
            className="text-white text-3xl font-black tracking-widest"
            style={{
              textShadow:
                '-2px -2px 0 #072a66, 2px -2px 0 #072a66, -2px 2px 0 #072a66, 2px 2px 0 #072a66, 0 4px 6px rgba(0,0,0,0.6)',
            }}
          >
            {t('title')}
          </span>
        </div>
      </div>

      <div className="flex-1 flex flex-col items-center px-4 mt-2">
        <div
          onClick={onOpenCalendar}
          className="bg-[#2d2f3d] border-2 border-black rounded-xl px-6 py-2 flex flex-col items-center shadow-[0_4px_0_#000] mb-6 w-4/5 relative z-10 cursor-pointer active:scale-95 transition-transform"
          title={t('calendarHint')}
        >
          <span className={`text-xs font-bold mb-0.5 ${sovietEra ? 'text-red-300' : 'text-gray-400'}`}>
            {sovietEra ? t('sovietEra') : t('empire')}
          </span>
          <span className="text-white text-xl font-black font-mono tracking-widest">
            {gameYear}.{formattedMonth}
          </span>
          {militaryService && isRegistered && !isDeceased && (
            <span className="mt-1 text-[10px] font-black bg-amber-400 text-black px-2 py-0.5 rounded-full border border-black">
              {t('militaryBadge', { left: militaryService.monthsLeft })}
            </span>
          )}
        </div>

        {/* Character Display OR Unregistered Stone OR Deceased Memorial */}
        {!isRegistered ? (
          <div className="w-full max-w-sm flex flex-col items-center my-3 select-none">
            {/* Dignified Citizen Archive Monument */}
            <div className="w-full bg-[#363844] border-4 border-black rounded-t-[48px] rounded-b-xl p-6 shadow-[0_6px_0_#000] flex flex-col items-center text-center space-y-3 relative overflow-hidden">
              <div className="absolute top-0 inset-x-10 h-1.5 bg-white/10 rounded-b-full pointer-events-none" />

              {/* Stone Emblem */}
              <div className="w-14 h-14 bg-[#23252e] border-2 border-black rounded-full flex items-center justify-center shadow-[inset_0_2px_5px_rgba(0,0,0,0.6)]">
                <span className="text-2xl select-none opacity-85">📜</span>
              </div>

              {/* Dignified Inscription */}
              <div className="space-y-1 z-10 w-full px-2">
                <div className="text-gray-400 text-[11px] font-bold tracking-widest uppercase font-mono">
                  — CARONIA ARCHIVE —
                </div>
                <h3 className="text-gray-100 font-black text-base tracking-wider">
                  {t('noRecordTitle')}
                </h3>
                <p className="text-gray-300 text-xs font-bold leading-relaxed pt-0.5">
                  {t('noRecordDesc')}
                </p>
                <p className="text-gray-400 text-[11px] leading-snug pt-0.5">
                  {t('noRecordHint')}
                </p>
              </div>

              {/* Action Button */}
              <button
                type="button"
                onClick={onGoToBirthRegistration}
                className="w-full bg-[#fcd34d] hover:bg-[#fde047] text-black font-black text-xs py-3 rounded-xl border-2 border-black shadow-[0_3px_0_#000] active:translate-y-0.5 cursor-pointer flex items-center justify-center gap-1.5 transition-all mt-1"
              >
                <Sparkles size={16} className="text-amber-700 fill-amber-700" />
                <span>{t('goRegister')}</span>
              </button>
            </div>

            {/* Pedestal Base */}
            <div className="w-[104%] -mt-1.5 h-4 bg-[#252730] border-x-4 border-b-4 border-black rounded-b-xl shadow-[0_4px_0_#000] relative flex justify-center items-center">
              <div className="w-20 h-1 bg-black/40 rounded-full" />
            </div>
          </div>
        ) : isDeceased ? (
          <div className="w-full max-w-sm flex flex-col items-center my-3 select-none">
            {/* Solemn Deceased Memorial */}
            <div className="w-full bg-[#2c2e38] border-4 border-black rounded-t-[48px] rounded-b-xl p-6 shadow-[0_6px_0_#000] flex flex-col items-center text-center space-y-3 relative overflow-hidden">
              <div className="absolute top-0 inset-x-10 h-1.5 bg-white/10 rounded-b-full pointer-events-none" />

              <div className="w-14 h-14 bg-[#1e1f26] border-2 border-black rounded-full flex items-center justify-center shadow-[inset_0_2px_5px_rgba(0,0,0,0.6)]">
                <span className="text-2xl select-none opacity-85">🪦</span>
              </div>

              <div className="space-y-1 z-10 w-full px-2">
                <div className="text-gray-400 font-mono text-[11px] font-bold tracking-widest uppercase">
                  — R . I . P —
                </div>
                <h3 className="text-gray-100 font-black text-base tracking-wider">
                  {t('memorialTitle')}
                </h3>
                <p className="text-gray-300 text-xs font-bold leading-relaxed pt-0.5">
                  {t('memorialAge', { age })}
                </p>
                <p className="text-gray-400 text-[11px] leading-snug pt-0.5">
                  {t('memorialDesc')}
                </p>
                {onOpenSuccession && (
                  <button
                    onClick={onOpenSuccession}
                    className="mt-2 bg-amber-400 hover:bg-amber-300 text-black text-xs font-black px-4 py-2 rounded-xl border-2 border-black shadow-[0_3px_0_#000] cursor-pointer"
                  >
                    {t('inherit')}
                  </button>
                )}
              </div>
            </div>
            <div className="w-[104%] -mt-1.5 h-4 bg-[#1e1f26] border-x-4 border-b-4 border-black rounded-b-xl shadow-[0_4px_0_#000] relative flex justify-center items-center">
              <div className="w-20 h-1 bg-black/40 rounded-full" />
            </div>
          </div>
        ) : (
          <div className="relative mt-2 flex flex-col items-center">
            <div
              className="w-48 h-56 relative z-10 flex justify-center items-end pb-8 cursor-pointer active:scale-95 transition-transform group"
              onClick={onOpenShop}
              title={t('shopHint')}
            >
              <CartoonCharacter clothing={equippedClothing} appearance={appearance} age={isRegistered ? age : 25} gender={gender} />
            </div>

            <div className="absolute bottom-1 z-30 flex items-center gap-2 max-w-[92vw]">
              {onNextMonth && (
                <button
                  type="button"
                  onClick={onNextMonth}
                  className="bg-emerald-400 hover:bg-emerald-300 text-black font-black text-xs px-3.5 py-2 rounded-full border-2 border-black whitespace-nowrap shadow-[0_3px_0_#000] active:translate-y-0.5 cursor-pointer flex items-center gap-1.5 transition-all"
                  title={t('nextMonthHint')}
                >
                  <Calendar size={14} className="shrink-0" /> {t('nextMonth')}
                </button>
              )}
              <button
                type="button"
                onClick={onOpenShop}
                className="bg-yellow-400 hover:bg-yellow-300 text-black font-black text-xs px-3.5 py-2 rounded-full border-2 border-black whitespace-nowrap shadow-[0_3px_0_#000] active:translate-y-0.5 cursor-pointer flex items-center gap-1.5 transition-all"
              >
                <Store size={14} className="shrink-0" /> {t('changeOutfit')}
              </button>
            </div>
          </div>
        )}

        {/* Stats Grid */}
        <div className="w-full grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3 sm:gap-4 mt-8">
          <StatCard
            title={t('stats.age')}
            value={!isRegistered ? t('stats.unregistered') : isDeceased ? t('stats.ageDeceased', { age }) : age.toString()}
            unit={!isRegistered || isDeceased ? '' : t('stats.ageUnit')}
            color={!isRegistered ? 'bg-[#373b47]' : isDeceased ? 'bg-[#40434f]' : 'bg-[#4d6b8c]'}
            icon={<AgeIcon />}
          />
          <StatCard
            title={t('stats.gender')}
            value={isRegistered ? genderLabel(gender || '男') : t('stats.unregistered')}
            unit=""
            color={!isRegistered ? 'bg-[#373b47]' : 'bg-[#88508a]'}
            icon={<GenderIcon gender={isRegistered ? gender : null} />}
            onClick={onOpenGender}
          />
          <StatCard
            title={diseaseName && isRegistered && !isDeceased ? t('stats.healthSick', { disease: diseaseName }) : t('stats.health')}
            value={!isRegistered ? t('stats.inactive') : isDeceased ? t('stats.deceased') : health.toString()}
            unit={!isRegistered || isDeceased ? '' : '%'}
            color={!isRegistered ? 'bg-[#373b47]' : isDeceased ? 'bg-[#4a3234]' : 'bg-[#a63d40]'}
            icon={<HealthIcon />}
            onClick={isRegistered && !isDeceased ? onOpenHospital : undefined}
          />
          <StatCard
            title={t('stats.children')}
            value={!isRegistered ? t('stats.inactive') : String(childrenCount)}
            unit={!isRegistered ? '' : t('stats.childrenUnit')}
            color={!isRegistered ? 'bg-[#373b47]' : 'bg-[#6b4c8a]'}
            icon={<ChildIcon />}
          />
          <StatCard
            title={t('stats.assets')}
            value={!isRegistered ? t('stats.inactive') : isDeceased ? t('stats.inheritance', { amount: coins.toLocaleString() }) : coins.toLocaleString()}
            unit={!isRegistered ? '' : `${CURRENCY.symbol}`}
            color={!isRegistered ? 'bg-[#373b47]' : 'bg-[#ca8a04]'}
            icon={<WealthIcon />}
            onClick={isRegistered ? (onOpenWealthChart || onOpenBank) : undefined}
            className="col-span-2 sm:col-span-2 md:col-span-2 lg:col-span-2"
          />
        </div>
      </div>
    </div>
  );
};
