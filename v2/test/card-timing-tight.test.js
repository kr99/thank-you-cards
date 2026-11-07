'use strict';
const test = require('node:test'), assert = require('node:assert');
const CT = require('../card-timing.js');
const base = { lockedAt: 1000, lockedHoldMs: 100, cubesFadeMs: 700, slideMs: 1000, tight: true };
const at = (t, x) => CT.timeline(Object.assign({}, base, x, { t }));
// fade ends at 1800
test('tightStartMs later than fade end delays the slide', () => {
  assert.equal(at(2500, { tightStartMs: 3000 }).slideT, 0);
  assert.equal(at(3500, { tightStartMs: 3000 }).slideT, 0.5);
  assert.equal(at(4000, { tightStartMs: 3000 }).slideT, 1);
});
test('tightStartMs earlier than fade end changes nothing (default behaviour)', () => {
  assert.equal(at(2300, { tightStartMs: 0 }).slideT, 0.5);
  assert.equal(at(2300).slideT, 0.5);
});
test('tightRevertMs slides back to 0 over slideMs', () => {
  const x = { tightRevertMs: 4000 };
  assert.equal(at(3000, x).slideT, 1);
  assert.equal(at(4500, x).slideT, 0.5);
  assert.equal(at(5000, x).slideT, 0);
  assert.notEqual(at(4500, x).phase, 'done');
});
test('revert before the slide-in finishes waits for it', () => {
  assert.equal(at(1800 + 1000, { tightRevertMs: 0 }).slideT, 1);
});
test('reduced: final slideT is 0 when tight reverts', () => {
  assert.equal(CT.timeline({ reduced: true, tight: true, tightRevertMs: 100 }).slideT, 0);
  assert.equal(CT.timeline({ reduced: true, tight: true }).slideT, 1);
});
