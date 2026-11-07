const test = require('node:test'), assert = require('node:assert');
const CT = require('../card-timing.js');
const base = { loop: true, phase: 'done', doneAtMs: 5000, totalMs: 8000, holdMs: 2000 };

test('loopDue: waits for the whole phase-list total, then the hold', () => {
  assert.equal(CT.loopDue({ ...base, ms: 9999 }), false);   // done at 5s but plan runs to 8s: 8s + 2s hold = 10s
  assert.equal(CT.loopDue({ ...base, ms: 10000 }), true);
});
test('loopDue: late done (after total) counts from doneAt', () => {
  const o = { ...base, doneAtMs: 12000 };
  assert.equal(CT.loopDue({ ...o, ms: 13999 }), false);
  assert.equal(CT.loopDue({ ...o, ms: 14000 }), true);
});
test('loopDue: never when off, not done, or doneAt unknown', () => {
  assert.equal(CT.loopDue({ ...base, ms: 99999, loop: false }), false);
  assert.equal(CT.loopDue({ ...base, ms: 99999, phase: 'sliding' }), false);
  assert.equal(CT.loopDue({ ...base, ms: 99999, doneAtMs: null }), false);
});
test('loopDue: hold 0 restarts at the end; negative/NaN hold = 0', () => {
  assert.equal(CT.loopDue({ ...base, ms: 8000, holdMs: 0 }), true);
  assert.equal(CT.loopDue({ ...base, ms: 8000, holdMs: NaN }), true);
});
