'use strict';
const test = require('node:test'), assert = require('node:assert');
const CP = require('../chip-plan.js');
const seq = (...v) => { let i = 0; return () => i < v.length ? v[i++] : (i++ * 0.6180339887) % 1; };  // listed values, then a never-repeating tail
const ids = (p, l) => p[l].map(t => t.split(':')[0]);
const specs = (p, l) => CP.specs(p, l);

test('newId: 5 base64url chars, deterministic from rng', () => {
  const a = CP.newId(seq(0, 0.5, 0.999, 0.25, 0.75));
  assert.match(a, /^[A-Za-z0-9_-]{5}$/);
  assert.equal(a, CP.newId(seq(0, 0.5, 0.999, 0.25, 0.75)));
});
test('DEFAULT: valid, two lanes, ids unique, derives like old default', () => {
  const d = CP.DEFAULT;
  assert.deepEqual(CP.normalize(d), d);
  assert.deepEqual(specs(d, 'm'), ['phase:4s', 'lettersRotate', 'slidingLanes', 'phase:1s', 'lightSweep', 'phase:1.5s', 'tightSpacing', 'revealMsg2']);
  assert.deepEqual(d.s, []);
  assert.equal(CP.derive(d).m.total, 6.5);
});
test('normalize: drops invalid, regenerates bad/dup ids, one-per-kind, letters repeat', () => {
  const p = CP.normalize({ m: ['abcde:phase:2s', 'abcde:lettersRotate', 'zzzzz:lettersRotate', 'bad:blurBg', 'x1x1x:nope', 'q1q1q:blurBg', 'w2w2w:blurBg;px=99'], s: 'junk' }, seq(0.1, 0.2, 0.3, 0.4, 0.5));
  assert.deepEqual(specs(p, 'm'), ['phase:2s', 'lettersRotate', 'lettersRotate', 'blurBg']);
  assert.equal(new Set(ids(p, 'm')).size, 4);
  assert.ok(ids(p, 'm').every(i => /^[A-Za-z0-9_-]{5}$/.test(i)));
  assert.deepEqual(p.s, []);
});
test('one-per-kind is per lane; same kind allowed in the other lane', () => {
  let p = CP.add(CP.EMPTY, 'm', 'crawl');
  assert.deepEqual(CP.canAdd(p, 'm', 'crawl'), { ok: false, reason: 'one-per-kind' });
  assert.equal(CP.canAdd(p, 's', 'crawl').ok, true);
  assert.throws(() => CP.add(p, 'm', 'crawl'), /one-per-kind/);
});
test('caps: 6 phases per lane (implicit leading phase counts), 16 tags total', () => {
  let p = CP.EMPTY;
  for (let i = 0; i < 6; i++) p = CP.add(p, 'm', 'phase');
  assert.deepEqual(CP.canAdd(p, 'm', 'phase'), { ok: false, reason: 'phase-cap' });
  assert.equal(CP.canAdd(p, 's', 'phase').ok, true);
  assert.equal(CP.normalize({ m: ['aaaaa:lettersRotate', 'bbbbb:phase:1s', 'ccccc:phase:1s', 'ddddd:phase:1s', 'eeeee:phase:1s', 'fffff:phase:1s', 'ggggg:phase:1s'] }).m.length, 6);
  let q = CP.EMPTY; for (let i = 0; i < 6; i++) q = CP.add(q, 'm', 'phase');
  for (let i = 0; i < 6; i++) q = CP.add(q, 's', 'phase');
  q = CP.add(q, 'm', 'lettersRotate'); q = CP.add(q, 'm', 'lettersRotate'); q = CP.add(q, 's', 'lettersRotate'); q = CP.add(q, 's', 'lettersRotate');
  assert.deepEqual(CP.counts(q), { tags: 16, phases: { m: 6, s: 6 } });
  assert.deepEqual(CP.canAdd(q, 's', 'lettersRotate'), { ok: false, reason: 'tags-cap' });
  const big = CP.normalize({ m: q.m, s: q.s.concat(['zzzzz:lightSweep']) });
  assert.equal(big.m.length + big.s.length, 16);
});
test('canAdd: bad lane/kind', () => {
  assert.equal(CP.canAdd(CP.EMPTY, 'x', 'blurBg').reason, 'bad-lane');
  assert.equal(CP.canAdd(CP.EMPTY, 'm', 'zap').reason, 'bad-kind');
});
test('add: inserts at index, returns new plan (immutable), id fresh', () => {
  const before = JSON.stringify(CP.DEFAULT);
  const p = CP.add(CP.DEFAULT, 'm', 'cubesRotate', { at: 0, rng: seq(0.9, 0.8, 0.7, 0.6, 0.5) });
  assert.equal(JSON.stringify(CP.DEFAULT), before);
  assert.equal(specs(p, 'm')[0], 'cubesRotate');
  assert.equal(CP.normalize(p).m.length, p.m.length);
});
test('remove / move / setParams', () => {
  const id = ids(CP.DEFAULT, 'm')[1];
  assert.equal(CP.remove(CP.DEFAULT, id).m.length, CP.DEFAULT.m.length - 1);
  assert.equal(CP.remove(CP.DEFAULT, 'nope0'), CP.DEFAULT);
  let p = CP.add(CP.EMPTY, 'm', 'blurBg'); const b = ids(p, 'm')[0];
  p = CP.setParams(p, b, { px: 2.5 }); assert.deepEqual(specs(p, 'm'), ['blurBg;px=2.5']);
  p = CP.move(p, b, 's', 0); assert.deepEqual([p.m.length, specs(p, 's')], [0, ['blurBg;px=2.5']]);
  let q = CP.add(CP.add(CP.EMPTY, 'm', 'blurBg'), 's', 'blurBg');
  assert.equal(CP.move(q, ids(q, 'm')[0], 's', 0), q); // would break one-per-kind
});
test('effects become chips: settings(plan) replaces global cubes/crawl/blur', () => {
  assert.deepEqual(CP.settings(CP.EMPTY), { cubes: false, crawl: false, crawlK: null, blur: false, blurPx: null });
  let p = CP.add(CP.add(CP.add(CP.EMPTY, 'm', 'cubesRotate'), 'm', 'crawl'), 'm', 'blurBg');
  p = CP.setParams(p, ids(p, 'm')[1], { k: 0.2 });
  assert.deepEqual(CP.settings(p), { cubes: true, crawl: true, crawlK: 0.2, blur: true, blurPx: 1.5 });
});
test('derive: per-lane clock; cubes/crawl/blur spans scheduled by phase', () => {
  const p = { m: ['aaaaa:phase:2s', 'bbbbb:crawl', 'ccccc:phase:3s', 'ddddd:cubesRotate'], s: ['eeeee:phase:1s', 'fffff:revealMsg2'] };
  const d = CP.derive(CP.normalize(p));
  assert.deepEqual([d.m.crawl.t0, d.m.crawl.t1, d.m.cubes.t0, d.m.cubes.t1], [0, 2, 2, 5]);
  assert.equal(d.m.blurBg, null);
  assert.equal(d.s.msg2At, 0); assert.equal(d.s.total, 1);
});
