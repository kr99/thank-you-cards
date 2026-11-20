'use strict';
/* Spec for timeline.js edit ops. LOCKED for the implementer. */
import test from 'node:test'; import assert from 'node:assert';
import * as TL from './timeline.js'; import * as R from './timeline-rules.js';
const c = (id, kind, lane, start, duration) => ({ id, kind, lane, start, duration });
const get = (tl, id) => tl.find(x => x.id === id);
const end = x => x.start + x.duration;
const freeze = o => { Object.values(o).forEach(v => v && typeof v === 'object' && freeze(v)); return Object.freeze(o); };
const base = () => [c('aaaaa', 'lettersRotate', 'm', 0, 2), c('bbbbb', 'blurBg', 'm', 1, 3), c('ccccc', 'crawl', 's', 4, 2)];

test('moveStart changes start and keeps duration', () => {
  const tl = base();
  const out = TL.moveStart(tl, 'bbbbb', 2.25);
  assert.deepStrictEqual([get(out, 'bbbbb').start, get(out, 'bbbbb').duration], [2.25, 3]);
});
test('moveStart clamps start at 0 (no snapping)', () => {
  assert.strictEqual(get(TL.moveStart(base(), 'bbbbb', -4), 'bbbbb').start, 0);
});
test('dragStartEdge keeps end fixed', () => {
  const out = TL.dragStartEdge(base(), 'bbbbb', 0.5);
  assert.deepStrictEqual([get(out, 'bbbbb').start, end(get(out, 'bbbbb'))], [0.5, 4]);
});
test('dragStartEdge cannot shrink below MIN_DURATION and clamps start at 0', () => {
  assert.strictEqual(get(TL.dragStartEdge(base(), 'bbbbb', 3.9), 'bbbbb').duration, R.MIN_DURATION);
  assert.deepStrictEqual(get(TL.dragStartEdge(base(), 'bbbbb', -2), 'bbbbb'), c('bbbbb', 'blurBg', 'm', 0, 4));
});
test('dragEndEdge keeps start fixed', () => {
  const out = TL.dragEndEdge(base(), 'bbbbb', 6);
  assert.deepStrictEqual([get(out, 'bbbbb').start, get(out, 'bbbbb').duration], [1, 5]);
});
test('dragEndEdge cannot shrink below MIN_DURATION', () => {
  assert.strictEqual(get(TL.dragEndEdge(base(), 'bbbbb', 0), 'bbbbb').duration, R.MIN_DURATION);
});
test('typeStart with a positive value moves the chip like moveStart', () => {
  assert.deepStrictEqual(TL.typeStart(base(), 'bbbbb', 2), TL.moveStart(base(), 'bbbbb', 2));
});
test('typeStart with a negative value throws needs-rebase (UI must confirm, then rebase)', () => {
  assert.throws(() => TL.typeStart(base(), 'bbbbb', -1), /needs-rebase/);
});
test('previewRebase shifts every chip so the typed chip is 0 and relative offsets are kept', () => {
  const p = TL.previewRebase(base(), 'ccccc', -1.5);
  assert.strictEqual(p.shift, 1.5);
  assert.deepStrictEqual(p.timeline.map(x => [x.id, x.start]), [['ccccc', 0], ['aaaaa', 1.5], ['bbbbb', 2.5]]);
});
test('rebase equals the previewed timeline', () => {
  assert.deepStrictEqual(TL.rebase(base(), 'ccccc', -1.5), TL.previewRebase(base(), 'ccccc', -1.5).timeline);
});
test('ops return chips sorted by start, stable on ties', () => {
  const out = TL.moveStart(base(), 'ccccc', 1);
  assert.deepStrictEqual(out.map(x => x.id), ['aaaaa', 'bbbbb', 'ccccc']);
  assert.deepStrictEqual(TL.sortByStart([c('x2', 'blurBg', 'm', 1, 1), c('x1', 'crawl', 'm', 1, 1), c('x0', 'fade', 'm', 0, 1)]).map(x => x.id), ['x0', 'x2', 'x1']);
});
test('overlapping chips of different kinds are allowed', () => {
  const out = TL.add(base(), { kind: 'fade', lane: 'm', start: 1.5, duration: 2 }, () => 0.5);
  assert.strictEqual(out.length, 4);
});
test('add assigns a fresh 5-char id', () => {
  const out = TL.add(base(), { kind: 'fade', lane: 'm', start: 0, duration: 1 });
  const added = out.find(x => x.kind === 'fade');
  assert.match(added.id, /^[A-Za-z0-9_-]{5}$/);
  assert.strictEqual(new Set(out.map(x => x.id)).size, 4);
});
test('endOfStream is the latest end in a lane (0 when empty); dropping after it is legal', () => {
  assert.strictEqual(TL.endOfStream([], 'm'), 0);
  assert.strictEqual(TL.endOfStream(base(), 'm'), 4);
  const out = TL.add(base(), { kind: 'fade', lane: 'm', start: TL.endOfStream(base(), 'm'), duration: 1 });
  assert.strictEqual(TL.endOfStream(out, 'm'), 5);
});
test('cardTotal is the max end across both lanes', () => {
  assert.strictEqual(TL.cardTotal(base()), 6);
  assert.strictEqual(TL.cardTotal([]), 0);
});
test('remove drops the chip; unknown id returns the timeline unchanged', () => {
  assert.deepStrictEqual(TL.remove(base(), 'bbbbb').map(x => x.id), ['aaaaa', 'ccccc']);
  const tl = base();
  assert.strictEqual(TL.moveStart(tl, 'nope!', 3), tl);
});
test('ops never mutate their input', () => {
  const tl = freeze(base()), snap = JSON.stringify(tl);
  TL.moveStart(tl, 'bbbbb', 2); TL.dragStartEdge(tl, 'bbbbb', 2); TL.dragEndEdge(tl, 'bbbbb', 9);
  TL.rebase(tl, 'aaaaa', -1); TL.remove(tl, 'aaaaa'); TL.sortByStart(tl);
  TL.add(tl, { kind: 'fade', lane: 's', start: 0, duration: 1 });
  assert.strictEqual(JSON.stringify(tl), snap);
});
