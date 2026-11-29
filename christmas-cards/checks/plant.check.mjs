// Component P checks 1–17 (design/P.md §9). Run: node checks/plant.check.mjs
// JSDOM_DIR=<a dir whose node_modules has jsdom, outside public/> adds the DOM checks (11, 12, 17); they are skipped
// without it. PUB=<a copy of public/> runs against a mutant copy. Expected values are worked out here from cfg and the
// closed forms, not read back from plant.js.
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import fs from "node:fs";

const pub = process.env.PUB ? pathToFileURL(process.env.PUB.replace(/\/?$/, "/")) : new URL("../public/", import.meta.url);
const Pm = await import(new URL("plant.js", pub)), CFGm = await import(new URL("cfg.js", pub)), { plant: P, works: W } = CFGm;
const { shaft, sliderX, circles, crankRocker, wattLink, bellCrank, lag, slosh, chuffState, chuffGate, liftState, lift, puffClass,
        millEngine, beam, vessel, pipeRun, throttle, ram, unit } = Pm;
const src = f => fs.readFileSync(new URL(f, pub), "utf8");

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
const dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
const SAMPLES = (n = 720) => Array.from({ length: n }, (_, i) => TAU * i / n);
const S = (o = {}) => ({ y: 0, run: 0, vs: 0, acc: 0, t: 0, dt: 1 / 60, still: false, job: {}, sleeve: 0, ...o });
const PIPE = [[0, 0], [70, 0], [70, 40], [110, 40]];
const PARTS = () => [["mill", millEngine("m1")], ["beam", beam("b1")], ["pump", beam("u1", P.pump)], ["vessel", vessel("v1")],
                     ["pipe", pipeRun("q1", PIPE)], ["throttle", throttle("t1")], ["ram", ram("r1")]];
// An s at crank angle a for a fly drive (run chosen so shaft() gives a).
const sAt = (drive, a, o = {}) => S({ run: (a - drive.ph0 * RAD) / drive.k, ...o });

// ---- 1. slider-crank ----
check("1 slider-crank: sliderX equals the closed form for u ±1; |C − pin| = L; extremes at 0 and π, range 2r", () => {
  const { r, L } = P.mill;
  for (const a of SAMPLES()) {
    const plus = r * Math.cos(a) + Math.sqrt(L * L - r * r * Math.sin(a) ** 2), t = Math.PI - a;
    const minus = -(r * Math.cos(t) + Math.sqrt(L * L - r * r * Math.sin(t) ** 2));
    ok(near(sliderX(r, L, a, 1), plus, 1e-9), `u +1 at ${a}`);
    ok(near(sliderX(r, L, a, -1), minus, 1e-9), `u −1 at ${a}`);
    for (const u of [1, -1]) ok(near(dist([sliderX(r, L, a, u), 0], [r * Math.cos(a), r * Math.sin(a)]), L, 1e-9), `closure u ${u} at ${a}`);
  }
  for (const u of [1, -1]) {
    const xs = SAMPLES().map(a => sliderX(r, L, a, u)), hi = Math.max(...xs), lo = Math.min(...xs);
    ok(near(hi - lo, 2 * r, 1e-9), `u ${u}: range ${hi - lo}`);
    ok(near(xs[0], u > 0 ? hi : -(L - r), 1e-9) && near(xs[360], u > 0 ? lo : -(L + r), 1e-9), `u ${u}: extremes not at 0 and π`);
  }
  // Bites: a rod 1 px long breaks the closure.
  ok(!near(dist([sliderX(r, L + 1, 1, -1), 0], [r * Math.cos(1), r * Math.sin(1)]), L, 1e-9), "L + 1 still closes");
  return `stroke ${2 * r} px`;
});

// ---- 2. valve gear ----
check("2 valve gear: |E − V| = Le with h_v; the valve's extremes where eccentric and rod are collinear; travel exact", () => {
  const { e, Le, h, lead } = P.mill.valve, u = P.mill.u;
  const xs = SAMPLES().map(a => {
    const ph = a + lead * RAD, Vx = sliderX(e, Le, ph, u, h);
    ok(near(dist([e * Math.cos(ph), e * Math.sin(ph)], [Vx, h]), Le, 1e-9), `closure at ${a}`);
    return [mod(ph, TAU), Vx];
  });
  // An offset slider-crank's extremes are where crank and rod are collinear: |V| = Le ± e with V_y = h, so the eccentric
  // points along V. For u −1 the valve is out (most negative) at φ = π − asin(h/(Le + e)), in at −asin(h/(Le − e)).
  // Correction (2026-11-26): instead of "within 3° of φ 0 and π" (P.md §9) -> at these angles: h_v −17 moves them ~22°.
  const hi = xs.reduce((m, p) => p[1] > m[1] ? p : m), lo = xs.reduce((m, p) => p[1] < m[1] ? p : m);
  const ang = (x, y) => Math.abs(mod(x - y + Math.PI, TAU) - Math.PI) * DEG;
  const out = u < 0 ? Math.PI - Math.asin(h / (Le + e)) : Math.asin(h / (Le + e)), back = u < 0 ? -Math.asin(h / (Le - e)) : Math.PI + Math.asin(h / (Le - e));
  ok(ang(lo[0], u < 0 ? out : back) <= .5 && ang(hi[0], u < 0 ? back : out) <= .5,
     `extremes at φ ${(hi[0] * DEG).toFixed(1)}°, ${(lo[0] * DEG).toFixed(1)}°; want ${(mod(back, TAU) * DEG).toFixed(1)}°, ${(mod(out, TAU) * DEG).toFixed(1)}°`);
  ok(near(hi[1] - lo[1], Math.sqrt((Le + e) ** 2 - h * h) - Math.sqrt((Le - e) ** 2 - h * h), 1e-3), `valve travel ${hi[1] - lo[1]}`);
  return `valve extremes at φ ${(hi[0] * DEG).toFixed(1)}° and ${(lo[0] * DEG).toFixed(1)}° (collinear), travel ${(hi[1] - lo[1]).toFixed(2)} px`;
});

// ---- 3. four-bar ----
check("3 four-bar (beam, pump): |A − D| = l, |D − O1| = b; D_x < 0 throughout; ψ periodic and continuous; Grashof", () => {
  const notes = [];
  for (const name of ["beam", "pump"]) {
    const g = P[name], O2 = [-g.b, g.l], ground = Math.hypot(g.b, g.l), links = [g.r, g.l, g.b, ground].sort((x, y) => x - y);
    ok(links[0] === g.r && links[0] + links[3] <= links[1] + links[2], `${name}: not a Grashof crank-rocker`);
    let prev = null, swing = [Infinity, -Infinity];
    for (const a of [...SAMPLES(), TAU]) {
      const { A, D, psi } = crankRocker(g, a);
      ok(near(dist(A, O2), g.r, 1e-9), `${name}: crank length at ${a}`);
      ok(near(dist(A, D), g.l, 1e-9) && near(dist(D, [0, 0]), g.b, 1e-9), `${name}: open at ${a}`);
      ok(D[0] < 0, `${name}: branch flip at ${a}`);
      if (prev !== null) ok(Math.abs(psi - prev) < RAD, `${name}: ψ jumps at ${a}`);
      prev = psi; swing = [Math.min(swing[0], psi), Math.max(swing[1], psi)];
    }
    ok(near(crankRocker(g, 0).psi, crankRocker(g, TAU).psi, 1e-9), `${name}: ψ not periodic`);
    // Bites: the other branch leaves D_x < 0.
    ok(SAMPLES(72).some(a => crankRocker({ ...g, side: -g.side }, a).D[0] >= 0), `${name}: side flip still passes the branch test`);
    notes.push(`${name} ψ ${(swing[0] * DEG).toFixed(1)}..${(swing[1] * DEG).toFixed(1)}°`);
  }
  return notes.join(", ");
});

// ---- 4. Watt ----
check("4 Watt's linkage: |B2 − E| = c, |B2 − O3| = a2; M's sideways deviation ≤ 1 % of its stroke; B2 below E", () => {
  const g = P.pump, O3 = [g.a + g.a2, g.c], ms = [];
  for (const a of SAMPLES()) {
    const { psi } = crankRocker(g, a), E = [g.a * Math.cos(psi), g.a * Math.sin(psi)], { B2, M } = wattLink(E, { c: g.c, a2: g.a2, O3 });
    ok(near(dist(B2, E), g.c, 1e-9) && near(dist(B2, O3), g.a2, 1e-9), `open at ${a}`);
    ok(near(M[0], (E[0] + B2[0]) / 2, 1e-12) && near(M[1], (E[1] + B2[1]) / 2, 1e-12), "M is not the midpoint");
    ok(B2[1] > E[1], `B2 above E at ${a}`);
    ms.push(M);
  }
  const xs = ms.map(m => m[0]), ys = ms.map(m => m[1]), stroke = Math.max(...ys) - Math.min(...ys), dev = Math.max(...xs) - Math.min(...xs);
  ok(dev <= .01 * stroke, `deviation ${dev.toFixed(3)} over a ${stroke.toFixed(1)} px stroke`);
  return `deviation ${dev.toFixed(3)} px over ${stroke.toFixed(1)} px`;
});

// ---- 5. slide end ----
check("5 slide end: |K − E| = m and K_x = a exactly (through the drawn beam's writers' maths)", () => {
  const g = P.beam;
  for (const a of SAMPLES()) {
    const { psi } = crankRocker(g, a), E = [g.a * Math.cos(psi), g.a * Math.sin(psi)];
    const K = [g.a, E[1] + Math.sqrt(g.m ** 2 - (g.a - E[0]) ** 2)];
    ok(near(dist(K, E), g.m, 1e-9) && K[0] === g.a, `slide at ${a}`);
  }
});

// ---- 6. throttle ----
check("6 throttle: |S − R| = lr, |S − V| = bl; plate angle monotone over h 0..6.7 and equal to open at 0", () => {
  const t = P.throttle, s0 = bellCrank(0, t).sigma, plate = h => t.open + (bellCrank(h, t).sigma - s0) * DEG;
  let prev = null, dir = 0;
  for (let i = 0; i <= 200; i++) {
    const h = 6.7 * i / 200, { chi, R, S: Sp, sigma } = bellCrank(h, t);
    ok(near(chi, Math.atan2(h, t.a1), 1e-12) && near(R[0], t.a2 * Math.sin(chi), 1e-12) && near(R[1], t.a2 * Math.cos(chi), 1e-12), `arm 2 at ${h}`);
    ok(near(dist(Sp, R), t.lr, 1e-9) && near(dist(Sp, t.V), t.bl, 1e-9), `open at h ${h}`);
    const pl = plate(h);
    if (prev !== null) { const d = Math.sign(pl - prev); ok(d !== 0 && (!dir || d === dir), `not monotone at h ${h}`); dir = d; }
    prev = pl;
  }
  ok(plate(0) === t.open, `plate at rest ${plate(0)}`);
  // r1: the pipe section is horizontal, so the plate lies along the flow (open) at rest and turns toward shut as speed rises.
  ok(t.open === 0 && Math.abs(plate(6.7)) > Math.abs(plate(3)) && Math.abs(plate(3)) > 0, `plate ${plate(0)}° at rest, ${plate(6.7).toFixed(1)}° at full lift`);
  return `plate swings ${Math.abs(plate(6.7) - t.open).toFixed(1)}°`;
});

// ---- 7. drives ----
check("7 drives: ys, fly and job match their formulas; still gives ph0 for fly and job; run crosses 2π without a jump; idle on Frame time; reused s", () => {
  const s = S({ y: 812, run: 9.3, job: { ram: .4 } });
  ok(near(shaft({ src: "ys", k: .01, ph0: 30 }, s), 30 * RAD + .01 * 812, 1e-12), "ys");
  ok(near(shaft({ src: "fly", k: .5, ph0: 30 }, s), 30 * RAD + .5 * 9.3, 1e-12), "fly");
  ok(near(shaft({ src: "job", job: "ram", k: 2, ph0: 10 }, s), 10 * RAD + .8, 1e-12), "job");
  ok(shaft({ src: "fly", k: .5, ph0: 30 }, { ...s, still: true }) === 30 * RAD, "fly still");
  ok(shaft({ src: "job", job: "ram", k: 2, ph0: 10 }, { ...s, still: true }) === 10 * RAD, "job still");
  let threw = false; try { shaft({ src: "clock", k: 1, ph0: 0 }, s); } catch { threw = true; }
  ok(threw, "an unknown drive does not throw");
  // Wrap: a k .5 part fed run (unwrapped) stays continuous; one fed fly = mod(run, TAU) would jump by π.
  const d = { src: "fly", k: .5, ph0: 0 };
  let prev = null, worst = 0;
  for (let run = TAU - .1; run <= TAU + .1; run += .01) {
    const th = shaft(d, S({ run, fly: mod(run, TAU) }));
    if (prev !== null) worst = Math.max(worst, Math.abs(th - prev));
    prev = th;
  }
  ok(worst < .01, `θ jumps by ${worst} across 2π`);
  ok(Math.abs(.5 * mod(TAU + .005, TAU) - .5 * mod(TAU - .005, TAU)) > 3, "the wrap mutant would not be caught");
  // Idle (S.md §5, adherence row 22): accumulated, dt-clamped, eased in; still resets; off by default; no reduced-motion input (Motion switch only, owner 11-25).
  const { idleState, idleStep } = Pm, { core } = CFGm, f = { src: "fly", k: 1, ph0: 0 };
  const feed = (st, rate, dts, o = {}) => { for (const dt of dts) idleStep(st, rate, S({ dt, ...o })); return st; };
  const st1 = feed(idleState(), .4, Array(600).fill(1 / 60));          // 10 s at 60 fps
  ok(near(st1.w, .4, 1e-3) && near(st1.ph, .4 * (10 - P.idleTau), .02), `idle: w ${st1.w}, ph ${st1.ph} (want ≈ ${.4 * (10 - P.idleTau)})`);
  const st2 = feed(idleState(), .4, Array(2400).fill(1 / 240));        // same 10 s at 240 fps
  ok(near(st2.ph, st1.ph, .01), `idle depends on frame rate: ${st1.ph} vs ${st2.ph}`);
  const st3 = feed(idleState(), .4, [1 / 60, 1 / 60]), p3 = st3.ph; feed(st3, .4, [30]); // a hidden tab: one 30 s frame
  ok(st3.ph - p3 <= .4 * core.dtMax + 1e-12, `a 30 s frame moved the idle by ${st3.ph - p3}`);
  const st4 = feed(idleState(), .4, [1 / 60]);
  ok(st4.ph < .4 / 60 * .1, `idle did not ease in: first frame ${st4.ph}`);                 // S: no jump when Motion comes back
  ok(feed(st1, .4, [1 / 60], { still: true }).ph === 0 && st1.w === 0, "still did not reset the idle");
  ok(near(feed(idleState(), .4, Array(600).fill(1 / 60), { calm: true }).ph, feed(idleState(), .4, Array(600).fill(1 / 60)).ph, 1e-12), "a calm flag still holds the idle (only Motion off may)");
  ok(shaft(f, S({ run: 2 }), { ph: .7 }) === 2.7 && shaft(f, S({ run: 2, still: true }), { ph: .7 }) === 0 && shaft(f, S({ run: 2 })) === 2, "shaft ignores the idle phase");
  for (const k of ["mill", "beam", "pump"]) ok(P.idle[k] > 0 && P.idle[k] < P.mill.chuff.w && !("idle" in P[k]), `${k}: idle rate must be > 0, under the chuff speed, and off in the preset`);
  const run = (part, n) => { const out = []; for (let i = 0; i < n; i++) { const s = S({ t: 10, dt: 1 / 60 }); part.step?.(s); out.push(part.writers[0][2](s)); } return out; };
  const on = run(Pm.MAKE.mill("i1", { idle: true }), 120), off = run(Pm.MAKE.mill("i2"), 120);
  ok(on[0] !== on[119] && off[0] === off[119], "MAKE idle switch (idle advances with frames at a fixed t; off stays)");
  // A reused, mutated s still moves the pose (memo keyed on the input, not on s's identity).
  const b = beam("i3"), one = S({ run: 0 }), w0 = b.writers.map(([, , f]) => f(one)).join();
  one.run = 1;
  ok(b.writers.map(([, , f]) => f(one)).join() !== w0, "a mutated s keeps the old pose");
  return `largest step across 2π ${worst.toFixed(4)} rad`;
});

// ---- 8. state helpers ----
check("8 state helpers: lag exact and snapping; slosh settles, frame-rate stable, clamped; lift puffs once per rise; chuff at dead centres", () => {
  // lag
  let x = 0; for (let i = 0; i < 10; i++) x = lag(x, 1, .01, .3, 0);
  ok(near(x, lag(0, 1, .1, .3, 0), 1e-12), `lag: 10 × .01 s ≠ .1 s (${x})`);
  let y = 0, hits = 0; for (let i = 0; i < 2000; i++) { const was = y; y = lag(y, .7, 1 / 60, .3, .001); if (y === .7 && was !== .7) hits++; }
  ok(y === .7 && hits === 1, `lag lands ${y}, ${hits} times`);
  // slosh: a .5 s pulse then acc 0
  const run = (fps, A = 1500, T = 4) => {
    const st = { phi: 0, v: 0 }, dt = 1 / fps, trace = []; let peak = 0, rest = -1;
    for (let t = 0; t < T; t += dt) {
      slosh(st, t < .5 ? A : 0, dt, P.vessel.slosh);
      peak = Math.max(peak, Math.abs(st.phi)); trace.push([t, st.phi]);
      if (rest < 0 && st.phi === 0 && st.v === 0 && t > .5) rest = t;
    }
    return { st, peak, trace, rest };
  };
  const r30 = run(30), r144 = run(144);
  ok(r30.st.phi === 0 && r30.st.v === 0 && r144.st.phi === 0 && r144.st.v === 0, `slosh not at rest after 4 s (${r30.st.phi}, ${r144.st.phi})`);
  ok(r30.peak > 1, `slosh barely moves (${r30.peak.toFixed(2)}°)`);
  let worst = 0;
  for (const [t, phi] of r30.trace) {
    const j = r144.trace.reduce((b, p, i) => Math.abs(p[0] - t) < Math.abs(r144.trace[b][0] - t) ? i : b, 0);
    if (Math.abs(r144.trace[j][0] - t) < 1e-3) worst = Math.max(worst, Math.abs(r144.trace[j][1] - phi));
  }
  ok(worst <= .3, `30 vs 144 fps differ by ${worst.toFixed(3)}°`);
  ok(run(60, 1e6).peak <= P.vessel.slosh.max, "slosh beyond max");
  // lift
  const v = P.vessel.valve, ls = liftState();
  let puffs = 0;
  for (let t = 0; t < 2; t += 1 / 60) puffs += lift(ls, v.set * (t / 2), 1 / 60, t, v) ? 1 : 0;
  ok(puffs === 0 && ls.hv === 0, `lift moved with P ≤ set (${ls.hv})`);
  const phase = (t0, t1, Pr) => { let n = 0; for (let t = t0; t < t1 - 1e-9; t += 1 / 60) n += lift(ls, Pr, 1 / 60, t, v) ? 1 : 0; return n; };
  puffs += phase(2, 2.05, 1);
  ok(puffs === 1 && ls.hv > 0, `${puffs} puffs on one rise`);
  phase(2.05, 3, 0);
  ok(ls.hv === 0, "valve did not reseat");
  ok(phase(3, 3.3, 1) === 0 && ls.hv > 0, "a puff within cooldown");
  phase(3.3, 4.3, 0);
  ok(phase(4.3, 4.6, 1) === 1, "no puff after the cooldown");
  // chuff: expected = dead-centre crossings seen at frame times, at least `gap` apart
  const chuffs = (w, turns = 3, fps = 60) => {
    const st = chuffState(), dt = 1 / fps, o = P.mill.chuff; let n = 0, want = 0, last = -Infinity, k0 = NaN;
    for (let t = 0; Math.abs(w * t) <= turns * TAU; t += dt) {
      const th = w * t + .1, k = Math.floor(th / Math.PI);
      if (Number.isFinite(k0) && k !== k0 && Math.abs(w) > o.w && t - last >= o.gap) { want++; last = t; }
      k0 = k; n += chuffGate(st, th, t, o) ? 1 : 0;
    }
    return { n, want, st };
  };
  const fast = chuffs(12), slow = chuffs(1), back = chuffs(-12);
  ok(fast.n === fast.want && fast.n === fast.st.n && fast.n > 0, `12 rad/s: ${fast.n} chuffs, want ${fast.want}`);
  ok(slow.n === 0, `1 rad/s chuffs ${slow.n}`);
  ok(back.n === back.want && back.n > 0, `reversed: ${back.n}, want ${back.want}`);
  ok(puffClass("pl-steam", 0) === "pl-steam" && puffClass("pl-steam", 1) === "pl-steam puff-a" && puffClass("pl-steam", 2) === "pl-steam puff-b", "puffClass");
  return `slosh peak ${r30.peak.toFixed(2)}°, at rest by ${r30.rest.toFixed(2)} s; 30/144 fps within ${worst.toFixed(3)}°; ${fast.n} chuffs in 3 turns`;
});

// ---- 9. inputs only from s ----
check("9 inputs only from s: plant.js reads no scroll, layout, rAF, timers or clocks", () => {
  const bad = /scrollY|\.vel\b|getBoundingClientRect|getComputedStyle|offset(Width|Height|Top|Left)|requestAnimationFrame|setTimeout|performance\.now|Date\.now/;
  const hit = src("plant.js").split("\n").map((l, i) => [i + 1, l]).filter(([, l]) => bad.test(l));
  ok(!hit.length, `line ${hit[0]?.[0]}: ${hit[0]?.[1].trim()}`);
  ok(bad.test('const k = "scrollY";'), "the regex misses scrollY in a string");
});

// ---- writer harness: G's dirty-checked loop, reproduced ----
function writer(part) {
  const last = new Map();
  return s => {
    part.step?.(s);
    let tf = 0, cls = 0;
    for (const [key, attr, f] of part.writers) {
      const v = f(s), k = `${key}|${attr}`;
      if (last.get(k) !== v) { last.set(k, v); attr === "class" ? cls++ : tf++; }
    }
    return { tf, cls };
  };
}
const flyRun = (vs, frames, o = {}) => { let run = 0; return Array.from({ length: frames }, (_, i) => S({ t: i / 60, run: run += W.flywheel.k * vs / 60, vs, ...o })); };

// ---- 10. formatting ----
check("10 formatting: no NaN, Infinity or -0.00 in markup or in any writer value over a turn", () => {
  const bad = /NaN|Infinity|-0\.0+(?![\d])/;
  let n = 0;
  for (const [name, p] of PARTS()) {
    ok(!bad.test(p.svg), `${name}: markup ${bad.exec(p.svg)}`);
    for (const s of flyRun(2600, 400, { acc: 900, sleeve: 3, job: { ram: .5 } })) {
      p.step?.(s);
      for (const [key, , f] of p.writers) { const v = f(s); n++; ok(!bad.test(v), `${name} ${key}: ${v}`); }
    }
  }
  return `${n} writer values`;
});

// ---- 13. write caps ----
check("13 per-frame writes at vs 1500, acc 0: mill ≤ 5 + 1 class per chuff, beam ≤ 5, pump ≤ 6, vessel ≤ 4, pipe ≤ 1, throttle ≤ 3, ram ≤ 1", () => {
  const caps = { mill: 5, beam: 5, pump: 6, vessel: 4, pipe: 1, throttle: 3, ram: 1 }, notes = [];
  for (const [name, p] of PARTS()) {
    const w = writer(p); let most = 0, chuff = 0;
    flyRun(1500, 240).forEach((s, i) => {
      const { tf, cls } = w({ ...s, sleeve: 3 + 3 * Math.sin(i / 9), job: { ram: .5 + .5 * Math.sin(i / 7) } });
      if (i === 0) return;
      most = Math.max(most, tf + (name === "vessel" ? cls : 0));
      ok(cls <= 1, `${name}: ${cls} class writes in a frame`);
      chuff += cls;
    });
    ok(most <= caps[name], `${name}: ${most} transform writes in a frame`);
    if (name === "mill") ok(chuff > 0, "mill never chuffs at 1500 px/s");
    notes.push(`${name} ${most}`);
  }
  return notes.join(", ");
});

// ---- 14. settles ----
check("14 settles: vs eases to 0 (G's velSnap) from 1500 px/s; the last 120 of 600 frames write nothing for every part", () => {
  const notes = [];
  for (const [name, p] of PARTS()) {
    const w = writer(p), dt = 1 / 60; let vs = 1500, acc = 0, run = 0, quiet = -1;
    for (let i = 0; i < 600; i++) {
      const prev = vs;
      vs = vs + (0 - vs) * (1 - Math.exp(-dt / W.velTau)); if (Math.abs(vs) < W.velSnap) vs = 0;
      acc = acc + ((vs - prev) / dt - acc) * (1 - Math.exp(-dt / .15));
      run += W.flywheel.k * vs * dt;
      const { tf, cls } = w(S({ t: i * dt, run, vs, acc, sleeve: Math.min(6.7, vs / 300), job: { ram: .3 } }));
      if (tf + cls) quiet = -1; else if (quiet < 0) quiet = i;
      if (i >= 480) ok(tf + cls === 0, `${name}: ${tf + cls} writes at frame ${i}`);
    }
    notes.push(`${name} from ${quiet}`);
  }
  return `quiet: ${notes.join(", ")}`;
});

// ---- 15. cfg sanity ----
// Clearance under a walking beam, from the drawn cylinder (pl-cyl rect, cover 2 px above it) and the kinematics: nothing
// that swings above it reaches the cover, and the piston (slide, 6 tall at K + rod) or plunger head (watt, 14 tall
// ending at M + rod) stays inside it over the whole turn. Returns why it fails, or null.
function clearance(o) {
  const watt = o.end === "watt", p = beam("c1", o), r = /class="pl-cyl(?: v)?" x="([^"]*)" y="([^"]*)" width="([^"]*)" height="([^"]*)"/.exec(p.svg).slice(1).map(Number);
  const [cx0, top, wdt, ht] = r, cover = top - 2, bot = top + ht, O3 = [o.a + o.a2, o.c], over = ([x]) => x >= cx0 - 1 && x <= cx0 + wdt + 1;
  let low = -Infinity, head = [Infinity, -Infinity];
  for (const al of SAMPLES(360)) {
    const { psi } = crankRocker(o, al), E = [o.a * Math.cos(psi), o.a * Math.sin(psi)];
    if (watt) {
      const { B2, M } = wattLink(E, { c: o.c, a2: o.a2, O3 }), seg = (A, B) => Array.from({ length: 41 }, (_, i) => [A[0] + (B[0] - A[0]) * i / 40, A[1] + (B[1] - A[1]) * i / 40]);
      low = Math.max(low, B2[1] + 2.5, M[1] + 2, ...[...seg(B2, O3), ...seg(E, B2)].filter(over).map(q => q[1] + 1.5));
      head = [Math.min(head[0], M[1] + o.rod - 14), Math.max(head[1], M[1] + o.rod)];
    } else {
      const K = E[1] + Math.sqrt(o.m ** 2 - (o.a - E[0]) ** 2);
      low = Math.max(low, K + 4);
      head = [Math.min(head[0], K + o.rod - 3), Math.max(head[1], K + o.rod + 3)];
    }
  }
  if (low > cover - 1) return `${o.end}: linkage reaches y ${low.toFixed(1)}, cover top at ${cover.toFixed(1)}`;
  if (head[0] < top + 1 || head[1] > bot) return `${o.end}: piston spans ${head.map(v => v.toFixed(1))}, cylinder ${top.toFixed(1)}..${bot.toFixed(1)}`;
  return null;
}
check("15 cfg sanity: finite numbers; linkages assemble; beam and pump cylinders clear of the linkage (r1); drives known; vessel red line = G's gauge and puff", () => {
  const walk = (o, path) => Object.entries(o).forEach(([k, v]) => typeof v === "object" ? walk(v, `${path}.${k}`) :
    typeof v === "number" ? ok(Number.isFinite(v), `${path}.${k} = ${v}`) : null);
  walk(P, "plant");
  const m = P.mill, vg = m.valve;
  ok(m.L > m.r + 0 && vg.Le > vg.e + Math.abs(vg.h), "mill rods too short");
  ok(m.rod >= m.r + 10 + m.cyl / 2, `mill.rod ${m.rod}: the crosshead would reach the cylinder's front cover (needs ≥ ${m.r + 10 + m.cyl / 2})`);
  const why = clearance(P.beam) ?? clearance(P.pump);
  ok(!why, why);
  // Bites: the r1 rods fail.
  ok(clearance({ ...P.beam, rod: 30 }) && clearance({ ...P.pump, rod: 26 }), "the clearance test passes the r1 rods");
  const psiMax = Math.max(...SAMPLES(72).map(a => Math.abs(crankRocker(P.beam, a).psi)));
  ok(P.beam.m > P.beam.a * (1 - Math.cos(psiMax)), "beam.m shorter than the arc's sideways throw");
  for (const k of ["mill", "beam", "pump"]) ok(["ys", "fly", "job"].includes(P[k].drive.src), `${k}.drive.src ${P[k].drive.src}`);
  ok(P.vessel.pressure.max === W.gauge.max, `pressure.max ${P.vessel.pressure.max} ≠ works.gauge.max ${W.gauge.max}`);
  ok(near(P.vessel.valve.set * P.vessel.pressure.max, W.puff.v, 1e-9), `valve.set × max ≠ works.puff.v ${W.puff.v}`);
  ok(!("trains" in P), "plant has a train");
});

// ---- 16. still ----
check("16 still: same markup and writes at different t; bare puff classes; level water, P 0, valve shut, ram 0; css matches cfg", () => {
  for (const [name, p] of PARTS()) {
    for (const s of flyRun(3000, 120, { acc: 2000, sleeve: 5, job: { ram: .8 } })) p.step?.(s);   // dirty the state first
    const draw = t => { const s = S({ still: true, y: 500, t, run: 77, vs: 0, sleeve: 0, job: { ram: .8 } }); p.step?.(s);
      return p.svg + p.writers.map(([k, a, f]) => `${k}|${a}=${f(s)}`).join(";"); };
    const a = draw(1), b = draw(99);
    ok(a === b, `${name}: still draw depends on t`);
    for (const m of a.matchAll(/\|class=([^;]*)/g)) ok(!/puff-/.test(m[1]), `${name}: puff class ${m[1]} while still`);
    if (name === "vessel") { ok(/water\|transform=[^;]*rotate\(0(\.0+)?\)/.test(a) && /needle\|transform=rotate\(-135(\.0+)?\)/.test(a), `vessel: ${a.slice(-260)}`);
      ok(p.state.P === 0 && p.state.phi === 0 && p.state.hv === 0, "vessel state not at rest"); }
    if (name === "ram") ok(/head\|transform=translate\(0(\.0+)? 0(\.0+)?\)/.test(a), `ram: ${a.slice(-80)}`);
  }
  const css = src("plant.css"), sec = re => Number(re.exec(css)?.[1]);
  ok(sec(/--pl-puff:\s*([\d.]+)s/) === P.vessel.valve.T, "--pl-puff ≠ vessel.valve.T");
  ok(sec(/--pl-puff-short:\s*([\d.]+)s/) === P.mill.chuff.T && /\.pl-steam\.short circle\s*\{[^}]*var\(--pl-puff-short\)/.test(css), "short puff ≠ mill.chuff.T");
  ok(/html\.still \.pl-steam circle\s*\{[^}]*animation:\s*none/.test(css), "no html.still rule");
  ok(!/@media \(prefers-reduced-motion/.test(css), "a reduced-motion rule: the Motion switch alone decides (owner 11-25)");
  const frames = [...css.matchAll(/@keyframes (pl-puff-[ab]) \{([^}]*\}[^}]*\})/g)];
  ok(frames.length === 2 && frames[0][2] === frames[1][2], "puff-a and puff-b keyframes differ");
});

// ---- DOM checks ----
const JSDOM_DIR = process.env.JSDOM_DIR;
const dom = JSDOM_DIR && new (createRequire(`${JSDOM_DIR}/`)("jsdom").JSDOM)(`<!doctype html><body></body>`);
const dcheck = (name, fn) => dom ? check(name, fn) : skip(name, "needs JSDOM_DIR");
const NS = "http://www.w3.org/2000/svg";
function mount(p) {
  const d = dom.window.document, svg = d.createElementNS(NS, "svg");
  svg.innerHTML = p.svg; d.body.append(svg);
  const el = key => { const all = svg.querySelectorAll(`[data-wk="${key}"]`); ok(all.length === 1, `${key} resolves to ${all.length} elements`); return all[0]; };
  return { svg, el, apply: s => { p.step?.(s); for (const [key, attr, f] of p.writers) el(key).setAttribute(attr, f(s)); } };
}
// Affine of an element in the svg's frame: the product of every transform from the root down.
const mul = (A, B) => [A[0] * B[0] + A[2] * B[1], A[1] * B[0] + A[3] * B[1], A[0] * B[2] + A[2] * B[3], A[1] * B[2] + A[3] * B[3],
                       A[0] * B[4] + A[2] * B[5] + A[4], A[1] * B[4] + A[3] * B[5] + A[5]];
function parseTf(t) {
  let M = [1, 0, 0, 1, 0, 0];
  for (const [, f, args] of (t ?? "").matchAll(/(translate|rotate)\(([^)]*)\)/g)) {
    const n = args.split(/[\s,]+/).filter(Boolean).map(Number);
    if (f === "translate") M = mul(M, [1, 0, 0, 1, n[0], n[1] ?? 0]);
    else { const a = n[0] * RAD; M = mul(M, [Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), 0, 0]); }
  }
  return M;
}
function ctm(el) { let M = [1, 0, 0, 1, 0, 0]; for (let e = el; e && e.tagName !== "svg"; e = e.parentNode) M = mul(parseTf(e.getAttribute("transform")), M); return M; }
const pt = (el, [x, y]) => { const M = ctm(el); return [M[0] * x + M[2] * y + M[4], M[1] * x + M[3] * y + M[5]]; };

// Kinematic points in a part's local frame, from the pure functions and cfg.
function kinPoints(name) {
  const out = [];
  if (name === "mill") {
    const m = P.mill, v = m.valve, Vx0 = sliderX(v.e, v.Le, v.lead * RAD, m.u, v.h), chest = m.u * (m.L + m.rod);
    for (const a of SAMPLES(72)) {
      const Cx = sliderX(m.r, m.L, a, m.u), Vx = sliderX(v.e, v.Le, a + v.lead * RAD, m.u, v.h);
      out.push([m.r * Math.cos(a), m.r * Math.sin(a)], [Cx, 0], [Cx + m.u * (m.rod + 3), 0], [Vx, v.h], [Vx - Vx0 + chest, v.h]);
    }
  } else if (name === "beam" || name === "pump") {
    const g = P[name], O3 = [g.a + g.a2, g.c];
    for (const a of SAMPLES(72)) {
      const { A, D, psi } = crankRocker(g, a), E = [g.a * Math.cos(psi), g.a * Math.sin(psi)];
      out.push(A, D, E);
      if (name === "pump") { const { B2, M } = wattLink(E, { c: g.c, a2: g.a2, O3 }); out.push(B2, M, [M[0], M[1] + g.rod]); }
      else { const K = [g.a, E[1] + Math.sqrt(g.m ** 2 - (g.a - E[0]) ** 2)]; out.push(K, [K[0], K[1] + g.rod]); }
    }
  } else if (name === "vessel") {
    const o = P.vessel, Q = [o.w / 2 - o.valve.arm, -6], c = -Math.asin(o.valve.lift / o.valve.arm);
    out.push([Q[0] + o.valve.weight * Math.cos(c), Q[1] + o.valve.weight * Math.sin(c)], [o.glass.x, o.glass.y0], [o.glass.x + o.glass.w, o.glass.y1]);
  } else if (name === "pipe") out.push(...PIPE);
  else if (name === "throttle") for (let i = 0; i <= 12; i++) { const q = bellCrank(6.7 * i / 12, P.throttle); out.push(q.R, q.S, P.throttle.V); }
  else if (name === "ram") out.push([0, 0], [P.ram.stroke, 0], [-P.ram.rod, 0]);
  return out;
}

dcheck("11 markup and box: parses; each key one element; transform/class only (class only on .pl-steam); kinematic points in box ± 1; labels; ids unique", () => {
  for (const [name, p] of PARTS()) {
    const { svg, el } = mount(p);
    ok(svg.childNodes.length > 0 && !svg.querySelector("parsererror"), `${name}: markup does not parse`);
    for (const [key, attr] of p.writers) {
      ok(attr === "transform" || attr === "class", `${name} ${key}: attr ${attr}`);
      const e = el(key);
      if (attr === "class") ok(e.getAttribute("class").split(" ").includes("pl-steam"), `${name} ${key}: class write off .pl-steam`);
    }
    const [x0, y0, x1, y1] = p.box;
    for (const [x, y] of kinPoints(name)) ok(x >= x0 - 1 && x <= x1 + 1 && y >= y0 - 1 && y <= y1 + 1, `${name}: (${x.toFixed(1)}, ${y.toFixed(1)}) outside box ${p.box.map(v => v.toFixed(1))}`);
    ok(!/data-label/.test(p.svg), `${name}: data-label in markup`);
    ok(/^works · [a-z0-9 ]+$/.test(p.label), `${name}: label "${p.label}"`);
    svg.remove();
  }
  const ids = svg => new Set([...svg.matchAll(/(?:data-wk|\bid)="([^"]+)"/g)].map(m => m[1]));
  for (const [name] of PARTS()) {
    const [a, b] = ["x1", "x2"].map(id => ({ mill: millEngine, beam, pump: i => beam(i, P.pump), vessel, pipe: i => pipeRun(i, PIPE), throttle, ram })[name](id));
    const A = ids(a.svg), shared = [...ids(b.svg)].filter(k => A.has(k));
    ok(!shared.length, `${name}: two instances share ${shared[0]}`);
  }
});

// The rods meet their pins as drawn (writer transforms applied, nesting included).
function asDrawn(name, p, s, prefix) {
  const { svg, el, apply } = mount(p), id = prefix, worst = [];
  apply(s);
  const meet = (what, a, b) => { const d = dist(a, b); worst.push(d); ok(d <= .1, `${name} ${what}: ${d.toFixed(3)} px apart`); };
  if (name === "mill") {
    const m = P.mill, v = m.valve, lead = v.lead * RAD, Cx0 = sliderX(m.r, m.L, 0, m.u), Vx0 = sliderX(v.e, v.Le, lead, m.u, v.h);
    const pin = pt(el(`${id}.crank`), [m.r, 0]), E = pt(el(`${id}.crank`), [v.e * Math.cos(lead), v.e * Math.sin(lead)]);
    meet("rod far end / crank pin", pt(el(`${id}.rod`), [m.L, 0]), pin);
    meet("rod / crosshead", pt(el(`${id}.rod`), [0, 0]), pt(el(`${id}.xhead`), [Cx0, 0]));
    meet("eccentric rod / sheave", pt(el(`${id}.erod`), [v.Le, 0]), E);
    meet("eccentric rod / valve rod", pt(el(`${id}.erod`), [0, 0]), pt(el(`${id}.valve`), [Vx0, v.h]));
  } else if (name === "beam" || name === "pump") {
    const g = P[name];
    meet("coupler / crank pin", pt(el(`${id}.coupler`), [0, 0]), pt(el(`${id}.crank`), [g.r, 0]));
    meet("coupler / beam end", pt(el(`${id}.coupler`), [g.l, 0]), pt(el(`${id}.beam`), [-g.b, 0]));
    if (name === "beam") {
      meet("link / beam end", pt(el(`${id}.link`), [0, 0]), pt(el(`${id}.beam`), [g.a, 0]));
      meet("link / crosshead", pt(el(`${id}.link`), [g.m, 0]), pt(el(`${id}.xhead`), [g.a, g.m]));
    } else {
      const E = pt(el(`${id}.wcoupler`), [0, 0]), B2 = pt(el(`${id}.wcoupler`), [g.c, 0]);
      meet("Watt coupler / beam end", E, pt(el(`${id}.beam`), [g.a, 0]));
      meet("Watt coupler / lever 2", B2, pt(el(`${id}.lever2`), [g.a2, 0]));
      meet("plunger / coupler midpoint", pt(el(`${id}.plunger`), [g.a, g.c / 2]), [(E[0] + B2[0]) / 2, (E[1] + B2[1]) / 2]);
    }
  } else if (name === "throttle") {
    const t = P.throttle;
    meet("rod / bell crank arm 2", pt(el(`${id}.trod`), [0, 0]), pt(el(`${id}.bell`), [0, t.a2]));
    meet("rod / butterfly lever", pt(el(`${id}.trod`), [t.lr, 0]), pt(el(`${id}.fly-valve`), [t.bl, 0]));
  }
  svg.remove();
  return Math.max(0, ...worst);
}

dcheck("12 as drawn: rods meet their pins through the writers' transforms (mill, beam, pump at 36 angles; throttle at 12 lifts)", () => {
  let worst = 0;
  for (const [name, mk, pre] of [["mill", () => millEngine("d1"), "d1"], ["beam", () => beam("d2"), "d2"], ["pump", () => beam("d3", P.pump), "d3"]]) {
    const drive = P[name].drive;
    for (const a of SAMPLES(36)) worst = Math.max(worst, asDrawn(name, mk(), sAt(drive, a), pre));
  }
  for (let i = 0; i < 12; i++) worst = Math.max(worst, asDrawn("throttle", throttle("d4"), S({ sleeve: 6.7 * i / 11 }), "d4"));
  // Vessel lever: the spindle's bearing point rises exactly hv.
  const v = vessel("d5"), { el, apply } = mount(v), o = P.vessel;
  for (let i = 0; i < 400; i++) apply(S({ t: i / 60, vs: 3000, acc: 0 }));
  const b = pt(el("d5.lever"), [o.valve.arm, 0]);
  ok(near(-6 - b[1], v.state.hv, .01) && v.state.hv > 0, `valve spindle rises ${(-6 - b[1]).toFixed(3)}, hv ${v.state.hv.toFixed(3)}`);
  return `worst gap ${worst.toFixed(4)} px`;
});

dcheck("17 unit: writers concatenated, box the shifted union, step and reset reach every item, as drawn holds inside it", () => {
  const items = [{ part: vessel("k1"), x: 0, y: 0 }, { part: pipeRun("k2", PIPE), x: 40, y: 60 }, { part: millEngine("k3"), x: 230, y: 40 }];
  const u = unit("k", "works · boiler house", items);
  ok(u.writers.length === items.reduce((n, i) => n + i.part.writers.length, 0) && items.every(i => i.part.writers.every(w => u.writers.includes(w))), "writers not concatenated");
  const want = items.map(({ part: { box: b }, x, y }) => [b[0] + x, b[1] + y, b[2] + x, b[3] + y])
    .reduce((a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]);
  ok(JSON.stringify(u.box) === JSON.stringify(want), `box ${u.box}`);
  ok(u.label === "works · boiler house", "label");
  const seen = []; items.forEach((it, i) => { const st = it.part.step, rs = it.part.reset;
    it.part.step = s => { seen.push(`s${i}`); st?.call(it.part, s); }; it.part.reset = () => { seen.push(`r${i}`); rs?.call(it.part); }; });
  u.step(S()); u.reset();
  ok(["s0", "s1", "s2", "r0", "r1", "r2"].every(k => seen.includes(k)), `reached ${seen}`);
  // as drawn inside the unit: the mill's rod meets its pin, shifted with the unit
  const { el, apply } = mount(u), m = P.mill;
  for (const a of SAMPLES(12)) {
    apply(sAt(m.drive, a));
    const d = dist(pt(el("k3.rod"), [m.L, 0]), pt(el("k3.crank"), [m.r, 0])), pin = pt(el("k3.crank"), [m.r, 0]);
    ok(d <= .1, `unit mill rod ${d.toFixed(3)} px off`);
    ok(near(pin[0], 230 + m.r * Math.cos(a), .1) && near(pin[1], 40 + m.r * Math.sin(a), .1), "unit offset not applied");
  }
});

// ---- S set pieces and shading (design/S.md §8, P 19–21; 18 is in 7) ----
check("19 crown drive: 2 writers; pinion = π/N + 2θ; both pitches 12.57; the front clip is static", () => {
  const c = Pm.crownDrive("cx"), o = P.crown;
  ok(c.writers.length === 2 && c.geo.ratio === 2, `writers ${c.writers.length}, ratio ${c.geo.ratio}`);
  ok(near(TAU * o.rp / o.N, Math.PI * o.pinion.m, 1e-9) && near(TAU * o.rp / o.N, 12.566, .001), "pitches differ");
  for (let i = 0; i < 200; i++) {
    const s = S({ run: i * .37, dt: 0 }), th = 2 * Math.PI * 0 + Pm.shaft(o.drive, s), a = +/rotate\((-?[\d.]+)\)/.exec(c.writers[1][2](s))[1];
    const want = mod((Math.PI / o.pinion.N + 2 * th), TAU) / RAD;
    ok(Math.abs(a - want) < .01 || Math.abs(Math.abs(a - want) - 360) < .01, `θ ${th}: pinion ${a}, want ${want}`);
  }
  ok(!c.writers.some(([k]) => /front/.test(k)) && /<clipPath id="cx-front">/.test(c.svg), "the front clip is written or missing");
});
check("20 deck engine: 4 writers; con-rod from pin to crosshead = L (floor plane); piston rod end inside the cylinder (gland + 2 … front cover)", () => {
  const d = Pm.deckEngine("dx"), o = P.deck, { gland, bore, rod } = d.geo;
  ok(d.writers.length === 4, `writers ${d.writers.length}`);
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < 720; i++) {
    const q = d.pose(i * TAU / 720), pinX = o.rc * Math.cos(q.th), pinY = o.rc * Math.sin(q.th);
    ok(near(Math.hypot(q.xc - d.geo.gx - pinX, pinY), o.L, 1e-9), `rod length at ${i}`);
    lo = Math.min(lo, q.xc + rod); hi = Math.max(hi, q.xc + rod);
  }
  ok(lo >= gland[1] + 2 && hi <= bore[1] - 2, `piston rod end ${lo.toFixed(1)}–${hi.toFixed(1)} vs gland ${gland[1]}, cover ${bore[1] - 2}`);
  return `rod end ${lo.toFixed(1)}–${hi.toFixed(1)}`;
});
check("21 shaded parts: .pl-cyl, .pl-tank, .pl-cover fill gradients under .works; the beam's cylinder is .pl-cyl.v", () => {
  const css = fs.readFileSync(new URL("plant.css", pub), "utf8");
  for (const [sel, g] of [[".works .pl-cyl", "wk-cylG"], [".works .pl-tank", "--vesG"], [".works .pl-cover", "wk-brassV"]])
    ok(new RegExp(`${sel.replace(/\./g, "\\.")}[^{]*\\{[^}]*${g}`).test(css), `${sel} not shaded with ${g}`);
  ok(/class="pl-cyl v"/.test(Pm.beam("bx").svg), "beam cylinder not vertical-shaded");
});

console.log(failed ? `\n${failed} P check(s) FAILED` : "\nall P checks passed");
process.exit(failed ? 1 : 0);
