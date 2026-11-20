'use strict';
/* Chip player (pure). Contract under test:
   createChipPlayer({timeline, loop, loopHold}) -> { play(), pause(), seek(t), tick(ms) -> events[], replaceTimeline(tl),
     t, state, total }. events: {type:'start'|'end', id, t} in start order.
   state: 'stopped' | 'playing' | 'paused' | 'ended' | 'hold'. Fake clock: only tick(ms) advances time.
   Impl path: ./player.js (not written yet; MODULE_NOT_FOUND is the expected RED reason). */
import test from 'node:test'; import assert from 'node:assert';
import { createChipPlayer } from './player.js';
const c = (id, kind, lane, start, duration) => ({ id, kind, lane, start, duration });
const mk = (timeline, opts) => createChipPlayer(Object.assign({ timeline }, opts));
const ids = evs => evs.map(e => `${e.type}:${e.id}`);

test('schedule 2 chips start-end→events / sorted by time', () => {
  const p = mk([c('aaaaa', 'pulse', 'm', 1, 1), c('bbbbb', 'blurBg', 's', 0.5, 1)]);
  p.play();
  const evs = p.tick(3000);
  assert.deepStrictEqual(evs.map(e => e.t), [0.5, 1, 1.5, 2]);
});

test('play pulse 0→1s / starts at 1s', () => {
  const p = mk([c('aaaaa', 'pulse', 'm', 1, 1)]);
  p.play();
  assert.deepStrictEqual(ids(p.tick(999)), []);
  assert.deepStrictEqual(ids(p.tick(1)), ['start:aaaaa']);
});

test('tick past chip end→1s→2s / effect ends', () => {
  const p = mk([c('aaaaa', 'pulse', 'm', 0, 1)]);
  p.play();
  assert.deepStrictEqual(ids(p.tick(1000)), ['start:aaaaa', 'end:aaaaa']);
});

test('two chips end same tick / both end', () => {
  const p = mk([c('aaaaa', 'pulse', 'm', 0, 1), c('bbbbb', 'blurBg', 's', 0, 1)]);
  p.play();
  p.tick(500);
  assert.deepStrictEqual(ids(p.tick(500)), ['end:aaaaa', 'end:bbbbb']);
});

test('two chips start same tick / start order kept', () => {
  const p = mk([c('bbbbb', 'blurBg', 's', 1, 2), c('aaaaa', 'pulse', 'm', 1, 2)]);
  p.play();
  assert.deepStrictEqual(ids(p.tick(1000)).slice(0, 2), ['start:aaaaa', 'start:bbbbb']);
});

test('overlap lanes m+s / both active', () => {
  const p = mk([c('aaaaa', 'pulse', 'm', 0, 4), c('bbbbb', 'blurBg', 's', 1, 4)]);
  p.play();
  p.tick(2000);
  assert.deepStrictEqual(p.active.slice().sort(), ['aaaaa', 'bbbbb']);
});

test('first chip 2s→idle 0-2s / no active', () => {
  const p = mk([c('aaaaa', 'pulse', 'm', 2, 1)]);
  p.play();
  p.tick(1500);
  assert.deepStrictEqual(p.active, []);
  assert.strictEqual(p.state, 'playing');
});

test('zero chips→play / ended at 0', () => {
  const p = mk([]);
  p.play();
  assert.strictEqual(p.state, 'ended');
  assert.strictEqual(p.t, 0);
});

test('tick 0ms→play / no events', () => {
  const p = mk([c('aaaaa', 'pulse', 'm', 0, 1)]);
  p.play();
  assert.deepStrictEqual(p.tick(0), []);
});

test('big tick spans chips→single tick / all events fire once in start order', () => {
  const p = mk([c('aaaaa', 'pulse', 'm', 0, 1), c('bbbbb', 'blurBg', 's', 2, 1), c('ccccc', 'slide', 'm', 4, 1)]);
  p.play();
  const evs = p.tick(10000);
  assert.deepStrictEqual(ids(evs), ['start:aaaaa', 'end:aaaaa', 'start:bbbbb', 'end:bbbbb', 'start:ccccc', 'end:ccccc']);
  assert.deepStrictEqual(p.tick(1000), []);
});

test('seek back past start→0s / chip inactive', () => {
  const p = mk([c('aaaaa', 'pulse', 'm', 1, 1)]);
  p.play();
  p.tick(1500);
  p.seek(0);
  assert.deepStrictEqual(p.active, []);
});

test('seek forward past end→3s / clamps to total', () => {
  const p = mk([c('aaaaa', 'pulse', 'm', 1, 1)]);
  p.play();
  p.seek(3);
  assert.deepStrictEqual(p.active, []);
  assert.strictEqual(p.t, 2);
});

test('seek into chip→1.5s / chip active', () => {
  const p = mk([c('aaaaa', 'pulse', 'm', 1, 2)]);
  p.seek(1.5);
  assert.deepStrictEqual(p.active, ['aaaaa']);
});

test('seek during play→5s / keeps playing', () => {
  const p = mk([c('aaaaa', 'pulse', 'm', 0, 10)]);
  p.play();
  p.seek(5);
  assert.strictEqual(p.state, 'playing');
});

test('seek past end→99s / clamps cardTotal', () => {
  const p = mk([c('aaaaa', 'pulse', 'm', 0, 4)]);
  p.seek(99);
  assert.strictEqual(p.t, 4);
});

test('play at end→ended / restarts 0s', () => {
  const p = mk([c('aaaaa', 'pulse', 'm', 0, 1)]);
  p.play();
  p.tick(1000);
  assert.strictEqual(p.state, 'ended');
  p.play();
  assert.strictEqual(p.t, 0);
  assert.strictEqual(p.state, 'playing');
});

test('end loop off→total / ended', () => {
  const p = mk([c('aaaaa', 'pulse', 'm', 0, 1)], { loop: false });
  p.play();
  p.tick(1000);
  assert.strictEqual(p.state, 'ended');
});

test('end loop on→total / hold then restart', () => {
  const p = mk([c('aaaaa', 'pulse', 'm', 0, 1)], { loop: true, loopHold: 2 });
  p.play();
  p.tick(1000);
  assert.strictEqual(p.state, 'hold');
  p.tick(2000);
  assert.strictEqual(p.state, 'playing');
  assert.strictEqual(p.t, 0);
});

test('loop hold 2s→tick in hold / no events in hold', () => {
  const p = mk([c('aaaaa', 'pulse', 'm', 0, 1)], { loop: true, loopHold: 2 });
  p.play();
  p.tick(1000);
  assert.deepStrictEqual(p.tick(1000), []);
});

test('restart→replay / chips fire again', () => {
  const p = mk([c('aaaaa', 'pulse', 'm', 0, 1)], { loop: true, loopHold: 0 });
  p.play();
  p.tick(1000);
  assert.deepStrictEqual(ids(p.tick(1000)), ['start:aaaaa', 'end:aaaaa']);
});

test('pause→tick / events stop', () => {
  const p = mk([c('aaaaa', 'pulse', 'm', 1, 1)]);
  p.play();
  p.pause();
  assert.deepStrictEqual(p.tick(5000), []);
  assert.strictEqual(p.state, 'paused');
});

test('replace timeline mid-play→shorter total / clamps t', () => {
  const p = mk([c('aaaaa', 'pulse', 'm', 0, 10)]);
  p.play();
  p.tick(5000);
  p.replaceTimeline([c('aaaaa', 'pulse', 'm', 0, 2)]);
  assert.strictEqual(p.t, 2);
});

test('total cardTotal→m lane 3s + s lane 5s / both lanes', () => {
  const p = mk([c('aaaaa', 'pulse', 'm', 0, 3), c('bbbbb', 'blurBg', 's', 2, 3)]);
  assert.strictEqual(p.total, 5);
});
