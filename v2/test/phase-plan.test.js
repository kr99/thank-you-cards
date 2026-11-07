'use strict';
const test = require('node:test'), assert = require('node:assert');
const PP = require('../phase-plan.js'), MP = require('../motion-phases.js');

test('default plan: letters + sweep + tight + msg2 in one phase, no lanes', () => {
  const p = PP.derive(PP.DEFAULT);
  assert.equal(p.lanes, null);
  assert.deepEqual(p.letters, [[0, 10]]);
  assert.equal(p.sweepAt, 0); assert.equal(p.msg2At, 0);
  assert.deepEqual(p.tight, { t0: 0, revertAt: null });
});
test('derive: effects get their phase start; lanes get t0 and duration', () => {
  const p = PP.derive(['phase:2s', 'lettersRotate', 'phase:4s', 'slidingLanes', 'phase:1.5s', 'lightSweep', 'tightSpacing', 'revealMsg2']);
  assert.deepEqual(p.lanes, { t0: 2, T: 4 });
  assert.deepEqual(p.letters, [[0, 2]]);
  assert.equal(p.sweepAt, 6); assert.equal(p.msg2At, 6);
  assert.deepEqual(p.tight, { t0: 6, revertAt: null });
});
test('tightSpacing outside the final phase reverts at its phase end', () => {
  const p = PP.derive(['phase:2s', 'tightSpacing', 'phase:3s', 'lightSweep']);
  assert.deepEqual(p.tight, { t0: 0, revertAt: 2 });
});
test('empty list: nothing scheduled', () => {
  const p = PP.derive([]);
  assert.equal(p.lanes, null); assert.deepEqual(p.letters, []); assert.equal(p.sweepAt, null); assert.equal(p.tight, null); assert.equal(p.msg2At, null);
});
test('lettersOn: half-open ranges in ms', () => {
  const p = PP.derive(['phase:2s', 'lettersRotate', 'phase:1s']);
  assert.equal(PP.lettersOn(p, 0), true); assert.equal(PP.lettersOn(p, 1999), true); assert.equal(PP.lettersOn(p, 2000), false);
});
test('setLanesDur rewrites the phase holding slidingLanes, clamped to 0.5..10', () => {
  assert.deepEqual(PP.setLanesDur(['phase:2s', 'lettersRotate', 'phase:4s', 'slidingLanes'], 7), ['phase:2s', 'lettersRotate', 'phase:7s', 'slidingLanes']);
  assert.deepEqual(PP.setLanesDur(['phase:4s', 'slidingLanes'], 99), ['phase:10s', 'slidingLanes']);
  assert.deepEqual(PP.setLanesDur(['phase:4s', 'slidingLanes'], 0), ['phase:0.5s', 'slidingLanes']);
});
test('setLanesDur: implicit first phase gets an explicit tag; no lanes = unchanged', () => {
  assert.deepEqual(PP.setLanesDur(['slidingLanes'], 6), ['phase:6s', 'slidingLanes']);
  assert.deepEqual(PP.setLanesDur(['phase:2s', 'lightSweep'], 6), ['phase:2s', 'lightSweep']);
});
test('every default tag is valid', () => assert.deepEqual(MP.normalize(PP.DEFAULT), PP.DEFAULT));
test('bounds: phase boundaries in seconds incl. 0 and total', () => {
  assert.deepEqual(PP.bounds(['phase:2s', 'slidingLanes', 'phase:3s', 'lightSweep', 'phase:1s']), [0, 2, 5, 6]);
  assert.deepEqual(PP.bounds([]), []);
});
test('windowBounds: bounds relative to a window, clipped to [0,T]', () => {
  assert.deepEqual(PP.windowBounds([0, 2, 5, 6], 2, 3), [0, 3]);
  assert.deepEqual(PP.windowBounds([0, 2, 5, 6], 1, 4), [0, 1, 4]);
});
