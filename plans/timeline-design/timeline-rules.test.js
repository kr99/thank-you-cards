'use strict';
/* Spec for timeline-rules.js and the reveal clamp inside timeline.js ops. LOCKED for the implementer. */
import test from 'node:test'; import assert from 'node:assert';
import * as TL from './timeline.js'; import * as R from './timeline-rules.js';
const c = (id, kind, lane, start, duration) => ({ id, kind, lane, start, duration });
const get = (tl, id) => tl.find(x => x.id === id);
const REVEAL = R.REVEAL_KINDS[0];
// sliding rows (permanent x/y) at 1..3, reveal at 5
const revealed = () => [c('aaaaa', 'slidingLanes', 'm', 1, 2), c('rrrrr', REVEAL, 'm', 5, 2)];
const reason = (tl, chip) => R.canPlace(tl, chip).reason;

test('one-per-kind: a second chip of a kind is rejected in its scope', () => {
  const tl = [c('aaaaa', 'blurBg', 'm', 0, 1)];
  assert.strictEqual(reason(tl, { kind: 'blurBg', lane: 'm', start: 3, duration: 1 }), 'one-per-kind');
  const other = R.canPlace(tl, { kind: 'blurBg', lane: 's', start: 3, duration: 1 });
  assert.deepStrictEqual(other, R.ONE_PER_KIND_SCOPE === 'lane' ? { ok: true } : { ok: false, reason: 'one-per-kind' });
});
test('one-per-kind: lettersRotate may repeat in the same lane', () => {
  const tl = [c('aaaaa', 'lettersRotate', 'm', 0, 1)];
  assert.deepStrictEqual(R.canPlace(tl, { kind: 'lettersRotate', lane: 'm', start: 0.5, duration: 1 }), { ok: true });
});
test('Q1: one Track per Effect per Lane; the same Effect may sit in the other Lane (own timeline)', () => {
  assert.strictEqual(R.ONE_PER_KIND_SCOPE, 'lane');
  const tl = [c('aaaaa', 'blurBg', 'm', 0, 1)];
  assert.deepStrictEqual(R.canPlace(tl, { kind: 'blurBg', lane: 's', start: 1, duration: 1 }), { ok: true });
});
test('a chip already on the timeline does not collide with itself when moved', () => {
  const tl = [c('aaaaa', 'blurBg', 'm', 0, 1)];
  assert.deepStrictEqual(R.canPlace(tl, c('aaaaa', 'blurBg', 'm', 4, 1)), { ok: true });
});
test('bad lane, bad kind and the total chips cap are rejected', () => {
  assert.strictEqual(reason([], { kind: 'blurBg', lane: 'x', start: 0, duration: 1 }), 'bad-lane');
  assert.strictEqual(reason([], { kind: 'phase', lane: 'm', start: 0, duration: 1 }), 'bad-kind');
  const full = Array.from({ length: R.MAX_CHIPS }, (_, i) => c('l' + String(i).padStart(4, '0'), 'lettersRotate', i % 2 ? 's' : 'm', i, 1));
  assert.strictEqual(reason(full, { kind: 'blurBg', lane: 'm', start: 0, duration: 1 }), 'chips-cap');
});
test('add throws Error(reason) when a rule fails', () => {
  assert.throws(() => TL.add([c('aaaaa', 'blurBg', 'm', 0, 1)], { kind: 'blurBg', lane: 'm', start: 2, duration: 1 }), /one-per-kind/);
});
test('revealAt is the earliest reveal chip start across both lanes, null when none', () => {
  assert.strictEqual(R.revealAt([]), null);
  assert.strictEqual(R.revealAt([c('rrrrr', REVEAL, 'm', 5, 1), c('sssss', REVEAL, 's', 3, 1)]), 3);
});
test('UNAVAILABLE_AFTER_REVEAL lists permanent x/y kinds (sliding rows at least)', () => {
  assert.ok(R.UNAVAILABLE_AFTER_REVEAL.includes('slidingLanes'));
});
test('UNAVAILABLE_AFTER_REVEAL drives availability: listed kinds cannot be placed at/after reveal', () => {
  const tl = [c('rrrrr', REVEAL, 'm', 5, 2)];
  R.UNAVAILABLE_AFTER_REVEAL.forEach(kind => {
    assert.strictEqual(reason(tl, { kind, lane: 'm', start: 5, duration: 1 }), 'after-reveal', kind);
    assert.strictEqual(reason(tl, { kind, lane: 's', start: 4.5, duration: 1 }), 'after-reveal', kind + ' ending past reveal');
    assert.deepStrictEqual(R.canPlace(tl, { kind, lane: 'm', start: 3, duration: 2 }), { ok: true }, kind + ' before reveal');
  });
  R.KINDS.filter(k => !R.UNAVAILABLE_AFTER_REVEAL.includes(k) && !R.REVEAL_KINDS.includes(k)).forEach(kind => {
    assert.deepStrictEqual(R.canPlace(tl, { kind, lane: 's', start: 6, duration: 1 }), { ok: true }, kind);
  });
});
test('without a reveal chip, position-changing kinds may go anywhere', () => {
  assert.deepStrictEqual(R.canPlace([], { kind: 'slidingLanes', lane: 'm', start: 50, duration: 1 }), { ok: true });
});
test('add of a position-changing chip after reveal throws after-reveal', () => {
  assert.throws(() => TL.add(revealed(), { kind: 'tightSpacing', lane: 'm', start: 6, duration: 1 }), /after-reveal/);
});
test('moveStart of a position-changing chip past reveal is blocked: end clamped to the reveal start', () => {
  const out = TL.moveStart(revealed(), 'aaaaa', 9);
  assert.deepStrictEqual(get(out, 'aaaaa'), c('aaaaa', 'slidingLanes', 'm', 3, 2));
});
test('dragEndEdge of a position-changing chip stops at the reveal start', () => {
  assert.deepStrictEqual(get(TL.dragEndEdge(revealed(), 'aaaaa', 8), 'aaaaa'), c('aaaaa', 'slidingLanes', 'm', 1, 4));
});
test('moving the reveal chip earlier stops at the latest end of position-changing chips', () => {
  assert.strictEqual(get(TL.moveStart(revealed(), 'rrrrr', 0), 'rrrrr').start, 3);
});
test('rebase keeps the reveal relation (everything shifts together)', () => {
  const out = TL.rebase(revealed(), 'aaaaa', -1);
  assert.deepStrictEqual(out.map(x => [x.id, x.start]), [['aaaaa', 0], ['rrrrr', 6]]);
});
