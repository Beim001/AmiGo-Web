import React, { useEffect, useRef, useState } from 'react';
import type { Game } from './useGameState';
import type { MaintenanceApi } from './useMaintenance';
import type { DiseaseInfo } from '../lib/disease';
import type { SocialClass } from '../lib/lineage';
import { MARRIAGE_FEE } from '../lib/family';
import { currentSeason } from '../data/seasons';
import { loadStored, saveStored } from '../lib/storage';
import { useSimpleAutoHandle } from './useSimpleAutoHandle';
import { useSimpleCards } from './useSimpleCards';
import { useSimpleStocks } from './useSimpleStocks';
import i18n from '../i18n';

// 简洁模式（面向 7 岁儿童的一屏界面，与完整模式共用存档）：
// 组合月度自动事务、人生节点卡片、一键炒股、连续推进与开发工具智能快进。

const USED_SIMPLE_KEY = 'amigo_used_simple_mode';

export const useSimpleMode = ({
  game,
  simpleMode,
  toast,
  showToast,
  handleNextMonth,
  currentAge,
  playerOccupation,
  currentDisease,
  familyClass,
  changeReputation,
  gainRecoveryImmunity,
  maintenance,
  handleSuccession,
  handleResetLife,
  smartFastForward,
  fastForwardRemaining,
  setFastForwardRemaining,
}: {
  game: Game;
  /** 简洁模式开关 */
  simpleMode: boolean;
  /** 当前提示条文字：从中取出最近一次月度结算明细 */
  toast: string | null;
  showToast: (msg: string) => void;
  handleNextMonth: () => void;
  currentAge: number;
  playerOccupation: string;
  currentDisease: DiseaseInfo | null;
  familyClass: SocialClass;
  changeReputation: (delta: number) => void;
  gainRecoveryImmunity: (diseaseId: string) => boolean;
  maintenance: Pick<MaintenanceApi, 'maintenanceLog' | 'recordAutoMaintenance'>;
  handleSuccession: (heirId: string, keepRecords: boolean, retire?: boolean, coup?: boolean) => void;
  handleResetLife: () => void;
  /** 开发测试工具：快进时智能安排 */
  smartFastForward: boolean;
  fastForwardRemaining: number;
  setFastForwardRemaining: React.Dispatch<React.SetStateAction<number>>;
}) => {
  const { isRegistered, coins, health, gameYear, gameMonth } = game.state;

  // 这一世用过简洁模式：排行榜上标「偷懒」，重开人生后清除
  const [usedSimpleMode, setUsedSimpleMode] = useState<boolean>(() => loadStored<boolean>(USED_SIMPLE_KEY, false));
  useEffect(() => saveStored(USED_SIMPLE_KEY, usedSimpleMode), [usedSimpleMode]);
  useEffect(() => {
    if (simpleMode && isRegistered && !usedSimpleMode) {
      setUsedSimpleMode(true);
    }
  }, [simpleMode, isRegistered, usedSimpleMode]);

  const [simpleAutoNotes, setSimpleAutoNotes] = useState<string[]>([]);
  // 最近一次月度结算的提示（渲染时从提示文字中取，避免在副作用里连锁更新状态）
  const simpleMonthNotesRef = useRef<string[]>([]);
  if (toast && (toast.startsWith('🗓️') || toast.startsWith(i18n.t('app:toast.crisisTag')))) {
    simpleMonthNotesRef.current = toast
      .split('｜')
      .map((item) => item.trim())
      .filter(Boolean);
  }
  const simpleMonthNotes = simpleMonthNotesRef.current;

  const [simpleAdvancePending, setSimpleAdvancePending] = useState(false);

  // 自动处理完当月事务、界面用新状态重新渲染后再推进月份，避免月度结算读到旧状态
  useEffect(() => {
    if (!simpleAdvancePending) {
      return;
    }
    const timer = setTimeout(() => {
      setSimpleAdvancePending(false);
      handleNextMonth();
    }, 0);
    return () => clearTimeout(timer);
  }, [simpleAdvancePending]);

  const { runAutoHandle } = useSimpleAutoHandle({
    game,
    currentAge,
    playerOccupation,
    currentDisease,
    familyClass,
    gainRecoveryImmunity,
    maintenance,
  });

  const { simpleCard, simpleSpouseCandidates, handleSimpleChoose, handleSimpleLater } = useSimpleCards({
    game,
    currentAge,
    playerOccupation,
    familyClass,
    showToast,
    changeReputation,
    handleSuccession,
    handleResetLife,
  });

  const { stockOpenedNow, simpleStock, handleSimpleBuyStocks, handleSimpleSellStocks } = useSimpleStocks(game, showToast);

  // 连续推进剩余月数（过半年、一年、十年）
  const [simpleRemaining, setSimpleRemaining] = useState(0);
  const season = currentSeason();
  const seasonEndMonth = season.endGameMonth ?? 12;
  const atSeasonEnd =
    season.endGameYear !== undefined &&
    (gameYear > season.endGameYear || (gameYear === season.endGameYear && gameMonth >= seasonEndMonth));

  const handleSimpleNextMonth = () => {
    if (!isRegistered) {
      return;
    }
    if (atSeasonEnd) {
      setSimpleRemaining(0);
      handleNextMonth();
      return;
    }
    const notes = runAutoHandle();
    setSimpleAutoNotes(notes);
    simpleMonthNotesRef.current = [];
    setSimpleAdvancePending(true);
  };

  // 连续推进遇到需要选择的卡片、角色去世或赛季结束时停下
  useEffect(() => {
    if (simpleRemaining <= 0 || simpleAdvancePending) {
      return;
    }
    if (!isRegistered || health <= 0 || simpleCard || atSeasonEnd) {
      setSimpleRemaining(0);
      return;
    }
    const timer = setTimeout(() => {
      handleSimpleNextMonth();
      setSimpleRemaining((n) => Math.max(0, n - 1));
    }, 0);
    return () => clearTimeout(timer);
  }, [simpleRemaining, simpleAdvancePending, gameYear, gameMonth, health]);

  // 开发测试工具快进的「智能安排」：每步要么替玩家决策，要么推进一个月，避免同一步状态覆盖
  const [smartTick, setSmartTick] = useState(0);
  useEffect(() => {
    if (!smartFastForward || fastForwardRemaining <= 0 || simpleAdvancePending) {
      return;
    }
    if (!isRegistered || health <= 0) {
      setFastForwardRemaining(0);
      return;
    }
    const timer = setTimeout(() => {
      const card = simpleCard;
      if (card && card.kind !== 'heir') {
        let choice: string | undefined = card.choices[0]?.id;
        if (card.kind === 'marriage') {
          const idx = simpleSpouseCandidates.findIndex((c) => !(c.traits ?? []).includes('infertile'));
          choice = idx >= 0 ? String(idx) : undefined;
        }
        if (choice !== undefined && !(card.kind === 'marriage' && coins < MARRIAGE_FEE)) {
          handleSimpleChoose(card, choice);
        } else {
          handleSimpleLater(card);
        }
        setSmartTick((t) => t + 1);
        return;
      }
      handleSimpleNextMonth();
      setFastForwardRemaining((n) => Math.max(0, n - 1));
    }, 0);
    return () => clearTimeout(timer);
  }, [smartFastForward, fastForwardRemaining, simpleAdvancePending, smartTick, gameYear, gameMonth, health]);

  return {
    usedSimpleMode,
    setUsedSimpleMode,
    simpleAutoNotes,
    simpleMonthNotes,
    handleSimpleNextMonth,
    simpleCard,
    handleSimpleChoose,
    simpleRemaining,
    setSimpleRemaining,
    handleSimpleLater,
    stockOpenedNow,
    simpleStock,
    handleSimpleBuyStocks,
    handleSimpleSellStocks,
  };
};

export type SimpleModeApi = ReturnType<typeof useSimpleMode>;
