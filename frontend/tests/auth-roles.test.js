import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { getAuthRedirectUrl, getReturnUrl, getAuthPageUrl, OAUTH_PROVIDERS, authErrorMessage } from '../src/auth/authOptions.js';

test('auth redirects preserve ordering context and remove callback credentials', () => {
  const url = new URL(getAuthRedirectUrl('https://example.com/customer?seat=A-01&mode=dine-in&code=secret#error=bad'));
  assert.equal(url.searchParams.get('seat'), 'A-01');
  assert.equal(url.searchParams.get('mode'), 'dine-in');
  assert.equal(url.searchParams.has('code'), false);
  assert.equal(url.hash, '');
  assert.deepEqual(OAUTH_PROVIDERS.map(p => p.id), ['google', 'facebook', 'github']);
  assert.equal(authErrorMessage(new Error('Invalid login credentials')), '電子郵件或密碼錯誤。');
  assert.equal(getReturnUrl('https://evil.example/path', 'https://example.com'), 'https://example.com/customer');
  assert.equal(getReturnUrl('/signup', 'https://example.com'), 'https://example.com/customer');
  assert.equal(getReturnUrl('https://example.com//evil.example', 'https://example.com'), 'https://example.com/customer');
  assert.equal(getReturnUrl('/customer?seat=A-01', 'https://example.com'), 'https://example.com/customer?seat=A-01');
  assert.equal(new URL(getAuthPageUrl('signup', url.toString()), 'https://example.com').searchParams.get('returnTo'), url.toString());
});

test('account roles and directory enforce the owner allowlist for every login method', async () => {
  const db = new PGlite();
  try {
    await db.exec(`create role anon; create role authenticated; create schema auth;
      create table auth.users (id uuid primary key, email text, created_at timestamptz default now(), email_confirmed_at timestamptz);
      create table auth.identities (user_id uuid, provider text);
      create function auth.uid() returns uuid language sql as
      $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;`);
    await db.exec(await readFile(new URL('../../supabase/schema.sql', import.meta.url), 'utf8'));
    const migration = await readFile(new URL('../../supabase/migrations/20261222_roles_and_accounts.sql', import.meta.url), 'utf8');
    await db.exec(migration);
    await db.exec(migration);
    const ids = Array.from({ length: 6 }, (_, i) => `70000000-0000-4000-8000-00000000000${i + 1}`);
    for (let i = 0; i < ids.length; i++) {
      await db.query('insert into auth.users(id,email,email_confirmed_at) values ($1,$2,now())', [ids[i], `user${i}@example.com`]);
    }
    for (const [index, provider] of ['email', 'google', 'facebook', 'github', 'github'].entries()) {
      await db.query('insert into auth.identities values ($1,$2)', [ids[index], provider]);
    }
    await db.query('insert into auth.identities values ($1,$2)', [ids[0], 'google']);
    await db.query('insert into private.owners values ($1)', [ids[4]]);
    async function asUser(id) {
      await db.exec('reset role');
      await db.query("select set_config('request.jwt.claim.sub',$1,false)", [id || '']);
      await db.exec(`set role ${id ? 'authenticated' : 'anon'}`);
    }
    async function rpc(name, args = []) {
      return (await db.query(`select public.${name}(${args.map((_, i) => `$${i + 1}`).join(',')}) as data`, args)).rows[0].data;
    }
    await asUser(null);
    await assert.rejects(() => rpc('account_role'));
    await assert.rejects(() => rpc('owner_accounts'));
    for (const id of ids.slice(0, 4)) {
      await asUser(id);
      assert.equal(await rpc('account_role'), 'customer');
      assert.deepEqual(await rpc('my_orders'), []);
      await assert.rejects(() => rpc('owner_accounts'), /需要店家權限/);
      await assert.rejects(() => db.query('select private.role_for_user($1)', [ids[4]]));
    }
    await asUser(ids[5]);
    assert.equal(await rpc('account_role'), 'unclassified');
    await assert.rejects(() => rpc('my_orders'), /顧客帳號/);
    await asUser(ids[4]);
    assert.equal(await rpc('account_role'), 'owner');
    await assert.rejects(() => rpc('my_orders'), /顧客帳號/);
    const customers = await rpc('owner_accounts', ['customer', null, 0, 2]);
    assert.equal(customers.total, 4);
    assert.equal(customers.items.length, 2);
    const google = await rpc('owner_accounts', [null, 'google', 0, 50]);
    assert.equal(google.total, 2);
    assert.deepEqual(google.items.find(item => item.id === ids[0]).providers, ['email', 'google']);
    const owners = await rpc('owner_accounts', ['owner', null, 0, 50]);
    assert.equal(owners.total, 1);
    assert.equal(owners.items[0].id, ids[4]);
    await assert.rejects(() => rpc('owner_accounts', ['admin', null, 0, 50]), /角色無效/);
    await assert.rejects(() => rpc('owner_accounts', [null, null, -1, 50]), /分頁資料無效/);
  } finally {
    await db.close();
  }
});
