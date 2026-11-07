const test = require('node:test');
const assert = require('node:assert/strict');
const CB = require('../circuitboard.js');

const COVERAGE_MIN = 0.6; // occupied cells (components + trace cells on either layer) / all cells, default params
const mk = (seed, params) => CB.planBoard({ w: 800, h: 500, seed, params });

// cells a manhattan polyline passes through
function cellsOf(points) {
  const out = [];
  for (let i = 0; i < points.length; i++) {
    const [x, y] = points[i];
    if (i === 0) { out.push([x, y]); continue; }
    const [px, py] = points[i - 1];
    const dx = Math.sign(x - px), dy = Math.sign(y - py);
    assert.ok(dx === 0 || dy === 0, 'segments are axis-aligned');
    for (let cx = px + dx, cy = py + dy; ; cx += dx, cy += dy) {
      out.push([cx, cy]);
      if (cx === x && cy === y) break;
    }
  }
  return out;
}

test('deterministic per seed, differs across seeds', () => {
  assert.deepEqual(JSON.parse(JSON.stringify(mk(5))), JSON.parse(JSON.stringify(mk(5))));
  assert.notDeepEqual(JSON.stringify(mk(5)), JSON.stringify(mk(6)));
});

test('components do not overlap and stay inside the board', () => {
  for (const seed of [1, 2, 3, 4]) {
    const p = mk(seed), cs = p.components;
    assert.ok(cs.length > 10);
    for (const c of cs) assert.ok(c.x >= 0 && c.y >= 0 && c.x + c.w <= p.cols && c.y + c.h <= p.rows);
    for (let i = 0; i < cs.length; i++) for (let j = i + 1; j < cs.length; j++) {
      const a = cs[i], b = cs[j];
      assert.ok(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y, a.id + ' overlaps ' + b.id);
    }
  }
});

test('every component has >=1 routed net; both mystery kinds present', () => {
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const p = mk(seed);
    for (const c of p.components) assert.ok(c.pins.some(pin => pin.net != null), c.id + ' unrouted (seed ' + seed + ')');
    const kinds = new Set(p.components.map(c => c.kind));
    assert.ok(kinds.has('tri') && kinds.has('circle'));
  }
});

test('traces never share a cell on a layer; none inside components', () => {
  for (const seed of [1, 2, 3, 4]) {
    const p = mk(seed), seen = new Map();
    const inComp = (x, y) => p.components.some(c => x >= c.x && x < c.x + c.w && y >= c.y && y < c.y + c.h);
    for (const t of p.traces) for (const [x, y] of cellsOf(t.points)) {
      const k = t.layer + ':' + x + ',' + y;
      assert.ok(!inComp(x, y), 'trace inside component at ' + k);
      if (seen.has(k)) assert.equal(seen.get(k), t.net, 'cell ' + k + ' shared by nets ' + seen.get(k) + ' and ' + t.net);
      seen.set(k, t.net);
    }
    assert.ok(p.vias.length > 0);
  }
});

test('pulsePath always ends on a pin of another component', () => {
  const p = mk(3), compOf = {};
  p.components.forEach(c => c.pins.forEach(pin => { compOf[pin.id] = c.id; }));
  let n = 0;
  for (const c of p.components) for (const pin of c.pins) for (let s = 1; s <= 5; s++) {
    const r = CB.pulsePath(p, pin.id, CB.rngOf(s));
    if (!r) { assert.ok(!c.pins.some(q => q.net != null)); continue; }
    n++;
    assert.notEqual(compOf[r.end], c.id);
    assert.ok(r.segs.length >= 1);
    assert.equal(r.segs[r.segs.length - 1].to, r.end);
  }
  assert.ok(n > 100);
});

test('coverage meets threshold', () => {
  for (const seed of [1, 2, 3]) {
    const p = mk(seed), occ = new Set();
    p.components.forEach(c => { for (let x = c.x; x < c.x + c.w; x++) for (let y = c.y; y < c.y + c.h; y++) occ.add(x + ',' + y); });
    p.traces.forEach(t => cellsOf(t.points).forEach(([x, y]) => occ.add(x + ',' + y)));
    const cov = occ.size / (p.cols * p.rows);
    assert.ok(cov >= COVERAGE_MIN, 'coverage ' + cov.toFixed(3));
    assert.ok(Math.abs(cov - p.stats.coverage) < 1e-9);
  }
});

test('runes come from customizable outer/inner lists', () => {
  assert.ok(CB.SYMBOLS_OUTER.length > 5 && CB.SYMBOLS_INNER.length > 5);
  const p = mk(2, { outerSymbols: ['X'], innerSymbols: ['y'], innerChance: 1 });
  const ics = p.components.filter(c => c.kind === 'ic');
  assert.ok(ics.length > 0);
  for (const c of ics) assert.deepEqual([c.rune.outer, c.rune.inner], ['X', 'y']);
  const q = mk(2, { innerChance: 0 });
  for (const c of q.components.filter(c => c.kind === 'ic')) assert.equal(c.rune.inner, null);
});
