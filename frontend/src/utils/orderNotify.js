import { formatOrderNo, statusLabel } from '../data/orderTypes.js';

export const NOTIFY_KEY = 'breakfast_notify_enabled';

export function readNotifyPref() {
  try { return localStorage.getItem(NOTIFY_KEY) !== 'off'; } catch { return true; }
}

function getNotificationApi() {
  if (typeof Notification !== 'undefined') return Notification;
  if (typeof window !== 'undefined' && window.Notification) return window.Notification;
  return null;
}

export function getNotificationPermission() {
  const api = getNotificationApi();
  if (!api) return 'unsupported';
  const permission = api.permission;
  return permission === 'granted' || permission === 'denied' ? permission : 'default';
}

// 同時相容 Promise 版與舊 callback 版的 Notification.requestPermission()。
export function requestNotifyPermission() {
  const api = getNotificationApi();
  if (!api) return Promise.resolve('unsupported');
  return new Promise((resolve) => {
    let settled = false;
    const finish = (result) => {
      if (settled) return;
      settled = true;
      if (result === 'granted' || result === 'denied' || result === 'default') resolve(result);
      else resolve(getNotificationPermission());
    };
    try {
      const pending = api.requestPermission(finish);
      if (pending && typeof pending.then === 'function') pending.then(finish, () => finish('default'));
      else if (typeof pending === 'string') finish(pending);
    } catch {
      finish('default');
    }
  });
}

// 通知鈕狀態機：未授權（default）第一次點擊只要求權限，不把預設開啟的偏好誤切成關。
export function decideNotifyToggle({ enabled, permission, requested }) {
  if (permission === 'default') {
    if (requested === undefined) return { action: 'request', enabled };
    if (requested === 'granted') return { action: 'save', enabled: true };
    return { action: 'none', enabled };
  }
  if (permission === 'granted') return { action: 'save', enabled: !enabled };
  return { action: 'none', enabled };
}

let sharedAudioCtx = null;

function getAudioContextClass() {
  const scope = typeof window !== 'undefined' ? window : globalThis;
  return scope.AudioContext || scope.webkitAudioContext || null;
}

function getAudioContext() {
  if (sharedAudioCtx && sharedAudioCtx.state === 'closed') sharedAudioCtx = null;
  if (sharedAudioCtx) return sharedAudioCtx;
  const AudioCtx = getAudioContextClass();
  if (!AudioCtx) return null;
  try {
    sharedAudioCtx = new AudioCtx();
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

function resumeAudioContext(ctx) {
  if (ctx.state !== 'suspended' || typeof ctx.resume !== 'function') return;
  try {
    const pending = ctx.resume();
    if (pending && typeof pending.catch === 'function') pending.catch(() => {});
  } catch { /* 瀏覽器拒絕恢復時略過 */ }
}

// 在 user gesture 中呼叫：建立／恢復共用的 AudioContext，之後輪詢觸發的提示音才不會被自動播放政策擋下。
export function unlockNotifyAudio() {
  const ctx = getAudioContext();
  if (!ctx) return;
  resumeAudioContext(ctx);
}

// 以 Web Audio API 合成短提示音，不依賴外部音檔；不支援時安靜略過。
export function playNotifySound() {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    resumeAudioContext(ctx);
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
  } catch { /* 瀏覽器不允許音訊時忽略提示音 */ }
}

export function buildOrderNotification(order) {
  return {
    title: `訂單 ${formatOrderNo(order)} 狀態更新`,
    body: `最新狀態：${statusLabel(order?.status)}`,
  };
}

function showViaNotificationConstructor(api, title, body) {
  try {
    new api(title, { body, icon: '/icon.png' });
  } catch { /* 部分行動瀏覽器（Android Chrome）不支援 Notification 建構子 */ }
}

async function showViaServiceWorker(sw, title, options) {
  try {
    const registration = await sw.getRegistration();
    if (!registration || typeof registration.showNotification !== 'function') return false;
    await registration.showNotification(title, options);
    return true;
  } catch {
    return false;
  }
}

export function notifyOrderUpdate(order) {
  playNotifySound();
  if (getNotificationPermission() !== 'granted') return;
  const { title, body } = buildOrderNotification(order);
  const sw = typeof navigator !== 'undefined' ? navigator.serviceWorker : null;
  const api = getNotificationApi();
  if (!api) return;
  if (!sw || typeof sw.getRegistration !== 'function') {
    showViaNotificationConstructor(api, title, body);
    return;
  }
  const options = {
    body,
    icon: '/icon.png',
    badge: '/icon.png',
    tag: `order-${order?.orderId ?? ''}`,
    data: { orderId: order?.orderId },
  };
  // 先走 Service Worker（Android Chrome 唯一能跳系統通知的路徑），失敗才退回建構子。
  showViaServiceWorker(sw, title, options).then((shown) => {
    if (!shown) showViaNotificationConstructor(api, title, body);
  });
}
