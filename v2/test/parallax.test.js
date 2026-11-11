'use strict';
/* Tests for v2/parallax.js (design round: written against stubs, expected RED until implemented).
 * LOCKED for the implementer: do not edit; report wrong expectations instead. Design: plans/parallax-design.md */
const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../parallax.js');
const { parallaxOffsets } = require('../effects-math.js');

const EPS = 1e-9;
const near = (a, b, msg) => assert.ok(Math.abs(a - b) < EPS, `${msg || ''} expected ${b}, got ${a}`);
const isZero = (x, msg) => assert.ok(x === 0, `${msg || ''} expected 0/-0, got ${x}`); // -0 allowed

test('envelope is exactly 0 at and outside the phase edges', () => {
  // u<=0 or u>=1 -> 0, so the card ends at rest
  [0, 1, -0.2, 1.3].forEach((u) => isZero(P.envelope(u), `u=${u}`));
});

test('envelope is sin(pi*u) inside the phase', () => {
  near(P.envelope(0.5), 1);                 // peak
  near(P.envelope(0.25), Math.SQRT1_2);     // sin(pi/4) = 0.70711
  near(P.envelope(0.75), Math.SQRT1_2);     // symmetric
});

test('progress maps clock seconds into the phase window, clamped', () => {
  near(P.progress(2, 1, 3), 0.5);           // (2-1)/(3-1)
  assert.equal(P.progress(0, 1, 3), 0);     // before window
  assert.equal(P.progress(5, 1, 3), 1);     // after window
  assert.equal(P.progress(1, 1, 1), 0);     // degenerate window
});

test('near plane moves along dir with dz at peak', () => {
  // depth 1, amp .5, u .5, dir 0: k = .5*(2-1)*1 = .5 -> dx .5, dy 0, dz .5*1*1 = .5
  const s = P.shift(1, 0.5, 0.5, 0);
  near(s.dx, 0.5); near(s.dy, 0); near(s.dz, 0.5);
});

test('nearest-but-far cube layer moves against dir', () => {
  // depth 1/3, amp .6: k = .6*(2/3-1) = -.2 -> dx -.2; dz = .6/3 = .2
  const s = P.shift(1 / 3, 0.6, 0.5, 0);
  near(s.dx, -0.2); near(s.dy, 0); near(s.dz, 0.2);
});

test('dir 90 shifts down only', () => {
  // cos 90 ~ 6e-17, sin 90 = 1 -> dx ~0, dy = 1, dz = 1
  const s = P.shift(1, 1, 0.5, 90);
  near(s.dx, 0); near(s.dy, 1); near(s.dz, 1);
});

test('background (depth 0) moves opposite to dir and has no depth push', () => {
  // depth 0, dir 180: k = 1*(-1)*1 = -1 -> dx = -1*cos(180) = 1, dy ~0, dz = 0
  const s = P.shift(P.BG_DEPTH, 1, 0.5, 180);
  near(s.dx, 1); near(s.dy, 0); isZero(s.dz);
});

test('shift returns to rest at phase end', () => {
  const s = P.shift(1 / 3, 1, 1, 45);
  isZero(s.dx, 'dx'); isZero(s.dy, 'dy'); isZero(s.dz, 'dz');
});

test('cellDepths matches EffectsMath layering for the same seed', () => {
  // 2x3 grid, seed 7: dz of parallaxOffsets at amp 1, u .5 equals depth (sin(pi/2) === 1)
  const d = P.cellDepths(2, 3, 7);
  const ref = parallaxOffsets(2, 3, 1, 0.5, 7).map((o) => o.dz);
  assert.equal(d.length, 6);
  d.forEach((x, i) => near(x, ref[i], `cell ${i}`));
  d.forEach((x) => assert.ok([1 / 3, 2 / 3, 1].some((v) => Math.abs(v - x) < EPS), `depth ${x}`));
});

test('cellDepths is deterministic per seed', () => {
  assert.deepEqual(P.cellDepths(3, 3, 42), P.cellDepths(3, 3, 42));
});

test('frame at dir 0 agrees with EffectsMath.parallaxOffsets and moves bg opposite', () => {
  // 2x2, amp .5, seed 1, u .5: cells dx/dz == parallaxOffsets(2,2,.5,.5,1); bg dx = .5*(-1)*1 = -.5
  const f = P.frame({ rows: 2, cols: 2, amp: 0.5, dir: 0, seed: 1 }, 0.5);
  const ref = parallaxOffsets(2, 2, 0.5, 0.5, 1);
  assert.equal(f.cells.length, 4);
  f.cells.forEach((c, i) => { near(c.dx, ref[i].dx); near(c.dy, 0); near(c.dz, ref[i].dz); });
  near(f.bg.dx, -0.5); near(f.bg.dy, 0);
  assert.equal(f.bg.dz, undefined); // bg is a flat plane: no dz key
});

test('reduced motion zeroes every offset', () => {
  const f = P.frame({ rows: 2, cols: 2, amp: 1, dir: 30, seed: 3, reduced: true }, 0.5);
  isZero(f.bg.dx); isZero(f.bg.dy);
  f.cells.forEach((c) => { isZero(c.dx); isZero(c.dy); isZero(c.dz); });
});

test('amp 0 zeroes every offset', () => {
  const f = P.frame({ rows: 1, cols: 3, amp: 0, dir: 0, seed: 3 }, 0.5);
  isZero(f.bg.dx);
  f.cells.forEach((c) => { isZero(c.dx); isZero(c.dz); });
});

test('normalizeParams fills defaults (unconfirmed: amp .5, dir 0)', () => {
  assert.deepEqual(P.normalizeParams({}), { amp: 0.5, dir: 0 });
  assert.deepEqual(P.normalizeParams({ amp: 'x', dir: NaN }), { amp: 0.5, dir: 0 });
});

test('normalizeParams clamps amp and wraps dir', () => {
  assert.deepEqual(P.normalizeParams({ amp: 2, dir: -90 }), { amp: 1, dir: 270 });
  assert.deepEqual(P.normalizeParams({ amp: -1, dir: 720 }), { amp: 0, dir: 0 });
  assert.deepEqual(P.normalizeParams({ amp: 0.25, dir: 45.4 }), { amp: 0.25, dir: 45 });
});
