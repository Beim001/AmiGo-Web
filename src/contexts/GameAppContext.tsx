import React, { createContext, useContext } from 'react';
import type { Game } from '../hooks/useGameState';
import type { GameDerived } from '../hooks/useGameDerived';
import type { Overlays } from '../hooks/useOverlays';
import type { useCloudSave } from '../lib/cloudSave';
import type { useSeason } from '../hooks/useSeason';
import type { useAntibodies } from '../hooks/useAntibodies';
import type { MaintenanceApi } from '../hooks/useMaintenance';
import type { useAvatar } from '../hooks/useAvatar';
import type { SimpleModeApi } from '../hooks/useSimpleMode';
import type { useLifeCycle } from '../hooks/useLifeCycle';
import type { AppUser } from '../lib/bilibiliToy';
import type { Resolution } from '../lib/simEvents';

/** 顶层业务动作集合，供主界面、弹窗层与开发工具共享 */
export interface GameAppActions {
  openSuccession: () => void;
  changeReputation: (delta: number) => void;
  jailPlayer: (crime: string, months: number) => string;
  playCredits: () => void;
  autoPlayCreditsIfComplete: () => void;
  setShowCredits: (show: boolean) => void;
  activateGodMode: () => string | Promise<string>;
  handleNextMonth: () => void;
  handleRegisterBirth: ReturnType<typeof useLifeCycle>['handleRegisterBirth'];
  handleResetLife: () => void;
  handleLogout: () => Promise<boolean>;
  handleDonate: (amount: number) => string;
  handleSimResolve: (uid: string, optionIndex: number) => Resolution | null;
  handleRetire: (heirId: string) => string | null;
}

/** 仅开发模式快进用到的状态 */
export interface GameDevControls {
  fastForwardRemaining: number;
  setFastForwardRemaining: React.Dispatch<React.SetStateAction<number>>;
  smartFastForward: boolean;
  setSmartFastForward: React.Dispatch<React.SetStateAction<boolean>>;
}

/** 顶层应用装配上下文，避免 App 向主界面、弹窗宿主与开发工具逐字段转发 */
export interface GameAppContextValue {
  game: Game;
  derived: GameDerived;
  overlays: Overlays;
  authUser: AppUser | null;
  setAuthUser: (user: AppUser | null) => void;
  cloud: ReturnType<typeof useCloudSave>;
  seasonMine: ReturnType<typeof useSeason>;
  antibodyActions: ReturnType<typeof useAntibodies>;
  maintenance: MaintenanceApi;
  avatar: ReturnType<typeof useAvatar>;
  simple: SimpleModeApi;
  simpleMode: boolean;
  setSimpleMode: React.Dispatch<React.SetStateAction<boolean>>;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  showToast: (msg: string) => void;
  actions: GameAppActions;
  dev: GameDevControls;
}

const GameAppContext = createContext<GameAppContextValue | null>(null);

export const GameAppProvider: React.FC<{ value: GameAppContextValue; children: React.ReactNode }> = ({ value, children }) => (
  <GameAppContext.Provider value={value}>{children}</GameAppContext.Provider>
);

export const useGameApp = (): GameAppContextValue => {
  const ctx = useContext(GameAppContext);
  if (!ctx) {
    throw new Error('useGameApp 必须在 GameAppProvider 内部调用');
  }
  return ctx;
};
