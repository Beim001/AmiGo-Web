import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MovementModal, type MovementModalProps } from './MovementModal';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: ReturnType<typeof createRoot> | null = null;
let container: HTMLDivElement | null = null;

afterEach(() => {
  act(() => {
    root?.unmount();
  });
  root = null;
  container?.remove();
  container = null;
});

const renderModal = (props: MovementModalProps) => {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root!.render(createElement(MovementModal, props));
  });
  return container;
};

describe('公民运动历史大事件弹窗', () => {
  it('展示已历经时间线、秘密结社资格、服役状态、待处理征兵跳转与仅含年份的下一次预告', () => {
    const onClose = vi.fn();
    const onGoToSim = vi.fn();
    const el = renderModal({
      onClose,
      isRegistered: true,
      gameYear: 1914,
      gameMonth: 11,
      records: [
        {
          eventId: 'gnatis_1878',
          year: 1878,
          month: 9,
          mode: 'resolved',
          optionId: 'fund_society',
          outcomeVariant: 'safe',
          summary: '资助结社',
          playerName: '安东·测试',
          age: 26,
        },
      ],
      pendingEvents: [{ uid: 'hist_ww1_conscription_1914_1914_11', defId: 'ww1_conscription_1914', year: 1914, month: 11 }],
      militaryService: {
        eventId: 'ww1_conscription_1914',
        totalMonths: 12,
        monthsLeft: 8,
        startYear: 1914,
        startMonth: 11,
      },
      secretSocietyInvited: true,
      onGoToSim,
    });

    const text = el.textContent ?? '';
    expect(text).toContain('格纳提斯运动');
    expect(text).toContain('暗中资助结社');
    expect(text).toContain('已获秘密结社引荐资格');
    expect(text).toContain('余 8 / 12 个月');
    expect(text).toContain('须先抉择');
    // 预告只展示下一件历史节点的年份 1915，不剧透事件名称
    expect(text).toContain('1915');
    expect(text).not.toContain('强制迁移悲剧');

    const buttons = Array.from(el.querySelectorAll('button'));
    const goSimBtn = buttons.find((b) => b.textContent?.includes('前往「推演」页抉择'));
    expect(goSimBtn).toBeDefined();
    act(() => {
      goSimBtn!.click();
    });
    expect(onGoToSim).toHaveBeenCalledTimes(1);
  });

  it('1920.02 后显示阿米诺斯苏维埃时期、废爵与俄资银行清算摘要且不再预告后续节点', () => {
    const el = renderModal({
      onClose: vi.fn(),
      isRegistered: true,
      gameYear: 1920,
      gameMonth: 2,
      records: [
        {
          eventId: 'empire_fall_1920',
          year: 1920,
          month: 2,
          mode: 'regime_change',
          outcomeVariant: 'regime_change',
          demotedFromClassId: 'noble',
          liquidatedDeposit: 500_000,
          liquidatedLoan: 40_000,
          summary: '帝国覆亡',
          playerName: '安东·测试',
          age: 35,
        },
      ],
      pendingEvents: [],
      militaryService: null,
      secretSocietyInvited: false,
    });

    const text = el.textContent ?? '';
    expect(text).toContain('阿米诺斯苏维埃时期');
    expect(text).toContain('帝国覆亡与阿苏建立');
    expect(text).toContain('原贵族特权被废除');
    expect(text).toContain('500,000');
    expect(text).toContain('40,000');
    expect(text).toContain('帝国阶段全部历史节点已历经');
  });
});
