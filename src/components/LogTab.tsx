import React, { useEffect, useRef, useState } from 'react';
import { LIFE_LOG_EVENT, LOG_CATEGORIES, LifeLogEntry, LogCategory, readLifeLog, resolveLifeLogText } from '../lib/lifeLog';
import { isPasswordUser } from '../lib/authClient';
import { isDevMockFeedEnabled } from '../lib/feedClient';
import type { AppUser } from '../lib/bilibiliToy';
import { buildSharedEventDraft } from '../lib/socialPost';
import { SocialFeedPanel } from './feed/SocialFeedPanel';
import type { PendingShareDraft } from './feed/PostComposer';
import {
  Baby,
  GraduationCap,
  Crown,
  Building2,
  Briefcase,
  Heart,
  Wallet,
  Gem,
  Plane,
  HeartPulse,
  Landmark,
  Share2,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';

// 日志分类的图标与颜色（undefined.md 第 15 题 A）
const CATEGORY_STYLE: Record<LogCategory, { icon: React.ElementType; color: string }> = {
  成长: { icon: Baby, color: '#d69e9e' },
  事业: { icon: Briefcase, color: '#9eaad6' },
  财富: { icon: Wallet, color: '#d6c99e' },
  出行: { icon: Plane, color: '#9ec2d6' },
  健康: { icon: HeartPulse, color: '#d6a59e' },
  大事: { icon: Landmark, color: '#b09ed6' },
};

type CategoryKey = 'growth' | 'career' | 'wealth' | 'travel' | 'health' | 'milestone' | 'achievement' | 'turning';
type SampleKey = 's1' | 's2' | 's3' | 's4' | 's5' | 's6' | 's7' | 's8';

// 内部值保持中文以兼容已有存档，界面显示时再映射到翻译键
const CATEGORY_LABEL_KEY: Record<string, CategoryKey> = {
  成长: 'growth',
  事业: 'career',
  财富: 'wealth',
  出行: 'travel',
  健康: 'health',
  大事: 'milestone',
  成就: 'achievement',
  转折: 'turning',
};

const SAMPLE_LOG_META: Array<{
  id: string;
  key: SampleKey;
  age: number;
  year: string;
  category: string;
  icon: React.ElementType;
  color: string;
}> = [
  { id: '1', key: 's1', age: 0, year: '1870.01', category: '成长', icon: Baby, color: '#d69e9e' },
  { id: '2', key: 's2', age: 6, year: '1876.09', category: '成长', icon: GraduationCap, color: '#9eaad6' },
  { id: '3', key: 's3', age: 12, year: '1882.04', category: '成就', icon: Crown, color: '#d6c99e' },
  { id: '4', key: 's4', age: 18, year: '1888.06', category: '转折', icon: Building2, color: '#9ec2d6' },
  { id: '5', key: 's5', age: 22, year: '1892.07', category: '事业', icon: Briefcase, color: '#a3a9b3' },
  { id: '6', key: 's6', age: 25, year: '1895.10', category: '成就', icon: Heart, color: '#d6a59e' },
  { id: '7', key: 's7', age: 28, year: '1898.03', category: '转折', icon: Wallet, color: '#d6c99e' },
  { id: '8', key: 's8', age: 30, year: '1900.01', category: '成就', icon: Gem, color: '#b09ed6' },
];

export interface LogTabProps {
  /** 未办理出生登记时展示示例日志 */
  isRegistered: boolean;
  /** 当前登录账号，用于在动态墙初始判断发帖权限 */
  authUser?: AppUser | null;
}

interface LogView {
  id: string;
  age: string;
  year: string;
  title: string;
  category: string;
  desc: string;
  icon: React.ElementType;
  color: string;
  tag: string;
  shareSource?: {
    year: number;
    month: number;
    category: string;
    title: string;
    desc: string;
  };
}

// 筛选项“全部”的取值；其余取值是日志分类本身（存档中的数据，保持原文）
const ALL = 'all';

type LogSubTab = 'life' | 'feed';

export const LogTab: React.FC<LogTabProps> = ({ isRegistered, authUser }) => {
  const { t } = useTranslation('log');
  const { t: tFeed } = useTranslation('feed');
  const [subTab, setSubTab] = useState<LogSubTab>('life');
  const [filter, setFilter] = useState(ALL);
  const [entries, setEntries] = useState<LifeLogEntry[]>(readLifeLog);
  const [pendingShare, setPendingShare] = useState<PendingShareDraft | null>(null);
  const shareTokenRef = useRef(0);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  // 其他界面写入日志时刷新
  useEffect(() => {
    const refresh = () => setEntries(readLifeLog());
    window.addEventListener(LIFE_LOG_EVENT, refresh);
    return () => window.removeEventListener(LIFE_LOG_EVENT, refresh);
  }, []);

  const categoryLabel = (cat: string) => {
    const key = CATEGORY_LABEL_KEY[cat];
    return key ? t(`categories.${key}`) : cat;
  };

  const showingSamples = !isRegistered;
  const allLogs: LogView[] = showingSamples
    ? SAMPLE_LOG_META.map((item) => ({
        id: item.id,
        age: t('age', { age: item.age }),
        year: item.year,
        title: t(`samples.${item.key}.title`),
        category: item.category,
        desc: t(`samples.${item.key}.desc`),
        icon: item.icon,
        color: item.color,
        tag: t(`samples.${item.key}.tag`),
      }))
    : [...entries].reverse().map((e) => {
        const resolved = resolveLifeLogText(e, t);
        return {
          id: e.id,
          age: t('age', { age: e.age }),
          year: `${e.year}.${e.month < 10 ? '0' + e.month : e.month}`,
          title: resolved.title,
          category: e.category,
          desc: resolved.desc,
          icon: CATEGORY_STYLE[e.category]?.icon ?? Gem,
          color: CATEGORY_STYLE[e.category]?.color ?? '#a3a9b3',
          tag: categoryLabel(e.category),
          shareSource: {
            year: e.year,
            month: e.month,
            category: e.category,
            title: resolved.title,
            desc: resolved.desc,
          },
        };
      });
  const categories = showingSamples ? [ALL, '成长', '成就', '转折', '事业'] : [ALL, ...LOG_CATEGORIES];
  const filteredLogs = filter === ALL ? allLogs : allLogs.filter((item) => item.category === filter);

  const initialCanPost = isDevMockFeedEnabled() || (isPasswordUser(authUser) && authUser?.emailVerified === true);
  const authKey = `${authUser?.uid ?? ''}:${authUser?.emailVerified ? '1' : '0'}`;

  const clearPendingShare = React.useCallback(() => setPendingShare(null), []);

  const handleShareEntry = (source: NonNullable<LogView['shareSource']>) => {
    shareTokenRef.current += 1;
    setPendingShare({
      token: shareTokenRef.current,
      draft: buildSharedEventDraft(source),
    });
    setSubTab('feed');
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }
  };

  return (
    <div ref={scrollContainerRef} className="flex-1 overflow-y-auto bg-[#252632] pb-6 flex flex-col relative">
      {/* Log Header Bar */}
      <div className="bg-[#4c3266] text-white text-center py-3 font-bold text-xl border-b-4 border-[#2d1e3e] relative z-20 shadow-lg flex-shrink-0">
        <div className="absolute inset-0 flex justify-center items-center opacity-30 pointer-events-none overflow-hidden">
          <div className="w-24 h-24 border-[6px] border-black rounded-full absolute -top-8 left-10"></div>
          <div className="w-32 h-32 border-[6px] border-black rounded-full absolute -bottom-16 right-0"></div>
        </div>
        <span className="relative z-10 drop-shadow-[0_2px_0_#000] font-black tracking-widest text-2xl">
          {subTab === 'life' ? t('title') : tFeed('tabs.feed')}
        </span>
      </div>

      {/* Sub-tab Switcher: Life Log / Social Feed */}
      <div className="px-4 pt-3 pb-1 relative z-10 flex-shrink-0">
        <div className="grid grid-cols-2 bg-[#1b1c25] p-1 rounded-xl border-2 border-black gap-1 shadow-[0_2px_0_#000]">
          <button
            type="button"
            onClick={() => setSubTab('life')}
            className={`py-1.5 text-xs font-black rounded-lg border transition-all cursor-pointer ${
              subTab === 'life'
                ? 'bg-yellow-400 text-black border-black shadow-[0_1px_0_#000]'
                : 'text-gray-400 border-transparent hover:text-white'
            }`}
          >
            {tFeed('tabs.lifeLog')}
          </button>
          <button
            type="button"
            onClick={() => setSubTab('feed')}
            className={`py-1.5 text-xs font-black rounded-lg border transition-all cursor-pointer ${
              subTab === 'feed'
                ? 'bg-yellow-400 text-black border-black shadow-[0_1px_0_#000]'
                : 'text-gray-400 border-transparent hover:text-white'
            }`}
          >
            {tFeed('tabs.feed')}
          </button>
        </div>
      </div>

      {subTab === 'feed' ? (
        <SocialFeedPanel
          pendingShare={pendingShare}
          initialCanPost={initialCanPost}
          authKey={authKey}
          onClearPendingShare={clearPendingShare}
        />
      ) : (
        <>
          {/* Category Filter Pills */}
          <div className="px-4 pt-2 pb-1 flex gap-2 overflow-x-auto no-scrollbar relative z-10 flex-shrink-0">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setFilter(cat)}
                className={`px-3 py-1 rounded-full text-xs font-black border-2 border-black whitespace-nowrap transition-all shadow-[0_2px_0_#000] active:translate-y-0.5 ${
                  filter === cat
                    ? 'bg-yellow-400 text-black'
                    : 'bg-[#3b3c4d] text-gray-300 hover:bg-[#47485c]'
                }`}
              >
                {cat === ALL ? t('all') : categoryLabel(cat)}
              </button>
            ))}
          </div>

          {showingSamples && (
            <div className="mx-4 mt-2 bg-[#1b1c25] border-2 border-black rounded-xl px-3 py-2 text-[11px] font-bold text-gray-300">
              {t('sampleHint')}
            </div>
          )}
          {!showingSamples && filteredLogs.length === 0 && (
            <div className="mx-4 mt-6 text-center text-gray-400 text-xs font-bold">
              {entries.length === 0 ? t('emptyLife') : t('emptyCategory')}
            </div>
          )}

          {/* Life Timeline with Dotted Connection Line */}
          <div className="p-4 relative">
            {/* Vertical Dotted Path */}
            <div className="absolute left-9 top-8 bottom-8 w-0.5 border-l-[3px] border-dashed border-[#facc15]/80 pointer-events-none"></div>

            <div className="space-y-5 relative">
              {filteredLogs.map((item) => (
                <div key={item.id} className="flex items-start gap-3 relative z-10 group">
                  {/* Dotted Node Circle */}
                  <div
                    className="w-10 h-10 rounded-full border-2 border-black flex items-center justify-center flex-shrink-0 shadow-[0_3px_0_#000] relative z-10 mt-1"
                    style={{ backgroundColor: item.color }}
                  >
                    <item.icon
                      size={20}
                      className="text-white drop-shadow-[0_1.5px_0_#000]"
                      strokeWidth={2.5}
                    />
                    {/* Horizontal Dotted Connector */}
                    <div className="absolute -right-3 top-1/2 -translate-y-1/2 w-3 border-t-[2.5px] border-dashed border-[#facc15]"></div>
                  </div>

                  {/* Timeline Card */}
                  <div className="flex-1 bg-[#2d2f3d] border-2 border-black rounded-xl p-3 shadow-[0_4px_0_#000] relative hover:translate-x-0.5 transition-transform">
                    <div className="flex justify-between items-center mb-1 gap-2">
                      <div className="flex items-center gap-1.5">
                        <span className="bg-yellow-400 text-black font-black text-xs px-2 py-0.5 rounded border border-black shadow-[0_1px_0_#000]">
                          {item.age}
                        </span>
                        <span className="text-gray-400 text-[11px] font-bold">{item.year}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-black text-white bg-black/50 px-2 py-0.5 rounded border border-black">
                          {item.tag}
                        </span>
                        {item.shareSource && (
                          <button
                            type="button"
                            onClick={() => handleShareEntry(item.shareSource!)}
                            className="text-[10px] font-black text-black bg-yellow-400 hover:bg-yellow-300 px-2 py-0.5 rounded border border-black shadow-[0_1px_0_#000] active:translate-y-0.5 flex items-center gap-1 cursor-pointer"
                          >
                            <Share2 size={11} />
                            {tFeed('shareButton')}
                          </button>
                        )}
                      </div>
                    </div>
                    <h3 className="text-white font-black text-base mt-1 drop-shadow-[0_1px_0_#000]">
                      {item.title}
                    </h3>
                    <p className="text-gray-300 font-bold text-xs leading-relaxed mt-1">
                      {item.desc}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
};
