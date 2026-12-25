import { useCallback, useEffect, useState } from 'react';
import type { Game } from './useGameState';
import { CURRENCY } from '../data/seasons';
import { addLifeLog } from '../lib/lifeLog';
import { loadStored, saveStored } from '../lib/storage';
import { FERTILITY_TRAITS, MAINTENANCE_COST, fertileMaxAge, rollMaintenance, traitById, traitText } from '../lib/traits';
import i18n from '../i18n';

const MAINTENANCE_LOG_KEY = 'amigo_maintenance_log';

/** 医院手动保养与简洁模式自动保养共用的状态与接口 */
export interface MaintenanceApi {
  maintenanceLog: Record<string, number>;
  recordAutoMaintenance: (maintained: Record<string, number>) => void;
  resetMaintenanceLog: () => void;
  handleMaintenance: (target: 'self' | 'spouse') => string;
  fertilityText: string;
}

/**
 * 保养系统状态与操作：记录每人最近一次保养月份，供完整模式医院手动保养与简洁模式自动保养共用。
 */
export const useMaintenance = (game: Game): MaintenanceApi => {
  const { isRegistered, gender, coins, gameYear, gameMonth, family, playerTraits } = game.state;
  const { setCoins, setFamily, setPlayerTraits } = game.setters;

  // 对象（self / spouse / 子嗣 id）到最近一次保养月份索引（年 × 12 + 月）的映射
  const [maintenanceLog, setMaintenanceLog] = useState<Record<string, number>>(() =>
    loadStored<Record<string, number>>(MAINTENANCE_LOG_KEY, {}),
  );
  useEffect(() => saveStored(MAINTENANCE_LOG_KEY, maintenanceLog), [maintenanceLog]);

  const recordAutoMaintenance = useCallback((maintained: Record<string, number>) => {
    setMaintenanceLog((prev) => ({ ...prev, ...maintained }));
  }, []);

  const resetMaintenanceLog = useCallback(() => {
    setMaintenanceLog({});
  }, []);

  const handleMaintenance = (target: 'self' | 'spouse'): string => {
    if (!isRegistered) {
      return i18n.t('simple:maintenance.notRegistered');
    }
    const spouse = family.spouse;
    if (target === 'spouse' && !spouse) {
      return i18n.t('simple:maintenance.noSpouse');
    }
    const current = target === 'self' ? playerTraits : (spouse?.traits ?? []);
    if (FERTILITY_TRAITS.every((id) => current.includes(id))) {
      return i18n.t('simple:maintenance.maxed');
    }
    const who = target === 'self' ? i18n.t('simple:you') : spouse!.name;
    const monthKey = gameYear * 12 + gameMonth;
    if ((maintenanceLog[target] ?? 0) === monthKey) {
      return i18n.t('simple:maintenance.alreadyThisMonth', { who });
    }
    if (coins < MAINTENANCE_COST) {
      return i18n.t('simple:maintenance.noMoney', { cost: MAINTENANCE_COST.toLocaleString(), symbol: CURRENCY.symbol });
    }
    setCoins((prev) => prev - MAINTENANCE_COST);
    setMaintenanceLog((prev) => ({ ...prev, [target]: monthKey }));
    const rolled = rollMaintenance(current);
    if (!rolled.gained) {
      addLifeLog('健康', '保养调理', `为${who}做了一次保养，这次没有明显效果。`, undefined, {
        key: 'maintenanceNoEffect',
        params: { who: target === 'self' ? '__self__' : who },
      });
      return i18n.t('simple:maintenance.noEffect', { who, cost: MAINTENANCE_COST.toLocaleString(), symbol: CURRENCY.symbol });
    }
    if (target === 'self') {
      setPlayerTraits(rolled.traits);
    } else {
      setFamily((prev) => (prev.spouse ? { ...prev, spouse: { ...prev.spouse, traits: rolled.traits } } : prev));
    }
    const zhName = traitById(rolled.gained)?.name ?? rolled.gained;
    const localizedTrait = traitText(rolled.gained).name;
    addLifeLog('健康', `保养获得「${zhName}」`, `${who}通过保养获得了「${zhName}」，生育年龄上限延长。`, undefined, {
      key: 'maintenanceGained',
      params: { who: target === 'self' ? '__self__' : who, traitId: rolled.gained, trait: zhName },
    });
    return i18n.t('simple:maintenance.gained', { who, trait: localizedTrait });
  };

  const fertilityText = isRegistered
    ? family.spouse
      ? i18n.t('simple:maintenance.fertilityWithSpouse', {
          age: fertileMaxAge(gender, playerTraits),
          spouse: family.spouse.name,
          spouseAge: fertileMaxAge(family.spouse.gender, family.spouse.traits),
        })
      : i18n.t('simple:maintenance.fertility', { age: fertileMaxAge(gender, playerTraits) })
    : '';

  return {
    maintenanceLog,
    recordAutoMaintenance,
    resetMaintenanceLog,
    handleMaintenance,
    fertilityText,
  };
};
