import React from 'react';
import type { OverlayId } from '../hooks/useOverlays';
import { useGameApp } from '../contexts/GameAppContext';
import { LifeOverlay } from './overlays/LifeOverlays';
import { EconomyOverlay } from './overlays/EconomyOverlays';
import { SystemOverlay } from './overlays/SystemOverlays';

const renderOverlay = (id: OverlayId): React.ReactNode => {
  switch (id) {
    case 'birth':
    case 'calendar':
    case 'hospital':
    case 'gender':
    case 'marriage':
    case 'leisure':
    case 'welfare':
      return <LifeOverlay id={id} />;
    case 'bank':
    case 'stock':
    case 'wealthChart':
    case 'job':
    case 'housing':
    case 'license':
    case 'visa':
    case 'immigrate':
    case 'auction':
      return <EconomyOverlay id={id} />;
    case 'court':
    case 'prison':
    case 'movement':
    case 'profile':
    case 'shop':
    case 'auth':
      return <SystemOverlay id={id} />;
  }
};

/**
 * 按打开顺序叠放当前激活的全屏弹窗（状态见 useOverlays）。
 */
export const OverlayHost: React.FC = () => {
  const { overlays } = useGameApp();
  return (
    <>
      {overlays.stack.map((id) => (
        <React.Fragment key={id}>{renderOverlay(id)}</React.Fragment>
      ))}
    </>
  );
};
