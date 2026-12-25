import React from 'react';
import { useGameApp } from '../../contexts/GameAppContext';
import { useAuctionActions } from '../../hooks/useAuctionActions';
import { getHeirlooms } from '../../lib/family';
import { findFinanceBackground } from '../../lib/stockMarket';
import { BankModal } from '../BankModal';
import { StockModal } from '../StockModal';
import { WealthChartModal } from '../WealthChartModal';
import { JobModal, JOB_POSITIONS, jobText, readJobHistoryIds } from '../JobModal';
import { HousingModal } from '../HousingModal';
import { LicenseModal } from '../LicenseModal';
import { VisaModal } from '../VisaModal';
import { ImmigrationModal } from '../ImmigrationModal';
import { AuctionModal } from '../AuctionModal';

export type EconomyOverlayId =
  | 'bank'
  | 'stock'
  | 'wealthChart'
  | 'job'
  | 'housing'
  | 'license'
  | 'visa'
  | 'immigrate'
  | 'auction';

/**
 * 经济、资产、职业与出行相关全屏弹窗渲染器。
 */
export const EconomyOverlay: React.FC<{ id: EconomyOverlayId }> = ({ id }) => {
  const { game, derived, overlays, actions } = useGameApp();
  const { isRegistered, playerName, coins, health, gameYear, gameMonth, bankDeposit, bankLoan, auction, family, militaryService } = game.state;
  const { setCoins, setHealth, setBankDeposit, setBankLoan } = game.setters;
  const { currentAge, familyClass, familyMembersView } = derived;
  const { open, close, swap } = overlays;
  const auctionActions = useAuctionActions(game);

  switch (id) {
    case 'bank':
      return (
        <BankModal
          onClose={() => close('bank')}
          coins={coins}
          setCoins={setCoins}
          bankDeposit={bankDeposit}
          setBankDeposit={setBankDeposit}
          bankLoan={bankLoan}
          setBankLoan={setBankLoan}
          onOpenWealthChart={() => open('wealthChart')}
          gameYear={gameYear}
          gameMonth={gameMonth}
        />
      );
    case 'stock':
      return (
        <StockModal
          onClose={() => close('stock')}
          coins={coins}
          setCoins={setCoins}
          financeBackground={findFinanceBackground(
            {
              jobIds: readJobHistoryIds(),
              playerName,
              familyMembers: familyMembersView.filter((m) => !m.isPlayer && m.status !== '已故'),
            },
            (jobId) => {
              const job = JOB_POSITIONS.find((x) => x.id === jobId);
              return job ? jobText(job).title : undefined;
            },
          )}
        />
      );
    case 'wealthChart':
      return (
        <WealthChartModal
          onClose={() => close('wealthChart')}
          coins={coins}
          bankDeposit={bankDeposit}
          bankLoan={bankLoan}
          onOpenBank={() => swap('wealthChart', 'bank')}
          onOpenStock={() => swap('wealthChart', 'stock')}
          onOpenHousing={() => swap('wealthChart', 'housing')}
        />
      );
    case 'job':
      return (
        <JobModal
          onClose={() => close('job')}
          coins={coins}
          setCoins={setCoins}
          age={currentAge}
          childLaborAllowed={isRegistered && familyClass.childLabor}
          inMilitaryService={Boolean(militaryService)}
          gameYear={gameYear}
          gameMonth={gameMonth}
        />
      );
    case 'housing':
      return (
        <HousingModal
          onClose={() => close('housing')}
          coins={coins}
          setCoins={setCoins}
          gameYear={gameYear}
          gameMonth={gameMonth}
          isRegistered={isRegistered}
          playerName={playerName}
          health={health}
          setHealth={setHealth}
          onOpenBirth={() => swap('housing', 'birth')}
        />
      );
    case 'license':
      return (
        <LicenseModal
          onClose={() => close('license')}
          coins={coins}
          setCoins={setCoins}
          changeReputation={actions.changeReputation}
          isRegistered={isRegistered}
          age={currentAge}
          gameYear={gameYear}
        />
      );
    case 'visa':
      return (
        <VisaModal
          onClose={() => close('visa')}
          coins={coins}
          setCoins={setCoins}
          gameYear={gameYear}
          gameMonth={gameMonth}
          isRegistered={isRegistered}
          playerName={playerName}
          health={health}
          setHealth={setHealth}
          onOpenBirth={() => swap('visa', 'birth')}
        />
      );
    case 'immigrate':
      return (
        <ImmigrationModal
          onClose={() => close('immigrate')}
          coins={coins}
          setCoins={setCoins}
          gameYear={gameYear}
          gameMonth={gameMonth}
          isRegistered={isRegistered}
          playerName={playerName}
          health={health}
          setHealth={setHealth}
          onOpenBirth={() => swap('immigrate', 'birth')}
        />
      );
    case 'auction':
      if (!auction) {
        return null;
      }
      return (
        <AuctionModal
          auction={auction}
          coins={coins}
          ownedHeirlooms={getHeirlooms(family)}
          onClose={() => close('auction')}
          onBuyTicket={auctionActions.buyTicket}
          onAction={auctionActions.handleLotAction}
          onConsign={auctionActions.consignOwnedHeirloom}
        />
      );
  }
};
