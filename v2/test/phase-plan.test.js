'use strict';
const test = require('node:test'), assert = require('node:assert');
const PP = require('../phase-plan.js'), MP = require('../motion-phases.js');

test('default plan: strict-clock phases, lanes in phase 1', () => {
  const p = PP.derive(PP.DEFAULT);
  assert.deepEqual(p.lanes, { t0: 0, T: 4 });
  assert.deepEqual(p.letters, [[0, 4]]);
  assert.equal(p.sweepAt, 4); assert.equal(p.sweepEnd, 5);
  assert.deepEqual(p.tight, { t0: 5, t1: 6.5, revertAt: null }); // final phase: tight stays, card ends tight
  assert.equal(p.msg2At, 5); assert.equal(p.msg2End, 6.5);
  assert.equal(p.total, 6.5); assert.equal(p.anchor, 4);
});
test('stages: one row per effect with its phase span', () => {
  const st = PP.stages(PP.DEFAULT);
  assert.deepEqual(st.map(s => [s.effect, s.t0, s.t1]), [['lettersRotate', 0, 4], ['slidingLanes', 0, 4], ['lightSweep', 4, 5], ['tightSpacing', 5, 6.5], ['revealMsg2', 5, 6.5]]);
  assert.equal(st[0].phase, 0);
});
test('setPhaseDur rewrites phase i (0-based), clamped 0.5..10', () => {
  assert.deepEqual(PP.setPhaseDur(['phase:2s', 'lettersRotate', 'phase:3s', 'lightSweep'], 1, 1.5), ['phase:2s', 'lettersRotate', 'phase:1.5s', 'lightSweep']);
  assert.deepEqual(PP.setPhaseDur(['phase:2s'], 0, 99), ['phase:10s']);
  assert.deepEqual(PP.setPhaseDur(['lettersRotate'], 0, 6), ['phase:6s', 'lettersRotate']);
});
test('derive: effects get their phase start; lanes get t0 and duration', () => {
  const p = PP.derive(['phase:2s', 'lettersRotate', 'phase:4s', 'slidingLanes', 'phase:1.5s', 'lightSweep', 'tightSpacing', 'revealMsg2']);
  assert.deepEqual(p.lanes, { t0: 2, T: 4 });
  assert.deepEqual(p.letters, [[0, 2]]);
  assert.equal(p.sweepAt, 6); assert.equal(p.msg2At, 6);
  assert.deepEqual(p.tight, { t0: 6, t1: 7.5, revertAt: null });
});
test('tightSpacing outside the final phase reverts at its phase end', () => {
  const p = PP.derive(['phase:2s', 'tightSpacing', 'phase:3s', 'lightSweep']);
  assert.deepEqual(p.tight, { t0: 0, t1: 2, revertAt: 2 });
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
test('clockOpts + timeline: default stages land exactly on their phase spans', () => {
  const CT = require('../card-timing.js'), o = PP.clockOpts(PP.derive(PP.DEFAULT), false);
  assert.deepEqual([o.lockedAt, o.lockedHoldMs, o.cubesFadeMs, o.slideMs, o.secondaryDelayMs, o.secondaryMs], [4000, 0, 1000, 1500, 1000, 1500]);
  const tl = t => CT.timeline({ ...o, t, tight: true, mode: 'fade', hasSecondary: true, secondaryEarly: true });
  assert.equal(tl(4500).phase, 'cubesFading'); assert.equal(tl(5000).phase, 'sliding');
  assert.equal(tl(5000).secondaryT, 0); assert.equal(tl(6000).secondaryT.toFixed(2), '0.67'); assert.equal(tl(6500).phase, 'done'); // msg2 shares the final phase with tight
});
test('derive: cubesRotate/crawl/blur are scheduled effects (not global settings)', () => {
  const p = PP.derive(['phase:2s', 'blurBg;px=2', 'phase:1s', 'cubesRotate', 'crawl;k=0.2']);
  assert.deepEqual(p.blurBg,{ t0: 0, t1: 2, params: { px: 2 } });
  assert.deepEqual([p.cubes.t0, p.cubes.t1, p.crawl.t0, p.crawl.params.k], [2, 3, 2, 0.2]);
  assert.equal(PP.derive([]).cubes, null);
});
