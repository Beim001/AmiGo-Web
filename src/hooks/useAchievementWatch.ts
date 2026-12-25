import React from 'react';
import type { Game } from './useGameState';
import {
  unlockAchievement,
  ACHIEVEMENTS,
  achievementText,
  earnsAncientCodex,
  earnsHeirloomCollector,
  earnsLicensedDriver,
  earnsNeet,
  earnsZhanguoBilingual,
  isAchievementActiveInSeason,
  ACHIEVEMENT_EVENT,
} from '../lib/achievements';
import i18n from '../i18n';
import { LAST_WORK_MONTH_KEY } from '../lib/monthly';
import { loadStored } from '../lib/storage';
import { CLOTHING } from '../data/clothing';
import { playSfx } from '../lib/audio';
import { getHeirlooms } from '../lib/family';
import { loadLicenses, loadVehicles } from '../lib/vehicles';
import { loadHistory as loadCourtHistory } from '../lib/court';
import { loadCriminalRecord } from '../lib/prison';

/**
 * 成就的自动检查：解锁时弹出提示，集齐全部成就时自动播放一次致谢名单；
 * 状态类成就（资产、婚姻、子女、年龄、房产等）随数据变化自动检查。
 * 由某个操作直接触发的成就仍在对应操作里解锁。
 */
export const useAchievementWatch = ({
  game,
  currentAge,
  showToast,
  autoPlayCreditsIfComplete,
}: {
  game: Game;
  currentAge: number;
  showToast: (msg: string) => void;
  autoPlayCreditsIfComplete: () => void;
}) => {
  const { isRegistered, coins, health, gameYear, gameMonth, ownedClothes, bankDeposit, family, simScore } = game.state;

  // 成就「啃老族」：去世时年满 NEET_MIN_AGE 岁，且这一世从没领过月薪或童工收入
  React.useEffect(() => {
    if (isRegistered && health <= 0 && earnsNeet(currentAge, loadStored<number | null>(LAST_WORK_MONTH_KEY, null), Number(localStorage.getItem('amigo_job_months_worked') || 0))) {
      unlockAchievement('neet');
    }
  }, [isRegistered, health, currentAge]);

  // 成就「时装秀」：集齐商城内的全部服饰（抽卡或购买得到）
  React.useEffect(() => {
    if (CLOTHING.every((c) => ownedClothes.includes(c.id))) unlockAchievement('fashion_show');
  }, [ownedClothes]);

  React.useEffect(() => {
    const onUnlock = (e: Event) => {
      const def = ACHIEVEMENTS.find((a) => a.id === (e as CustomEvent).detail);
      if (def) {
        playSfx('achievement');
        const { title, desc } = achievementText(def);
        showToast(i18n.t('app:toast.achievement', { title, desc }));
      }
      autoPlayCreditsIfComplete();
    };
    autoPlayCreditsIfComplete();
    window.addEventListener(ACHIEVEMENT_EVENT, onUnlock);
    return () => window.removeEventListener(ACHIEVEMENT_EVENT, onUnlock);
  }, []);

  React.useEffect(() => {
    if (!isRegistered) return;
    const lsArray = (key: string) => {
      try {
        const v = JSON.parse(localStorage.getItem(key) || '[]');
        return Array.isArray(v) ? v : [];
      } catch (e) {
        return [];
      }
    };
    unlockAchievement('born');
    if (coins + bankDeposit >= 1_000_000) unlockAchievement('rich');
    if (coins + bankDeposit >= 100_000_000) unlockAchievement('tycoon');
    if (family.spouse) unlockAchievement('married');
    if (family.children.length >= 4) unlockAchievement('big_family');
    if (currentAge >= 80 && health > 0 && isAchievementActiveInSeason('eighty')) {
      unlockAchievement('eighty');
    }
    if (simScore >= 100) unlockAchievement('sim_master');
    if (lsArray('amigo_owned_properties').length > 0) unlockAchievement('home');
    if (lsArray('amigo_permanent_residencies').length > 0) unlockAchievement('resident');
    if (lsArray('aminoac_travel_history').length >= 3) unlockAchievement('traveler');
    const ownedHeirlooms = getHeirlooms(family);
    const ownedHeirloomIds = ownedHeirlooms.map((item) => item.id);
    if (ownedHeirlooms.some((item) => item.source === '拍卖会')) {
      unlockAchievement('auction_win');
    }
    if (earnsHeirloomCollector(ownedHeirloomIds)) {
      unlockAchievement('heirloom_collector');
    }
    if (earnsZhanguoBilingual(ownedHeirloomIds)) {
      unlockAchievement('zhanguo_bilingual');
    }
    if (earnsAncientCodex(ownedHeirloomIds)) {
      unlockAchievement('ancient_codex');
    }
    if (earnsLicensedDriver(loadLicenses(), loadVehicles())) {
      unlockAchievement('licensed_driver');
    }
    const courtHistory = loadCourtHistory();
    if (courtHistory.some((verdict) => verdict.won)) {
      unlockAchievement('court_victory');
    }
    const acquittedAppeal = courtHistory.some(
      (verdict) =>
        verdict.won &&
        (verdict.kind === 'appeal' || verdict.verdictKey === 'appealWon' || verdict.verdictKey === 'appealWonComp'),
    );
    if (loadCriminalRecord() !== null || acquittedAppeal) {
      unlockAchievement('jail_survivor');
    }
    try {
      if (localStorage.getItem('amigo_stock_account_opened') === 'true') unlockAchievement('stock');
    } catch (e) {}
  }, [isRegistered, coins, bankDeposit, family, currentAge, health, simScore, gameYear, gameMonth]);
};
