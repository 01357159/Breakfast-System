import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { createAccount } from '../src/pages/owner/accountAdmin.js';

async function setup() {
  const db = new PGlite();
  await db.exec(`create role anon; create role authenticated; create schema auth;
    create table auth.users (id uuid primary key, email text, created_at timestamptz default now(),
      email_confirmed_at timestamptz, encrypted_password text, updated_at timestamptz);
    create table auth.identities (user_id uuid, provider text);
    create function auth.uid() returns uuid language sql as
      $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    create schema extensions;
    create function extensions.gen_salt(text) returns text language sql as $$ select 'salt'::text $$;
    create function extensions.crypt(text, text) returns text language sql as $$ select 'hash:' || $1 $$;`);
  await db.exec(await readFile(new URL('../../supabase/schema.sql', import.meta.url), 'utf8'));
  const migration = await readFile(new URL('../../supabase/migrations/20261223_owner_account_admin.sql', import.meta.url), 'utf8');
  await db.exec(migration);
  await db.exec(migration);
  const owner = '70000000-0000-4000-8000-000000000001';
  const customer = '70000000-0000-4000-8000-000000000002';
  const otherOwner = '70000000-0000-4000-8000-000000000003';
  for (const [id, email] of [[owner, 'owner@example.com'], [customer, 'cust@example.com'], [otherOwner, 'owner2@example.com']]) {
    await db.query('insert into auth.users(id,email,email_confirmed_at) values ($1,$2,now())', [id, email]);
    await db.query('insert into auth.identities values ($1,$2)', [id, 'email']);
  }
  await db.query('insert into private.owners values ($1)', [owner]);
  async function asUser(id) {
    await db.exec('reset role');
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [id || '']);
    await db.exec(`set role ${id ? 'authenticated' : 'anon'}`);
  }
  async function rpc(name, args = []) {
    return (await db.query(`select public.${name}(${args.map((_, i) => `$${i + 1}`).join(',')}) as data`, args)).rows[0].data;
  }
  async function ownerIds() {
    await db.exec('reset role');
    return (await db.query('select user_id from private.owners')).rows.map(row => row.user_id);
  }
  return { db, owner, customer, otherOwner, asUser, rpc, ownerIds };
}

test('owner_set_role enforces owner-only access and updates the allowlist', async () => {
  const { db, owner, customer, otherOwner, asUser, rpc, ownerIds } = await setup();
  try {
    await asUser(customer);
    await assert.rejects(() => rpc('owner_set_role', [customer, 'owner']), /需要店家權限/);
    await asUser(null);
    await assert.rejects(() => rpc('owner_set_role', [customer, 'owner']));

    await asUser(owner);
    await assert.rejects(() => rpc('owner_set_role', [customer, 'admin']), /帳號角色無效/);
    await assert.rejects(() => rpc('owner_set_role', ['70000000-0000-4000-8000-000000000099', 'owner']), /找不到帳號/);

    await rpc('owner_set_role', [customer, 'owner']);
    assert.ok((await ownerIds()).includes(customer));
    await asUser(customer);
    assert.equal(await rpc('account_role'), 'owner');

    await asUser(owner);
    await assert.rejects(() => rpc('owner_set_role', [owner, 'customer']), /不可移除自己的店家權限/);
    await rpc('owner_set_role', [otherOwner, 'owner']);
    await rpc('owner_set_role', [otherOwner, 'customer']);
    assert.ok(!(await ownerIds()).includes(otherOwner));
    await asUser(owner);
    await rpc('owner_set_role', [customer, 'customer']);
    assert.deepEqual(await ownerIds(), [owner]);
  } finally {
    await db.close();
  }
});

test('owner_reset_password checks permission, length, target and updates the hash', async () => {
  const { db, owner, customer, asUser, rpc } = await setup();
  try {
    await asUser(customer);
    await assert.rejects(() => rpc('owner_reset_password', [owner, 'NewPass123']), /需要店家權限/);

    await asUser(owner);
    await assert.rejects(() => rpc('owner_reset_password', [customer, 'short']), /密碼至少 8 個字元/);
    await assert.rejects(() => rpc('owner_reset_password', ['70000000-0000-4000-8000-000000000099', 'NewPass123']), /找不到帳號/);
    await rpc('owner_reset_password', [customer, 'NewPass123']);
    await db.exec('reset role');
    const row = (await db.query('select encrypted_password from auth.users where id = $1', [customer])).rows[0];
    assert.equal(row.encrypted_password, 'hash:NewPass123');
  } finally {
    await db.close();
  }
});

test('createAccount posts to signup with the publishable key and maps errors', async () => {
  const calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url, init });
    return { ok: true, json: async () => ({ user: { id: 'abc' } }) };
  };
  const id = await createAccount('https://x.supabase.co', 'key', ' new@example.com ', 'LongPass123');
  assert.equal(id, 'abc');
  assert.equal(calls[0].url, 'https://x.supabase.co/auth/v1/signup');
  assert.equal(calls[0].init.headers.apikey, 'key');
  assert.deepEqual(JSON.parse(calls[0].init.body), { email: 'new@example.com', password: 'LongPass123' });

  await assert.rejects(() => createAccount('https://x.supabase.co', 'key', 'a@b.co', 'short'), /密碼至少 8 個字元/);
  globalThis.fetch = async () => ({ ok: false, json: async () => ({ msg: 'User already registered', error_code: 'user_already_exists' }) });
  await assert.rejects(() => createAccount('https://x.supabase.co', 'key', 'a@b.co', 'LongPass123'), /此信箱已被註冊/);
  globalThis.fetch = async () => ({ ok: false, json: async () => ({ msg: 'Password should contain characters', error_code: 'weak_password' }) });
  await assert.rejects(() => createAccount('https://x.supabase.co', 'key', 'a@b.co', 'LongPass123'), /大小寫字母與數字/);
});
