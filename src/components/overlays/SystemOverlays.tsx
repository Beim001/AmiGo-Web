import React from 'react';
import { useTranslation } from 'react-i18next';
import { useGameApp } from '../../contexts/GameAppContext';
import { classLabel } from '../../lib/lineage';
import { CourtModal } from '../CourtModal';
import { PrisonModal } from '../PrisonModal';
import { MovementModal } from '../MovementModal';
import { ProfileModal } from '../ProfileModal';
import { ShopModal } from '../ShopModal';
import { AuthModal } from '../AuthModal';

export type SystemOverlayId = 'court' | 'prison' | 'movement' | 'profile' | 'shop' | 'auth';

/**
 * 司法、商城、个人中心与账号相关全屏弹窗渲染器。
 */
export const SystemOverlay: React.FC<{ id: SystemOverlayId }> = ({ id }) => {
  const { t } = useTranslation('app');
  const {
    game,
    derived,
    overlays,
    authUser,
    setAuthUser,
    cloud,
    seasonMine,
    avatar,
    simple,
    simpleMode,
    setSimpleMode,
    setActiveTab,
    showToast,
    actions,
  } = useGameApp();
  const {
    isRegistered,
    gender,
    playerName,
    coins,
    gameYear,
    gameMonth,
    equippedClothing,
    ownedClothes,
    freeDrawUsed,
    playerTraits,
    reputation,
    simEvents,
    simScore,
    historicalRecords,
    militaryService,
    secretSocietyInvited,
    appearance,
  } = game.state;
  const {
    setPlayerName,
    setCoins,
    setEquippedClothing,
    setOwnedClothes,
    setFreeDrawUsed,
    setAppearance,
    setGiftInventory,
  } = game.setters;
  const { currentAge, familyOrigin } = derived;
  const { close, swap } = overlays;

  switch (id) {
    case 'court':
      return (
        <CourtModal
          onClose={() => close('court')}
          coins={coins}
          setCoins={setCoins}
          reputation={reputation}
          isRegistered={isRegistered}
          gameYear={gameYear}
          gameMonth={gameMonth}
        />
      );
    case 'prison':
      return (
        <PrisonModal
          onClose={() => close('prison')}
          coins={coins}
          setCoins={setCoins}
          isRegistered={isRegistered}
          gameYear={gameYear}
          gameMonth={gameMonth}
        />
      );
    case 'movement':
      return (
        <MovementModal
          onClose={() => close('movement')}
          isRegistered={isRegistered}
          gameYear={gameYear}
          gameMonth={gameMonth}
          records={historicalRecords}
          pendingEvents={simEvents}
          militaryService={militaryService}
          secretSocietyInvited={secretSocietyInvited}
          onGoToSim={() => {
            close('movement');
            setActiveTab('combat');
          }}
        />
      );
    case 'profile':
      return (
        <ProfileModal
          onClose={() => close('profile')}
          playerName={playerName}
          setPlayerName={setPlayerName}
          coins={coins}
          setCoins={setCoins}
          equippedClothing={equippedClothing}
          onOpenAuth={() => swap('profile', 'auth')}
          onLogout={actions.handleLogout}
          onResetLife={actions.handleResetLife}
          onSaveProgress={cloud.enabled ? cloud.saveNow : undefined}
          cloud={cloud}
          authUser={authUser}
          avatarSource={avatar.avatarSource}
          setAvatarSource={avatar.setAvatarSource}
          bilibiliAvatar={avatar.bilibiliAvatar}
          setBilibiliAvatar={avatar.setBilibiliAvatar}
          isAvatarModalOpen={avatar.isAvatarModalOpen}
          setIsAvatarModalOpen={avatar.setIsAvatarModalOpen}
          renderAvatarContent={avatar.renderAvatarContent}
          ownedClothes={ownedClothes}
          isRegistered={isRegistered}
          age={currentAge}
          originLabel={
            isRegistered
              ? t('originLabel', { classLabel: classLabel(familyOrigin.classId), surname: familyOrigin.surname })
              : t('notRegistered')
          }
          simScore={simScore}
          reputation={reputation}
          playerTraits={playerTraits}
          onDonate={actions.handleDonate}
          onPlayCredits={() => actions.playCredits()}
          simpleMode={simpleMode}
          onToggleSimpleMode={() => {
            setSimpleMode((v) => !v);
            close('profile');
          }}
          lazy={simple.usedSimpleMode}
          seasonMine={seasonMine}
          canRankSeason={cloud.enabled && !seasonMine.cheat}
          onRedeemTestCode={actions.activateGodMode}
        />
      );
    case 'shop':
      return (
        <ShopModal
          onClose={() => close('shop')}
          coins={coins}
          setCoins={setCoins}
          ownedClothes={ownedClothes}
          setOwnedClothes={setOwnedClothes}
          equippedClothing={equippedClothing}
          setEquippedClothing={setEquippedClothing}
          freeDrawUsed={freeDrawUsed}
          setFreeDrawUsed={setFreeDrawUsed}
          setGiftInventory={setGiftInventory}
          appearance={appearance}
          setAppearance={setAppearance}
          playerAge={currentAge}
          playerGender={gender}
          isRegistered={isRegistered}
        />
      );
    case 'auth':
      return (
        <AuthModal
          onClose={() => close('auth')}
          currentUser={authUser}
          onUserChange={(user) => setAuthUser(user)}
          setPlayerName={setPlayerName}
          onLogout={async () => {
            if (!(await actions.handleLogout())) {
              showToast(t('toast.logoutSyncFailed'));
            }
          }}
        />
      );
  }
};
