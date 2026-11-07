'use strict';
const test = require('node:test');
const assert = require('node:assert');
const CB = require('../circuit-bg.js');
const CS = require('../card-share.js');
const P = CB.pure;

test('pulseJitter: bounded, seed-deterministic, varied', () => {
  const run = (s) => { const r = P.mulberry32(s); return Array.from({ length: 50 }, () => P.pulseJitter(r)); };
  const a = run(5), b = run(5);
  assert.deepStrictEqual(a, b);
  for (const j of a) {
    assert.ok(j.delay >= 0 && j.delay <= P.JITTER.maxDelay);
    assert.ok(j.speedMul >= 1 - P.JITTER.speed && j.speedMul <= 1 + P.JITTER.speed);
  }
  assert.ok(new Set(a.map((j) => j.delay)).size > 40, 'not all identical');
  assert.deepStrictEqual(P.pulseJitter(() => 0), { delay: 0, speedMul: 1 - P.JITTER.speed });
});

test('veinsTurn: octant stays 0..7 and moves at most one step', () => {
  const r = P.mulberry32(3);
  for (let i = 0; i < 300; i++) {
    const d = i % 8, n = P.veinsTurn(r, d), diff = (n - d + 8) % 8;
    assert.ok(n >= 0 && n < 8);
    assert.ok(diff === 0 || diff === 1 || diff === 7);
  }
});

test('veins traces are octilinear (0/45/90 deg segments)', () => {
  const net = CB.pure.buildNetlist(11, 512, 512, 'veins', 1);
  assert.ok(net.traces.length > 3);
  for (const t of net.traces) for (let i = 1; i < t.pts.length; i++) {
    const a = Math.atan2(t.pts[i][1] - t.pts[i - 1][1], t.pts[i][0] - t.pts[i - 1][0]);
    const q = a / (Math.PI / 4);
    assert.ok(Math.abs(q - Math.round(q)) < 1e-6);
  }
});

test('woodGrain: deterministic, in-bounds params', () => {
  const g = P.woodGrain(7, 800, 600), g2 = P.woodGrain(7, 800, 600);
  assert.deepStrictEqual(g, g2);
  assert.notDeepStrictEqual(g, P.woodGrain(8, 800, 600));
  assert.ok(g.planks >= 2 && g.lines.length > 20);
  for (const l of g.lines) assert.ok(l.y0 >= 0 && l.y0 <= 600 && l.shade >= 0 && l.shade <= 1 && l.w > 0);
  for (const k of g.knots) assert.ok(k.x >= 0 && k.x <= 800 && k.y >= 0 && k.y <= 600 && k.r > 0);
});

test('wood variant registered, builds with no ics, whitelisted', () => {
  assert.ok(CB.variants.includes('wood'));
  const net = CB.pure.buildNetlist(1, 256, 256, 'wood', 1);
  assert.strictEqual(net.ics.length, 0);
  assert.ok(CS.BGS.includes('wood'));
  assert.strictEqual(CS.validate({ bg: 'wood' }).bg, 'wood');
  assert.ok(/value="wood"/.test(require('node:fs').readFileSync(__dirname + '/../index.html', 'utf8')));
});
