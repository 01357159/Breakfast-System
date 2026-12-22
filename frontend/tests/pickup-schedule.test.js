import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

const items = JSON.stringify([{ id: 1, name: '蛋餅', price: 35, qty: 1 }]);
const receiptFor = (n) => String(n % 10).repeat(64);
const itemsWithQty = (qty) => JSON.stringify([{ id: 1, name: '蛋餅', price: 35, qty }]);
const toMinutes = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};
// 取餐時間跨午夜時仍能比較先後。
const minutesBetween = (from, to) => (toMinutes(to) - toMinutes(from) + 1440) % 1440;

// 23:30 之後 pickup_schedule() 的 first_slot 跨日，當日 slots 為空；
// submit_guest_order 只要求 slot_at > now 且同日，所以直接選今天 23:59。
async function fallbackSlotTime(db) {
  const { rows } = await db.query(
    "select to_char(now() at time zone 'Asia/Taipei','HH24:MI') as t");
  // 23:58 之後不留 23:59（一分內會過期）→ 直接跳過容量段。
  // shortcut: 只看分鐘；23:58:xx 起 23:59 仍有 ≥60 秒餘裕，若測試卡住超過才可能失準。
  return toMinutes(rows[0].t) < 1438 ? '23:59' : null;
}

async function createDb() {
  const db = new PGlite();
  await db.exec(`create role anon; create role authenticated;
    create schema auth;
    create table auth.users (id uuid primary key);
    create table auth.identities (user_id uuid, provider text);
    create function auth.uid() returns uuid language sql as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;`);
  await db.exec(await readFile(new URL('../../supabase/schema.sql', import.meta.url), 'utf8'));
  await db.exec('reset role');
  await db.exec('set role anon');
  return db;
}

function uuid(n) {
  return `30000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
}

test('pickup schedule exposes slots and enforces slot capacity for scheduled orders', async (t) => {
  const db = new PGlite();
  try {
    await db.exec(`create role anon; create role authenticated;
      create schema auth;
      create table auth.users (id uuid primary key);
      create table auth.identities (user_id uuid, provider text);
      create function auth.uid() returns uuid language sql as
      $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;`);
    await db.exec(await readFile(new URL('../../supabase/schema.sql', import.meta.url), 'utf8'));

    await db.exec('reset role');
    await db.exec('set role anon');
    const rpc = async (name, args = []) => (await db.query(
      `select public.${name}(${args.map((_, i) => `$${i + 1}`).join(',')}) as data`, args)).rows[0].data;

    const schedule = await rpc('pickup_schedule');
    assert.match(schedule.estimatedReadyAt, /^\d{2}:\d{2}$/);
    assert.ok(Array.isArray(schedule.slots));
    schedule.slots.forEach((slot) => {
      assert.match(slot.time, /^\d{2}:\d{2}$/);
      assert.ok(slot.remaining >= 0 && slot.remaining <= 6);
    });

    const slotTime = schedule.slots.find((entry) => entry.remaining > 0)?.time
      ?? await fallbackSlotTime(db);
    if (!slotTime) return t.skip('23:58 過後當日已無可預約的未來時段');

    const pickup = async (n, mode, ref, time) => rpc('submit_guest_order', [
      uuid(n), receiptFor(n), '外帶', time, items, 'takeout', null, mode, ref,
    ]);

    const first = await pickup(1, 'scheduled', '小明', slotTime);
    assert.equal(first.pickupType, 'scheduled');
    assert.equal(first.pickupRef, '小明');
    assert.equal(first.pickupTime, slotTime);

    // Retrying the same receipt must not consume a second slot or fail when full.
    const retried = await pickup(1, 'scheduled', '小明', slotTime);
    assert.equal(retried.orderId, first.orderId);

    for (let n = 2; n <= 6; n++) await pickup(n, 'scheduled', null, slotTime);
    await assert.rejects(() => pickup(7, 'scheduled', null, slotTime), /該時段已滿/);

    const updated = await rpc('pickup_schedule');
    const updatedSlot = updated.slots.find((entry) => entry.time === slotTime);
    if (updatedSlot) assert.equal(updatedSlot.remaining, 0);

    const asap = await pickup(8, 'asap', '小華', '10:30');
    assert.equal(asap.pickupType, 'asap');
    assert.equal(asap.pickupRef, '小華');
    // 含自己這筆的備餐時間（qty 1 → 6 分），所以會比目前佇列預估晚。
    assert.ok(minutesBetween(updated.estimatedReadyAt, asap.pickupTime) >= 6);
  } finally { await db.close(); }
});

test('workload estimate: big order pickupTime is at least 15 minutes later than a small order', async () => {
  const db = await createDb();
  try {
    const rpc = async (name, args = []) => (await db.query(
      `select public.${name}(${args.map((_, i) => `$${i + 1}`).join(',')}) as data`, args)).rows[0].data;
    const pickup = (n, qty) => rpc('submit_guest_order', [
      uuid(n), receiptFor(n), '外帶', '10:30', itemsWithQty(qty), 'takeout', null, 'asap', null,
    ]);

    const small = await pickup(1, 2);
    const big = await pickup(2, 60);
    assert.ok(minutesBetween(small.pickupTime, big.pickupTime) >= 15);
  } finally { await db.close(); }
});

test('workload estimate: queue_ahead estimatedMinutes grows with item quantities', async () => {
  const db = await createDb();
  try {
    const rpc = async (name, args = []) => (await db.query(
      `select public.${name}(${args.map((_, i) => `$${i + 1}`).join(',')}) as data`, args)).rows[0].data;
    const pickup = (n, qty) => rpc('submit_guest_order', [
      uuid(n), receiptFor(n), '外帶', '10:30', itemsWithQty(qty), 'takeout', null, 'asap', null,
    ]);

    assert.equal((await rpc('queue_ahead')).estimatedMinutes, 15);
    await pickup(1, 2); // 5 + ceil(2/3) = 6
    const afterSmall = (await rpc('queue_ahead')).estimatedMinutes;
    assert.equal(afterSmall, 21);
    await pickup(2, 60); // 5 + ceil(60/3) = 25
    const afterBig = (await rpc('queue_ahead')).estimatedMinutes;
    assert.equal(afterBig, 46);
    assert.ok(afterBig - afterSmall >= 15);
  } finally { await db.close(); }
});
