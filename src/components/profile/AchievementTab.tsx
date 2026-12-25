import React from 'react';
import {
  Gem,
  Crown,
  Plane,
  Globe,
  Baby,
  Hospital,
  TrendingUp,
  Home,
  Heart,
  Users,
  Scroll,
  GitFork,
  Gift,
  Trophy,
  Star,
  Flower2,
  HandHeart,
  Frown,
  Shirt,
  Scissors,
  Soup,
  Sofa,
  Gavel,
  Landmark,
  BookOpen,
  Library,
  Car,
  Medal,
  Scale,
  KeyRound,
} from 'lucide-react';
import { CurrencyIcon } from '../CurrencyIcon';
import {
  readAchievements,
  ACHIEVEMENTS,
  activeAchievementsForSeason,
  isSeasonReached,
  achievementText,
  formatRealTime,
  type AchievementDef,
} from '../../lib/achievements';
import type { ProfileModalProps } from '../ProfileModal';
import { useTranslation } from 'react-i18next';

// 「成就勋章」标签页：完成时间为现实时间，跨人生保留；集齐后可播放致谢名单

export const AchievementTab = ({ onPlayCredits }: Pick<ProfileModalProps, 'onPlayCredits'>) => {
  const { t } = useTranslation('profile');
  const record = readAchievements();
  const icons: Record<AchievementDef['icon'], React.ElementType> = {
    baby: Baby,
    coins: CurrencyIcon,
    home: Home,
    heart: Heart,
    users: Users,
    gift: Gift,
    gem: Gem,
    crown: Crown,
    chart: TrendingUp,
    plane: Plane,
    globe: Globe,
    hospital: Hospital,
    cake: Star,
    tree: GitFork,
    trophy: Trophy,
    scroll: Scroll,
    handheart: HandHeart,
    flower: Flower2,
    frown: Frown,
    shirt: Shirt,
    scissors: Scissors,
    soup: Soup,
    sofa: Sofa,
    gavel: Gavel,
    landmark: Landmark,
    bookopen: BookOpen,
    library: Library,
    car: Car,
    medal: Medal,
    scale: Scale,
    key: KeyRound,
  };
  const activeList = activeAchievementsForSeason();
  const done = activeList.filter((a) => record[a.id]).length;
  const ordered = [
    ...activeList,
    ...ACHIEVEMENTS.filter((a) => !isSeasonReached(a.minSeason)),
  ];
  return (
    <div className="space-y-3">
      <div className="bg-[#2d2f3d] border-2 border-black rounded-2xl p-3 shadow-[0_3px_0_#000] flex items-center justify-between">
        <span className="text-white font-black text-xs">{t('achievement.progress', { done, total: activeList.length })}</span>
        {done === activeList.length ? (
          <button
            onClick={onPlayCredits}
            className="bg-yellow-400 hover:bg-yellow-300 text-black text-[10px] font-black px-2.5 py-1 rounded-lg border-2 border-black cursor-pointer"
          >
            {t('achievement.playCredits')}
          </button>
        ) : (
          <span className="text-[10px] text-gray-400 font-bold">{t('achievement.creditsLocked')}</span>
        )}
      </div>
      {ordered.map((ach) => {
        const available = isSeasonReached(ach.minSeason);
        const at = available ? record[ach.id] : undefined;
        const Icon = icons[ach.icon];
        const { title, desc } = achievementText(ach);
        return (
          <div
            key={ach.id}
            className={`border-2 border-black rounded-2xl p-3 flex items-center gap-3 shadow-[0_3px_0_#000] ${at ? 'bg-[#2d2f3d]' : available ? 'bg-[#21232e] opacity-75' : 'bg-[#1b1d27] opacity-55'}`}
          >
            <div className={`w-11 h-11 rounded-xl border-2 border-black flex items-center justify-center flex-shrink-0 shadow-[0_2px_0_#000] ${at ? 'bg-yellow-400 text-black' : 'bg-gray-700 text-gray-400'}`}>
              <Icon size={22} strokeWidth={2.5} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-white font-black text-xs">{title}</h4>
                <span className={`text-[9px] font-black px-1.5 py-0.5 rounded border border-black shrink-0 ${at ? 'bg-emerald-900/80 text-emerald-300' : available ? 'bg-gray-800 text-gray-400' : 'bg-indigo-950/90 text-indigo-200'}`}>
                  {at ? t('achievement.unlocked') : available ? t('achievement.locked') : t('achievement.futureSeason', { season: ach.minSeason })}
                </span>
              </div>
              <p className="text-gray-300 text-[11px] font-bold mt-0.5">{desc}</p>
              <div className="text-[10px] text-gray-400 font-mono mt-1">
                {at
                  ? t('achievement.achievedAt', { time: formatRealTime(at) })
                  : available
                    ? t('achievement.notAchieved')
                    : t('achievement.futureSeasonHint', { season: ach.minSeason })}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};
