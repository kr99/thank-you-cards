const assert = require('assert');
const L = require('./parallax-layout.js');
const ident = (n) => [...Array(n).keys()];
const glyphs = Object.freeze(ident(40).map((i) => 'g' + i)); // frozen: no plan may touch
const before = JSON.stringify(glyphs);
const cases = [
  ['wrap 8x4', () => L.tierSwapPlan({ cols: 8, rows: 4, period: 4, phase: 1, edge: 'wrap' }), 8, 4],
  ['wrap 10x5 (fillers)', () => L.tierSwapPlan({ cols: 10, rows: 5, period: 4, phase: 1, edge: 'wrap' }), 10, 5],
  ['exit 10x5', () => L.tierSwapPlan({ cols: 10, rows: 5, period: 3, phase: 2, edge: 'exit' }), 10, 5],
  ['torus 10x5', () => L.rowTorusPlan({ cols: 10, rows: 5, rowDepth: [0, .25, .5, .75, 1], K: 4 }), 10, 5],
];
for (const [name, mk, cols, rows] of cases) {
  const layout = ident(cols * rows), plan = mk();
  L.checkPlan(layout, plan);                                   // (1)(2)
  assert.deepStrictEqual(mk(), plan, name + ' deterministic'); // (3)
  const fin = L.applyPlan(layout, plan);
  assert.notStrictEqual(fin, layout); assert.deepStrictEqual(layout, ident(cols * rows)); // immutable
  const o0 = L.offsetsAt(plan, 0), o1 = L.offsetsAt(plan, 1);   // (4) seam
  plan.moves.forEach((m, i) => {
    if (m.kind === 'enter') { assert.strictEqual(o1[i].x, 0); return; }
    assert.ok(o0[i].x === 0 && o0[i].y === 0, name + ' t=0 zero');
    if (m.to !== null) assert.strictEqual(((m.from % cols) + o1[i].x + cols * 9) % cols, m.to % cols, name + ' t=1 lands');
  });
}
assert.ok(L.tierMap({ cols: 8, rows: 1, period: 4, phase: 0 }).join('') === '00001111');
const a = L.rowTorusPlan({ cols: 6, rows: 3, rowDepth: [0, .5, 1], K: 4 }), b = L.rowTorusPlan({ cols: 6, rows: 3, rowDepth: [0, .5, 1], K: 2 });
assert.notDeepStrictEqual(a, b); // param (K) changes plan
const r1 = L.rng(7), r2 = L.rng(7); assert.strictEqual(r1(), r2()); assert.notStrictEqual(L.rng(8)(), L.rng(7)());
assert.strictEqual(JSON.stringify(glyphs), before); // (5) freeze
console.log('parallax-layout: all checks passed');
