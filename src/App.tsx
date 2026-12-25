/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { listHeirs } from './lib/family';
import { SIMPLE_MODE_KEY } from './lib/simpleMode';
import { readLifeLog } from './lib/lifeLog';
import { loadStored, saveStored } from './lib/storage';
import { useCloudSave } from './lib/cloudSave';
import { useCredits } from './hooks/useCredits';
import { useAntibodies } from './hooks/useAntibodies';
import { useGodMode } from './hooks/useGodMode';
import { useSeason } from './hooks/useSeason';
import { useGameState, registeredName } from './hooks/useGameState';
import { useGameDerived } from './hooks/useGameDerived';
import { useToast } from './hooks/useToast';
import { useMaintenance } from './hooks/useMaintenance';
import { useSuccession } from './hooks/useSuccession';
import { useSimpleMode } from './hooks/useSimpleMode';
import { useOverlays } from './hooks/useOverlays';
import { useAvatar } from './hooks/useAvatar';
import { useLifeCycle } from './hooks/useLifeCycle';
import { usePlayerActions } from './hooks/usePlayerActions';
import { useAchievementWatch } from './hooks/useAchievementWatch';
import { useAuth } from './hooks/useAuth';
import { useMonthAdvance } from './hooks/useMonthAdvance';
import { useSettingsEffects } from './hooks/useSettings';
import { GameAppProvider } from './contexts/GameAppContext';
import { AuthGate } from './components/AuthGate';
import { ToastBanner } from './components/ToastBanner';
import { GameWorkspace } from './components/GameWorkspace';
import { OverlayHost } from './components/OverlayHost';
import { CreditsRoll } from './components/CreditsRoll';
import { SuccessionModal } from './components/SuccessionModal';
import { CloudConflictDialog } from './components/CloudConflictDialog';
import { DevTools } from './components/DevTools';

export default function App() {
  const { t } = useTranslation('app');
  const [activeTab, setActiveTab] = useState('role');
  const [showSuccession, setShowSuccession] = useState(false);
  const [simpleMode, setSimpleMode] = useState<boolean>(() => loadStored<boolean>(SIMPLE_MODE_KEY, false));
  useEffect(() => saveStored(SIMPLE_MODE_KEY, simpleMode), [simpleMode]);

  // 开发测试工具：一键快进剩余月数与智能安排开关
  const [fastForwardRemaining, setFastForwardRemaining] = useState(0);
  const [smartFastForward, setSmartFastForward] = useState(false);

  const overlays = useOverlays();
  const game = useGameState();
  const derived = useGameDerived(game);
  const { toast, showToast } = useToast();

  const { isRegistered, gender, playerName, coins, health, gameYear, gameMonth, equippedClothing, family, simScore, appearance, antibodies, godMode } =
    game.state;
  const { setPlayerName, setCoins, setHealth, setFamily, setDisease, setAntibodies, setGodMode } = game.setters;
  const { currentAge, currentDisease, familyClass, playerOccupation, familyMembersView } = derived;

  const { showCredits, setShowCredits, creditsLoading, creditsRank, playCredits, autoPlayCreditsIfComplete } = useCredits();
  const { authUser, setAuthUser, authLoading, applySignedInUser, logout } = useAuth((user) => {
    // 已办理出生登记的角色名以存档为准，不被账号昵称覆盖
    if (!registeredName() && (user.displayName || user.email)) {
      setPlayerName(user.displayName || user.email?.split('@')[0] || t('defaultPlayerName'));
    }
  });
  const cloud = useCloudSave(authUser);

  // 退出登录前先同步云端进度，同步失败则中止退出
  const handleLogout = (): Promise<boolean> => logout(cloud.enabled ? cloud.saveNow : undefined);

  const avatar = useAvatar({ authUser, equippedClothing, appearance, age: isRegistered ? currentAge : 25, gender });
  const maintenance = useMaintenance(game);
  const antibodyActions = useAntibodies({ antibodies, setAntibodies, coins, setCoins, gameYear, gameMonth, family, setFamily });

  const { handleRegisterBirth, handleResetLife } = useLifeCycle({
    game,
    showToast,
    onRegistered: () => {
      if (simpleMode) {
        overlays.close('birth');
      }
    },
    onReset: () => {
      avatar.setAvatarSource('cartoon');
      avatar.setBilibiliAvatar(null);
      setShowSuccession(false);
      maintenance.resetMaintenanceLog();
      simple.setUsedSimpleMode(false);
    },
  });

  const { changeReputation, jailPlayer, handleDonate, handleSimResolve } = usePlayerActions({
    game,
    currentAge,
    showToast,
    setShowSuccession,
  });
  const { activateGodMode } = useGodMode({
    godMode,
    setGodMode,
    coins,
    setCoins,
    health,
    setHealth,
    isRegistered,
    setDisease,
    cloud,
    familyClass,
    autoPlayCreditsIfComplete,
  });
  const seasonMine = useSeason({ simScore, simpleMode, isRegistered, cloud, familyClass });
  const { handleSuccession, setPendingCoup, handleRetire } = useSuccession({
    game,
    currentAge,
    playerOccupation,
    setShowSuccession,
    setFastForwardRemaining,
    showToast,
  });
  const { handleNextMonth } = useMonthAdvance({
    game,
    currentAge,
    playerOccupation,
    changeReputation,
    setPendingCoup,
    setShowSuccession,
    showToast,
    cloud,
    fastForwardRemaining,
    setFastForwardRemaining,
    smartFastForward,
  });
  const simple = useSimpleMode({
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
    gainRecoveryImmunity: antibodyActions.gainRecoveryImmunity,
    maintenance,
    handleSuccession,
    handleResetLife,
    smartFastForward,
    fastForwardRemaining,
    setFastForwardRemaining,
  });

  useAchievementWatch({ game, currentAge, showToast, autoPlayCreditsIfComplete });
  useSettingsEffects();

  return (
    <GameAppProvider
      value={{
        game,
        derived,
        overlays,
        authUser,
        setAuthUser,
        cloud,
        seasonMine,
        antibodyActions,
        maintenance,
        avatar,
        simple,
        simpleMode,
        setSimpleMode,
        activeTab,
        setActiveTab,
        showToast,
        actions: {
          openSuccession: () => setShowSuccession(true),
          changeReputation,
          jailPlayer,
          playCredits,
          autoPlayCreditsIfComplete,
          setShowCredits,
          activateGodMode,
          handleNextMonth,
          handleRegisterBirth,
          handleResetLife,
          handleLogout,
          handleDonate,
          handleSimResolve,
          handleRetire,
        },
        dev: {
          fastForwardRemaining,
          setFastForwardRemaining,
          smartFastForward,
          setSmartFastForward,
        },
      }}
    >
      <AuthGate authUser={authUser} authLoading={authLoading} onSignedIn={applySignedInUser} onLogout={() => void handleLogout()}>
        <div className="h-[100dvh] w-full bg-[#1c1d25] flex justify-center font-sans overflow-hidden">
          <div className="w-full h-full flex flex-col relative shadow-[0_0_50px_rgba(0,0,0,0.8)] overflow-hidden">
            <ToastBanner message={toast} />
            <GameWorkspace />
            <OverlayHost />

            {showCredits && <CreditsRoll rank={creditsRank} loading={creditsLoading} onClose={() => setShowCredits(false)} />}

            {showSuccession && isRegistered && health <= 0 && (
              <SuccessionModal
                deceasedName={playerName}
                deceasedAge={currentAge}
                heirs={listHeirs(familyMembersView)}
                onChooseHeir={handleSuccession}
                majorRecordCount={readLifeLog().filter((e) => e.category === '大事').length}
                onRestart={() => {
                  handleResetLife();
                  setShowSuccession(false);
                }}
                onClose={() => setShowSuccession(false)}
              />
            )}

            <CloudConflictDialog cloud={cloud} />
            {import.meta.env.DEV && <DevTools />}
          </div>
        </div>
      </AuthGate>
    </GameAppProvider>
  );
}
