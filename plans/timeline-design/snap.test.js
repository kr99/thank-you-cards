'use strict';
/* snap(time, targets, tolSec=0.25): pure. targets = chip starts/ends (excluding the dragged chip), 0, endOfStream. */
const test = require('node:test'), assert = require('node:assert');
const TL = require('./timeline.js');
const c = (id, kind, lane, start, duration) => ({ id, kind, lane, start, duration });
const end = x => x.start + x.duration;

test('snap 1.98s near 2s / 2s', () => assert.strictEqual(TL.snap(1.98, [2]), 2));
test('snap 2.5s, tol 0.2 / unchanged', () => assert.strictEqual(TL.snap(2.5, [2], 0.2), 2.5));
test('snap at tol / snaps', () => assert.strictEqual(TL.snap(2.25, [2]), 2));
test('snap at tol + epsilon / unchanged', () => assert.strictEqual(TL.snap(2.2501, [2]), 2.2501));
test('snap 0.1s near 0s / 0s', () => assert.strictEqual(TL.snap(0.1, [0]), 0));
test('snap past end near endOfStream / endOfStream', () => assert.strictEqual(TL.snap(5.9, [4, 6]), 6));
test('snap equidistant targets / earlier target', () => assert.strictEqual(TL.snap(1, [1.2, 0.8]), 0.8));
test('snap equal targets (dup edges) / that value', () => assert.strictEqual(TL.snap(2.1, [2, 2]), 2));
test('snap no targets / unchanged', () => assert.strictEqual(TL.snap(3, []), 3));
test('snap alt held / unchanged', () => {
  // Alt is UI-side: the caller passes no targets while Alt is held.
  assert.strictEqual(TL.snap(2.1, []), 2.1);
});
test('snap own edges excluded / ignores self', () => {
  // Caller builds targets from other chips only; dragged chip at 4 must not pull 4.1 back to 4.
  const others = [c('zzzzz', 'blur', 'm', 0, 2)];
  const targets = others.flatMap(x => [x.start, end(x)]);
  assert.strictEqual(TL.snap(4.1, targets), 4.1);
});
test('snap negative time near 0s / 0s', () => assert.strictEqual(TL.snap(-0.1, [0]), 0));
test('snap tol 0.25s (seconds; no zoom)', () => {
  assert.strictEqual(TL.snap(0.26, [0]), 0.26);
  assert.strictEqual(TL.snap(0.25, [0]), 0);
});
test('snap result inside reveal clamp / clamp wins', () => {
  // aaaaa slides 1..3, reveal at 5. Drag end edge to 6, snapped to target 6, reveal clamp stops end at 5.
  const tl = [c('aaaaa', 'slidingLanes', 'm', 1, 2), c('rrrrr', 'decode', 'm', 5, 2)];
  const snapped = TL.snap(5.9, [6]);
  const out = TL.dragEndEdge(tl, 'aaaaa', snapped).find(x => x.id === 'aaaaa');
  assert.strictEqual(end(out), 5);
});
