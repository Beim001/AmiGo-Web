import React from 'react';
import { useTranslation } from 'react-i18next';
import { useGameApp } from '../contexts/GameAppContext';
import { childJobText, classLabel, readChildJob } from '../lib/lineage';
import { diseaseLabel } from '../lib/disease';
import { getCurios, getHeirlooms } from '../lib/family';
import { readLifeLog, resolveLifeLogText } from '../lib/lifeLog';
import { MAINTENANCE_COST } from '../lib/traits';
import { JOB_POSITIONS, jobText, readCurrentJobId } from './JobModal';
import { SimpleModeView } from './SimpleModeView';
import { TopBar } from './TopBar';
import { RoleTab } from './RoleTab';
import { FunctTab } from './FunctTab';
import { SimTab } from './SimTab';
import { LogTab } from './LogTab';
import { FamilyTab } from './FamilyTab';
import { BottomNav } from './BottomNav';

/**
 * 游戏主界面：简洁模式下是一屏视图，完整模式下是顶部栏、当前标签页与底部导航。
 */
export const GameWorkspace: React.FC = () => {
  const { t } = useTranslation('app');
  const { t: tLog } = useTranslation('log');
  const {
    game,
    derived,
    overlays,
    authUser,
    avatar,
    simple,
    maintenance,
    simpleMode,
    setSimpleMode,
    activeTab,
    setActiveTab,
    showToast,
    actions,
  } = useGameApp();

  const {
    isRegistered,
    gender,
    playerName,
    coins,
    health,
    gameYear,
    gameMonth,
    equippedClothing,
    bankDeposit,
    family,
    playerTraits,
    reputation,
    guardianship,
    simEvents,
    simScore,
    simQuiet,
    militaryService,
    auction,
    appearance,
    giftInventory,
    antibodies,
  } = game.state;
  const { setCoins, setHealth, setFamily, setGiftInventory } = game.setters;
  const { currentAge, playerOccupation, familyClass, familyOrigin, currentDisease, familyRanking, familyCohesion, familyWealth, familyInfluence } =
    derived;
  const { open } = overlays;
  const auctionOpen = !!auction && auction.year === gameYear && auction.month === gameMonth;

  if (simpleMode) {
    return (
      <SimpleModeView
        isRegistered={isRegistered}
        name={playerName}
        age={currentAge}
        health={health}
        coins={coins}
        deposit={bankDeposit}
        year={gameYear}
        month={gameMonth}
        familyLabel={
          isRegistered ? t('familyLabel', { surname: familyOrigin.surname, classLabel: classLabel(familyClass.id) }) : ''
        }
        diseaseName={currentDisease ? diseaseLabel(currentDisease.id) : null}
        militaryMonthsLeft={militaryService?.monthsLeft}
        jobTitle={(() => {
          if (militaryService) {
            return playerOccupation;
          }
          const id = readCurrentJobId();
          const job = id ? JOB_POSITIONS.find((x) => x.id === id) : null;
          if (job) {
            return jobText(job).title;
          }
          const cj = readChildJob();
          return cj ? childJobText(cj).title : null;
        })()}
        spouseName={family.spouse?.name ?? null}
        childrenCount={family.children.length}
        recent={readLifeLog()
          .slice(-6)
          .reverse()
          .map((e) => {
            const resolved = resolveLifeLogText(e, tLog);
            return { title: `${e.year}.${e.month} ${resolved.title}`, detail: resolved.desc };
          })}
        lastSummary={[...simple.simpleAutoNotes, ...simple.simpleMonthNotes]}
        card={simple.simpleCard}
        onChoose={simple.handleSimpleChoose}
        onLater={simple.handleSimpleLater}
        onNextMonth={simple.handleSimpleNextMonth}
        stockOpened={simple.stockOpenedNow}
        stockValue={simple.simpleStock.value}
        onBuyStocks={simple.handleSimpleBuyStocks}
        onSellStocks={simple.handleSimpleSellStocks}
        onRegister={() => open('birth')}
        onExit={() => {
          simple.setSimpleRemaining(0);
          setSimpleMode(false);
        }}
        advanceRemaining={simple.simpleRemaining}
        onAdvance={(n) => simple.setSimpleRemaining(n)}
        onStopAdvance={() => simple.setSimpleRemaining(0)}
        maintenanceCost={MAINTENANCE_COST}
        fertilityText={maintenance.fertilityText}
        onMaintenance={() => showToast(maintenance.handleMaintenance('self'))}
      />
    );
  }

  return (
    <>
      <TopBar
        coins={coins}
        playerName={playerName}
        onOpenProfile={() => open('profile')}
        onOpenBank={() => open('bank')}
        onOpenWealthChart={() => open('wealthChart')}
        onOpenAuth={() => open('auth')}
        authUser={authUser}
        avatarContent={avatar.renderAvatarContent()}
      />

      {activeTab === 'role' && (
        <RoleTab
          onOpenShop={() => open('shop')}
          onOpenBank={() => open('bank')}
          onOpenWealthChart={() => open('wealthChart')}
          onOpenHospital={() => open('hospital')}
          onOpenGender={() => open('gender')}
          onOpenCalendar={() => open('calendar')}
          onNextMonth={actions.handleNextMonth}
          onGoToBirthRegistration={() => open('birth')}
          equippedClothing={equippedClothing}
          coins={coins}
          health={health}
          gameYear={gameYear}
          gameMonth={gameMonth}
          isRegistered={isRegistered}
          gender={gender}
          age={currentAge}
          appearance={appearance}
          childrenCount={family.children.length}
          diseaseName={currentDisease ? diseaseLabel(currentDisease.id) : undefined}
          militaryService={militaryService}
          onOpenSuccession={actions.openSuccession}
        />
      )}
      {activeTab === 'bag' && (
        <FunctTab
          onOpenBank={() => open('bank')}
          onOpenStock={() => open('stock')}
          onOpenHospital={() => open('hospital')}
          onOpenJob={() => open('job')}
          onOpenWelfare={() => open('welfare')}
          onOpenLicense={() => open('license')}
          onOpenLeisure={() => open('leisure')}
          onOpenPrison={() => open('prison')}
          onOpenCourt={() => open('court')}
          onOpenMovement={() => open('movement')}
          onOpenBirth={() => open('birth')}
          onOpenGender={() => open('gender')}
          onOpenHousing={() => open('housing')}
          onOpenVisa={() => open('visa')}
          onOpenImmigrate={() => open('immigrate')}
          onOpenMarriage={() => open('marriage')}
        />
      )}
      {activeTab === 'combat' && (
        <SimTab
          isRegistered={isRegistered}
          health={health}
          age={currentAge}
          gender={gender}
          classId={familyClass.id}
          playerName={playerName}
          gameYear={gameYear}
          gameMonth={gameMonth}
          militaryService={militaryService}
          onGoToBirthRegistration={() => open('birth')}
          onResetLife={actions.handleResetLife}
          onOpenSuccession={actions.openSuccession}
          events={simEvents}
          coins={coins}
          simScore={simScore}
          quietMessage={simQuiet}
          onResolve={actions.handleSimResolve}
          auctionOpen={auctionOpen}
          onOpenAuction={() => open('auction')}
          onOpenMovement={() => open('movement')}
        />
      )}
      {activeTab === 'log' && <LogTab isRegistered={isRegistered} authUser={authUser} />}
      {activeTab === 'map' && (
        <FamilyTab
          isRegistered={isRegistered}
          playerName={playerName}
          gender={gender}
          age={currentAge}
          playerOccupation={playerOccupation}
          gameYear={gameYear}
          gameMonth={gameMonth}
          coins={coins}
          setCoins={setCoins}
          setHealth={setHealth}
          family={family}
          setFamily={setFamily}
          onOpenMarriage={() => open('marriage')}
          onGoToBirthRegistration={() => open('birth')}
          playerTraits={playerTraits}
          reputation={reputation}
          familyInfluence={familyInfluence}
          ranking={familyRanking}
          cohesion={familyCohesion}
          wealth={familyWealth}
          guardianship={guardianship}
          heirlooms={getHeirlooms(family)}
          curios={getCurios(family)}
          giftInventory={giftInventory}
          lazy={simple.usedSimpleMode}
          playerAntibodies={antibodies}
          onRetireTo={actions.handleRetire}
          playerAppearance={appearance}
          equippedClothing={equippedClothing}
          setGiftInventory={setGiftInventory}
          auctionOpen={auctionOpen}
          onOpenAuction={() => open('auction')}
        />
      )}

      <BottomNav activeTab={activeTab} setActiveTab={setActiveTab} />
    </>
  );
};
