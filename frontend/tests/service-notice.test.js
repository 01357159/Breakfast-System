import test from 'node:test';
import assert from 'node:assert/strict';
import { reportRead, watchService } from '../src/lib/serviceNotice.js';

function setup() {
  const browser = new EventTarget();
  browser.navigator = { onLine: true };
  const timers = new Set();
  browser.setTimeout = fn => { timers.add(fn); return fn; };
  browser.clearTimeout = fn => timers.delete(fn);
  const states = [];
  const stop = watchService(browser, value => states.push(value));
  const read = (name, status) => reportRead(browser, name, status);
  return { browser, states, timers, stop, read };
}

test('ignore permissions and writes, then clear only the recovered read', () => {
  const { states, read, stop, timers } = setup();
  read('my_orders', 403);
  read('submit_guest_order', 503);
  assert.deepEqual(states, []);
  read('owner_orders', 503);
  read('get_menu', 0);
  read('get_menu', 200);
  assert.equal(states.at(-1), true);
  read('owner_orders', 200);
  assert.equal(states.at(-1), false);
  assert.equal(timers.size, 0);
  stop();
});

test('one-off errors expire, offline takes priority and unmount clears listeners', () => {
  const { browser, states, read, timers, stop } = setup();
  read('list_reviews', 502);
  for (const expire of timers) expire();
  assert.deepEqual(states, [true, false]);
  read('my_orders', 0);
  browser.navigator.onLine = false;
  browser.dispatchEvent(new Event('offline'));
  read('my_orders', 0);
  assert.equal(timers.size, 0);
  stop();
  browser.navigator.onLine = true;
  read('my_orders', 0);
  assert.deepEqual(states, [true, false, true, false]);
});
