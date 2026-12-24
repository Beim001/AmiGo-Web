import type { Game } from './useGameState';
import type { MaintenanceApi } from './useMaintenance';
import type { DiseaseInfo } from '../lib/disease';
import type { SocialClass } from '../lib/lineage';
import {
  GIFT_COST,
  SPOUSE_MEMBER_ID,
  addHeirloom,
  applyInteraction,
  buildFamilyMembers,
  canInteract,
  getHeirlooms,
  type FamilyMemberView,
} from '../lib/family';
import { affinityBonus, traitById, traitText } from '../lib/traits';
import { recordGiftsGiven, unlockAchievement } from '../lib/achievements';
import { CURRENCY } from '../data/seasons';
import { VACCINE_SUCCESS, diseaseLabel, vaccinesAvailable } from '../lib/disease';
import { autoOptionIndex, runSimpleAutoMaintenance } from '../lib/simpleMode';
import { giftAffinityGain, giftById, giftText, removeGift } from '../lib/gifts';
import { heirloomById, heirloomReputationOf, heirloomSourceForEvent } from '../lib/heirlooms';
import { clampReputation } from '../lib/reputation';
import { eventDef, resolveOption, simEventText, simResultText } from '../lib/simEvents';
import {
  autoHistoricalOptionId,
  createMilitaryService,
  historicalEventById,
  historicalEventText,
  historicalOptionsFor,
  historicalResultText,
  resolveHistoricalOption,
  saveMilitaryService,
  upsertHistoricalRecord,
} from '../lib/historicalEvents';
import { addLifeLog } from '../lib/lifeLog';
import { isMinor } from '../lib/monthly';
import { isInPrison, recordOnRelease, saveCriminalRecord } from '../lib/prison';
import { CHILD_JOB_KEY } from '../lib/lineage';
import { CURRENT_JOB_KEY } from '../components/JobModal';
import { addCase, loadCases, saveCases, suitCase } from '../lib/court';
import { relationLabel } from '../lib/kinship';
import i18n from '../i18n';

interface SimpleAutoHandleOptions {
  game: Game;
  currentAge: number;
  playerOccupation: string;
  currentDisease: DiseaseInfo | null;
  familyClass: SocialClass;
  gainRecoveryImmunity: (diseaseId: string) => boolean;
  maintenance: Pick<MaintenanceApi, 'maintenanceLog' | 'recordAutoMaintenance'>;
}

/**
 * 简洁模式「过一个月」前的当月自动事务：
 * 依次处理治病、接种疫苗、补充健康、处理推演事件、给在世家人送礼，以及全世代自动保养。
 */
export const useSimpleAutoHandle = ({
  game,
  currentAge,
  playerOccupation,
  currentDisease,
  familyClass,
  gainRecoveryImmunity,
  maintenance,
}: SimpleAutoHandleOptions) => {
  const {
    gender,
    playerName,
    coins,
    health,
    gameYear,
    gameMonth,
    family,
    playerTraits,
    simEvents,
    militaryService,
    giftInventory,
    antibodies,
    godMode,
  } = game.state;
  const {
    setCoins,
    setHealth,
    setFamily,
    setDisease,
    setPlayerTraits,
    setSimEvents,
    setSimScore,
    setHistoricalRecords,
    setMilitaryService,
    setSecretSocietyInvited,
    setGiftInventory,
    setAntibodies,
    setReputation,
  } = game.setters;

  const runAutoHandle = (): string[] => {
    const out: string[] = [];
    let cash = coins;
    let hp = health;
    const parentsPay = isMinor(currentAge) && familyClass.parentsPayMedical;

    if (currentDisease) {
      const cost = parentsPay ? 0 : currentDisease.cost;
      const localized = diseaseLabel(currentDisease.id);
      if (cash >= cost) {
        cash -= cost;
        setDisease(null);
        unlockAchievement('cured');
        addLifeLog('健康', `治愈${currentDisease.name}`, '简洁模式自动就医。', undefined, {
          key: 'diseaseCuredSimple',
          params: { disease: currentDisease.name, diseaseId: currentDisease.id },
        });
        if (gainRecoveryImmunity(currentDisease.id)) {
          out.push(i18n.t('simple:auto.immunity', { disease: localized }));
        }
        out.push(
          cost > 0
            ? i18n.t('simple:auto.curedPaid', { disease: localized, cost: cost.toLocaleString(), symbol: CURRENCY.symbol })
            : i18n.t('simple:auto.curedByParents', { disease: localized }),
        );
      } else {
        out.push(i18n.t('simple:auto.cureNoMoney', { disease: localized, cost: cost.toLocaleString(), symbol: CURRENCY.symbol }));
      }
    }

    // 每月自动给自己接种一种还没有抗体的疫苗（现金充足时）
    const nextVaccine = vaccinesAvailable(gameYear).find(
      (d) => !antibodies.includes(d.id) && cash >= (d.vaccineCost ?? 0) + 5000,
    );
    if (nextVaccine) {
      cash -= nextVaccine.vaccineCost ?? 0;
      const localizedVaccine = diseaseLabel(nextVaccine.id);
      if (Math.random() < VACCINE_SUCCESS) {
        setAntibodies((prev) => (prev.includes(nextVaccine.id) ? prev : [...prev, nextVaccine.id]));
        addLifeLog('健康', `接种${nextVaccine.name}疫苗`, '简洁模式自动接种，获得了抗体。', undefined, {
          key: 'vaccineSuccessSimple',
          params: { disease: nextVaccine.name, diseaseId: nextVaccine.id },
        });
        out.push(i18n.t('simple:auto.vaccineSuccess', { disease: localizedVaccine }));
      } else {
        out.push(i18n.t('simple:auto.vaccineFailed', { disease: localizedVaccine }));
      }
    }

    if (hp < 40) {
      const cost = parentsPay ? 0 : 1500;
      if (cash >= cost) {
        cash -= cost;
        hp = Math.min(100, hp + 30);
        out.push(i18n.t('simple:auto.nutrition'));
      }
    }

    let fam = family;
    let score = 0;
    const resolved: string[] = [];
    // 狱中不能处理推演事件
    let activeMilitary = militaryService;
    for (const inst of isInPrison() ? [] : simEvents) {
      const histDef = historicalEventById(inst.defId);
      if (histDef) {
        const histCtx = {
          age: currentAge,
          gender,
          classId: familyClass.id,
          coins: cash,
          inPrison: false,
          inMilitaryService: Boolean(activeMilitary),
        };
        const optionId = autoHistoricalOptionId(histDef, histCtx);
        if (!optionId) {
          continue;
        }
        const option = historicalOptionsFor(histDef, histCtx).find((o) => o.id === optionId);
        const res = resolveHistoricalOption(histDef, optionId, histCtx);
        if (!option || !res) {
          continue;
        }
        cash = Math.max(0, cash + res.coins);
        hp = godMode ? 100 : Math.max(0, Math.min(100, hp + res.health));
        if (res.reputation !== 0) {
          setReputation((r) => clampReputation(r + res.reputation));
        }
        score += res.score;
        resolved.push(inst.uid);
        setHistoricalRecords((prev) =>
          upsertHistoricalRecord(prev, {
            eventId: histDef.id,
            year: inst.year,
            month: inst.month,
            mode: 'resolved',
            optionId: res.optionId,
            outcomeVariant: res.outcomeVariant,
            ...(res.extraAmount !== undefined ? { extraAmount: res.extraAmount } : {}),
            summary: res.text,
            playerName,
            age: currentAge,
          }),
        );
        addLifeLog('大事', histDef.headline, `${option.label}：${res.text}`, undefined, {
          historicalEvent: {
            id: histDef.id,
            optionId: res.optionId,
            outcomeVariant: res.outcomeVariant,
            ...(res.extraAmount !== undefined ? { extraAmount: res.extraAmount } : {}),
            symbol: CURRENCY.symbol,
          },
        });
        out.push(
          i18n.t('simple:auto.event', {
            headline: historicalEventText(histDef).headline,
            result: historicalResultText(histDef, res.optionId, res.outcomeVariant, res.text, res.extraAmount),
          }),
        );
        if (res.criminalRecord) {
          saveCriminalRecord(recordOnRelease(res.criminalRecord.crime, gameYear, gameMonth));
        }
        if (res.grantSecretSociety) {
          setSecretSocietyInvited(true);
        }
        if (res.startMilitaryService) {
          try {
            localStorage.setItem(CURRENT_JOB_KEY, '');
            localStorage.removeItem(CHILD_JOB_KEY);
          } catch (err) {
            console.warn('[简洁模式] 入伍清理职业存档失败', err);
          }
          activeMilitary = createMilitaryService(histDef.id, gameYear, gameMonth, res.startMilitaryService);
          saveMilitaryService(activeMilitary);
          setMilitaryService(activeMilitary);
        }
        if (res.heirloom) {
          const h = heirloomById(res.heirloom);
          const alreadyOwned = getHeirlooms(fam).some((item) => item.id === res.heirloom);
          if (!alreadyOwned) {
            fam = addHeirloom(fam, {
              id: res.heirloom,
              source: heirloomSourceForEvent(histDef.id, histDef.title),
              year: gameYear,
              month: gameMonth,
              keeper: '当家人',
              repGranted: true,
            });
            const repGain = heirloomReputationOf(res.heirloom);
            if (repGain > 0) {
              setReputation((r) => clampReputation(r + repGain));
            }
            if (h) {
              addLifeLog('大事', `获得传家宝：${h.name}`, h.desc, undefined, {
                key: 'heirloomGained',
                params: { heirloomId: h.id, name: h.name, desc: h.desc },
              });
            }
          }
        }
        continue;
      }

      const def = eventDef(inst);
      if (!def) {
        continue;
      }
      const idx = autoOptionIndex(def, cash);
      if (idx === null) {
        continue;
      }
      const option = def.options[idx];
      const result = resolveOption(option);
      cash = Math.max(0, cash + result.coins);
      hp = godMode ? 100 : Math.max(0, Math.min(100, hp + result.health));
      score += result.score;
      resolved.push(inst.uid);
      addLifeLog('大事', def.headline, `${option.label}：${result.text}`, undefined, {
        simEvent: {
          id: def.id,
          optionIndex: idx,
          succeeded: result.succeeded,
          jailed: Boolean(result.jail),
          symbol: CURRENCY.symbol,
        },
      });
      out.push(i18n.t('simple:auto.event', { headline: simEventText(def).headline, result: simResultText(def, idx, result) }));
      if (result.lawsuit) {
        saveCases(addCase(loadCases(), suitCase(result.lawsuit, gameYear, gameMonth, inst.uid)));
      }
      if (result.heirloom) {
        const h = heirloomById(result.heirloom);
        const alreadyOwned = getHeirlooms(fam).some((item) => item.id === result.heirloom);
        if (!alreadyOwned) {
          fam = addHeirloom(fam, {
            id: result.heirloom,
            source: heirloomSourceForEvent(def.id, def.title),
            year: gameYear,
            month: gameMonth,
            keeper: '当家人',
            repGranted: true,
          });
          const repGain = heirloomReputationOf(result.heirloom);
          if (repGain > 0) {
            setReputation((r) => clampReputation(r + repGain));
          }
          if (h) {
            addLifeLog('大事', `获得传家宝：${h.name}`, h.desc, undefined, {
              key: 'heirloomGained',
              params: { heirloomId: h.id, name: h.name, desc: h.desc },
            });
          }
        }
      }
    }
    if (resolved.length > 0) {
      setSimEvents((prev) => prev.filter((e) => !resolved.includes(e.uid)));
      setSimScore((n) => n + score);
    }

    let inv = giftInventory;
    let given = 0;
    const members = buildFamilyMembers(fam, {
      playerName,
      playerGender: gender,
      playerAge: currentAge,
      playerOccupation,
      gameYear,
      gameMonth,
    });
    const isCloseKin = (m: FamilyMemberView) => m.kin === 'parent' || m.id === SPOUSE_MEMBER_ID;
    const targets = members
      .filter((m) => !m.isPlayer && m.status !== '已故')
      .sort((a, b) => Number(isCloseKin(b)) - Number(isCloseKin(a)) || a.affinity - b.affinity);
    for (const m of targets) {
      if (canInteract(fam, m, gameYear, gameMonth)) {
        continue;
      }
      const best = Object.keys(inv)
        .map((id) => giftById(id))
        .filter((g): g is NonNullable<typeof g> => !!g)
        .sort((a, b) => giftAffinityGain(b, m, fam.giftTastes) - giftAffinityGain(a, m, fam.giftTastes))[0];
      if (best) {
        inv = removeGift(inv, best.id) ?? inv;
        fam = applyInteraction(
          fam,
          m,
          'gift',
          gameYear,
          gameMonth,
          affinityBonus(playerTraits),
          giftAffinityGain(best, m, fam.giftTastes),
        );
        out.push(i18n.t('simple:auto.giftFromBag', { relation: relationLabel(m.relation), gift: giftText(best.id).name }));
      } else if (cash >= GIFT_COST + 2000) {
        cash -= GIFT_COST;
        fam = applyInteraction(fam, m, 'gift', gameYear, gameMonth, affinityBonus(playerTraits));
        out.push(i18n.t('simple:auto.giftBought', { relation: relationLabel(m.relation), cost: GIFT_COST, symbol: CURRENCY.symbol }));
      } else {
        continue;
      }
      given++;
    }
    if (given > 0) {
      setGiftInventory(inv);
      recordGiftsGiven(given);
    }

    // 自动保养：自己、配偶与所有世代的 16 岁以上在世直系后代，每人每月一次，概率低于手动保养；至少保留一笔现金
    const autoMaintain = runSimpleAutoMaintenance({
      family: fam,
      playerTraits,
      selfLabel: i18n.t('simple:you'),
      coins: cash,
      gameYear,
      gameMonth,
      maintenanceLog: maintenance.maintenanceLog,
    });
    fam = autoMaintain.family;
    cash = autoMaintain.coins;
    if (autoMaintain.playerTraits !== playerTraits) {
      setPlayerTraits(autoMaintain.playerTraits);
    }
    for (const gain of autoMaintain.gains) {
      const zhName = traitById(gain.traitId)?.name ?? gain.traitId;
      const localizedTrait = traitText(gain.traitId).name;
      out.push(i18n.t('simple:auto.maintenanceGained', { who: gain.who, trait: localizedTrait }));
      addLifeLog('健康', `${gain.who}保养获得「${zhName}」`, '简洁模式自动保养。', undefined, {
        key: 'maintenanceGainedSimple',
        params: { who: gain.key === 'self' ? '__self__' : gain.who, traitId: gain.traitId, trait: zhName },
      });
    }
    if (autoMaintain.count > 0) {
      out.push(
        i18n.t('simple:auto.maintenanceDone', {
          count: autoMaintain.count,
          cost: autoMaintain.cost.toLocaleString(),
          symbol: CURRENCY.symbol,
        }),
      );
      maintenance.recordAutoMaintenance(autoMaintain.maintained);
    }

    if (fam !== family) {
      setFamily(fam);
    }
    setCoins(cash);
    setHealth(hp);
    if (hp <= 0) {
      addLifeLog('大事', '辞世', `${playerName} 离开了人世，享年 ${currentAge} 岁。`, undefined, {
        key: 'died',
        params: { name: playerName, age: currentAge },
      });
    }
    return out;
  };

  return { runAutoHandle };
};
