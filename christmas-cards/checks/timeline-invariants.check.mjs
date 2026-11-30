// Director invariants over sweeps (replaces the v2-era A.check intent: exact ends, clean numbers, fixed baseline).
// Pure import of public/timeline.js, fake machine, fake clock. node checks/timeline-invariants.check.mjs
import { createTimelineDirector, SPEED } from "../public/timeline.js";
let failed = 0, ran = 0;
const ok = (c, m) => { if (!c) throw new Error(m); };
const near = (a, b, m, e = 1e-9) => ok(Math.abs(a - b) < e, `${m}: ${a} != ${b}`);
function check(name, fn) { ran++; try { const note = fn(); console.log(`PASS ${name}${note ? ` (${note})` : ""}`); } catch (e) { failed++; console.log(`FAIL ${name}: ${e.message}`); } }
const mk = (perUnit = 2) => { const m = { ps: [], setProgress(p) { m.ps.push(p); }, span: (a, b) => Math.abs(b - a) * perUnit * SPEED }; return m; };
// run one segment at fixed frame gap; returns { m, h, frames, wall } (wall = seconds until done)
function run(spec, gapMs, perUnit) {
  const td = createTimelineDirector(), m = mk(perUnit); let t = 0; td.advance(t, 0, 0);
  const h = td.play({ machine: m, ...spec });
  let frames = 0;
  while (h.state === "playing" && frames < 100000) { t += gapMs; td.advance(t, 0, 0); frames++; }
  return { m, h, frames, wall: t / 1000 };
}

check("sweep: every write finite, no -0, inside [from,to]; ends exactly at to; monotone toward to", () => {
  let n = 0;
  for (const [from, to] of [[0, 1], [1, 0], [0.1, 0.2], [0.8, 0.3], [0, 0.5]])
    for (const speed of [0.5, 1, 3, 5, 8]) for (const gap of [1, 16, 33, 100, 250]) {
      const { m, h } = run({ from, to, speed }, gap), lo = Math.min(from, to), hi = Math.max(from, to), dir = Math.sign(to - from);
      ok(h.state === "done", `${from}->${to} x${speed} @${gap}ms: ${h.state}`);
      ok(m.ps.every(p => Number.isFinite(p) && !Object.is(p, -0) && p >= lo - 1e-12 && p <= hi + 1e-12), `${from}->${to} x${speed} @${gap}ms: bad write`);
      ok(m.ps.at(-1) === to, `${from}->${to} x${speed} @${gap}ms: end ${m.ps.at(-1)}`);
      for (let i = 1; i < m.ps.length; i++) ok((m.ps[i] - m.ps[i - 1]) * dir >= -1e-12, `${from}->${to} x${speed}: not monotone at ${i}`);
      n++;
    }
  return `${n} runs`;
});
check("duration is a return value: wall time to done matches h.duration within one frame (gap <= clamp)", () => {
  for (const speed of [0.5, 1, 5]) for (const gap of [16, 50, 100]) {
    const { h, wall } = run({ from: 0.2, to: 0.9, speed }, gap);
    ok(wall >= h.duration - 1e-9 && wall < h.duration + gap / 1000 + 1e-9, `x${speed} @${gap}ms: wall ${wall} vs duration ${h.duration}`);
  }
});
check("frame-rate independent: same wall time gives same progress at 10 ms and 50 ms frames", () => {
  const at = gap => { const td = createTimelineDirector(), m = mk(); let t = 0; td.advance(0, 0, 0); td.play({ machine: m, from: 0.1, to: 0.9, speed: 2 });
    while (t < 500) { t += gap; td.advance(t, 0, 0); } return m.ps.at(-1); };
  near(at(10), at(50), "p at 0.5 s");
});
check("flip continues from current progress (no jump) and plays to the end at 5x", () => {
  const td = createTimelineDirector(), m = mk(); let t = 0; td.advance(0, 0, 0);
  td.play({ machine: m, from: 0, to: 1 });
  for (let i = 0; i < 6; i++) { t += 100; td.advance(t, 0, 0); }
  const cur = m.ps.at(-1); near(cur, 0.3, "mid p");
  const h = td.play({ machine: m, from: cur, to: 1, speed: 5 });
  near(m.ps.at(-1), cur, "first write of the new segment = current progress");
  near(h.duration, (1 - cur) * 2 / 5, "duration scales by remaining span / speed");
  const back = td.play({ machine: m, from: cur, to: 0 });
  near(m.ps.at(-1), cur, "reverse starts at current progress"); near(back.duration, cur * 2, "reverse span");
});
check("baseline: fixed script gives the recorded write sequence", () => {
  const td = createTimelineDirector(), m = mk(); let t = 0; td.advance(0, 0, 0);
  td.play({ machine: m, from: 0, to: 0.5, speed: 2 });
  for (let i = 0; i < 6; i++) { t += 100; td.advance(t, 0, 0); }
  const want = [0, 0.1, 0.2, 0.3, 0.4, 0.5];   // done at the 5th tick; the 6th tick writes nothing
  ok(m.ps.length === want.length, `${m.ps.length} writes, want ${want.length}`);
  want.forEach((w, i) => near(m.ps[i], w, `write ${i}`));
});
check("dt clamp: a 250 ms stall advances at most 100 ms of segment time", () => {
  const td = createTimelineDirector(), m = mk(2); td.advance(0, 0, 0);
  td.play({ machine: m, from: 0, to: 1, speed: 1 });   // 2 s long
  td.advance(250, 0, 0);
  near(m.ps.at(-1), 0.05, "progress after a 250 ms gap (0.1 s / 2 s, not 0.125)");
});

if (!ran) { console.log("FAIL: no checks ran"); process.exit(1); }
console.log(`${ran - failed}/${ran} passed`);
process.exit(failed ? 1 : 0);
