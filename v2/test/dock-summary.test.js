'use strict';
const test = require('node:test');
const assert = require('node:assert');
const DS = require('../dock-summary.js');
const base = () => ({
  message: { msg: 'YOUR MESSAGE HERE', msg2: '', mode2: 'fade', notes: 0 },
  look: { bg: 'PCB', circuit: true, colors: ['#111', '#222', '#333'], palette: 'tron', rows: 3, cols: 14, features: ['cubes rotate', 'runes'] },
  motion: { phases: [{ tag: 'slidingLanes', sec: 4 }, { tag: 'lightSweep', sec: 1 }, { tag: 'tightSpacing', sec: 1.5 }], speed: 0.6, crawl: true, blur: 1.5 },
  share: { status: 'none', chars: 0 }
});
const mk = (f) => { const s = base(); f(s); return DS.summarize(s); };

test('message: quoted first line, truncated at 30, extra lines counted', () => {
  assert.deepEqual(DS.summarize(base()).message.lines, ['"YOUR MESSAGE HERE"']);
  assert.equal(mk(s => { s.message.msg = 'x'.repeat(40); }).message.lines[0], '"' + 'x'.repeat(30) + '..."');
  assert.equal(mk(s => { s.message.msg = 'a\nb\nc'; }).message.lines[0], '"a" +2 lines');
});
test('message: line 2 only with msg2 or notes', () => {
  assert.deepEqual(mk(s => { s.message.msg2 = 'x'.repeat(36); }).message.lines[1], '+ secondary: fade, 36 chars');
  assert.deepEqual(mk(s => { s.message.notes = 1; }).message.lines[1], '! 1 note');
  assert.equal(mk(s => { s.message.msg2 = 'hi'; s.message.notes = 2; }).message.lines[1], '+ secondary: fade, 2 chars . ! 2 notes');
});
test('look: swatches only for circuit bgs, ON features only, all off', () => {
  const l = DS.summarize(base()).look;
  assert.deepEqual(l.chips, ['#111', '#222', '#333']);
  assert.deepEqual(l.lines, ['PCB . tron', 'grid 3x14 . cubes rotate . runes']);
  const n = mk(s => { s.look.circuit = false; s.look.features = []; }).look;
  assert.deepEqual(n.chips, []);
  assert.equal(n.lines[1], 'grid 3x14 . all off');
});
test('motion: short names, seconds, +N after 3, total always shown', () => {
  const m = DS.summarize(base()).motion;
  assert.equal(m.lines[0], 'lanes 4s . sweep 1s . tight 1.5s = 6.5s');
  assert.equal(m.lines[1], 'speed 0.6x . crawl . blur 1.5px');
  const p = mk(s => { s.motion.phases.push({ tag: 'lettersRotate', sec: 1 }, { tag: 'revealMsg2', sec: 1 }); }).motion;
  assert.equal(p.lines[0], 'lanes 4s . sweep 1s . tight 1.5s +2 = 8.5s');
});
test('motion: unknown tag truncated to 8, off features omitted', () => {
  const m = mk(s => { s.motion.phases = [{ tag: 'somethingLong', sec: 2 }]; s.motion.crawl = false; s.motion.blur = 0; s.motion.speed = 1; }).motion;
  assert.equal(m.lines[0], 'somethin 2s = 2s');
  assert.deepEqual(m.lines.slice(1), []);
});
test('share: states', () => {
  assert.deepEqual(DS.summarize(base()).share.lines, ['link not copied', 'hides controls for recipients']);
  const c = mk(s => { s.share = { status: 'copied', chars: 412 }; }).share;
  assert.deepEqual(c.lines, ['link copied (412 chars)']);
  const w = mk(s => { s.share = { status: 'copied', chars: 2100 }; }).share;
  assert.deepEqual(w.lines, ['long link (2,100 chars)']); assert.equal(w.warn, true);
});
