const test = require('node:test'), assert = require('node:assert');
const { planLanes4 } = require('../lanes4.js'), { finalSlots, revealDelayTicks } = require('../slot-letters.js');
const G = require('../glyph-engine.js');
const SIZES = [[3, 14], [4, 7], [5, 9], [3, 7]];

test('finalSlots: bijection surviving cubes -> slots 0..R*C-1', () => {
  for (const [R, C] of SIZES) for (let seed = 1; seed <= 25; seed++) {
    const m = finalSlots(planLanes4({ R, C, T: 5, seed }));
    assert.strictEqual(m.size, R * C);
    assert.deepStrictEqual([...m.values()].sort((a, b) => a - b), [...Array(R * C).keys()]);
  }
});
test('every slot letter appears exactly once at the end; blank slots stay blank', () => {
  const R = 3, C = 7, target = [...'  HELLO  THANKS  YOU  ?'.padEnd(R * C, ' ').slice(0, R * C)];
  for (let seed = 1; seed <= 25; seed++) {
    const m = finalSlots(planLanes4({ R, C, T: 5, seed }));
    const got = [...m.values()].map(s => target[s]).sort().join('');
    assert.strictEqual(got, [...target].sort().join(''));
    assert.strictEqual([...m.values()].filter(s => target[s] === ' ').length, target.filter(c => c === ' ').length);
  }
});
test('timeline: reveal starts at/after lanes end; lock after reveal; lanes off identical', () => {
  const tick = 75, T = 5, d = revealDelayTicks(T, tick), target = [...'ABCDEFGHIJKLMNOPQRSTU'];
  assert.ok(d * tick >= T * 1000);
  assert.strictEqual(revealDelayTicks(0, tick), 0);
  const mk = o => G.createSim({ cols: 7, rows: 3, target, seed: 9, cfg: { blankDelay: 12 }, ...o });
  const a = mk({}), b = mk({ startDelay: 0 }), c = mk({ startDelay: d });
  let ta = 0, tc = 0;
  while (!a.done) { a.step(); b.step(); ta++; assert.strictEqual(a.text(), b.text()); }
  while (!c.done) { c.step(); tc++; if (tc < d) assert.ok(c.cells.every(x => !x.locked)); }
  assert.ok(tc >= d + ta - 1 && tc <= d + ta + 1);
});
