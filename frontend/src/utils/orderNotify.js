import { statusLabel } from '../data/orderService';

export const NOTIFY_KEY = 'breakfast_notify_enabled';

export function readNotifyPref() {
  try { return localStorage.getItem(NOTIFY_KEY) !== 'off'; } catch { return true; }
}

// 以 Web Audio API 合成短提示音，不依賴外部音檔；不支援時安靜略過。
export function playNotifySound() {
  try {
    const AudioCtx = typeof window !== 'undefined' ? (window.AudioContext || window.webkitAudioContext) : null;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.2, ctx.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.4);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.4);
    osc.onended = () => { try { ctx.close(); } catch { /* 關閉失敗不影響流程 */ } };
  } catch { /* 瀏覽器不允許音訊時忽略提示音 */ }
}

export function notifyOrderUpdate(order) {
  const statusText = statusLabel(order.status);
  playNotifySound();
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
  try {
    new Notification(`訂單 #${order.orderId} 狀態更新`, { body: `最新狀態：${statusText}` });
  } catch { /* 部分行動瀏覽器不支援 Notification 建構子 */ }
}
