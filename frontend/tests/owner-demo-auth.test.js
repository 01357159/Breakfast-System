import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEMO_OWNER_SESSION_KEY,
  isDemoOwnerCredentials,
} from '../src/pages/owner/demoAuth.js';

test('demo owner credentials accept only admin / 1234', () => {
  assert.equal(DEMO_OWNER_SESSION_KEY, 'breakfast_owner_demo_session');
  assert.equal(isDemoOwnerCredentials('admin', '1234'), true);
  assert.equal(isDemoOwnerCredentials('admin', '12345'), false);
  assert.equal(isDemoOwnerCredentials('owner', '1234'), false);
  assert.equal(isDemoOwnerCredentials('Admin', '1234'), false);
  assert.equal(isDemoOwnerCredentials(' admin', '1234'), false);
  assert.equal(isDemoOwnerCredentials('', ''), false);
  assert.equal(isDemoOwnerCredentials(undefined, undefined), false);
});
