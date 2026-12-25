import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { HeirloomDetailModal, type HeirloomDetailModalProps } from './HeirloomDetailModal';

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

const renderModal = (props: HeirloomDetailModalProps) => {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root!.render(createElement(HeirloomDetailModal, props));
  });
  return container;
};

describe('传家宝详情弹窗', () => {
  it('展示《战国传》（古术伊语本）的由来、持有信息与阿米联邦共和国献宝预告', () => {
    const onClose = vi.fn();
    const el = renderModal({
      heirloomId: 'zhanguo_shuyi',
      owned: { id: 'zhanguo_shuyi', source: '古籍秘阁', year: 1879, month: 5, repGranted: true },
      onClose,
    });
    const text = el.textContent ?? '';
    expect(text).toContain('《战国传》（古术伊语本）');
    expect(text).toContain('古术伊语');
    expect(text).toContain('阿米联邦共和国');
    expect(text).toContain('献宝');
    expect(text).toContain('古籍秘阁');
    expect(text).toContain('1879 年 5 月');
  });

  it('未持有拍品不展示来源与入手时间，无未来剧情的典籍不展示剧情预告', () => {
    const onClose = vi.fn();
    const el = renderModal({
      heirloomId: 'dongtu_architecture',
      owned: null,
      onClose,
    });
    const text = el.textContent ?? '';
    expect(text).toContain('《东土圣僧亲传营造法录》');
    expect(text).toContain('东土的僧人');
    expect(text).not.toContain('获得途径');
    expect(text).not.toContain('未来时代剧情预告');
  });

  it('点击遮罩或按 Escape 关闭弹窗，无效 ID 不渲染且不响应 Escape', () => {
    const onClose = vi.fn();
    const el = renderModal({
      heirloomId: 'yuantian_scripture',
      onClose,
    });
    const dialog = el.querySelector('[role="dialog"]') as HTMLElement | null;
    expect(dialog).not.toBeNull();

    act(() => {
      dialog!.click();
    });
    expect(onClose).toHaveBeenCalledTimes(1);

    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    expect(onClose).toHaveBeenCalledTimes(2);

    act(() => {
      root?.unmount();
    });
    root = null;

    const invalidClose = vi.fn();
    const emptyEl = renderModal({ heirloomId: 'nonexistent_heirloom', onClose: invalidClose });
    expect(emptyEl.textContent).toBe('');
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    expect(invalidClose).not.toHaveBeenCalled();
  });
});
