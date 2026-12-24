import React from 'react';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useToast } from './useToast';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let latest: ReturnType<typeof useToast> | null = null;

const Harness: React.FC<{ durationMs?: number }> = ({ durationMs }) => {
  latest = useToast(durationMs);
  return null;
};

describe('useToast', () => {
  let container: HTMLDivElement;
  let root: ReturnType<typeof createRoot>;

  beforeEach(() => {
    vi.useFakeTimers();
    latest = null;
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    vi.useRealTimers();
  });

  it('连续提示时会重置隐藏计时器，不会被前一条提示提前清空', () => {
    act(() => {
      root.render(React.createElement(Harness, { durationMs: 3000 }));
    });

    act(() => {
      latest?.showToast('第一条提示');
    });
    expect(latest?.toast).toBe('第一条提示');

    act(() => {
      vi.advanceTimersByTime(2000);
      latest?.showToast('第二条提示');
    });
    expect(latest?.toast).toBe('第二条提示');

    act(() => {
      vi.advanceTimersByTime(1500);
    });
    expect(latest?.toast).toBe('第二条提示');

    act(() => {
      vi.advanceTimersByTime(1500);
    });
    expect(latest?.toast).toBeNull();
  });
});
