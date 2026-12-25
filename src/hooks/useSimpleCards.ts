import { useEffect, useMemo, useState } from 'react';
import type { Game } from './useGameState';
import type { SimpleCard } from '../components/SimpleModeView';
import {
  MARRIAGE_FEE,
  MARRIAGE_MIN_AGE,
  buildFamilyMembers,
  generateSpouseCandidates,
  listHeirs,
  marry,
  type Gender,
} from '../lib/family';
import { traitNames } from '../lib/traits';
import { REP } from '../lib/reputation';
import { unlockAchievement } from '../lib/achievements';
import { CURRENCY } from '../data/seasons';
import { recommendHome, recommendJobs, shouldSuggestHome } from '../lib/simpleMode';
import { CHILD_JOBS, CHILD_JOB_KEY, CHILD_LABOR_MAX_AGE, childJobText, readChildJob, type SocialClass } from '../lib/lineage';
import { addLifeLog } from '../lib/lifeLog';
import {
  CURRENT_JOB_KEY,
  JOB_HISTORY_KEY,
  JOB_POSITIONS,
  jobText,
  readCurrentJobId,
  readJobHistoryIds,
} from '../components/JobModal';
import { loadLicenses, meetsLicense } from '../lib/vehicles';
import { barredByRecord, candidateCount, hasActiveRecord, isInPrison } from '../lib/prison';
import { HOUSING_MARKET_PROPERTIES, propertyText } from '../components/HousingModal';
import { loadStored, saveStored } from '../lib/storage';
import { seededRng } from '../lib/appearance';
import { relationLabel } from '../lib/kinship';
import { kinOccupationLabel } from '../lib/familyDisplay';
import i18n from '../i18n';

const SIMPLE_SNOOZE_KEY = 'amigo_simple_snooze';

interface SimpleCardsOptions {
  game: Game;
  currentAge: number;
  playerOccupation: string;
  familyClass: SocialClass;
  showToast: (msg: string) => void;
  changeReputation: (delta: number) => void;
  handleSuccession: (heirId: string, keepRecords: boolean, retire?: boolean, coup?: boolean) => void;
  handleResetLife: () => void;
}

/**
 * 简洁模式人生节点卡片：生成当前待决策卡片（传承、求职、童工、结婚、买房），
 * 并处理玩家选择或推迟决定。
 */
export const useSimpleCards = ({
  game,
  currentAge,
  playerOccupation,
  familyClass,
  showToast,
  changeReputation,
  handleSuccession,
  handleResetLife,
}: SimpleCardsOptions) => {
  const { isRegistered, gender, playerName, coins, health, gameYear, gameMonth, family, militaryService } = game.state;
  const { setCoins, setFamily } = game.setters;

  // 卡片「以后再说」的截止月份索引（年 × 12 + 月）
  const [simpleSnooze, setSimpleSnooze] = useState<Record<string, number>>(() =>
    loadStored<Record<string, number>>(SIMPLE_SNOOZE_KEY, {}),
  );
  useEffect(() => saveStored(SIMPLE_SNOOZE_KEY, simpleSnooze), [simpleSnooze]);

  const simpleMonthIndex = gameYear * 12 + gameMonth;

  const simpleSpouseCandidates = useMemo(
    () =>
      generateSpouseCandidates(
        currentAge,
        Math.random,
        candidateCount(3, hasActiveRecord(gameYear, gameMonth)),
        gender === '男' || gender === '女' ? (gender as Gender) : null,
      ),
    [gameYear, family.spouse?.name, gender],
  );

  const simpleCard = ((): SimpleCard | null => {
    if (!isRegistered) {
      return null;
    }
    const snoozed = (key: string) => (simpleSnooze[key] ?? 0) > simpleMonthIndex;
    if (health <= 0) {
      const heirs = listHeirs(
        buildFamilyMembers(family, {
          playerName,
          playerGender: gender,
          playerAge: currentAge,
          playerOccupation,
          gameYear,
          gameMonth,
        }),
      );
      return {
        kind: 'heir',
        emoji: '🕯️',
        question: i18n.t('simple:card.heirQuestion', { name: playerName }),
        hint: heirs.length > 0 ? i18n.t('simple:card.heirHint') : i18n.t('simple:card.heirNone'),
        choices: [
          ...heirs.map((h) => ({
            id: h.id,
            title: i18n.t('simple:card.heirChoice', { name: h.name }),
            detail: i18n.t('simple:card.heirDetail', { relation: relationLabel(h.relation), age: h.age }),
          })),
          { id: 'restart', title: i18n.t('simple:card.restart'), detail: i18n.t('simple:card.restartDetail') },
        ],
      };
    }

    // 狱中不弹出求职、结婚、买房等人生节点；服役期间不弹出求职与童工卡片
    if (isInPrison()) {
      return null;
    }
    const hasJob = !!readCurrentJobId();
    const childJob = readChildJob();
    if (!militaryService && currentAge >= 16 && !hasJob && !childJob && !snoozed('job')) {
      const availableJobs = JOB_POSITIONS.filter(
        (j) => meetsLicense(j, loadLicenses()) && !barredByRecord(j, hasActiveRecord(gameYear, gameMonth)),
      );
      return {
        kind: 'job',
        emoji: '💼',
        question: i18n.t('simple:card.jobQuestion'),
        hint: i18n.t('simple:card.jobHint'),
        laterLabel: i18n.t('simple:card.later'),
        choices: recommendJobs(availableJobs, familyClass.id, seededRng(`simple_jobs_${gameYear}_${gameMonth}`)).map((j) => {
          const jt = jobText(j);
          return {
            id: j.id,
            title: jt.title,
            detail: i18n.t('simple:card.jobDetail', {
              department: jt.department,
              salary: (j.dailySalary * 22).toLocaleString(),
              symbol: CURRENCY.symbol,
            }),
          };
        }),
      };
    }

    if (!militaryService && currentAge >= 8 && currentAge <= CHILD_LABOR_MAX_AGE && familyClass.childLabor && !childJob && !snoozed('child')) {
      return {
        kind: 'job',
        emoji: '🧹',
        question: i18n.t('simple:card.childJobQuestion'),
        hint: i18n.t('simple:card.childJobHint'),
        laterLabel: i18n.t('simple:card.childJobLater'),
        choices: [...CHILD_JOBS]
          .sort((a, b) => a.healthCost - b.healthCost || b.salary - a.salary)
          .slice(0, 3)
          .map((j) => ({
            id: `child:${j.id}`,
            title: childJobText(j).title,
            detail: i18n.t('simple:card.childJobDetail', { salary: j.salary, health: j.healthCost, symbol: CURRENCY.symbol }),
          })),
      };
    }

    if (currentAge >= MARRIAGE_MIN_AGE && currentAge < 45 && !family.spouse && !snoozed('marriage')) {
      return {
        kind: 'marriage',
        emoji: '💍',
        question: i18n.t('simple:card.marriageQuestion'),
        hint: i18n.t('simple:card.marriageHint', { fee: MARRIAGE_FEE.toLocaleString(), symbol: CURRENCY.symbol }),
        laterLabel: i18n.t('simple:card.later'),
        choices: simpleSpouseCandidates.map((c, i) => ({
          id: String(i),
          title: c.name,
          detail: c.traits?.length
            ? i18n.t('simple:card.spouseDetailTraits', {
                age: c.age,
                occupation: kinOccupationLabel(c.occupation),
                traits: traitNames(c.traits).join(i18n.t('common:listSeparator')),
              })
            : i18n.t('simple:card.spouseDetail', { age: c.age, occupation: kinOccupationLabel(c.occupation) }),
        })),
      };
    }

    const ownedCount = (() => {
      try {
        const value = JSON.parse(localStorage.getItem('amigo_owned_properties') || '[]');
        return Array.isArray(value) ? value.length : 0;
      } catch {
        return 0;
      }
    })();
    const cheapest = Math.min(...HOUSING_MARKET_PROPERTIES.map((h) => h.price));
    if (shouldSuggestHome(currentAge, ownedCount > 0, coins, cheapest) && !snoozed('home')) {
      const home = recommendHome(HOUSING_MARKET_PROPERTIES, coins);
      if (home) {
        return {
          kind: 'home',
          emoji: '🏠',
          question: i18n.t('simple:card.homeQuestion'),
          hint: i18n.t('simple:card.homeHint'),
          laterLabel: i18n.t('simple:card.later'),
          choices: [
            {
              id: home.id,
              title: propertyText(home).title,
              detail: i18n.t('simple:card.homeDetail', {
                price: home.price.toLocaleString(),
                comfort: home.comfortBonus,
                symbol: CURRENCY.symbol,
              }),
            },
          ],
        };
      }
    }
    return null;
  })();

  const handleSimpleChoose = (card: SimpleCard, choiceId: string) => {
    if (card.kind === 'heir') {
      if (choiceId === 'restart') {
        handleResetLife();
      } else {
        handleSuccession(choiceId, true);
      }
      return;
    }

    if (card.kind === 'job') {
      if (choiceId.startsWith('child:')) {
        const j = CHILD_JOBS.find((x) => `child:${x.id}` === choiceId);
        if (!j) {
          return;
        }
        try {
          localStorage.setItem(CHILD_JOB_KEY, j.id);
        } catch {
          // 存储不可用时忽略
        }
        addLifeLog('事业', `开始做童工「${j.title}」`, j.desc, undefined, {
          key: 'childJobStarted',
          params: { childJobId: j.id, job: j.title, desc: j.desc },
        });
        showToast(i18n.t('simple:toast.childJobStarted', { job: childJobText(j).title, salary: j.salary, symbol: CURRENCY.symbol }));
        setSimpleSnooze((s) => ({ ...s }));
        return;
      }
      const job = JOB_POSITIONS.find((x) => x.id === choiceId);
      if (!job) {
        return;
      }
      try {
        localStorage.setItem(CURRENT_JOB_KEY, job.id);
        const history = readJobHistoryIds();
        if (!history.includes(job.id)) {
          localStorage.setItem(JOB_HISTORY_KEY, JSON.stringify([job.id, ...history]));
        }
      } catch {
        // 存储不可用时忽略
      }
      const jt = jobText(job);
      addLifeLog('事业', `入职「${job.title}」`, `进入${job.department}任职，日薪 ${job.dailySalary} ${CURRENCY.symbol}。`, undefined, {
        key: 'jobHired',
        params: { jobId: job.id, job: job.title, department: job.department, salary: job.dailySalary, symbol: CURRENCY.symbol },
      });
      showToast(i18n.t('simple:toast.jobStarted', { department: jt.department, job: jt.title }));
      setSimpleSnooze((s) => ({ ...s }));
      return;
    }

    if (card.kind === 'marriage') {
      const candidate = simpleSpouseCandidates[Number(choiceId)];
      if (!candidate) {
        return;
      }
      if (coins < MARRIAGE_FEE) {
        showToast(i18n.t('simple:toast.marriageNoMoney', { fee: MARRIAGE_FEE.toLocaleString(), symbol: CURRENCY.symbol }));
        return;
      }
      setCoins((prev) => prev - MARRIAGE_FEE);
      setFamily((prev) => marry(prev, candidate, gameYear, gameMonth));
      changeReputation(REP.marriage);
      addLifeLog('大事', `与 ${candidate.name} 结婚`, `${candidate.gender} · ${candidate.age} 岁 · ${candidate.occupation}，在帝国民政署登记结婚。`, undefined, {
        key: 'marry',
        params: { name: candidate.name, gender: candidate.gender, age: candidate.age, occupation: candidate.occupation },
      });
      showToast(i18n.t('simple:toast.married', { name: candidate.name }));
      return;
    }

    if (card.kind === 'home') {
      const home = HOUSING_MARKET_PROPERTIES.find((h) => h.id === choiceId);
      if (!home || coins < home.price) {
        return;
      }
      try {
        const props = JSON.parse(localStorage.getItem('amigo_owned_properties') || '[]');
        const list = Array.isArray(props) ? props : [];
        const item = {
          id: `owned_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
          propertyId: home.id,
          title: home.title,
          district: home.district,
          category: home.category,
          purchasePrice: home.price,
          currentValue: home.price,
          rentPerMonth: home.rentPerMonth,
          renovationTier: home.renovationTier,
          isRentedOut: false,
          isPrimaryResidence: list.length === 0,
          purchaseYear: gameYear,
          purchaseMonth: gameMonth,
          totalRentCollected: 0,
        };
        localStorage.setItem('amigo_owned_properties', JSON.stringify([item, ...list]));
        if (list.length === 0) {
          localStorage.removeItem('amigo_current_rental');
        }
      } catch {
        // 存储不可用时忽略
      }
      setCoins((prev) => prev - home.price);
      addLifeLog('财富', `购入房产「${home.title}」`, `位于${home.district}，花费 ${home.price.toLocaleString()} ${CURRENCY.symbol}。`, undefined, {
        key: 'propertyBought',
        params: {
          propertyId: home.id,
          title: home.title,
          district: home.district,
          price: home.price.toLocaleString(),
          symbol: CURRENCY.symbol,
        },
      });
      unlockAchievement('home');
      showToast(i18n.t('simple:toast.homeBought', { home: propertyText(home).title }));
    }
  };

  const handleSimpleLater = (card: SimpleCard) => {
    const key = card.kind === 'job' && card.emoji === '🧹' ? 'child' : card.kind;
    setSimpleSnooze((s) => ({ ...s, [key]: simpleMonthIndex + 12 }));
  };

  return {
    simpleCard,
    simpleSpouseCandidates,
    handleSimpleChoose,
    handleSimpleLater,
  };
};
