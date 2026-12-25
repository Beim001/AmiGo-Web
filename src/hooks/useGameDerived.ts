import { useEffect, useMemo } from 'react';
import type { Game } from './useGameState';
import { buildFamilyMembers, getCurios, getHeirlooms, getOrigin, type FamilyMemberView, type FamilyOrigin } from '../lib/family';
import { randomAppearance, applyBeauty, BEAUTY_TRAIT } from '../lib/appearance';
import { classById, idleOccupationLabel, rollPlayerLifespan, type SocialClass } from '../lib/lineage';
import { diseaseInfo, type DiseaseInfo } from '../lib/disease';
import { effectiveFamilyInfluence, familyCohesion as familyCohesionOf, familyNetWorth, rankFamilies } from '../lib/familyRank';
import { curiosValue, heirloomById, heirloomsValue } from '../lib/heirlooms';
import { kinIncomeTotal } from '../lib/kinJobs';
import { militaryOccupationLabel } from '../lib/historicalEvents';
import { JOB_POSITIONS, jobText, readCurrentJobId } from '../components/JobModal';

/** 由核心游戏状态计算出的派生只读视图 */
export interface GameDerived {
  currentAge: number;
  currentDisease: DiseaseInfo | null;
  familyOrigin: FamilyOrigin;
  familyClass: SocialClass;
  playerOccupation: string;
  familyMembersView: FamilyMemberView[];
  familyCohesion: number;
  familyWealth: number;
  familyInfluence: number;
  familyRanking: ReturnType<typeof rankFamilies>;
}

/**
 * 集中计算游戏派生状态，并补全旧存档缺失的角色名持久化、外貌与寿命字段。
 */
export const useGameDerived = (game: Game): GameDerived => {
  const {
    isRegistered,
    gender,
    birthRegisteredYear,
    playerName,
    coins,
    gameYear,
    gameMonth,
    bankDeposit,
    bankLoan,
    family,
    disease,
    playerTraits,
    reputation,
    guardianship,
    militaryService,
    appearance,
    playerLifespan,
  } = game.state;
  const { setAppearance, setPlayerLifespan } = game.setters;

  // 年龄可小于 8 岁（年幼的子嗣继承家业时）
  const currentAge = isRegistered ? Math.max(0, 8 + gameYear - birthRegisteredYear) : 8;
  const currentDisease = useMemo(() => diseaseInfo(disease), [disease]);
  const familyOrigin = useMemo(() => getOrigin(family), [family]);
  const familyClass = useMemo(() => classById(familyOrigin.classId), [familyOrigin.classId]);

  // 角色名持久化（改名、继承后刷新页面仍保留）
  useEffect(() => {
    if (!isRegistered) {
      return;
    }
    try {
      localStorage.setItem('amigo_player_name', playerName);
    } catch (err) {
      console.warn('[角色] 保存角色名失败', err);
    }
  }, [isRegistered, playerName]);

  // 旧存档没有外貌时按性别与特质补抽
  useEffect(() => {
    if (!isRegistered || appearance) {
      return;
    }
    const g = gender === '男' || gender === '女' ? gender : null;
    const nextAppearance =
      g && playerTraits.includes(BEAUTY_TRAIT)
        ? applyBeauty(playerTraits, true, randomAppearance(g), g).appearance
        : randomAppearance(g);
    setAppearance(nextAppearance);
  }, [isRegistered, appearance, gender, playerTraits, setAppearance]);

  // 旧存档或传承后缺少寿命时按当前阶层与特质补抽
  useEffect(() => {
    if (!isRegistered || playerLifespan !== null) {
      return;
    }
    setPlayerLifespan(rollPlayerLifespan(familyClass.id, playerTraits));
  }, [isRegistered, playerLifespan, familyClass.id, playerTraits, setPlayerLifespan]);

  // 职业保存在 localStorage 中，每次渲染按最新值读取以即时反映入职或离职；服役中优先显示兵役身份
  const currentJobId = readCurrentJobId();
  const currentJob = currentJobId ? JOB_POSITIONS.find((j) => j.id === currentJobId) : null;
  const playerOccupation = militaryService
    ? militaryOccupationLabel()
    : currentJob
      ? jobText(currentJob).title
      : idleOccupationLabel(familyClass.id, currentAge);

  const familyMembersView = useMemo(
    () =>
      buildFamilyMembers(family, {
        playerName,
        playerGender: gender,
        playerAge: currentAge,
        playerOccupation,
        gameYear,
        gameMonth,
      }),
    [family, playerName, gender, currentAge, playerOccupation, gameYear, gameMonth],
  );

  const familyCohesion = useMemo(() => familyCohesionOf(familyMembersView), [familyMembersView]);

  const familyWealth = useMemo(
    () =>
      familyNetWorth(
        coins,
        bankDeposit,
        bankLoan,
        guardianship?.held ?? 0,
        heirloomsValue(getHeirlooms(family)) + curiosValue(getCurios(family)),
        kinIncomeTotal(familyMembersView),
      ),
    [coins, bankDeposit, bankLoan, guardianship, family, familyMembersView],
  );

  const validHeirloomCount = useMemo(
    () => getHeirlooms(family).filter((item) => Boolean(heirloomById(item.id))).length,
    [family],
  );

  const familyInfluence = useMemo(
    () => effectiveFamilyInfluence(reputation, validHeirloomCount),
    [reputation, validHeirloomCount],
  );

  const familyRanking = useMemo(
    () =>
      rankFamilies(
        {
          surname: familyOrigin.surname,
          classLabel: familyOrigin.classLabel,
          cohesion: familyCohesion,
          wealth: familyWealth,
          influence: familyInfluence,
        },
        gameYear,
      ),
    [familyOrigin.surname, familyOrigin.classLabel, familyCohesion, familyWealth, familyInfluence, gameYear],
  );

  return {
    currentAge,
    currentDisease,
    familyOrigin,
    familyClass,
    playerOccupation,
    familyMembersView,
    familyCohesion,
    familyWealth,
    familyInfluence,
    familyRanking,
  };
};
