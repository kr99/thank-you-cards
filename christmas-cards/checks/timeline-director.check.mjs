// TL1 checks: pure TimelineDirector core, fake machine, fake clock. node checks/timeline-director.check.mjs
import { createTimelineDirector, SPEED } from "../public/timeline.js";
let failed = 0, ran = 0;
const ok = (c, m) => { if (!c) throw new Error(m); };
const near = (a, b, m) => ok(Math.abs(a - b) < 1e-9, `${m}: ${a} != ${b}`);
function check(name, fn) { ran++; try { fn(); console.log(`PASS ${name}`); } catch (e) { failed++; console.log(`FAIL ${name}: ${e.message}`); } }

// fake machine: 2 s per unit of progress; records [p, dt] per call
const mk = (perUnit = 2) => { const m = { calls: [], setProgress(p, dt) { m.calls.push([p, dt]); }, span: (a, b) => Math.abs(b - a) * perUnit * SPEED }; return m; };
const lastP = m => m.calls[m.calls.length - 1][0];
// fake clock: tick(ms) advances the clock and calls advance; first call at t=0 is the fresh frame
const rig = () => { const td = createTimelineDirector(); let t = 0; const r = { td, tick: (ms = 0) => { t += ms; return td.advance(t, 0, 0); } }; r.tick(0); return r; };

check("linear-exact-ends", () => {
  const { td, tick } = rig(), m = mk(); td.play({ machine: m });
  ok(m.calls[0][0] === 0, "start writes from");
  tick(100); near(lastP(m), 0.05, "p at 0.1s of 2s");
  for (let i = 0; i < 25; i++) tick(100);
  ok(lastP(m) === 1, "ends exactly at to");
});
check("speed-multiplier-duration", () => {
  const { td, tick } = rig(), m = mk(), h = td.play({ machine: m, speed: 4 });
  near(h.duration, 0.5, "duration = span/speed");
  for (let i = 0; i < 4; i++) tick(100); near(lastP(m), 0.8, "4x at 0.4s");
  tick(100); ok(lastP(m) === 1 && h.state === "done", "done at 0.5s");
});
check("reverse-from-gt-to", () => {
  const { td, tick } = rig(), m = mk(); td.play({ machine: m, from: 0.8, to: 0.2 });
  near(m.calls[0][0], 0.8, "starts at from"); tick(100); near(lastP(m), 0.75, "descending");
  for (let i = 0; i < 12; i++) tick(100); ok(lastP(m) === 0.2, "ends at to");
});
check("seek-from-eq-to-sync", () => {
  const { td, tick } = rig(), m = mk(), h = td.play({ machine: m, from: 0.4, to: 0.4 });
  ok(m.calls.length === 1 && m.calls[0][0] === 0.4, "one sync write");
  ok(h.state === "done" && h.duration === 0, "done, duration 0");
  tick(16); ok(m.calls.length === 1 && lastP(m) === 0.4, "no motion");
});
check("duration-return-value", () => {
  const td = createTimelineDirector(), m = mk(3);
  near(td.play({ machine: m, from: 0.2, to: 0.7, speed: 2 }).duration, 0.75, "|0.5|*3/2");
});
check("group-longest-duration", () => {
  const { td, tick } = rig(), a = mk(1), b = mk(4), h = td.play({ all: [{ machine: a }, { machine: b }] });
  near(h.duration, 4, "longest"); for (let i = 0; i < 11; i++) tick(100);
  ok(lastP(a) === 1 && h.state === "playing", "short done, group still playing");
  for (let i = 0; i < 30; i++) tick(100); ok(h.state === "done" && lastP(b) === 1, "group done with longest");
});
check("group-member-superseded", () => {
  const { td, tick } = rig(), a = mk(), b = mk(); let fired = 0;
  const h = td.play({ all: [{ machine: a }, { machine: b }], then: () => fired++ });
  tick(100); td.play({ machine: a, from: 0, to: 0.5 });
  ok(h.state === "superseded", "group superseded");
  for (let i = 0; i < 30; i++) tick(100); ok(fired === 0, "then not run"); ok(lastP(b) === 1, "other member still finishes");
});
check("unequal-speed-group", () => {
  const { td, tick } = rig(), a = mk(), b = mk(), h = td.play({ all: [{ machine: a, speed: 1 }, { machine: b, speed: 4 }] });
  near(h.duration, 2, "longest = slow member"); for (let i = 0; i < 5; i++) tick(100);
  near(lastP(a), 0.25, "a 1x"); ok(lastP(b) === 1, "b 4x done at 0.5s");
});
check("then-after-finish-carry", () => {
  const { td, tick } = rig(), a = mk(), b = mk(); let ran2 = 0;
  td.play({ machine: a, speed: 3, then: () => { ran2++; td.play({ machine: b }); } }); // a lasts 2/3 s
  for (let i = 0; i < 6; i++) tick(100);
  tick(100); // 0.7 s: overshoot 1/30 s carried into b
  ok(ran2 === 1, "then ran once"); near(lastP(b), 1 / 60, "b advanced by carried overshoot");
  near(b.calls[b.calls.length - 1][1], 1 / 30, "dt = overshoot");
});
check("then-chain-same-advance", () => {
  const { td, tick } = rig(), a = mk(0.05), b = mk(0.05), c = mk(); // a, b last 0.05 s each
  td.play({ machine: a, then: () => td.play({ machine: b, then: () => td.play({ machine: c }) }) });
  tick(100); // 0.1 s clamp: a done at 0.05, b done at 0.10, c starts at 0 overshoot
  ok(lastP(a) === 1 && lastP(b) === 1, "a and b finished in one advance"); ok(c.calls.length >= 1, "c started in the same advance");
});
check("then-not-on-superseded", () => {
  const { td, tick } = rig(), m = mk(); let f = 0;
  const h = td.play({ machine: m, then: () => f++ }); tick(100); td.play({ machine: m, from: 1, to: 0 });
  ok(h.state === "superseded", "state"); for (let i = 0; i < 30; i++) tick(100); ok(f === 0, "then not run");
});
check("then-not-on-cancelled", () => {
  const { td, tick } = rig(), m = mk(); let f = 0;
  const h = td.play({ machine: m, then: () => f++ }); tick(100); h.cancel();
  ok(h.state === "cancelled", "state"); const n = m.calls.length;
  for (let i = 0; i < 30; i++) tick(100); ok(f === 0 && m.calls.length === n, "no then, no more writes");
});
check("then-play-reentrancy-queued", () => {
  const { td, tick } = rig(), a = mk(), b = mk(); let inPlay = true, ranInside = false;
  td.play({ machine: a, speed: 4, then: () => { ranInside = true; } });
  inPlay = false; // then must never run inside play()
  ok(!ranInside, "not run in play");
  const z = td.play({ machine: b, from: 0.5, to: 0.5, then: () => { ranInside = true; } });
  ok(z.state === "done" && !ranInside, "zero-duration then not inside play");
  tick(0); ok(ranInside, "ran in advance");
});
check("zero-duration-then-next-frame", () => {
  const { td, tick } = rig(), m = mk(), n = mk(); let f = 0;
  td.play({ machine: m, from: 1, to: 1, then: () => { f++; td.play({ machine: n }); } });
  ok(f === 0, "not yet"); tick(16); ok(f === 1, "next advance"); ok(n.calls.length >= 1, "chained play started");
});
check("zero-duration-then-rearm-next-advance", () => {
  const { td, tick } = rig(), m = mk(); let n = 0;
  const loop = () => { if (++n < 100000) td.play({ machine: m, from: 1, to: 1, then: loop }); };
  td.play({ machine: m, from: 1, to: 1, then: loop });
  tick(16); ok(n === 1, `one re-arm step per advance, got ${n}`);
  tick(16); ok(n === 2, `second advance runs next, got ${n}`);
});
check("supersede-one-of-three", () => {
  const { td, tick } = rig(), a = mk(), b = mk(), c = mk(), h = td.play({ all: [{ machine: a }, { machine: b }, { machine: c }] });
  tick(100); td.play({ machine: b, from: 0, to: 0 });
  ok(h.state === "superseded", "group superseded"); tick(100);
  near(lastP(a), 0.1, "a continues"); near(lastP(c), 0.1, "c continues"); ok(lastP(b) === 0, "b replaced");
});
check("still-writes-to-once", () => {
  const { td, tick } = rig(), a = mk(), b = mk(), ha = td.play({ machine: a }), hb = td.play({ all: [{ machine: b, from: 1, to: 0.3 }] });
  tick(100); const na = a.calls.length; td.still = true;
  ok(a.calls.length === na + 1 && lastP(a) === 1, "a written to once"); ok(lastP(b) === 0.3, "b to");
  ok(ha.state === "done" && hb.state === "done", "handles done"); tick(100); tick(100); ok(a.calls.length === na + 1 && lastP(a) === 1, "no more motion");
});
check("still-drops-then", () => {
  const { td, tick } = rig(), m = mk(); let f = 0;
  td.play({ machine: m, then: () => f++ }); tick(100); td.still = true; tick(100); tick(100); ok(f === 0, "dropped");
  td.still = false; tick(16);
  const g = mk(); let h = 0; // queued seek `then` (not yet run) must also be dropped by still
  td.play({ machine: g, from: 0.5, to: 0.5, then: () => h++ }); td.still = true; tick(100); tick(100); ok(h === 0, "queued seek then dropped");
});
check("still-set-inside-then-drops-queued-then", () => {
  const { td, tick } = rig(), a = mk(), b = mk(), c = mk(); let second = 0;
  td.play({ machine: a, from: 0.5, to: 0.5, then: () => { td.still = true; } });
  td.play({ machine: b, from: 0.5, to: 0.5, then: () => { second++; td.play({ machine: c }); } });
  tick(16); ok(second === 0, "later queued then dropped by still"); ok(c.calls.length === 0, "no chained play");
});
check("throwing-then-escapes-advance", () => {
  const { td, tick } = rig(), m = mk(); td.play({ machine: m, from: 0.5, to: 0.5, then: () => { throw new Error("boom"); } });
  let msg = ""; try { tick(16); } catch (e) { msg = e.message; } ok(msg === "boom", "advance did not rethrow");
  tick(16); ok(true, "director usable after");
});
check("play-while-still", () => {
  const { td, tick } = rig(), m = mk(); let f = 0; td.still = true;
  const n = m.calls.length, h = td.play({ machine: m, from: 0.2, to: 0.9, then: () => f++ });
  ok(m.calls.length === n + 1 && lastP(m) === 0.9, "to written at once"); ok(h.state === "done" && h.duration === 0, "done");
  tick(100); tick(100); ok(f === 0, "then dropped"); ok(m.calls.length === n + 1, "no motion");
});
check("cancel-idempotent", () => {
  const { td, tick } = rig(), m = mk(), h = td.play({ machine: m });
  tick(100); h.cancel(); h.cancel(); ok(h.state === "cancelled", "cancelled");
  const g = td.play({ machine: m }); g.cancel(); g.cancel(); ok(g.state === "cancelled", "ok again");
  const d = td.play({ machine: m, from: 1, to: 1 }); d.cancel(); ok(d.state === "done", "cancel after done keeps done");
});
check("dt-clamp", () => {
  const { td, tick } = rig(), m = mk(); td.play({ machine: m }); tick(5000);
  near(lastP(m), 0.05, "5 s gap clamped to 0.1 s"); near(m.calls[m.calls.length - 1][1], 0.1, "dt passed = 0.1");
});
check("first-frame-dt-0", () => {
  const td = createTimelineDirector(), m = mk(); td.play({ machine: m });
  const w = td.advance(123456, 0, 0); near(m.calls[m.calls.length - 1][1], 0, "dt 0"); near(lastP(m), 0, "no movement on first frame");
  ok(w.length === 1, "written");
  td.still = true; td.still = false; td.play({ machine: m }); td.advance(123456 + 50, 0, 0);
  near(m.calls[m.calls.length - 1][1], 0, "dt 0 after still toggle");
});
check("writes-list-shape", () => {
  const { td, tick } = rig(), a = mk(), b = mk(); td.play({ all: [{ machine: a }, { machine: b }] });
  const w = tick(100);
  ok(Array.isArray(w) && w.length === 2, "two entries, once per machine");
  ok(w.every(e => Array.isArray(e) && e.length === 2), "[machine, p] pairs");
  ok(w[0][0] === a && w[1][0] === b, "write order"); near(w[0][1], 0.05, "p value");
  td.play({ machine: a, from: 0, to: 1 }); td.play({ machine: a, from: 0.5, to: 0.5 });
  const w2 = tick(0).filter(e => e[0] === a); ok(w2.length === 1 && w2[0][1] === 0.5, "last write wins, once per machine");
  const w3 = tick(16); ok(w3.length === 1 && w3[0][0] === b, "only b (still playing) written; a idle");
  b.calls.length = 0; for (let i = 0; i < 40; i++) tick(100); ok(tick(16).length === 0, "fully idle frame: empty list");
});

if (!ran) { console.log("FAIL: no checks ran"); process.exit(1); }
console.log(`${ran - failed}/${ran} passed`);
process.exit(failed ? 1 : 0);
