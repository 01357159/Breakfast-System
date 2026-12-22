// Run from frontend with node --test tests/order-integration.test.js.
// Exercise the real order service, Supabase JS request builder and project SQL.
// Replace the HTTP gateway and authenticated identity with local test fixtures.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { PGlite } from '@electric-sql/pglite';

const backend = new URL('../../supabase/', import.meta.url);
const owner = '70000000-0000-4000-8000-000000000001';
const origin = 'https://order-test.invalid';
const contracts = {
  submit_guest_order: ['p_id', 'p_receipt', 'p_seat', 'p_pickup', 'p_items',
    'p_type', 'p_name', 'p_mode', 'p_ref', 'p_parent_id', 'p_note'],
  guest_orders: ['p_ids', 'p_receipts'],
  owner_orders: [],
  set_order_status: ['p_id', 'p_status'],
  update_guest_order: ['p_id', 'p_receipt', 'p_items', 'p_note'],
  cancel_guest_order: ['p_id', 'p_receipt'],
};

async function prepare(db) {
  await db.exec(`create role anon; create role authenticated;
    create schema auth;
    create table auth.users (id uuid primary key);
    create table auth.identities (user_id uuid, provider text);
    create function auth.uid() returns uuid language sql as
      $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;`);
  await db.exec(await readFile(new URL('schema.sql', backend), 'utf8'));
  const folder = new URL('migrations/', backend);
  for (const file of (await readdir(folder)).filter(f => f.endsWith('.sql')).sort()) {
    await db.exec(await readFile(new URL(file, folder), 'utf8'));
  }
  await db.exec('reset role');
  await db.query('insert into auth.users(id) values ($1)', [owner]);
  await db.query('insert into private.owners(user_id) values ($1)', [owner]);
}

function localGateway(db, calls) {
  return async (input, init) => {
    const request = new Request(input, init);
    const url = new URL(request.url);
    const name = url.pathname.split('/').pop();
    assert.equal(url.origin, origin);
    assert.equal(request.method, 'POST');
    assert.ok(Object.hasOwn(contracts, name));
    assert.equal(url.pathname, '/rest/v1/rpc/' + name);
    const params = JSON.parse((await request.text()) || '{}');
    const keys = contracts[name];
    assert.deepEqual(Object.keys(params).sort(), [...keys].sort());
    calls.push(name);
    const values = keys.map(key => {
      if (key === 'p_items') return JSON.stringify(params[key]);
      if (key === 'p_ids' || key === 'p_receipts') return '{' + params[key].join(',') + '}';
      return params[key];
    });
    const args = keys.map((key, i) => key + ' => $' + (i + 1));
    try {
      const result = await db.query('select public.' + name + '(' + args.join(',') + ') as data', values);
      if (name === 'set_order_status') return new Response(null, { status: 204 });
      return Response.json(result.rows[0].data);
    } catch (error) {
      return Response.json({ message: error.message, code: error.code }, { status: 400 });
    }
  };
}

test('Guest and owner order lifecycle in isolated PostgreSQL', async t => {
  const db = new PGlite();
  t.after(() => db.close());
  await prepare(db);
  async function asOwner(enabled) {
    await db.exec('reset role');
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [enabled ? owner : '']);
    await db.exec(enabled ? 'set role authenticated' : 'set role anon');
  }
  const calls = [];
  const storage = new Map();
  function replaceGlobal(key, value) {
    const old = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
    t.after(() => {
      if (old) Object.defineProperty(globalThis, key, old);
      else delete globalThis[key];
    });
  }
  replaceGlobal('fetch', localGateway(db, calls));
  const vite = await createServer({
    root: fileURLToPath(new URL('../', import.meta.url)),
    configFile: false, envDir: false, appType: 'custom',
    server: { middlewareMode: true, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true },
    define: {
      'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(origin),
      'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': JSON.stringify('local-test-only'),
    },
  });
  t.after(() => vite.close());
  const api = await vite.ssrLoadModule('/src/data/orderService.js');
  replaceGlobal('window', Object.assign(new EventTarget(), { navigator: { onLine: true } }));
  replaceGlobal('localStorage', {
    getItem: key => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
    removeItem: key => storage.delete(key),
  });
  const order = {
    orderType: 'dine-in', seat: 'A-01', pickupTime: '10:30',
    items: [{ id: 101, name: '蛋餅', price: 25, qty: 2 }],
    orderNote: 'integration test',
  };
  const find = (rows, id) => rows.find(row => row.orderId === id);
  let first;
  await t.test('TC-API-02 submit_guest_order creates one pending NT$50 order', async () => {
    await asOwner(false);
    first = await api.placeOrder(order);
    assert.equal(calls.at(-1), 'submit_guest_order');
    assert.ok(first.orderId);
    assert.equal(first.status, 'pending');
    assert.equal(first.totalPrice, 50);
    assert.equal(api.readReceipts()[0].id, first.orderId);
  });

  await t.test('TC-API-03 guest_orders retrieves the same order using its saved receipt', async () => {
    const rows = await api.customerOrders('A-01');
    assert.equal(calls.at(-1), 'guest_orders');
    assert.equal(rows.length, 1);
    assert.equal(rows[0].orderId, first.orderId);
    assert.equal(rows[0].items[0].qty, 2);
    assert.equal(rows[0].status, 'pending');
    assert.equal(rows[0].orderNote, order.orderNote);
  });

  await t.test('TC-API-04 owner_orders shows the pending guest order once', async () => {
    await asOwner(true);
    const rows = await api.ownerOrders();
    assert.equal(calls.at(-1), 'owner_orders');
    assert.equal(rows.length, 1);
    assert.equal(rows[0].orderId, first.orderId);
    assert.equal(rows[0].status, 'pending');
    assert.equal(rows[0].totalPrice, 50);
  });

  await t.test('TC-API-05 set_order_status updates both owner and guest views', async () => {
    await asOwner(true);
    await api.setOrderStatus(first.orderId, 'accepted');
    assert.equal(calls.at(-1), 'set_order_status');
    assert.equal(find(await api.ownerOrders(), first.orderId).status, 'accepted');
    await asOwner(false);
    assert.equal(find(await api.customerOrders('A-01'), first.orderId).status, 'accepted');
  });

  await t.test('TC-API-06 cancel_guest_order cancels only the second pending order', async () => {
    await asOwner(false);
    const second = await api.placeOrder(order);
    assert.notEqual(second.orderId, first.orderId);
    assert.equal(second.status, 'pending');
    await api.cancelGuestOrder(second.orderId);
    assert.equal(calls.at(-1), 'cancel_guest_order');
    const guest = await api.customerOrders('A-01');
    await asOwner(true);
    const staff = await api.ownerOrders();
    for (const rows of [guest, staff]) {
      assert.equal(rows.length, 2);
      assert.equal(find(rows, second.orderId).status, 'cancelled');
      assert.equal(find(rows, first.orderId).status, 'accepted');
    }
  });

  await t.test('TC-API-11 pending edit keeps the same ID, time, number and receipt', async () => {
    await asOwner(false);
    const original = await api.placeOrder(order);
    const before = api.readReceipts();
    const start = calls.length;
    const revised = await api.updateGuestOrder(original.orderId,
      [{ ...order.items[0], qty: 3, note: '不加辣' }], '分開裝');
    assert.deepEqual(calls.slice(start), ['update_guest_order']);
    assert.deepEqual(api.readReceipts(), before);
    const guest = find(await api.customerOrders('A-01'), original.orderId);
    await asOwner(true);
    const board = await api.ownerOrders();
    assert.equal(board.length, 3);
    for (const row of [revised, guest, find(board, original.orderId)]) {
      for (const key of ['orderId', 'createdDate', 'createdAt', 'dailyNo', 'pickupTime', 'status']) {
        assert.equal(row[key], original[key]);
      }
      assert.equal(row.totalPrice, 75);
      assert.equal(row.items[0].qty, 3);
      assert.equal(row.items[0].note, '不加辣');
      assert.equal(row.orderNote, '分開裝');
    }
  });

  await t.test('TC-API-12 reject edits after acceptance or without a saved receipt', async () => {
    await asOwner(false);
    await assert.rejects(api.updateGuestOrder(first.orderId, order.items, '不可覆寫'), /無法取消或修改/);
    const unchanged = find(await api.customerOrders('A-01'), first.orderId);
    assert.equal(unchanged.status, 'accepted');
    assert.equal(unchanged.orderNote, order.orderNote);
    const start = calls.length;
    await assert.rejects(api.updateGuestOrder('missing', order.items, ''), /收據/);
    assert.equal(calls.length, start);
  });
});
