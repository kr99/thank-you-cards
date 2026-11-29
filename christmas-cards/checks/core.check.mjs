// Component B checks for the eased scroll (design/B.md "core.check"). Run: node checks/core.check.mjs (node only).
// Owner correction 2026-11-25: motion must ease smoothly toward the scroll however it arrives (notched wheels).
import { easeScroll, velocity, playP, liftAt, easeTo, startsAt, seedState, stepState, pOf, stopsOf, coverAt } from "../public/motion.js";
import { core, cycle } from "../public/cfg.js";

const { ease: TAU, settle: SETTLE, dtMax: DT_MAX } = core;
let failed = 0;
function check(name, fn) {
  try { const note = fn(); console.log(`PASS ${name}${note ? ` (${note})` : ""}`); }
  catch (e) { failed++; console.log(`FAIL ${name}: ${e.message}`); }
}
const ok = (cond, msg) => { if (!cond) throw new Error(msg); };

// Seeded PRNG so jitter runs are repeatable.
const rng = (seed => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32)(42);

// Simulate the loop: frame times `times` (s), target scroll target(t) sampled at each frame, as card.js does.
function run(times, target, y0 = 0) {
  let ys = y0, prev = times[0];
  return times.map(t => {
    const dt = Math.min(t - prev, DT_MAX), y = target(t);
    ys = easeScroll(ys, y, dt, TAU, SETTLE);
    prev = t;
    return { t, y, ys, dt };
  });
}
const fixed = (fps, T) => Array.from({ length: Math.round(T * fps) + 1 }, (_, i) => i / fps);
function jittered(T, extra = []) { // 4..40 ms frames, plus the given instants (so samples line up)
  const ts = [0];
  while (ts.at(-1) < T) ts.push(ts.at(-1) + .004 + .036 * rng());
  return [...new Set([...ts.filter(t => t <= T), ...extra])].sort((a, b) => a - b);
}

// Every frame moves toward the target it saw and never past it; the step is at most the exponential share of the gap
// (plus the final settle), so there is no far snap.
function stepIssues(trace, y0) {
  let ys = y0;
  for (const f of trace) {
    const gap = f.y - ys, step = f.ys - ys, share = 1 - Math.exp(-f.dt / TAU);
    if (gap === 0 ? step !== 0 : step * Math.sign(gap) < -1e-9) return `t=${f.t.toFixed(3)}: moved away from target`;
    if (Math.abs(step) > Math.abs(gap) + 1e-9) return `t=${f.t.toFixed(3)}: overshoot`;
    if (Math.abs(step) > share * Math.abs(gap) + SETTLE + 1e-9) return `t=${f.t.toFixed(3)}: jump ${step.toFixed(1)} of gap ${gap.toFixed(1)}`;
    ys = f.ys;
  }
  return "";
}
const settleTime = gap => TAU * Math.log(Math.abs(gap) / SETTLE) + DT_MAX;

check("1 notched wheel: +100 px steps at 30/60/144 fps are monotone, continuous, no overshoot, settle exactly", () => {
  const steps = 10, every = .25, target = t => 100 * Math.min(steps, Math.floor(t / every) + 1);
  const notes = [];
  for (const fps of [30, 60, 144]) {
    const trace = run(fixed(fps, steps * every + 1.5), target);
    const issue = stepIssues(trace, 0);
    ok(!issue, `${fps} fps: ${issue}`);
    for (let i = 1; i < trace.length; i++) ok(trace[i].ys >= trace[i - 1].ys, `${fps} fps: not monotone at frame ${i}`);
    const done = trace.find(f => f.t >= steps * every && f.ys === 100 * steps);
    ok(done, `${fps} fps: never settled on ${100 * steps}`);
    ok(done.t - (steps - 1) * every <= settleTime(100) + every, `${fps} fps: settled late (${done.t.toFixed(2)} s)`);
    notes.push(`${fps}fps settled ${(done.t - (steps - 1) * every).toFixed(2)}s after last notch`);
  }
  return notes.join(", ");
});

check("2 far jump: 20 000 px down and back up ease without overshoot or snap and settle exactly", () => {
  const notes = [];
  for (const [y0, y1] of [[0, 20000], [20000, 0]]) for (const fps of [30, 60, 144]) {
    const trace = run(fixed(fps, 2), () => y1, y0);
    const issue = stepIssues(trace, y0);
    ok(!issue, `${y0}->${y1} at ${fps} fps: ${issue}`);
    const done = trace.find(f => f.ys === y1);
    ok(done && done.t <= settleTime(20000), `${y0}->${y1} at ${fps} fps: not settled by ${settleTime(20000).toFixed(2)} s`);
    ok(trace.every(f => f.ys === y1 || Math.abs(y1 - f.ys) >= SETTLE), "landed early: a snap of more than settle");
    if (fps === 60) notes.push(`${y0 < y1 ? "down" : "up"} settles in ${done.t.toFixed(2)} s`);
  }
  return notes.join(", ");
});

check("3 reversal: target flips mid-ease; never passes the new target", () => {
  const trace = run(fixed(60, 1.5), t => t < .1 ? 3000 : 500);
  ok(!stepIssues(trace, 0), stepIssues(trace, 0));
  const peak = Math.max(...trace.map(f => f.ys));
  ok(peak < 3000, "reached the abandoned target");
  ok(trace.at(-1).ys === 500, "did not settle on the new target");
});

check("4 frame-rate independence: same wall time -> within 1 px at 30/60/144 fps and jittered dt", () => {
  const marks = Array.from({ length: 12 }, (_, k) => (k + 1) / 6); // 1/6 s is a frame boundary at 30, 60 and 144 fps
  const inputs = { "20 000 px jump": () => 20000, "+300 px notches every 1/3 s": t => 300 * Math.min(6, Math.max(0, Math.ceil(t * 3 - 1e-9))) };
  // A notch at instant e (a frame boundary at every rate) is first seen by the next frame, which eases over the time since e
  // at every rate. A notch landing mid-frame is seen up to one frame later at a lower rate: that sampling delay is not easing.
  let worst = 0;
  for (const [name, target] of Object.entries(inputs)) {
    const at = trace => marks.map(m => trace.find(f => Math.abs(f.t - m) < 1e-9).ys);
    const ref = at(run(fixed(144, 2), target));
    for (const times of [fixed(30, 2), fixed(60, 2), jittered(2, marks), jittered(2, marks)]) {
      at(run(times, target)).forEach((v, i) => {
        worst = Math.max(worst, Math.abs(v - ref[i]));
        ok(Math.abs(v - ref[i]) <= 1, `${name}: ${Math.abs(v - ref[i]).toFixed(3)} px apart at t=${marks[i].toFixed(3)}`);
      });
    }
  }
  return `worst ${worst.toFixed(3)} px`;
});

check("5 edge cases: dt 0 or negative leaves ys; huge dt lands on target, never past", () => {
  ok(easeScroll(10, 500, 0, TAU, SETTLE) === 10, "dt = 0 moved");
  ok(easeScroll(10, 500, -.1, TAU, SETTLE) === 10, "dt < 0 moved");
  ok(easeScroll(10, 500, NaN, TAU, SETTLE) === 10, "dt NaN moved");
  const big = easeScroll(10, 500, 100, TAU, SETTLE);
  ok(big === 500, `huge dt gave ${big}`);
  ok(easeScroll(499.8, 500, 1 / 60, TAU, SETTLE) === 500, "sub-settle gap not landed");
  ok(easeScroll(400, 500, 1 / 60, TAU, 0) < 500, "settle 0 snapped");
});

check("6 velocity: from the eased value, 0 for an empty step", () => {
  ok(velocity(100, 130, .01) === 3000, "30 px in 10 ms is not 3000 px/s");
  ok(velocity(100, 130, 0) === 0, "dt = 0 gives non-zero velocity");
  const trace = run(fixed(60, 1), () => 1000);
  // from the first moving frame until the final settle step (which may land a sub-px gap at once)
  const v = trace.slice(1).filter(f => f.ys !== 1000).map((f, i) => velocity(trace[i].ys, f.ys, f.dt)).slice(1);
  ok(v.length > 10 && v[0] > 0, "no motion recorded");
  for (let i = 1; i < v.length; i++) ok(v[i] <= v[i - 1] + 1e-9, "velocity rises while easing toward a fixed target");
});

// ---- K1–K7: the D7 playback model (design/B4r.md §9) ----
const PL = core.play, END = cycle.phases.turn[0], { T: PT } = PL;
check("K1 playP: monotone, exactly 0 at t0 and exactly end at t0 + T, and 30/60/144 fps agree exactly", () => {
  ok(playP(5, 5, PT, END) === 0 && playP(5 + PT, 5, PT, END) === END && playP(99, 5, PT, END) === END && playP(4, 5, PT, END) === 0, "ends");
  for (const fps of [30, 60, 144]) {
    let prev = -1;
    for (let i = 0; i <= Math.ceil(PT * fps) + 2; i++) { const t = 2 + i / fps, p = playP(t, 2, PT, END); ok(p >= prev && p <= END, `${fps} fps not monotone at ${t}`); prev = p; }
  }
  for (const t of [3, 4.5, 6.1]) ok(playP(2 + t, 2, PT, END) === END * (t / PT), `t ${t}: not linear`);
  return `T ${PT} s, end ${END}`;
});
check("K2 liftAt: decreasing in c, exactly 0 at from·vh and 1 at to·vh, clamped outside", () => {
  for (const vh of [390, 740, 844, 900]) {
    const { from, to } = PL.lift;
    ok(liftAt(from * vh, vh, PL.lift) === 0 && liftAt(to * vh, vh, PL.lift) === 1, `${vh}: ends`);
    ok(liftAt(2 * vh, vh, PL.lift) === 0 && liftAt(-vh, vh, PL.lift) === 1, `${vh}: not clamped`);
    let prev = -1;
    for (let c = 1.2 * vh; c >= 0; c -= .5) { const L = liftAt(c, vh, PL.lift); ok(L >= prev, `${vh}: not monotone at ${c}`); prev = L; }
  }
});
check("K3 easeTo: within snap in ≤ 5τ, frame-rate independent, dt ≤ 0 holds", () => {
  const { tau, snap } = PL.lift;
  let v = 0, t = 0;
  while (Math.abs(1 - v) >= snap) { v = easeTo(v, 1, 1 / 60, tau); t += 1 / 60; }
  ok(t <= 5 * tau, `took ${t.toFixed(3)} s`);
  let a = .2; for (let i = 0; i < 10; i++) a = easeTo(a, .9, .01, tau);
  ok(Math.abs(a - easeTo(.2, .9, .1, tau)) < 1e-12, "10 × .01 s ≠ .1 s");
  ok(easeTo(.3, 1, 0, tau) === .3 && easeTo(.3, 1, -1, tau) === .3, "dt ≤ 0 moved");
  return `${t.toFixed(3)} s`;
});
const VHk = 844, H = 300;
const fOf = (top, y, t = 0, dt = 1 / 60) => ({ t, dt, y, vh: VHk, top, h: H });
check("K4 seedState: top at at·vh → printed and caught (lift follows the scroll); 1 px lower → idle", () => {
  const top = 2000, y = top - PL.at * VHk;
  const s = seedState(fOf(top, y), PL), s1 = seedState(fOf(top + 1, y), PL);
  ok(s.state === "printed" && s.caught && s.shown === liftAt(top + H / 2 - y, VHk, PL.lift), `at: ${JSON.stringify(s)}`);
  ok(s1.state === "idle", `1 px lower: ${s1.state}`);
  ok(startsAt(top, y, VHk, PL.at) && !startsAt(top + 1, y, VHk, PL.at), "startsAt");
});
// Scripted run: frames at 60 fps; y(t) given.
function runPage(st, top, yOf, t0, t1, dt = 1 / 60) {
  const out = [];
  for (let t = t0; t <= t1 + 1e-9; t += dt) {
    const f = fOf(top, yOf(t), t, dt), before = JSON.stringify(st), next = stepState(st, f, PL, END);
    ok(JSON.stringify(st) === before, "stepState mutated its input");
    out.push({ t, y: f.y, prev: st, st: next, p: pOf(next, t, PL, END) });
    st = next;
  }
  return out;
}
check("K5 stepState: threshold once; skip rules; play → printed at T + exit (PT1); catch-up; lift both ways; replay; no mutation", () => {
  const top = 3000, startY = top - PL.at * VHk, idle = { state: "idle", t0: 0, shown: 0, caught: true };
  // 1 threshold fires exactly once, at the first frame the top reaches at·vh
  const tr = runPage(idle, top, t => startY - 200 + 100 * t, 0, 4);
  ok(tr.filter(r => r.prev.state === "idle" && r.st.state === "play").length === 1, "threshold fired more or less than once");
  const fired = tr.find(r => r.st.state === "play");
  ok(startsAt(top, fired.y, VHk, PL.at) && !startsAt(top, tr[tr.indexOf(fired) - 1].y, VHk, PL.at) && fired.st.t0 === fired.t, "fired at the wrong frame");
  // 2 an idle page skipped past becomes printed without playing
  const sk = stepState(idle, fOf(top, top + H + 1), PL, END);
  ok(sk.state === "printed" && sk.caught && sk.shown === 1 && sk.t0 === -Infinity, `skipped idle: ${JSON.stringify(sk)}`);
  // 3 a playing page whose bottom goes above the viewport is printed and caught on that frame
  const pl = { state: "play", t0: 0, shown: 0, caught: true }, sp = stepState(pl, fOf(top, top + H + .5, 1), PL, END);
  ok(sp.state === "printed" && sp.caught && sp.shown === 1 && sp.t0 === -Infinity, `skipped play: ${JSON.stringify(sp)}`);
  ok(stepState(pl, fOf(top, top + H - .5, 1), PL, END).state === "play", "skip fired with the bottom still on screen");
  // 4 play → printed at exactly T + exit (centre held at the lift's middle), then the catch-up ends caught.
  // PT1: instead of printed at T -> T + exit; p holds END through the exit (the page waits for the machines).
  const yMid = top + H / 2 - (PL.lift.from + PL.lift.to) / 2 * VHk, JT = PT + PL.exit;
  const run = runPage(pl, top, () => yMid, 0, JT + 6 * PL.lift.tau, 1 / 64);
  const done = run.find(r => r.st.state === "printed");
  ok(done.t >= JT && done.t - 1 / 64 < JT && done.st.shown === 0 && !done.st.caught, `printed at ${done.t}`);
  ok(done.p === END && run[run.indexOf(done) - 1].p === END && run.find(r => r.t >= PT).p === END && run.filter(r => r.t < PT).at(-1).p < END,
     "p not continuous at the hand-off");
  const caught = run.find(r => r.st.caught && r.st.state === "printed");
  ok(caught && caught.t - done.t <= 5 * PL.lift.tau + 1 / 64, "catch-up didn't end within 5τ");
  // 5 once caught, shown = liftAt every frame, both ways; scrolling back never makes it idle
  const back = runPage(caught.st, top, t => yMid + 300 * Math.sin(t * 3), 0, 6);
  for (const r of back) {
    ok(r.st.state === "printed", "left printed");
    ok(r.st.shown === liftAt(top + H / 2 - r.y, VHk, PL.lift), `shown ${r.st.shown} ≠ lift at y ${r.y}`);
  }
  ok(back.some(r => r.st.shown === 0) && back.some(r => r.st.shown === 1), "lift not exercised both ways");
  // 6 a replay (card.js: {play, t0, shown 0, caught false}) plays from p 0
  const rp = { state: "play", t0: 10, shown: 0, caught: false };
  ok(pOf(rp, 10, PL, END) === 0 && stepState(rp, fOf(top, yMid, 10), PL, END).state === "play", "replay");
  return `fired at y ${fired.y.toFixed(0)}, printed at ${done.t.toFixed(3)} s, caught after ${(caught.t - done.t).toFixed(2)} s`;
});
check("K6 pOf: 0 idle, exactly 1 at shown 1, continuous at the hand-off (end on both sides)", () => {
  ok(pOf({ state: "idle", t0: 0, shown: 0, caught: true }, 9, PL, END) === 0, "idle");
  ok(pOf({ state: "printed", t0: 0, shown: 1, caught: true }, 9, PL, END) === 1, "shown 1");
  ok(pOf({ state: "play", t0: 0, shown: 0, caught: true }, PT, PL, END) === END && pOf({ state: "printed", t0: 0, shown: 0, caught: false }, PT, PL, END) === END, "hand-off");
});
check("K7 stopsOf / coverAt", () => {
  const s = stopsOf([{ y: 300, i: 2 }, { y: NaN, i: 9 }, { y: null, i: "map" }, { y: Infinity, i: 8 }, { y: 100, i: 0 }, { y: 100.6, i: 1 }, { y: 300.5, i: "map" }, { y: 300, i: 3 }, null], 1);
  ok(JSON.stringify(s) === JSON.stringify([{ y: 100, i: 0 }, { y: 100.6, i: 1 }, { y: 300, i: 2 }, { y: 300, i: 3 }]), `stopsOf ${JSON.stringify(s)}`); // pages kept, map deduped
  const vh = 900, y = 0; // band 300..600
  ok(coverAt([{ top: 200, h: 500 }], y, vh) === 1, "full");
  ok(coverAt([{ top: 0, h: 250 }, { top: 650, h: 100 }], y, vh) === 0, "gap");
  ok(Math.abs(coverAt([{ top: 250, h: 150 }, { top: 300, h: 150 }], y, vh) - 1 / 2) < 1e-12, "overlap double-counted");
});

console.log(failed ? `\n${failed} check(s) FAILED` : "\nall core checks passed");
process.exitCode = failed ? 1 : 0;
