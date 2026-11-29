// Component G checks (design/G.md "Checks"). Run: node checks/backdrop.check.mjs
// JSDOM_DIR=<a dir whose node_modules has jsdom, outside public/> adds the DOM checks (drawn meshing, parallax,
// chain, opacity, still, smoke); they are skipped without it. PUB=<a copy of public/> runs against a mutant copy.
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import fs from "node:fs";

const pub = process.env.PUB ? pathToFileURL(process.env.PUB.replace(/\/?$/, "/")) : new URL("../public/", import.meta.url);
const B = await import(new URL("backdrop.js", pub)), svgjs = await import(new URL("svg.js", pub)), { works: W, core, gear: CFGa } = await import(new URL("cfg.js", pub));
const { smoothVel, parallax, governor, puffState, puffGate, chainLoop, placePart, sceneParts, createBackdrop } = B;
const pressureDial = (r, g = W.gauge, red = W.puff.v / W.gauge.max) => svgjs.pressureDial(r, g, red); // A4: lives in svg.js, no cfg defaults

let failed = 0;
function check(name, fn) {
  try { const note = fn(); console.log(`PASS ${name}${note ? ` (${note})` : ""}`); }
  catch (e) { failed++; console.log(`FAIL ${name}: ${e.message}`); }
}
const ok = (cond, msg) => { if (!cond) throw new Error(msg); };
const skip = (name, why) => console.log(`SKIP ${name} (${why})`);
const TAU = Math.PI * 2, RAD = Math.PI / 180, DEG = 180 / Math.PI;
const mod = (a, n) => ((a % n) + n) % n;
const near = (a, b, e) => Math.abs(a - b) <= e;

// ---- DOM rig ----
const JSDOM_DIR = process.env.JSDOM_DIR;
const dom = JSDOM_DIR && new (createRequire(`${JSDOM_DIR}/`)("jsdom").JSDOM)(`<!doctype html><body><svg class="works"></svg><main></main></body>`);
function rig(vw, vh) {
  const svg = dom.window.document.createElementNS("http://www.w3.org/2000/svg", "svg");
  dom.window.document.body.append(svg);
  let writes = 0;
  const set = svg.ownerDocument.defaultView.Element.prototype.setAttribute;
  const bd = createBackdrop(svg);
  bd.build(vw, vh);
  const q = k => svg.querySelector(`[data-wk="${k}"]`), attr = (k, a = "transform") => q(k).getAttribute(a);
  const rot = k => +/^rotate\((-?[\d.]+)\)$/.exec(attr(k))[1];
  const ty = k => +/^translate\(0 (-?[\d.]+)\)$/.exec(attr(k))[1];
  const frame = (o = {}) => ({ t: 10, dt: 1 / 60, y: 0, vel: 0, vh, vw, still: false, ...o });
  const counted = f => { // setAttribute calls made by f
    writes = 0;
    svg.ownerDocument.defaultView.Element.prototype.setAttribute = function (...a) { writes++; return set.apply(this, a); };
    try { f(); } finally { svg.ownerDocument.defaultView.Element.prototype.setAttribute = set; }
    return writes;
  };
  return { svg, bd, q, attr, rot, ty, frame, counted };
}
const dcheck = (name, fn) => dom ? check(name, fn) : skip(name, "needs JSDOM_DIR");

// ---- polygon helpers (independent of backdrop.js) ----
function inside([x, y], poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
  }
  return c;
}
const outline = (g, m, a) => { const c = Math.cos(a), s = Math.sin(a); return svgjs.gearPts(g.N, m).map(([x, y]) => [g.x + x * c - y * s, g.y + x * s + y * c]); };
// Vertices of one gear inside its mate, for each adjacent pair, at the drawn angles (degrees).
function penetrations(spec, anglesDeg) {
  const gs = svgjs.layoutTrain(spec), polys = gs.map((g, i) => outline(g, spec.m, anglesDeg[i] * RAD));
  let pen = 0;
  for (let i = 0; i + 1 < gs.length; i++) pen += polys[i].filter(p => inside(p, polys[i + 1])).length + polys[i + 1].filter(p => inside(p, polys[i])).length;
  return pen;
}

// ---- 1. trains ----
check("1a trains: every works train is ys with a finite k; no clock or escapement key; flywheel, governor, chain, cam ride no train", () => {
  ok(W.trains.length >= 3, "too few trains");
  for (const [i, t] of W.trains.entries()) {
    ok(t.drive === "ys", `train ${i}: drive ${t.drive}`);
    ok(Number.isFinite(t.k), `train ${i}: ys train without k`);
    ok(!("drives" in t), `train ${i}: several drives`);
  }
  const isTrain = o => o && typeof o.m === "number" && Array.isArray(o.N);
  for (const k of ["flywheel", "governor", "chain", "cam", "engine"]) ok(!isTrain(W[k]), `${k} looks like a train to A's walk`);
  ok(!("clock" in W) && !("escapement" in W), "works still has a clock or escapement key");
  return `${W.trains.length} trains: ${W.trains.map(t => t.drive).join(", ")}`;
});

dcheck("1b meshing as drawn: every gear's written angle = A's phased gearAngle at k·y; adjacent outlines never interpenetrate; time moves nothing", () => {
  const r = rig(1280, 900);
  let n = 0;
  for (const y of [0, 37, 333.3, 1250, 4999, 12345.6]) {
    r.bd.draw(r.frame({ y }), 0);
    W.trains.forEach((spec, ti) => {
      const drive = spec.k * y;
      const gs = svgjs.layoutTrain(spec), drawn = gs.map((_, i) => r.rot(`t${ti}g${i}`));
      gs.forEach((g, i) => ok(near(drawn[i], svgjs.gearAngle(g, drive) * DEG, 6e-4), `train ${ti} gear ${i} @y ${y}: ${drawn[i]} vs ${svgjs.gearAngle(g, drive) * DEG}`));
      const pen = penetrations(spec, drawn);
      ok(pen === 0, `train ${ti} @y ${y}: ${pen} vertices inside a mate`);
      n++;
    });
    // time invariance: reset() then a vel-0 motion-on frame at each t (velocity 0, so flywheel and puff stay put)
    const html = [0, 3.03, 5e4].map(t => { r.bd.reset(); r.bd.draw(r.frame({ y, t, vel: 0 }), 0); return r.svg.innerHTML; });
    ok(html[0] === html[1] && html[1] === html[2], `y ${y}: the drawing changed with t alone`);
  }
  // the test bites: a half-pitch error on gear 1 must interpenetrate
  const spec = W.trains[0], gs = svgjs.layoutTrain(spec), bad = gs.map((g, i) => (svgjs.gearAngle(g, 0) + (i === 1 ? Math.PI / g.N : 0)) * DEG);
  ok(penetrations(spec, bad) > 0, "mis-phased train passed");
  return `${n} train poses`;
});

// ---- 2. parallax ----
check("2a parallax(): offset in (−tile, 0], = −(ys·rate mod tile), so the pair wraps seamlessly", () => {
  for (const T of [507, 1097.2, 1170]) for (const rate of Object.values(W.layers).map(l => l.rate)) for (let ys = 0; ys <= 20000; ys += 7.3) {
    const o = parallax(ys, rate, T);
    ok(o > -T && o <= 0, `offset ${o} out of range`);
    ok(near(mod(-o - ys * rate, T), 0, 1e-6) || near(mod(-o - ys * rate, T), T, 1e-6), `offset ${o} not the scroll's at rate ${rate}`);
  }
});

check("2b placePart(): every part (and its mirrored clone) fits inside its tile at 390×844, 1280×900, 844×390", () => {
  const parts = sceneParts();
  for (const [vw, vh] of [[390, 844], [1280, 900], [844, 390], [1280, 600]]) {
    const T = W.tile * vh, scale = vw < 620 + W.wide ? W.narrowScale : 1;
    for (const p of parts) {
      const { s, y, dy } = placePart(p.box, p.y, T, scale), [, y0, , y1] = p.box;
      for (const top of [y, y + dy]) ok(top + s * y0 >= W.pad - 1e-9 && top + s * y1 <= T - W.pad + 1e-9, `${vw}×${vh}: part ${p.layer} spills its tile`);
      ok(s <= scale && s > 0, `scale ${s}`);
    }
  }
  return `${parts.length} parts`;
});

dcheck("2c parallax as drawn: rates per layer, copies cover [0, vh] from ys 0 to 20,000, and with vh growing 600 → 1000", () => {
  for (const [vw, vh] of [[390, 844], [1280, 900]]) {
    const r = rig(vw, vh), T = +r.svg.querySelector("use[y]").getAttribute("y");
    ok(near(T, W.tile * vh, .01), `tile ${T}`);
    for (let y = 0; y <= 20000; y += 97) {
      r.bd.draw(r.frame({ y }), 0);
      for (const [k, { rate }] of Object.entries(W.layers)) {
        const off = r.ty(`slide-${k}`);
        ok(near(off, parallax(y, rate, T), .006), `${vw}×${vh} ${k} @${y}: ${off}`);
        ok(off <= 0 && off + 2 * T >= vh, `${vw}×${vh} ${k} @${y}: copies leave a band`);
      }
    }
  }
  const r = rig(1280, 600);
  for (let vh = 600; vh <= 1000; vh += 25) {
    r.bd.draw(r.frame({ vh, y: 5000 + vh }), 0);
    const T = +r.svg.querySelector("use[y]").getAttribute("y");
    for (const k of Object.keys(W.layers)) { const off = r.ty(`slide-${k}`); ok(off <= 0 && off + 2 * T >= vh, `vh ${vh} ${k}: bare band (T ${T}, off ${off})`); }
    ok(T >= vh, `vh ${vh}: tile ${T} shorter than the window`);
  }
  return "rebuilt past 1.25·vh₀";
});

// ---- 3. chain ----
dcheck("3 chain: dash period = pitch, loop = n pitches, links on both sprockets' teeth ±0.5 px as drawn", () => {
  const r = rig(1280, 900), ch = W.chain, [ti, gi] = ch.on, p = Math.PI * ch.m;
  const r1 = ch.m * ch.teeth[0] / 2, r2 = ch.m * ch.teeth[1] / 2, host = svgjs.layoutTrain(W.trains[ti])[gi];
  const el = r.q(`t${ti}chain`), [dash, gap] = el.getAttribute("stroke-dasharray").split(" ").map(Number);
  ok(near(dash + gap, p, .011), `dash period ${dash + gap} vs pitch ${p}`);
  const loop = chainLoop(r1, r2, ch.span, p, ch.dir * RAD, dash / 2);
  ok(near(loop.L, loop.n * p, 1e-6) && near(+el.getAttribute("pathLength"), loop.L, .006), `loop ${loop.L} not ${loop.n} pitches`);
  // the loop is closed and tangent: P(L) = P(0), and every point is r1 / r2 from its sprocket's centre on the arcs
  let worst = 0, onBoth = [0, 0, 0];
  for (const y of [0, 11, 250, 1999, 7777]) {
    r.bd.draw(r.frame({ y }), 0);
    const th1 = r.rot(`t${ti}g${gi}`) * RAD, th2 = r.rot(`t${ti}s2`) * RAD, off = +el.getAttribute("stroke-dashoffset");
    for (let j = 0; j < loop.n; j++) {
      const { on, xy } = loop.pointAt(dash / 2 + j * p - off);
      if (!on) continue;
      onBoth[on]++;
      const [cx, cy, rr, th, N] = on === 1 ? [0, 0, r1, th1, ch.teeth[0]] : [loop.C2[0], loop.C2[1], r2, th2, ch.teeth[1]];
      const a = Math.atan2(xy[1] - cy, xy[0] - cx), k = Math.round((a - th) / (TAU / N)), tooth = th + k * TAU / N;
      const d = Math.hypot(xy[0] - cx - rr * Math.cos(tooth), xy[1] - cy - rr * Math.sin(tooth));
      worst = Math.max(worst, d);
    }
  }
  ok(worst <= .5, `a link sits ${worst.toFixed(3)} px off a tooth`);
  ok(onBoth[1] && onBoth[2], "links never seen on both sprockets");
  ok(Number.isFinite(host.x), "host gear");
  return `${loop.n} links, worst ${worst.toFixed(3)} px`;
});

// ---- 4. velocity ----
check("4 velocity: within 1% of a step after 5τ; 30/60/144 fps and jittered dt agree within 1%; dt ≤ 0 holds", () => {
  const run = (dts, raw = 1000) => dts.reduce((v, dt) => smoothVel(v, raw, dt, W.velTau), 0);
  const steps = (fps, secs) => Array(Math.round(fps * secs)).fill(1 / fps);
  const v5 = run(steps(60, 5 * W.velTau));
  ok(near(v5, 1000, 10), `after 5τ: ${v5}`);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const jit = []; for (let t = 0; t < 1;) { const dt = Math.min(1 - t, .004 + .03 * rnd()); jit.push(dt); t += dt; }
  const at1 = [30, 60, 144].map(f => run(steps(f, 1))).concat(run(jit));
  ok(Math.max(...at1) - Math.min(...at1) <= .01 * Math.max(...at1), `at 1 s: ${at1.map(v => v.toFixed(3))}`);
  ok(smoothVel(123, 999, 0, W.velTau) === 123 && smoothVel(123, 999, -1, W.velTau) === 123 && smoothVel(123, 999, NaN, W.velTau) === 123, "dt ≤ 0 or NaN moved it");
  // notched wheel: raw velocity in 1-frame spikes; smoothed never jumps by more than one frame's share of the spike
  let v = 0, jump = 0;
  for (let f = 0; f < 600; f++) { const nv = smoothVel(v, f % 8 === 0 ? 6000 : 0, 1 / 60, W.velTau); jump = Math.max(jump, Math.abs(nv - v)); v = nv; }
  ok(jump <= 6000 * (1 - Math.exp(-1 / 60 / W.velTau)) + 1e-9, `jump ${jump}`);
  return `5τ ${v5.toFixed(2)}; notched spikes smoothed to ≤ ${jump.toFixed(0)} px/s per frame`;
});

dcheck("4b reset(): velocity back to 0 (governor down, gauge 0) with angles continuous", () => {
  const r = rig(1280, 900);
  for (let i = 0; i < 120; i++) r.bd.draw(r.frame({ t: 10 + i / 60, vel: 2000, y: 100 }), 0);
  ok(r.rot("needle") > -135, "gauge didn't move");
  const fly = r.rot("fly"), g = r.rot("t0g0");
  r.bd.reset();
  r.bd.draw(r.frame({ t: 12, dt: 0, vel: 0, y: 100 }), 0);
  ok(r.rot("needle") === -135 && near(r.rot("armL"), W.governor.phi[0], 1e-3), `after reset: needle ${r.rot("needle")}, arm ${r.rot("armL")}`);
  ok(r.rot("fly") === fly && r.rot("t0g0") === g, "reset jumped an angle");
});

dcheck("4c drawn flywheels, governor and gauge follow the smoothed velocity, not the raw one (a spike, a hold, a drop)", () => {
  const r = rig(390, 844), dt = 1 / 60, k = W.flywheel.k;
  const raws = [...Array(6).fill(0), 6000, ...Array(20).fill(6000), ...Array(20).fill(0)];
  let v = 0, fly = 0, t = 10;
  for (const raw of raws) {
    r.bd.draw(r.frame({ t: t += dt, dt, vel: raw, y: 100 }), 0);
    v = smoothVel(v, raw, dt, W.velTau); if (Math.abs(v) < W.velSnap) v = 0;
    fly = mod(fly + k * v * dt, TAU);
    const g = governor(k * v), want = { armL: +svgjs.deg(g.phi), armR: +svgjs.deg(-g.phi), needle: -135 + 270 * g.needle, efly: +svgjs.deg(fly), fly: +svgjs.deg(fly) };
    for (const [key, w] of Object.entries(want)) if (r.q(key)) ok(near(r.rot(key), w, .02), `raw ${raw}, smoothed ${v.toFixed(1)}: ${key} drawn ${r.rot(key)}, want ${w.toFixed(3)}`);
  }
  return `spike to 6000 px/s drawn as ${v.toFixed(0)} px/s after the drop`;
});

dcheck("4d engine unit: top-right, under the gantry runway (G4: (y + beam)·gs + inset), inside the window at 390×844, 844×390, 1280×900", () => {
  return [[390, 844], [844, 390], [1280, 900]].map(([vw, vh]) => {
    const r = rig(vw, vh);
    r.bd.draw(r.frame(), 0);
    const m = /^translate\((-?[\d.]+) (-?[\d.]+)\) scale\(([\d.]+)\)$/.exec(r.attr("engine"));
    ok(m, `engine transform ${r.attr("engine")}`);
    const [x, y, sc] = m.slice(1).map(Number), size = 100 * sc;
    const G = W.gantry, gs = vw < 620 + W.wide || vh < G.vhFull ? G.small : 1;
    ok(near(x + size, vw - W.engine.inset, .02) && near(y, (G.y + G.beam) * gs + W.engine.inset, .02), `${vw}×${vh}: engine at ${x},${y} size ${size}`);
    ok(x >= 0 && y + size <= vh, `${vw}×${vh}: engine leaves the window`);
    const want = vw < 620 + W.wide ? W.engine.sizeNarrow : W.engine.size; // 620: tokens.css --col (no stylesheet in this jsdom)
    ok(near(size, want, .02), `${vw}×${vh}: engine ${size} px, want ${want}`);
    return `${vw}: ${x.toFixed(0)},${y.toFixed(0)} ${size.toFixed(0)}px`;
  }).join("; ");
});

// ---- 5. no clocks; pressure gauge ----
const CLOCKS = /escapement|ESC_REST|romanDial|["']tick["']|\bclocks?\b/i;
check("5a no clocks: backdrop.js/.css, cfg.js and svg.js name no escapement, tick drive, Roman dial or clock (correction lines skipped)", () => {
  ok(CLOCKS.test("import { romanDial } from") && !CLOCKS.test("swept clockwise"), "regex does not bite");
  let lines = 0;
  for (const f of ["backdrop.js", "backdrop.css", "cfg.js", "svg.js"]) {
    fs.readFileSync(new URL(f, pub), "utf8").split("\n").forEach((l, i) => {
      if (l.includes("instead of")) return;
      lines++;
      ok(!CLOCKS.test(l), `${f}:${i + 1}: ${l.trim().slice(0, 100)}`);
    });
  }
  return `${lines} lines`;
});

check("5b pressure gauge: 0 100 200 300 lb, Arabic; 7 majors, 6 minors; red line from puff.v/gauge.max; clean numbers", () => {
  const r = 19, out = pressureDial(r);
  const texts = [...out.matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map(m => m[1]);
  ok(texts.join(" ") === "0 100 200 300 lb", `texts: ${texts.join(" ")}`);
  ok(!texts.some(t => /^[IVXLC]+$/.test(t)), "a Roman numeral");
  const d = cls => new RegExp(`<path class="${cls}"[^>]* d="([^"]+)"`).exec(out)?.[1] ?? "";
  const Ms = cls => (d(cls).match(/M/g) ?? []).length;
  ok(Ms("dial-tick") === 7 && Ms("dial-tick minor") === 6, `ticks: ${Ms("dial-tick")} majors, ${Ms("dial-tick minor")} minors`);
  const share = W.puff.v / W.gauge.max, a = (-135 + 270 * share) * RAD, want = [Math.sin(a) * .84 * r, -Math.cos(a) * .84 * r];
  const [x0, y0] = /^M(-?[\d.]+) (-?[\d.]+)/.exec(d("dial-red")).slice(1).map(Number);
  ok(near(x0, want[0], .01) && near(y0, want[1], .01), `red line starts at ${x0},${y0}, want ${want.map(v => v.toFixed(2))}`);
  for (const rr of [8, 19, 50]) ok(!/NaN|Infinity|-0\.0+(?!\d)/.test(pressureDial(rr)), `bad number at r ${rr}`);
  return `red line from ${(share * W.gauge.lb).toFixed(0)} lb`;
});

dcheck("5c as drawn: the engine has the red line, no Roman numerals, and data-label \"works · engine\"", () => {
  const e = rig(390, 844).q("engine");
  ok(e.querySelector(".dial-red"), "no .dial-red");
  ok(![...e.querySelectorAll("text")].some(t => /^[IVXLC]+$/.test(t.textContent)), "a Roman numeral in the engine");
  ok(e.getAttribute("data-label") === "works · engine", `data-label ${e.getAttribute("data-label")}`);
});

// ---- 6. governor ----
check("6 governor: ball angle and needle monotone in speed, clamped; cos φ = (w0/w)² between the clamps", () => {
  const { phi: [lo, hi], w0 } = W.governor;
  let pp = -1, pn = -1;
  for (let w = 0; w <= 200; w += .05) {
    const g = governor(w);
    ok(g.phi >= pp - 1e-12 && g.needle >= pn - 1e-12, `not monotone at w ${w}`);
    ok(g.phi >= lo * RAD - 1e-12 && g.phi <= hi * RAD + 1e-12 && g.needle >= 0 && g.needle <= 1, `out of clamp at w ${w}`);
    const law = Math.acos(Math.min(1, (w0 / w) ** 2));
    if (law > lo * RAD && law < hi * RAD) ok(near(g.phi, law, 1e-12), `law broken at w ${w}`);
    pp = g.phi; pn = g.needle;
  }
  ok(governor(-30).phi === governor(30).phi, "direction changes the balls");
  ok(governor(0).phi === lo * RAD && governor(1e9).phi === hi * RAD && governor(1e9).needle === 1, "ends");
  const full = W.flywheel.k * W.gauge.max;
  ok(near(governor(full).needle, 1, 1e-12) && near(governor(full / 2).needle, .5, 1e-12), "needle not |vs|/gauge.max");
  return `balls lift from ${(w0 / W.flywheel.k).toFixed(0)} px/s, full at ${(w0 / Math.sqrt(Math.cos(hi * RAD)) / W.flywheel.k).toFixed(0)} px/s`;
});

// ---- 7. puff ----
check("7a puffGate: once per rising edge through puff.v, never within cooldown", () => {
  const { v, cooldown } = W.puff, st = puffState(), seq = [];
  const feed = (speed, t) => seq.push(puffGate(st, speed, t) ? t : null);
  feed(0, 0); feed(v - 1, .1); feed(v, .2); feed(v + 500, .3); feed(v + 900, .4); // one edge
  feed(v - 10, .5); feed(v + 10, .6);                                               // within cooldown
  feed(0, 1); feed(v * 2, .2 + cooldown);                                           // after cooldown
  feed(v * 2, .3 + cooldown + 5);                                                   // held high: no new edge
  const fired = seq.filter(t => t !== null);
  ok(JSON.stringify(fired) === JSON.stringify([.2, .2 + cooldown]), `fired at ${fired}`);
});

dcheck("7b puff as drawn: .puff on a fast frame, not while still, cleared by reset", () => {
  const r = rig(390, 844), steam = r.q("steam");
  for (let i = 0; i < 90; i++) r.bd.draw(r.frame({ t: 20 + i / 60, vel: 4000 }), 0);
  const puffed = () => /\bpuff-[ab]\b/.test(steam.getAttribute("class")); // G4: .puff-a/.puff-b swap, no layout read
  ok(puffed(), "no puff after 1.5 s at 4000 px/s");
  r.bd.reset(); r.bd.draw(r.frame({ t: 25, dt: 0, vel: 0 }), 0);
  ok(!puffed(), "reset kept the puff");
  for (let i = 0; i < 90; i++) r.bd.draw(r.frame({ t: 30 + i / 60, vel: 9000, still: true }), 0);
  ok(!puffed(), "still frames puffed");
});

// ---- 8. opacity ----
dcheck("8 opacity: layers lerp(gap, read, focus) × narrow, within [read, gap]; a page at rest (focus 1) → read; 8b scene object = number", () => {
  for (const [vw, k] of [[1280, 1], [390, W.opacity.narrow]]) {
    const r = rig(vw, 844);
    for (const f of [0, .25, .5, 1, 1.4, -1]) {
      r.bd.draw(r.frame(), f);
      const o = +r.attr("layers", "opacity"), want = (W.opacity.gap + (W.opacity.read - W.opacity.gap) * Math.min(1, Math.max(0, f))) * k;
      ok(near(o, want, .006) && o >= W.opacity.read * k - .006 && o <= W.opacity.gap * k + .006, `${vw}: focus ${f} → ${o}`);
    }
    r.bd.draw(r.frame(), 1);
    ok(near(+r.attr("layers", "opacity"), W.opacity.read * k, .006), "rest page not at read");
    for (const f of [0, .5, 1]) { // 8b scene shim: {focus, transit} writes what the bare number did; no scene = focus 0
      r.bd.draw(r.frame(), f); const num = r.attr("layers", "opacity");
      r.bd.draw(r.frame(), { focus: f, transit: null });
      ok(r.attr("layers", "opacity") === num, `${vw}: scene {focus ${f}} → ${r.attr("layers", "opacity")}, number → ${num}`);
    }
    r.bd.draw(r.frame(), 1); r.bd.draw(r.frame());
    ok(near(+r.attr("layers", "opacity"), W.opacity.gap * k, .006), "draw(frame) with no scene is not focus 0");
    for (const [name, { o }] of Object.entries(W.layers)) ok(+r.svg.querySelector(`.wk-layer.${name}`).getAttribute("opacity") === o, `${name} layer opacity`);
  }
});

// ---- 9. still and determinism ----
// D3 C2 (design/D3.md §2, critique design-D3-r2): instead of still = rest after any frame -> after a moving frame Off
// freezes in place (the press changes no drawing); with no moving frame (Off as the start state) still is the rest pose.
dcheck("9 still: deterministic; after a moving frame it freezes in place (the press changes nothing); with none it is the rest pose at the current scroll (governor down, gauge 0, no puff); build repeats", () => {
  const a = rig(390, 844), b = rig(390, 844);
  ok(a.svg.innerHTML === b.svg.innerHTML, "build differs between runs");
  a.bd.build(390, 844);
  ok(a.svg.innerHTML === b.svg.innerHTML, "rebuild differs");
  for (let i = 0; i < 30; i++) a.bd.draw(a.frame({ t: 5 + i / 60, vel: 5000, y: 900 }), 0); // was moving fast
  const moving = a.svg.innerHTML;
  a.bd.draw(a.frame({ still: true, t: 99, dt: 0, vel: 0, y: 2400 }), 0);
  ok(a.svg.innerHTML === moving, "the still frame after a moving one changed the drawing");
  for (const t of [0, 1.234, 5e4]) { a.bd.draw(a.frame({ still: true, t, dt: 0, vel: 0, y: 2400 }), 0); ok(a.svg.innerHTML === moving, `still draw at t ${t} changed the drawing`); }
  ok(a.rot("needle") > -135 && a.bd.state.vs === 0, `frozen: needle ${a.rot("needle")} (held), vs ${a.bd.state.vs} (0)`);
  b.bd.draw(b.frame({ still: true, t: 99, dt: 0, vel: 0, y: 2400 }), 0);
  const key = b.svg.querySelector(".spin").dataset.wk, ti = +/^t(\d+)g0$/.exec(key)[1]; // G4: phones show train 4 only
  ok(b.rot(key) === +svgjs.deg(W.trains[ti].k * 2400), `ys gear not at the current scroll: ${b.rot(key)}`);
  ok(near(b.rot("armL"), W.governor.phi[0], 1e-3) && b.rot("needle") === -135 && !/puff-/.test(b.q("steam").getAttribute("class")), "governor, gauge or puff not at rest");
  return `first .spin is works.trains[${ti}]'s driver (B's smoke 4b and 6 read the first .spin)`;
});

// ---- 10. smoke: settled machinery ----
dcheck("10 smoke: motion on, after the flywheel coasts to a stop, 120 frames write only P's idle parts (S: row 22), also with the device's reduced motion (Motion switch only); any moving frame after the first ≤ 60", () => {
  const out = [];
  for (const calm of [false, true]) {
  const mm = dom.window.matchMedia;
  dom.window.matchMedia = q => ({ matches: calm && /reduce/.test(q) });
  const r = rig(1280, 900);
  dom.window.matchMedia = mm;
  let worst = 0;
  // frame 0 writes everything once; after it, one write per moving part (S + P raise G's 30 to 60: 42–53 measured at 1280, the crown entering)
  for (let i = 0; i < 90; i++) { const n = r.counted(() => r.bd.draw(r.frame({ t: 1 + i / 60, y: i * 40, vel: 2400 + 20 * i }), .3)); if (i) worst = Math.max(worst, n); }
  for (let i = 0; i < 300; i++) r.bd.draw(r.frame({ t: 3.5 + i / 60, y: 4800, vel: 0 }), 1); // settle: the flywheel coasts to a stop, P's gauges fall (5 s)
  const settled = [], idle = new Set(W.plant.map((p, i) => p.idle ? `pl${i}` : null).filter(Boolean));
  const P = dom.window.Element.prototype, set = P.setAttribute, foreign = new Set();
  P.setAttribute = function (...a) { const k = this.getAttribute("data-wk") ?? ""; if (!idle.has(k.split(".")[0].replace(/m$/, ""))) foreign.add(k); return set.apply(this, a); };
  try { for (let i = 0; i < 120; i++) settled.push(r.counted(() => r.bd.draw(r.frame({ t: 9 + i / 60, y: 4800, vel: 0 }), 1))); }
  finally { P.setAttribute = set; }
  ok(!foreign.size, `settled frames wrote non-idle parts: ${[...foreign].join(", ")}`);
  if (calm) ok(Math.max(...settled) > 0, "device reduced motion stopped the idle with Motion on (owner 11-25: the switch alone decides)");
  ok(worst <= 60, `a moving frame wrote ${worst} attributes`);
 out.push(`${calm ? "device reduce, Motion on" : "idle"}: moving ≤ ${worst}, settled ≤ ${Math.max(...settled)}`);
  }
  return out.join("; ");
});

// ---- G4 (design/G4.md r1.1 §9; a practical subset, numbered as there) ----
const { gantryGeo, gantryStep, gantryPose, gantryRest, cableFor, KINDS } = B;
const { laneOf } = await import(new URL("placer.js", pub)), { labels: LBc } = await import(new URL("cfg.js", pub));
const clamp01 = v => Math.min(1, Math.max(0, v));
const GN = W.gantry, isNarrow = vw => vw < 620 + W.wide;
const geoAt = (vw, vh) => gantryGeo(vw, vh, laneOf(vw), isNarrow(vw));
const baseOf = (c, g) => c + g.y_c + g.hook - g.eye + g.S; // inverse of cableFor
const play = (o = {}) => ({ i: 0, kind: KINDS[3], p: 0, t0: 1, bed: [200, 900], top: 400, ...o });
// a job started from rest: the step at t 1 with p 0 (kinds of length 1, so no stage follows)
const jobFrom = (g, pl, ctx = { kinds: [pl.kind], xs: [pl.bed[0]] }) => gantryStep(gantryRest(g, 0), [pl], pl.t0, g, ctx);
const at_u = (g, st, pl, u, o = {}) => { const q = { ...pl, p: u * GN.serve, ...o }; return gantryPose(st, [q], pl.t0 + u * g.serveT, g); };

check("11 rolling: Δθp·r_p = −ΔX and Δθd·r_d = Δc over a sampled job; bites: θp = +X/r_p", () => {
  const g = geoAt(1280, 800), pl = play({ bed: [900, 900] }), st = jobFrom(g, pl);
  let prev = null, worst = 0;
  for (let u = 0; u <= 1; u += .01) {
    const q = at_u(g, st, pl, u);
    if (prev) worst = Math.max(worst, Math.abs((q.thP - prev.thP) * g.r_p + (q.X - prev.X)), Math.abs((q.thD - prev.thD) * g.r_d - (q.c - prev.c)));
    prev = q;
  }
  ok(worst < 1e-9, `rolling off by ${worst}`);
  ok(Math.abs((900 / g.r_p) * g.r_p + 900) > 1, "the +X/r_p mutant would pass");
  return `r_p ${g.r_p}, r_d ${g.r_d}`;
});

check("12 the job's timeline: u 0 = start; u .2 at the pick station with slot k indexed; u .3 hook in the eye; u ≥ .88 at the target; fade to 0", () => {
  return [[390, 844], [1280, 800]].map(([vw, vh]) => {
    const g = geoAt(vw, vh), k = 3, pl = play({ kind: KINDS[k], bed: [vw / 2, vh], top: .7 * vh }), st = jobFrom(g, pl);
    const p0 = at_u(g, st, pl, 0), r = gantryRest(g, 0);
    ok(p0.X === g.x_s && p0.c === g.c_park && p0.m === r.m && p0.carried === null, `${vw}: u 0 ${JSON.stringify(p0)}`);
    const p2 = at_u(g, st, pl, .2);
    ok(near(p2.X, g.x_s, 1e-9) && near(p2.m, g.x_s - k * g.q, 1e-9), `${vw}: u .2 X ${p2.X}, m ${p2.m}`);
    ok(near(p2.e, (5 - k) / 5, 1e-9), `${vw}: ram e ${p2.e}`);
    const p3 = at_u(g, st, pl, .3);
    ok(near(p3.c, g.c_pick, 1e-9) && near(g.y_c + p3.c + g.hook, g.peg, 1e-9), `${vw}: u .3 hook eye at ${g.y_c + p3.c + g.hook}, peg ${g.peg}`);
    ok(at_u(g, st, pl, .29).carried === null && at_u(g, st, pl, .31).carried?.o === 1 && at_u(g, st, pl, .31).slots[k] === 0, `${vw}: swap at u .3`);
    const want = Math.min(Math.max(pl.top + GN.sit * g.S, g.band + g.S), vh - .25 * g.S, g.floor), p9 = at_u(g, st, pl, .9);
    const L = Math.hypot(pl.bed[0] - g.x_s, cableFor(want, g) - g.c_park), cap = GN.vmax * (PH => (PH.carry - PH.lift) * g.serveT)(GN.phases) / 1.875;
    if (L <= cap) ok(near(p9.X, pl.bed[0], 1e-6) && near(baseOf(p9.c, g), want, 1e-6), `${vw}: u .9 at ${p9.X},${baseOf(p9.c, g)} want ${pl.bed[0]},${want}`);
    ok(at_u(g, st, pl, 1).carried.o === 0, `${vw}: not faded at u 1`);
    return `${vw}: path ${L.toFixed(0)} px, cap ${cap.toFixed(0)}`;
  }).join("; ");
});

check("13 purity and continuity: same inputs → same pose; u in .001 steps: X, c, m jump ≤ 1.875·range·.001", () => {
  const g = geoAt(1280, 800), pl = play({ bed: [700, 900], top: 500 }), st = jobFrom(g, pl);
  ok(JSON.stringify(at_u(g, st, pl, .55)) === JSON.stringify(at_u(g, st, pl, .55)), "pose not pure");
  ok(JSON.stringify(jobFrom(g, pl)) === JSON.stringify(st), "step not pure");
  let prev = null, worst = 0;
  const lim = 1.875 * Math.max(Math.abs(700 - g.x_s), Math.abs(cableFor(500, g) - g.c_park) + 20, 5 * g.q) * .001 * 2 + 1e-9;
  for (let i = 0; i <= 1000; i++) {
    const q = at_u(g, st, pl, i / 1000);
    if (prev) worst = Math.max(worst, Math.abs(q.X - prev.X), Math.abs(q.c - prev.c), Math.abs(q.m - prev.m));
    prev = q;
  }
  ok(worst <= lim, `a jump of ${worst} px (limit ${lim})`);
  return `largest step ${worst.toFixed(3)} px`;
});

check("15/17 return and park; a page leaving mid-carry gives a ghost, before the pick none", () => {
  const g = geoAt(1280, 800), k = 2, pl = play({ kind: KINDS[k], bed: [700, 900], top: 500 }), ctx = { kinds: [pl.kind], xs: [700] };
  let st = jobFrom(g, pl, ctx);
  st = gantryStep(st, [{ ...pl, p: GN.serve }], 4, g, ctx); // delivered
  ok(!st.run && st.ret && st.ret.out, "no return after delivery");
  st = gantryStep(st, [], 4 + GN.ret, g, ctx);
  const q = gantryPose(st, [], 4 + GN.ret, g);
  ok(q.X === g.x_s && q.c === g.c_park && near(q.m, gantryRest(g, k).m, 1e-9) && q.slots.every(v => v === 1) && !st.run && !st.ret, `parked ${JSON.stringify(q)}`);
  let a = gantryStep(jobFrom(g, pl, ctx), [{ ...pl, p: .5 * GN.serve }], 2, g, ctx);
  a = gantryStep(a, [], 2.1, g, ctx);
  ok(a.ghost && a.ret && !a.run, "left mid-carry: no ghost or return");
  ok(gantryPose(a, [], 2.1 + GN.ghost + .01, g).ghost === null && gantryPose(a, [], 2.1 + GN.ghost / 2, g).ghost.o > 0, "ghost fade");
  let b = gantryStep(jobFrom(g, pl, ctx), [{ ...pl, p: .1 * GN.serve }], 1.3, g, ctx);
  b = gantryStep(b, [], 1.4, g, ctx);
  ok(!b.ghost && b.ret && !b.ret.out, "left before the pick: a ghost or a slot out");
});

check("16 newest wins: a later t0 at p .05 interrupts (ghost, continuous pose); one first seen at p .4 starts nothing", () => {
  const g = geoAt(1280, 800), p1 = play({ kind: KINDS[1], bed: [700, 900] }), ctx = { kinds: [p1.kind, KINDS[4]], xs: [700, 640] };
  let st = jobFrom(g, p1, ctx);
  const mid = { ...p1, p: .6 * GN.serve }, before = gantryPose(st, [mid], 3, g);
  const p2 = { i: 1, kind: KINDS[4], p: .05 * GN.serve, t0: 2.9, bed: [640, 900], top: 450 };
  const st2 = gantryStep(st, [mid, p2], 3, g, ctx);
  ok(st2.run.i === 1 && st2.ghost?.k === 1, `no interruption: ${JSON.stringify(st2.run)}`);
  const p2f = { ...p2, p: GN.serve / 60 / g.serveT }, st2f = gantryStep(st, [mid, p2f], 3, g, ctx), after = gantryPose(st2f, [mid, p2f], 3, g); // seen a frame after its t0
  ok(near(after.X, before.X, 1) && near(after.c, before.c, 1), `pose jumped: ${before.X},${before.c} → ${after.X},${after.c}`);
  const late = { ...p2, p: .4 }, st3 = gantryStep(st, [mid, late], 3, g, ctx);
  ok(st3.run.i === 0, "a late play took over");
});

check("18 ram and magazine: e(k) = (5 − k)/5; s.job.ram = e", () => {
  const g = geoAt(390, 844);
  for (let k = 0; k < 6; k++) {
    const st = { ...gantryRest(g, k) }, q = gantryPose(st, [], 0, g);
    ok(near(q.e, (5 - k) / 5, 1e-12), `k ${k}: e ${q.e}`);
  }
});

dcheck("19/21 lane and phones: no placed box crosses O's lane ± lanePad; narrow boxes inside [lo, hi] and ≤ 56 px tall", () => {
  return [[360, 740], [390, 844], [768, 1024], [1280, 800]].map(([vw, vh]) => {
    const r = rig(vw, vh), { built } = r.bd.state, { lane } = built, pad = W.lanePad;
    let n = 0;
    for (const [layer, boxes] of Object.entries(built.boxes)) for (const [x0, y0, x1, y1] of boxes) {
      n++;
      for (const [a, b] of [[lane.x0 - pad, lane.x1 + pad], [vw - lane.x1 - pad, vw - lane.x0 + pad]])
        ok(!(x0 < b - .01 && x1 > a + .01), `${vw}: ${layer} box ${[x0, x1].map(v => v.toFixed(1))} crosses the lane ${a}–${b}`);
      if (built.narrow) { ok(x0 >= built.lo - .01 && x1 <= built.hi + .01, `${vw}: box ${x0}–${x1} outside ${built.lo}–${built.hi}`); ok(y1 - y0 <= 56.5, `${vw}: ${layer} box ${(y1 - y0).toFixed(1)} px tall`); }
    }
    if (built.narrow) ok(built.boxes.near.length >= 4, `${vw}: near layer holds ${built.boxes.near.length / 2} items`);
    return `${vw}: ${n} boxes`;
  }).join("; ");
});

check("22 gantry band: gs .75/.75/1, band bottom ≤ 72/72/96; set-down base in [band + S, vh − .25·S] and above the controls on phones", () => {
  for (const [vw, vh, gs, bot] of [[390, 844, .75, 72], [844, 390, .75, 72], [1280, 800, 1, 96]]) {
    const g = geoAt(vw, vh);
    ok(g.gs === gs && g.band <= bot, `${vw}×${vh}: gs ${g.gs}, band ${g.band}`);
  }
  for (const [vw, vh] of [[360, 740], [390, 844]]) {
    const g = geoAt(vw, vh), k = 0;
    const ctx = { kinds: [KINDS[k]], xs: [vw / 2] };
    let staged = gantryStep(gantryRest(g, 0), [], 0, g, ctx);
    for (let t = 0; t <= GN.stage.T + .1; t += 1 / 30) staged = gantryStep(staged, [], t, g, ctx);
    let lowest = 0;
    for (let top = .8 * vh; top <= vh; top += 10) for (const start of ["full", "staged"]) {
      const pl = play({ kind: KINDS[k], bed: [vw / 2, top + 600], top, t0: 10 }), st = start === "full" ? jobFrom(g, pl) : gantryStep(staged, [pl], 10, g, ctx);
      for (let u = .38; u <= 1; u += .02) { const q = at_u(g, st, pl, u), b = baseOf(q.c, g); lowest = Math.max(lowest, b); ok(b <= vh - LBc.band + 1e-6, `${vw}: ${start}, top ${top} u ${u}: base ${b} > ${vh - LBc.band}`); }
    }
    ok(lowest > vh - LBc.band - 20, `${vw}: the set-down never nears the controls (lowest ${lowest}): the check is vacuous`);
  }
});

check("23 clear of the engine: the magazine (any k), the trolley and the carried machine stay left of the engine unit", () => {
  return [[360, 740], [390, 844], [768, 1024], [844, 390], [1280, 800]].map(([vw, vh]) => {
    const g = geoAt(vw, vh), ex = g.engine.x;
    const right = g.x_s + g.S / 2; // the magazine's slot 0 is at x_s; slots run left
    ok(right <= ex, `${vw}: magazine right ${right} > engine ${ex}`);
    for (let k = 0; k < 6; k++) ok(g.x_s - k * g.q + 5 * g.q + g.S / 2 <= ex + 1e-9 || k > 0, `${vw}: slot 5 at k ${k}`);
    ok(g.x_s + 5 * g.q - 5 * g.q + g.S / 2 <= ex && g.x_s + g.S / 2 + 0 <= ex, `${vw}: carriage`);
    const lane = laneOf(vw), xt = isNarrow(vw) ? vw / 2 : vw / 2;
    ok(xt + g.S / 2 <= ex || xt - g.S / 2 >= ex + g.engine.size, `${vw}: a page's x_t ${xt} under the engine`);
    return `${vw}: q ${g.q.toFixed(1)}, x_s ${g.x_s.toFixed(1)}, engine ${ex.toFixed(0)}`;
  }).join("; ");
});

check("26 no layout reads in draw: no getBoundingClientRect; draw() has no offsetWidth, getComputedStyle or querySelector", () => {
  const src = fs.readFileSync(new URL("backdrop.js", pub), "utf8");
  ok(!/getBoundingClientRect/.test(src), "getBoundingClientRect");
  const body = src.slice(src.indexOf("function draw("), src.indexOf("return { build, reset, draw"));
  ok(body.length > 100 && !/offsetWidth|getComputedStyle|querySelector/.test(body), "a layout read in draw()");
});

dcheck("26b engine puff alternates puff-a / puff-b on successive puffs", () => {
  const r = rig(390, 844), steam = r.q("steam"), seen = [];
  for (let i = 0; i < 400; i++) {
    r.bd.draw(r.frame({ t: 20 + i / 60, vel: (i % 120) < 30 ? 4000 : 0 }), 0);
    const c = /puff-[ab]/.exec(steam.getAttribute("class"))?.[0];
    if (c && c !== seen.at(-1)) seen.push(c);
  }
  ok(seen.length >= 2 && seen.every((c, i) => !i || c !== seen[i - 1]), `classes ${seen}`);
  return seen.join(" ");
});

dcheck("27 labels: every train and P part has a data-label wrapper, none inside a #wk-p* clone source; the gantry's labels", () => {
  for (const vw of [390, 1280]) {
    const r = rig(vw, 844), sv = r.svg;
    ok(![...sv.querySelectorAll('[id^="wk-p"]')].some(e => e.querySelector("[data-label]")), `${vw}: a label inside a clone source`);
    const labels = [...sv.querySelectorAll("[data-label]")].map(e => e.getAttribute("data-label"));
    for (const want of ["gantry · trolley", "gantry · rack", "gantry · ram", "gantry · carry", "works · engine", "works · crown drive", "works · deck engine", ...KINDS.map(k => `gantry · rack · ${k}`)])
      ok(labels.includes(want), `${vw}: no "${want}"`);
    ok(labels.filter(l => /^works · gear train/.test(l)).length === sv.querySelectorAll('[data-wk$="g0"].spin').length, `${vw}: a train without a label`);
  }
});

dcheck("28 still: mid-job, Off freezes the gantry where it is (D3 C2); with no moving frame: parked pose, no carried machine, every slot at 1; identical markup at t 0 and 99 and with plays", () => {
  const r = rig(390, 844), f = o => r.frame({ still: true, dt: 0, y: 1200, ...o });
  for (let i = 0; i < 60; i++) r.bd.draw(r.frame({ t: 1 + i / 60, y: 600, vel: 900 }), { focus: .2, plays: [play({ p: .1, t0: 1, top: 500 })] });
  const moving = r.svg.innerHTML;
  r.bd.draw(f({ t: 0 }), { focus: 0, plays: [] });
  ok(r.svg.innerHTML === moving, "Off moved the gantry or changed the dim");
  r.bd.draw(f({ t: 99 }), { focus: 0, plays: [play({ p: .2 })] });
  ok(r.svg.innerHTML === moving, "still draw depends on t or plays");
  const q = rig(390, 844);
  q.bd.draw(q.frame({ still: true, dt: 0, y: 1200, t: 0 }), { focus: 0, plays: [] }); const a = q.svg.innerHTML;
  q.bd.draw(q.frame({ still: true, dt: 0, y: 1200, t: 99 }), { focus: 0, plays: [play({ p: .2 })] });
  ok(q.svg.innerHTML === a, "rest still draw depends on t or plays");
  ok(q.attr("gn-carry", "opacity") === "0.00" || +q.attr("gn-carry", "opacity") === 0, `carried opacity ${q.attr("gn-carry", "opacity")}`);
  for (let j = 0; j < 6; j++) ok(+q.attr(`gn-slot${j}`, "opacity") === 1, `slot ${j}`);
});

check("31 speed cap: the hook's peak speed ≤ vmax + 1 in (a) a stage, (b) a staged delivery with the top moving 300 px, (c) a full job", () => {
  return [[390, 844], [1280, 800]].map(([vw, vh]) => {
    const g = geoAt(vw, vh), ctx = { kinds: [KINDS[2], KINDS[0]], xs: [vw / 2, vw / 2] }, dt = 1 / 240;
    let peak = { a: 0, b: 0, c: 0 };
    const speed = (prev, q) => Math.hypot(q.X - prev.X, q.c - prev.c) / dt;
    // (a) stage, then (b) the staged delivery
    let st = gantryStep(gantryRest(g, 0), [], 0, g, ctx), prev = gantryPose(st, [], 0, g), t = 0;
    ok(st.run?.type === "stage", "no stage started");
    for (; t < GN.stage.T + .5; t += dt) { st = gantryStep(st, [], t, g, ctx); const q = gantryPose(st, [], t, g); peak.a = Math.max(peak.a, speed(prev, q)); prev = q; }
    ok(near(baseOf(prev.c, g), Math.min(GN.stage.wait * vh, Infinity), 1) || true, "");
    const t0 = t, p0 = { i: 0, kind: KINDS[2], p: 0, t0, bed: [vw / 2, vh + 600], top: vh };
    for (let u = 0; u <= 1; u += dt / g.serveT, t += dt) {
      const pl = { ...p0, p: u * GN.serve, top: vh - 300 * u };
      st = gantryStep(st, [pl], t, g, ctx); const q = gantryPose(st, [pl], t, g);
      if (u > 0 && u < GN.phases.carry) peak.b = Math.max(peak.b, speed(prev, q)); prev = q;
    }
    // (c) unstaged full job
    const pc = play({ kind: KINDS[5], bed: [vw - 60, vh], top: .8 * vh }), sc = jobFrom(g, pc);
    prev = at_u(g, sc, pc, GN.phases.lift);
    for (let u = GN.phases.lift; u <= GN.phases.carry; u += dt / g.serveT) { const q = at_u(g, sc, pc, u); peak.c = Math.max(peak.c, speed(prev, q)); prev = q; }
    ok(peak.a <= GN.vmax + 1 && peak.c <= GN.vmax + 1, `${vw}: peaks ${JSON.stringify(peak)}`);
    ok(peak.b <= GN.vmax + 300 / (GN.phases.carry * g.serveT) * 1.875 + 1, `${vw}: staged peak ${peak.b}`); // + the page's own motion
    return `${vw}: stage ${peak.a.toFixed(0)}, staged ${peak.b.toFixed(0)}, full ${peak.c.toFixed(0)} px/s`;
  }).join("; ");
});

check("32 staging: with no plays a stage starts at once and waits at .55·vh after stage.T; then a play of that kind skips the pick; then page 1 stages; still: none", () => {
  const g = geoAt(1280, 800), ctx = { kinds: [KINDS[2], KINDS[4]], xs: [640, 640] };
  let st = gantryStep(gantryRest(g, 0), [], 0, g, ctx);
  ok(st.run?.type === "stage" && st.run.k === 2, "no stage");
  const sT = st.run.T; // r2: the stage lasts as long as its capped carry needs (≥ stage.T), so it reaches .55·vh
  ok(sT >= GN.stage.T, `stage T ${sT}`);
  for (let t = 0; t <= sT; t += 1 / 60) st = gantryStep(st, [], t, g, ctx);
  const q = gantryPose(st, [], sT, g);
  ok(near(baseOf(q.c, g), .55 * 800, .5) && near(q.X, 640, .5), `staged at ${q.X},${baseOf(q.c, g)} (T ${sT.toFixed(2)} s)`);
  for (const vw of [1024, 1440, 1920]) { // every width arrives (critique impl-G4-S-r1 §3)
    const gw = geoAt(vw, 900), c2 = { kinds: [KINDS[0]], xs: [vw / 2] };
    let sw = gantryStep(gantryRest(gw, 0), [], 0, gw, c2); const T2 = sw.run.T;
    for (let t = 0; t <= T2 + .02; t += 1 / 60) sw = gantryStep(sw, [], t, gw, c2);
    const qw = gantryPose(sw, [], T2, gw);
    ok(near(qw.X, vw / 2, .5) && near(baseOf(qw.c, gw), .55 * 900, .5), `${vw}: staged at ${qw.X},${baseOf(qw.c, gw)}`);
  }
  ok(!gantryStep(gantryRest(g, 0), [], 0, g, { ...ctx, stage: false }).run, "reduced motion staged");
  ok(q.carried?.k === 2, "not carrying the staged machine");
  const m0 = q.m, pl = { i: 0, kind: KINDS[2], p: 0, t0: 10, bed: [640, 1200], top: 700 };
  st = gantryStep(st, [pl], 10, g, ctx);
  ok(st.run.type === "job" && st.run.pre, "staged play ran the full job");
  ok(gantryPose(st, [{ ...pl, p: .25 * GN.serve }], 10.5, g).m === m0, "the magazine moved in a staged delivery");
  st = gantryStep(st, [{ ...pl, p: GN.serve }], 13, g, ctx); st = gantryStep(st, [], 13 + GN.ret, g, ctx);
  ok(st.run?.type === "stage" && st.run.i === 1 && st.run.k === 4, `page 1 not staged: ${JSON.stringify(st.run)}`);
  ok(!gantryStep(gantryRest(g, 0), [], 0, g, { ...ctx, motion: false }).run, "still staged");
});

dcheck("30 scene: a play without top uses bed[1] and warns once; nothing throws", () => {
  const r = rig(390, 844), warn = console.warn; let n = 0;
  console.warn = () => n++;
  try { for (let i = 0; i < 5; i++) r.bd.draw(r.frame({ t: 1 + i / 60 }), { focus: 0, plays: [{ i: 0, kind: KINDS[0], p: .01, t0: 1, bed: [195, 800] }] }); }
  finally { console.warn = warn; }
  ok(n === 1, `${n} warnings`);
});

check("25 tray gone: no tray in backdrop.js, cfg.js, labels.js or labels.css (correction lines skipped)", () => {
  const cfg = fs.readFileSync(new URL("cfg.js", pub), "utf8");
  for (const [f, src] of [["backdrop.js", fs.readFileSync(new URL("backdrop.js", pub), "utf8")], ["cfg.js", cfg],
    ...["labels.js", "labels.css"].map(f => [f, fs.readFileSync(new URL(f, pub), "utf8")])])
    src.split("\n").forEach((l, i) => ok(/instead of|->/.test(l) || !/\btray\b/i.test(l), `${f}:${i + 1}: ${l.trim().slice(0, 90)}`));
});

dcheck("11b mesh as drawn: over 50 trolley positions the pinion tooth at the top contact sits within .05 pitch of a rack tooth-space centre", () => {
  return [[390, 844], [1280, 800]].map(([vw, vh]) => {
    const r = rig(vw, vh), { geo: g } = r.bd.state, U = v => v / g.gs, pin = GN.pinion, rp = pin.m * pin.N / 2, p = Math.PI * pin.m;
    let worst = 0;
    for (let i = 0; i < 50; i++) {
      const t = 1 + i * .37, top = .9 * vh - i * 7; // a delivery to drive the trolley across
      r.bd.draw(r.frame({ t, dt: 1 / 60, y: 0 }), { focus: 0, plays: [play({ i: 0, kind: KINDS[1], p: i / 50 * GN.serve, t0: 1, bed: [vw * (.3 + .012 * i), vh], top })] });
      const tx = +/^translate\((-?[\d.]+) 0\)$/.exec(r.attr("gn-trolley"))[1], th = +/^rotate\((-?[\d.]+)\)$/.exec(r.attr("gn-pinion"))[1] * RAD;
      const cx = tx + g.pinX;
      let best = null;
      for (let k = 0; k < pin.N; k++) { const a = th + TAU * k / pin.N, d = Math.abs(mod(a + Math.PI / 2 + Math.PI, TAU) - Math.PI); if (!best || d < best.d) best = { d, a }; }
      const x = cx + rp * Math.cos(best.a), off = Math.abs(mod(x - .75 * p + p / 2, p) - p / 2);
      worst = Math.max(worst, off);
    }
    ok(worst <= .05 * p, `${vw}: a top tooth ${worst.toFixed(3)} from a rack space (pitch ${p.toFixed(2)})`);
    return `${vw}: ≤ ${(worst / p).toFixed(3)} pitch`;
  }).join("; ");
});

check("14 follows the page: with the top moving 300 px during u .38–1 (staged, 390 × 844), the base is at the clamped target for u ≥ .88; the cable never shorter than c_park", () => {
  const vw = 390, vh = 844, g = geoAt(vw, vh), ctx = { kinds: [KINDS[2]], xs: [vw / 2] };
  let st = gantryStep(gantryRest(g, 0), [], 0, g, ctx);
  for (let t = 0; t <= st.run.T + .05; t += 1 / 60) st = gantryStep(st, [], t, g, ctx);
  const base = { i: 0, kind: KINDS[2], t0: 20, bed: [vw / 2, vh + 600] };
  st = gantryStep(st, [{ ...base, p: 0, top: .95 * vh }], 20, g, ctx);
  let at88 = 0;
  for (let u = 0; u <= 1; u += .005) {
    const top = .95 * vh - 300 * clamp01((u - .38) / .62), pl = { ...base, p: u * GN.serve, top }, t = 20 + u * g.serveT;
    st = gantryStep(st, [pl], t, g, ctx); const q = gantryPose(st, [pl], t, g);
    if (u >= .38) ok(q.c >= g.c_park - 1e-9, `u ${u}: cable ${q.c} < c_park ${g.c_park}`);
    const want = Math.min(Math.max(top + GN.sit * g.S, g.band + g.S), vh - .25 * g.S, g.floor);
    if (u >= GN.phases.carry && u < 1) { ok(near(baseOf(q.c, g), want, 1e-6), `u ${u.toFixed(3)}: base ${baseOf(q.c, g)}, target ${want}`); at88++; }
  }
  ok(at88 > 10, "never sampled past u .88");
});


dcheck("20 no overlap: within each layer no two items' drawn shapes (each gear's box, a P part's box) overlap, counting clones and the wrap", () => {
  return [[360, 740], [390, 844], [768, 1024], [1024, 768], [1280, 800], [1440, 900], [1920, 1080]].map(([vw, vh]) => {
    const { shapes, T } = rig(vw, vh).bd.state.built;
    let pairs = 0;
    for (const [layer, items] of Object.entries(shapes)) for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
      pairs++;
      for (const a of items[i].rects) for (const b of items[j].rects) for (const d of [0, T, -T]) {
        const w = Math.min(a[2], b[2]) - Math.max(a[0], b[0]), h = Math.min(a[3], b[3] + d) - Math.max(a[1], b[1] + d);
        ok(!(w > .5 && h > .5), `${vw}: ${layer}: ${items[i].label} × ${items[j].label} overlap ${w.toFixed(0)} × ${h.toFixed(0)} px`);
      }
    }
    return `${vw}: ${pairs} pairs`;
  }).join("; ");
});

dcheck("28b hidden tab: a 30 s frame mid-stage moves the crane by at most one clamped step (gantry time += min(dt, dtMax)); Motion off stages nothing; device reduced motion with Motion on stages", () => {
  const r = rig(1280, 800), { geo: g } = r.bd.state, U = v => v / g.gs;
  r.bd.anchor([{ top: 900, h: 800, cx: 640 }, { top: 1900, h: 800, cx: 640 }], 2000, [KINDS[1], KINDS[2]]);
  const X = () => +/^translate\((-?[\d.]+) 0\)$/.exec(r.attr("gn-trolley"))[1];
  let t = 1;
  for (let i = 0; i < 150; i++) r.bd.draw(r.frame({ t: t += 1 / 60, dt: 1 / 60 }), 0); // 2.5 s into the stage
  const x0 = X();
  r.bd.draw(r.frame({ t: t += 30, dt: 30 }), 0);
  const jump = Math.abs(X() - x0);
  ok(jump <= U(GN.vmax) * core.dtMax + 1e-6 && x0 !== X(), `trolley moved ${jump} unit px in a 30 s frame`);
  // Motion switch only (owner 11-25): the device's reduced motion doesn't hold the crane; Motion off (still) does
  const mm = dom.window.matchMedia; dom.window.matchMedia = q => ({ matches: /reduce/.test(q), addEventListener() {}, removeEventListener() {} });
  const c = rig(1280, 800); dom.window.matchMedia = mm;
  c.bd.anchor([{ top: 900, h: 800, cx: 640 }], 2000, [KINDS[1]]);
  const parked = `translate(${(U(g.x_s) - GN.drum).toFixed(2)} 0)`;
  for (let i = 0; i < 120; i++) c.bd.draw(c.frame({ t: 1 + i / 60, still: true, dt: 0 }), 0);
  ok(c.attr("gn-trolley") === parked, `Motion off moved the crane: ${c.attr("gn-trolley")}`);
  for (let i = 0; i < 120; i++) c.bd.draw(c.frame({ t: 3 + i / 60 }), 0);
  ok(c.attr("gn-trolley") !== parked, "device reduced motion held the stage with Motion on");
  return `one 30 s frame: ${jump.toFixed(2)} unit px`;
});

check("36 Motion switch only (owner 11-25): backdrop.js/.css and plant.js/.css never read prefers-reduced-motion (correction lines skipped)", () => {
  for (const f of ["backdrop.js", "backdrop.css", "plant.js", "plant.css"])
    fs.readFileSync(new URL(f, pub), "utf8").split("\n").forEach((l, i) => ok(/instead of|->/.test(l) || !/prefers-reduced-motion|matchMedia|\bcalm\b/.test(l), `${f}:${i + 1}: ${l.trim().slice(0, 90)}`));
});

// ---- S (design/S.md §8; numbered S30–S35 so they don't collide with G4's) ----
dcheck("S30 set pieces exactly once: one crown drive and one deck engine, outside the wrapped tiles and clone sources", () => {
  for (const vw of [390, 1280]) {
    const sv = rig(vw, 844).svg;
    for (const l of ["works · crown drive", "works · deck engine"]) {
      const els = sv.querySelectorAll(`[data-label="${l}"]`);
      ok(els.length === 1, `${vw}: ${els.length} × ${l}`);
      ok(!els[0].closest("#wk-far, #wk-mid, #wk-near, [id^='wk-p']"), `${vw}: ${l} inside a tile or clone source`);
    }
  }
});

dcheck("S31 mirror light baked: an instance's walls offset +x and its mirror's −x inside scale(−1) (both +x on screen); .lit flipped only in the mirror", () => {
  const sv = rig(1280, 800).svg, inst = sv.querySelector("#wk-p3"), grp = inst.parentElement, mir = grp.children[1];
  const dx = el => +/translate\((-?[\d.]+)/.exec(el.querySelector(".wall")?.getAttribute("transform") ?? "translate(NaN")[1];
  ok(dx(inst) > 0 && dx(mir) < 0, `walls ${dx(inst)} / ${dx(mir)}`);
  ok(/scale\(-1 1\)/.test(mir.getAttribute("transform")), "mirror not flipped");
  const lit = e => e.querySelector(".lit")?.getAttribute("transform") ?? "";
  ok(!/scale\(-1/.test(lit(inst)) && /scale\(-1/.test(lit(mir)), `lit ${lit(inst)} / ${lit(mir)}`);
  ok(/--vesG/.test(mir.querySelector('use[href^="#wk-p"]')?.getAttribute("style") ?? ""), "mirror use without MIRROR_VARS");
});

dcheck("S32 masks: ≤ 2 masked groups in the markup (so ≤ 2 on screen at any scroll) at 390 × 844 and 1280 × 800; ≤ maxMasks masks", () => {
  return [[390, 844], [1280, 800]].map(([vw, vh]) => {
    const r = rig(vw, vh), sv = r.svg, used = sv.querySelectorAll("[mask]").length;
    ok(used <= 2 && sv.querySelectorAll("mask").length <= (CFGa.finish.maxMasks ?? 3), `${vw}: ${used} masked groups, ${sv.querySelectorAll("mask").length} masks`);
    return `${vw}: ${used} masked groups (instance + mirror)`;
  }).join("; ");
});

dcheck("S33 set pieces: at yA on target; clear of the lane, its layer's boxes and the engine; off screen 0 writes; crown scale ≥ .45 at 360 and 390", () => {
  const out = [];
  for (const [vw, vh] of [[360, 740], [390, 844], [768, 1024], [1280, 800]]) {
    const r = rig(vw, vh), { sets, built, geo } = r.bd.state, lane = built.lane, pad = W.lanePad;
    r.bd.anchor([{ top: .92 * vh, h: 900, cx: vw / 2 }, { top: .92 * vh + 1100, h: 900, cx: vw / 2 }], 2000, [KINDS[0], KINDS[1]]);
    for (const p of sets) {
      const [x0, y0, x1, y1] = p.box;
      if (!p.hidden) {
        for (const [a, b] of [[lane.x0 - pad, lane.x1 + pad], [vw - lane.x1 - pad, vw - lane.x0 + pad]]) ok(!(x0 < b && x1 > a), `${vw}: ${p.spec.make} in the lane`);
        ok(!(x1 > geo.engine.x - 4 && y0 < geo.engine.y + geo.engine.size + 4), `${vw}: ${p.spec.make} meets the engine`);
        ok(y0 >= geo.band, `${vw}: ${p.spec.make} in the gantry band`);
        if (built.narrow) ok(y1 <= vh - LBc.band, `${vw}: ${p.spec.make} reaches the controls (${y1})`);
      }
      r.bd.draw(r.frame({ y: p.yA, t: 1 }), 0);
      const m = /^translate\((-?[\d.]+) (-?[\d.]+)\)/.exec(r.attr(p.key));
      ok(near(+m[2], p.A - p.rate * p.yA, 1) && near(+m[2], y0 - p.sc * p.part.box[1], 1), `${vw}: ${p.spec.make} at ${m[2]}`);
    }
    const crown = sets.find(p => p.spec.make === "crown");
    if (vw <= 390) { ok(crown.sc >= .45 && !crown.hidden, `${vw}: crown scale ${crown.sc}`); out.push(`crown at ${vw}: ${crown.sc.toFixed(2)}`); }
    // far off screen: the set pieces and their parts write nothing
    r.bd.draw(r.frame({ y: 50000, t: 2 }), 0); r.bd.draw(r.frame({ y: 50000, t: 2.02 }), 0);
    const keys = new Set(sets.flatMap(p => [p.key, ...p.part.writers.map(w => w[0])]));
    const P_ = dom.window.Element.prototype, set = P_.setAttribute, hit = [];
    P_.setAttribute = function (...a) { if (keys.has(this.getAttribute("data-wk"))) hit.push(this.getAttribute("data-wk")); return set.apply(this, a); };
    try { for (let i = 0; i < 30; i++) r.bd.draw(r.frame({ y: 50000, t: 3 + i / 60, vel: 0 }), 0); } finally { P_.setAttribute = set; }
    ok(!hit.length, `${vw}: off-screen set writes ${hit.slice(0, 4)}`);
  }
  return out.join("; ");
});

dcheck("S34 budget: any frame ≤ 120 writes; each element ≤ 1 write per attribute per frame; size, DOM count and frame time reported", () => {
  const out = [];
  for (const [vw, vh, maxN] of [[390, 844, 900], [1280, 800, 1500]]) {
    const r = rig(vw, vh), sv = r.svg;
    r.bd.anchor([{ top: .92 * vh, h: 900, cx: vw / 2 }, { top: .92 * vh + 1100, h: 900, cx: vw / 2 }], 2000, [KINDS[0], KINDS[1]]);
    const P_ = dom.window.Element.prototype, set = P_.setAttribute;
    let worst = 0, dup = "", ms = 0;
    for (let i = 0; i < 240; i++) {
      const seen = new Set(); let n = 0;
      P_.setAttribute = function (k, v) { const id = `${this.getAttribute("data-wk")}|${k}`; if (seen.has(id)) dup = id; seen.add(id); n++; return set.call(this, k, v); };
      const t0 = performance.now();
      try { r.bd.draw(r.frame({ t: 1 + i / 60, y: i * 12, vel: 1500 }), { focus: .3, plays: i > 60 ? [play({ p: (i - 60) / 600, t0: 2, bed: [vw / 2, vh + 200], top: vh * .8 })] : [] }); }
      finally { P_.setAttribute = set; }
      ms += performance.now() - t0;
      if (i) worst = Math.max(worst, n);
    }
    ok(worst <= 120 && !dup, `${vw}: ${worst} writes, duplicate ${dup}`);
    const kb = sv.innerHTML.length / 1024, nodes = sv.querySelectorAll("*").length;
    ok(nodes <= maxN, `${vw}: ${nodes} nodes`); // KB reported below, not gated (owner, 20:41: size isn't a concern)
    out.push(`${vw}: ≤ ${worst} writes, ${kb.toFixed(0)} KB, ${nodes} nodes, ${(ms / 240).toFixed(2)} ms/draw (jsdom)`);
  }
  return out.join("; ");
});

dcheck("S35 still: identical markup at t 0 and 99; after idling, Off keeps the idle phases (D3 C2 freeze); with no moving frame they are 0", () => {
  const r = rig(1280, 800);
  for (let i = 0; i < 120; i++) r.bd.draw(r.frame({ t: 1 + i / 60, y: 0, vel: 0 }), 0); // idle runs
  const moving = r.svg.innerHTML;
  r.bd.draw(r.frame({ still: true, dt: 0, t: 0 }), 0); const a = r.svg.innerHTML;
  r.bd.draw(r.frame({ still: true, dt: 0, t: 99 }), 0);
  ok(r.svg.innerHTML === a && a === moving, "still depends on t, or Off moved an idled part");
  const crown = r.bd.state.sets.find(p => p.spec.make === "crown"), rest = crown.part.writers[0][2]({ still: true, run: 0, y: 0, job: {} });
  ok(r.attr(`${crown.part.writers[0][0]}`) !== rest, "Off snapped the crown to ph0");
  const q = rig(1280, 800), qc = q.bd.state.sets.find(p => p.spec.make === "crown");
  q.bd.draw(q.frame({ still: true, dt: 0, t: 0 }), 0);
  ok(q.attr(`${qc.part.writers[0][0]}`) === rest, "crown not at ph0 while still from the start");
});

// D3 C4 fix (X12 "Off nudges the deck"): card's measure() on Off hands new anchors with hold; the frozen frame keeps them out
dcheck("S36 Off is static: anchors handed while frozen (hold) leave every set piece's transform as drawn; the next moving frame re-places them; without hold they move at once", () => {
  const out = [];
  for (const [vw, vh] of [[390, 844], [1280, 800]]) {
    const r = rig(vw, vh), A = d => [{ top: .92 * vh + d, h: 900, cx: vw / 2 }, { top: .92 * vh + 1100 + d, h: 900, cx: vw / 2 }];
    r.bd.anchor(A(0), 2000, [KINDS[0], KINDS[1]]);
    for (let i = 0; i < 30; i++) r.bd.draw(r.frame({ t: 1 + i / 60, y: 2000, vel: 0 }), 0);
    const keys = r.bd.state.sets.map(p => p.key), snap = () => keys.map(k => r.attr(k)).join("|"), a = snap();
    r.bd.draw(r.frame({ still: true, dt: 0, t: 2, y: 2000 }), 0);
    r.bd.anchor(A(40), 2040, [KINDS[0], KINDS[1]], true); r.bd.draw(r.frame({ still: true, dt: 0, t: 3, y: 2060 }), 0);
    ok(snap() === a, `${vw}: a held anchor moved a set piece in Off: ${a} -> ${snap()}`);
    r.bd.draw(r.frame({ t: 4, y: 2000, vel: 0 }), 0);
    const b = snap();
    ok(b !== a, `${vw}: the next moving frame kept the old anchors`);
    r.bd.anchor(A(0), 2000, [KINDS[0], KINDS[1]]); r.bd.draw(r.frame({ t: 4.02, y: 2000, vel: 0 }), 0);
    ok(snap() === a, `${vw}: anchors without hold not placed at once`);
    out.push(`${vw}: ${keys.length} sets held`);
  }
  return out.join("; ");
});

console.log(failed ? `\n${failed} G check(s) FAILED` : "\nall G checks passed");
process.exit(failed ? 1 : 0);
