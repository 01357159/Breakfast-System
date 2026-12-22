import test from 'node:test';
import assert from 'node:assert/strict';
import { applyPosKeypad } from '../src/pages/owner/posKeypad.js';

test('append 數字與 00', () => {
  assert.equal(applyPosKeypad('', '5'), '5');
  assert.equal(applyPosKeypad('5', '0'), '50');
  assert.equal(applyPosKeypad('12', '00'), '1200');
  assert.equal(applyPosKeypad('', '0'), '0');
});

test('不產生 leading zero', () => {
  assert.equal(applyPosKeypad('0', '5'), '5');
  assert.equal(applyPosKeypad('0', '0'), '0');
  assert.equal(applyPosKeypad('0', '00'), '0');
  assert.equal(applyPosKeypad('', '00'), '');
  assert.equal(applyPosKeypad('007', '8'), '78');
});

test('最多 7 位數', () => {
  assert.equal(applyPosKeypad('123456', '7'), '1234567');
  assert.equal(applyPosKeypad('1234567', '8'), '1234567');
  assert.equal(applyPosKeypad('1234567', '00'), '1234567');
  assert.equal(applyPosKeypad('12345', '00'), '1234500');
});

test('backspace 與 clear', () => {
  assert.equal(applyPosKeypad('123', 'backspace'), '12');
  assert.equal(applyPosKeypad('0', 'backspace'), '');
  assert.equal(applyPosKeypad('', 'backspace'), '');
  assert.equal(applyPosKeypad('123', 'clear'), '');
});

test('非數字輸入會被過濾，未知按鍵不改值', () => {
  assert.equal(applyPosKeypad('1a2', '3'), '123');
  assert.equal(applyPosKeypad('12', 'x'), '12');
});
