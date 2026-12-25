import React from 'react';
import { useTranslation } from 'react-i18next';
import { useGameApp } from '../../contexts/GameAppContext';
import { antibodyNames, diseaseLabel } from '../../lib/disease';
import { unlockAchievement } from '../../lib/achievements';
import { isMinor } from '../../lib/monthly';
import { BirthModal } from '../BirthModal';
import { CalendarModal } from '../CalendarModal';
import { HospitalModal } from '../HospitalModal';
import { GenderRightsModal } from '../GenderRightsModal';
import { MarriageModal } from '../MarriageModal';
import { LeisureModal } from '../LeisureModal';
import { WelfareModal } from '../WelfareModal';

export type LifeOverlayId = 'birth' | 'calendar' | 'hospital' | 'gender' | 'marriage' | 'leisure' | 'welfare';

/**
 * 人生、健康与家庭相关全屏弹窗渲染器。
 */
export const LifeOverlay: React.FC<{ id: LifeOverlayId }> = ({ id }) => {
  const { t } = useTranslation('app');
  const { game, derived, overlays, antibodyActions, maintenance, showToast, setActiveTab, actions } = useGameApp();
  const { isRegistered, gender, playerName, coins, health, gameYear, gameMonth, bankDeposit, family, antibodies } = game.state;
  const { setGender, setPlayerName, setCoins, setHealth, setFamily, setDisease } = game.setters;
  const { currentAge, currentDisease, familyClass } = derived;
  const { close, swap } = overlays;

  switch (id) {
    case 'birth':
      return (
        <BirthModal
          onClose={() => close('birth')}
          isRegistered={isRegistered}
          playerName={playerName}
          setPlayerName={setPlayerName}
          gender={gender}
          age={currentAge}
          gameYear={gameYear}
          gameMonth={gameMonth}
          coins={coins}
          setCoins={setCoins}
          health={health}
          setHealth={setHealth}
          onRegisterBirth={actions.handleRegisterBirth}
          onOpenGender={() => swap('birth', 'gender')}
          onOpenHousing={() => swap('birth', 'housing')}
          onOpenVisa={() => swap('birth', 'visa')}
        />
      );
    case 'calendar':
      return (
        <CalendarModal
          onClose={() => close('calendar')}
          gameYear={gameYear}
          gameMonth={gameMonth}
          onNextMonth={actions.handleNextMonth}
          coins={coins}
        />
      );
    case 'hospital':
      return (
        <HospitalModal
          onClose={() => close('hospital')}
          coins={coins}
          setCoins={setCoins}
          health={health}
          setHealth={setHealth}
          parentsPay={isRegistered && isMinor(currentAge) && familyClass.parentsPayMedical}
          disease={currentDisease}
          onCureDisease={() => {
            if (currentDisease && antibodyActions.gainRecoveryImmunity(currentDisease.id)) {
              showToast(t('toast.immunity', { disease: diseaseLabel(currentDisease.id) }));
            }
            setDisease(null);
            unlockAchievement('cured');
          }}
          vaccines={antibodyActions.vaccineList}
          antibodyText={
            antibodies.length ? antibodyNames(antibodies).join(t('listSeparator', { ns: 'common' })) : t('noAntibodies')
          }
          onVaccinate={antibodyActions.handleVaccinate}
          onMaintenance={maintenance.handleMaintenance}
          hasSpouse={!!family.spouse}
          fertilityText={maintenance.fertilityText}
        />
      );
    case 'gender':
      return (
        <GenderRightsModal
          onClose={() => close('gender')}
          isRegistered={isRegistered}
          playerName={playerName}
          gender={gender}
          setGender={(newGender) => {
            setGender(newGender);
            try {
              localStorage.setItem('amigo_gender', newGender);
            } catch {
              // 存储不可用时忽略
            }
          }}
          age={currentAge}
          coins={coins}
          setCoins={setCoins}
          gameYear={gameYear}
          onOpenBirth={() => swap('gender', 'birth')}
        />
      );
    case 'marriage':
      return (
        <MarriageModal
          onClose={() => close('marriage')}
          isRegistered={isRegistered}
          isDeceased={isRegistered && health <= 0}
          playerName={playerName}
          age={currentAge}
          playerGender={gender}
          coins={coins}
          setCoins={setCoins}
          gameYear={gameYear}
          gameMonth={gameMonth}
          family={family}
          setFamily={setFamily}
          onOpenBirth={() => swap('marriage', 'birth')}
          onOpenFamily={() => {
            close('marriage');
            setActiveTab('map');
          }}
          classId={familyClass.id}
          onReputationChange={actions.changeReputation}
        />
      );
    case 'leisure':
      return (
        <LeisureModal
          onClose={() => close('leisure')}
          coins={coins}
          setCoins={setCoins}
          health={health}
          setHealth={setHealth}
          changeReputation={actions.changeReputation}
          isRegistered={isRegistered}
          age={currentAge}
          gameYear={gameYear}
          gameMonth={gameMonth}
          onJail={actions.jailPlayer}
        />
      );
    case 'welfare':
      return (
        <WelfareModal
          onClose={() => close('welfare')}
          coins={coins}
          setCoins={setCoins}
          health={health}
          setHealth={setHealth}
          bankDeposit={bankDeposit}
          isRegistered={isRegistered}
          gameYear={gameYear}
          gameMonth={gameMonth}
        />
      );
  }
};
