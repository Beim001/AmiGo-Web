import { useCallback, useEffect, useRef, useState } from 'react';

const DEFAULT_TOAST_DURATION_MS = 3000;

/**
 * 顶部提示条状态管理。
 * 连续触发时自动取消前一条的隐藏定时器，组件卸载时同步清理定时器。
 */
export const useToast = (durationMs = DEFAULT_TOAST_DURATION_MS) => {
  const [toast, setToast] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const showToast = useCallback(
    (msg: string) => {
      clearTimer();
      setToast(msg);
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        setToast(null);
      }, durationMs);
    },
    [clearTimer, durationMs],
  );

  useEffect(() => clearTimer, [clearTimer]);

  return { toast, showToast };
};
