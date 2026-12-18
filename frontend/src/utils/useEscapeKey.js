import { useEffect } from 'react';

export function isEscapeKey(event) {
  return event?.key === 'Escape';
}

// 彈窗開啟時按 Esc 觸發關閉；enabled 為 false（未開啟或送出中）時不監聽。
export function useEscapeKey(handler, enabled = true) {
  useEffect(() => {
    if (!enabled) return undefined;
    const onKeyDown = (event) => {
      if (isEscapeKey(event)) handler?.(event);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [handler, enabled]);
}
