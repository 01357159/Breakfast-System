import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shortOrderId } from '../src/data/orderTypes.js';

test('shortOrderId: UUID 取去 dash 後末 6 碼大寫並加 #', () => {
  assert.equal(shortOrderId('5bb5fb2c-ba76-418f-ace1-b4cd6204dc14'), '#04DC14');
  assert.equal(shortOrderId('ABCDEF12-3456-7890-ABCD-EF1234abcd56'), '#ABCD56');
});

test('shortOrderId: 本地單號取末 6 碼並去掉開頭 #', () => {
  assert.equal(shortOrderId('ORD-841764zu1'), '#764zu1');
  assert.equal(shortOrderId('#ORD-841764zu1'), '#764zu1');
  assert.equal(shortOrderId('A01'), '#A01');
});

test('shortOrderId: null/空字串回空字串', () => {
  assert.equal(shortOrderId(null), '');
  assert.equal(shortOrderId(undefined), '');
  assert.equal(shortOrderId(''), '');
  assert.equal(shortOrderId('   '), '');
});
