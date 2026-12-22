import test from 'node:test';
import assert from 'node:assert/strict';
import { watchConnection } from '../src/pages/customer/connectionNotice.js';

function setup(online = true, local = false) {
  const browser = new EventTarget();
  const events = [];
  let timeout;
  browser.navigator = { onLine: online };
  browser.setTimeout = fn => { timeout = fn; return 1; };
  browser.clearTimeout = () => { timeout = undefined; };
  const notice = watchConnection(browser, value => events.push(value),
    local ? undefined : () => events.push('refresh'));
  function change(value) {
    browser.navigator.onLine = value;
    browser.dispatchEvent(new Event(value ? 'online' : 'offline'));
  }
  return { events, notice, change, expire: () => timeout?.() };
}

test('normal polling is silent and reconnect waits for menu success', () => {
  const { events, notice, change, expire } = setup();
  notice.recovered();
  change(false);
  notice.failed();
  change(true);
  notice.failed();
  assert.deepEqual(events, ['offline', 'syncing', 'refresh', 'retrying']);
  notice.recovered();
  expire();
  assert.deepEqual(events.slice(-2), ['online', '']);
});

test('initial offline state, repeated disconnect and cleanup in local mode', () => {
  const { events, change, expire, notice } = setup(false, true);
  change(true);
  change(false);
  expire();
  notice.stop();
  change(true);
  assert.deepEqual(events, ['offline', 'online', 'offline']);
});

test('a failed menu read while online stays visible until the next success', () => {
  const { events, notice, expire } = setup();
  notice.failed();
  notice.recovered();
  notice.failed();
  expire();
  assert.deepEqual(events, ['retrying', 'online', 'retrying']);
  notice.recovered();
  assert.equal(events.at(-1), 'online');
  notice.stop();
});
