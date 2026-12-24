import React from 'react';
import { GOD_COINS } from '../lib/testCode';
import { markSeasonCheat, seasonScore, readSeasonSimPoints, isSeasonLazy } from '../lib/season';
import { markServerSeasonCheat, submitSeasonScore } from '../lib/authClient';
import { currentSeason } from '../data/seasons';
import { readAchievements, unlockAllForTesting } from '../lib/achievements';
import type { ActiveDisease } from '../lib/disease';
import i18n from '../i18n';

// 测试兑换码：无限卢布、无限健康与寿命，立即解锁全部成就；本赛季成绩由服务器永久排除。
// 正式模式下兑换前必须已登录已验证邮箱账号并先在服务器写入 cheat = 1；仅开发跳过登录模式允许离线本地兑换。

const isDevSkipAuth = () => import.meta.env.DEV && import.meta.env.VITE_SKIP_AUTH === 'true';

export const useGodMode = ({ godMode, setGodMode, coins, setCoins, health, setHealth, isRegistered, setDisease, cloud, familyClass, autoPlayCreditsIfComplete }: {
  godMode: boolean;
  setGodMode: React.Dispatch<React.SetStateAction<boolean>>;
  coins: number;
  setCoins: React.Dispatch<React.SetStateAction<number>>;
  health: number;
  setHealth: React.Dispatch<React.SetStateAction<number>>;
  isRegistered: boolean;
  setDisease: React.Dispatch<React.SetStateAction<ActiveDisease | null>>;
  /** 已验证的邮箱账号才能在服务器登记作弊标记并上榜 */
  cloud: { enabled: boolean };
  familyClass: { id: string };
  autoPlayCreditsIfComplete: () => void;
}) => {
  // 无限现金与健康：低于上限时自动补满
  React.useEffect(() => {
    if (!godMode) {
      return;
    }
    if (coins < GOD_COINS) {
      setCoins(GOD_COINS);
    }
    if (isRegistered && health < 100) {
      setHealth(100);
    }
  }, [godMode, coins, health, isRegistered, setCoins, setHealth]);

  const activateGodMode = async (): Promise<string> => {
    if (!isDevSkipAuth()) {
      if (!cloud.enabled) {
        return i18n.t('profile:cdkeyToast.testCodeLoginRequired');
      }
      try {
        await markServerSeasonCheat();
      } catch (err) {
        console.warn('[赛季] 兑换测试码前向服务器登记作弊标记失败，已拒绝激活', err);
        return i18n.t('profile:cdkeyToast.testCodeOffline');
      }
    }

    setGodMode(true);
    setCoins((c) => Math.max(c, GOD_COINS));
    setHealth(100);
    setDisease(null);
    markSeasonCheat();
    const added = unlockAllForTesting();
    if (cloud.enabled) {
      submitSeasonScore({
        season: currentSeason().id,
        score: seasonScore(readAchievements(), readSeasonSimPoints(), familyClass.id),
        completedMs: null,
        lazy: isSeasonLazy(),
        cheat: true,
      }).catch((err) => console.warn('[赛季] 上报测试兑换码标记失败', err));
    }
    autoPlayCreditsIfComplete();
    return i18n.t('game:godMode', { added });
  };

  return { activateGodMode };
};
