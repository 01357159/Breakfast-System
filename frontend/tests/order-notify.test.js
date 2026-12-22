import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildOrderNotification,
  decideNotifyToggle,
  getNotificationPermission,
  notifyOrderUpdate,
  playNotifySound,
  requestNotifyPermission,
  unlockNotifyAudio,
} from '../src/utils/orderNotify.js';

function setGlobal(name, value) {
  const had = Object.prototype.hasOwnProperty.call(globalThis, name);
  const prev = globalThis[name];
  globalThis[name] = value;
  return () => {
    if (had) globalThis[name] = prev;
    else delete globalThis[name];
  };
}

function setNavigator(serviceWorker) {
  const prev = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    writable: true,
    value: serviceWorker === undefined ? undefined : { serviceWorker },
  });
  return () => {
    if (prev) Object.defineProperty(globalThis, 'navigator', prev);
    else delete globalThis.navigator;
  };
}

function flushTasks() {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

function fakeNotification(permission, requestPermission) {
  function FakeNotification(title, options) {
    FakeNotification.instances.push({ title, options });
  }
  FakeNotification.permission = permission;
  FakeNotification.instances = [];
  FakeNotification.requestPermission = requestPermission;
  return FakeNotification;
}

test('getNotificationPermission maps browser states and unsupported', () => {
  const restore = setGlobal('Notification', undefined);
  delete globalThis.Notification;
  assert.equal(getNotificationPermission(), 'unsupported');
  restore();

  for (const [permission, expected] of [['granted', 'granted'], ['denied', 'denied'], ['default', 'default'], ['weird', 'default']]) {
    const undo = setGlobal('Notification', fakeNotification(permission));
    assert.equal(getNotificationPermission(), expected);
    undo();
  }
});

test('requestNotifyPermission supports promise, legacy callback, throws and unsupported', async () => {
  const restore = setGlobal('Notification', undefined);
  delete globalThis.Notification;
  assert.equal(await requestNotifyPermission(), 'unsupported');
  restore();

  let undo = setGlobal('Notification', fakeNotification('default', () => Promise.resolve('granted')));
  assert.equal(await requestNotifyPermission(), 'granted');
  undo();

  undo = setGlobal('Notification', fakeNotification('default', (cb) => {
    cb('denied');
    return undefined;
  }));
  assert.equal(await requestNotifyPermission(), 'denied');
  undo();

  undo = setGlobal('Notification', fakeNotification('granted', () => Promise.reject(new Error('blocked'))));
  assert.equal(await requestNotifyPermission(), 'default');
  undo();

  undo = setGlobal('Notification', fakeNotification('denied', () => { throw new Error('boom'); }));
  assert.equal(await requestNotifyPermission(), 'default');
  undo();
});

test('decideNotifyToggle requests permission first instead of turning default-on off', () => {
  // 第一次點擊（default、預設開啟）只要求權限，不改偏好
  assert.deepEqual(decideNotifyToggle({ enabled: true, permission: 'default' }), { action: 'request', enabled: true });
  // 授權成功後維持開啟
  assert.deepEqual(
    decideNotifyToggle({ enabled: true, permission: 'default', requested: 'granted' }),
    { action: 'save', enabled: true },
  );
  // 拒絕或關閉對話框時不動已開啟的偏好
  assert.deepEqual(
    decideNotifyToggle({ enabled: true, permission: 'default', requested: 'denied' }),
    { action: 'none', enabled: true },
  );
  // 已授權才真正切換
  assert.deepEqual(decideNotifyToggle({ enabled: true, permission: 'granted' }), { action: 'save', enabled: false });
  assert.deepEqual(decideNotifyToggle({ enabled: false, permission: 'granted' }), { action: 'save', enabled: true });
  // 封鎖或不支援不切換
  assert.deepEqual(decideNotifyToggle({ enabled: true, permission: 'denied' }), { action: 'none', enabled: true });
  assert.deepEqual(decideNotifyToggle({ enabled: true, permission: 'unsupported' }), { action: 'none', enabled: true });
});

test('notify sound reuses one AudioContext and resumes it without throwing', () => {
  const contexts = [];
  class FakeAudioContext {
    constructor() {
      this.state = 'suspended';
      this.currentTime = 0;
      this.destination = {};
      this.resumeCalls = 0;
      this.oscillators = [];
      contexts.push(this);
    }
    resume() { this.resumeCalls += 1; this.state = 'running'; return Promise.resolve(); }
    createOscillator() {
      const osc = {
        frequency: { value: 0 },
        connect: () => ({ connect: () => {} }),
        start: () => {},
        stop: () => {},
      };
      this.oscillators.push(osc);
      return osc;
    }
    createGain() {
      return {
        gain: { setValueAtTime: () => {}, exponentialRampToValueAtTime: () => {} },
        connect: () => ({ connect: () => {} }),
      };
    }
  }

  const undo = setGlobal('AudioContext', FakeAudioContext);
  try {
    playNotifySound();
    playNotifySound();
    unlockNotifyAudio();
    assert.equal(contexts.length, 1);
    assert.equal(contexts[0].resumeCalls, 1);
    assert.equal(contexts[0].oscillators.length, 2);
    // 瀏覽器自動關閉後重建
    contexts[0].state = 'closed';
    playNotifySound();
    assert.equal(contexts.length, 2);
  } finally {
    for (const ctx of contexts) ctx.state = 'closed';
    undo();
  }
});

test('notify sound falls back silently when audio unsupported or failing', () => {
  const undoUnsupported = setGlobal('AudioContext', undefined);
  delete globalThis.AudioContext;
  assert.doesNotThrow(() => unlockNotifyAudio());
  assert.doesNotThrow(() => playNotifySound());
  undoUnsupported();

  const undoThrow = setGlobal('AudioContext', class { constructor() { throw new Error('denied'); } });
  assert.doesNotThrow(() => playNotifySound());
  undoThrow();
});

test('buildOrderNotification prefers dailyNo and falls back to short order id', () => {
  assert.deepEqual(buildOrderNotification({ dailyNo: 5, orderId: 'uuid-1234', status: 'ACCEPTED' }), {
    title: '訂單 D05 狀態更新',
    body: '最新狀態：已接單',
  });
  const fallback = buildOrderNotification({ orderId: 'abc12345', status: 'DONE' });
  assert.equal(fallback.title, '訂單 #c12345 狀態更新');
  assert.equal(fallback.body, '最新狀態：已完成');
});

test('notifyOrderUpdate uses service worker showNotification when granted', async () => {
  const shown = [];
  const undoNavigator = setNavigator({
    getRegistration: () => Promise.resolve({
      showNotification: (title, options) => {
        shown.push({ title, options });
        return Promise.resolve();
      },
    }),
  });
  const undoNotification = setGlobal('Notification', fakeNotification('granted'));
  try {
    notifyOrderUpdate({ orderId: 'order-1', dailyNo: 7, status: 'DONE' });
    await flushTasks();
    assert.equal(shown.length, 1);
    assert.equal(shown[0].title, '訂單 D07 狀態更新');
    assert.equal(shown[0].options.body, '最新狀態：已完成');
    assert.equal(shown[0].options.icon, '/icon.png');
    assert.equal(shown[0].options.badge, '/icon.png');
    assert.equal(shown[0].options.tag, 'order-order-1');
    assert.deepEqual(shown[0].options.data, { orderId: 'order-1' });
    assert.equal(globalThis.Notification.instances.length, 0);
  } finally {
    undoNotification();
    undoNavigator();
  }
});

test('notifyOrderUpdate falls back to Notification constructor when service worker fails', async () => {
  const undoNavigator = setNavigator({
    getRegistration: () => Promise.resolve({
      showNotification: () => Promise.reject(new Error('blocked')),
    }),
  });
  const undoNotification = setGlobal('Notification', fakeNotification('granted'));
  try {
    notifyOrderUpdate({ orderId: 'abc123', status: 'MAKING' });
    await flushTasks();
    assert.equal(globalThis.Notification.instances.length, 1);
    assert.equal(globalThis.Notification.instances[0].title, '訂單 #abc123 狀態更新');
    assert.match(globalThis.Notification.instances[0].options.body, /製作中/);
  } finally {
    undoNotification();
    undoNavigator();
  }
});

test('notifyOrderUpdate skips notification APIs when permission is not granted', async () => {
  let getRegistrationCalls = 0;
  const undoNavigator = setNavigator({
    getRegistration: () => {
      getRegistrationCalls += 1;
      return Promise.resolve(null);
    },
  });
  const undoNotification = setGlobal('Notification', fakeNotification('default'));
  try {
    notifyOrderUpdate({ orderId: 'abc123', status: 'MAKING' });
    await flushTasks();
    assert.equal(getRegistrationCalls, 0);
    assert.equal(globalThis.Notification.instances.length, 0);
  } finally {
    undoNotification();
    undoNavigator();
  }
});

test('notifyOrderUpdate shows Notification only when granted and keeps sound', () => {
  const sounds = [];
  const undoAudio = setGlobal('AudioContext', class {
    constructor() { this.state = 'running'; this.currentTime = 0; this.destination = {}; }
    createOscillator() {
      sounds.push('osc');
      return { frequency: {}, connect: () => ({ connect: () => {} }), start: () => {}, stop: () => {} };
    }
    createGain() {
      return { gain: { setValueAtTime: () => {}, exponentialRampToValueAtTime: () => {} }, connect: () => ({ connect: () => {} }) };
    }
  });
  try {
    let undo = setGlobal('Notification', fakeNotification('default'));
    notifyOrderUpdate({ orderId: 'abc123', status: 'MAKING' });
    assert.equal(sounds.length, 1);
    assert.equal(globalThis.Notification.instances.length, 0);
    undo();

    undo = setGlobal('Notification', fakeNotification('granted'));
    notifyOrderUpdate({ orderId: 'abc123', status: 'MAKING' });
    assert.equal(sounds.length, 2);
    assert.equal(globalThis.Notification.instances.length, 1);
    assert.equal(globalThis.Notification.instances[0].title, '訂單 #abc123 狀態更新');
    assert.match(globalThis.Notification.instances[0].options.body, /製作中/);
    undo();
  } finally {
    undoAudio();
  }
});
