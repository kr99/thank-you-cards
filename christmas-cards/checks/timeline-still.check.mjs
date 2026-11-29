// Off / reduced motion through the Director's `still` (replaces the v2-era toggle-smoke intent: both modes reach the
// same end state, toggling back works). Pure import of public/timeline.js. node checks/timeline-still.check.mjs
import { createTimelineDirector } from "../public/timeline.js";
let failed = 0, ran = 0;
const ok = (c, m) => { if (!c) throw new Error(m); };
function check(name, fn) { ran++; try { fn(); console.log(`PASS ${name}`); } catch (e) { failed++; console.log(`FAIL ${name}: ${e.message}`); } }
const mk = () => { const m = { ps: [], setProgress(p) { m.ps.push(p); }, span: (a, b) => Math.abs(b - a) * 2 }; return m; };
const rig = () => { const td = createTimelineDirector(); let t = 0; const tick = (ms = 0) => { t += ms; return td.advance(t, 0, 0); }; tick(0); return { td, tick }; };
const script = (td, a, b) => td.play({ all: [{ machine: a }, { machine: b, from: 1, to: 0.25, speed: 2 }] });

check("both modes end in the same state", () => {
  const n = rig(), s = rig(), a1 = mk(), b1 = mk(), a2 = mk(), b2 = mk();
  script(n.td, a1, b1); for (let i = 0; i < 40; i++) n.tick(100);
  s.td.still = true; script(s.td, a2, b2); s.tick(16);
  ok(a1.ps.at(-1) === a2.ps.at(-1) && b1.ps.at(-1) === b2.ps.at(-1), "end states differ");
});
check("still from the start: every machine at end at once, no motion afterwards, idle frames empty", () => {
  const { td, tick } = rig(), a = mk(), b = mk(); td.still = true;
  let fired = 0; const h = td.play({ all: [{ machine: a }, { machine: b, from: 1, to: 0.25, speed: 2 }], then: () => fired++ });
  tick(16); ok(fired === 0, "then ran under still");
  ok(h.state === "done" && h.duration === 0 && a.ps.length === 1 && b.ps.length === 1, "not instant");
  tick(16); tick(100); ok(a.ps.length === 1 && b.ps.length === 1, "moved after still"); ok(tick(16).length === 0, "idle frame not empty");
});
check("still switched on mid-play: end state at once; switched off: next segment animates from its start", () => {
  const { td, tick } = rig(), a = mk(), b = mk(); script(td, a, b); tick(100);
  td.still = true; ok(a.ps.at(-1) === 1 && b.ps.at(-1) === 0.25, "not at end");
  td.still = false; tick(16);
  const h = td.play({ machine: a, from: 0, to: 1 });
  ok(h.state === "playing" && a.ps.at(-1) === 0, "did not restart from");
  tick(100); ok(a.ps.at(-1) > 0 && a.ps.at(-1) < 1, "no motion after leaving still");
});
check("still on, off, on: repeated toggles stay consistent", () => {
  const { td, tick } = rig(), a = mk();
  for (let i = 0; i < 3; i++) { td.still = true; ok(td.still === true, "on"); td.still = false; ok(td.still === false, "off"); }
  td.play({ machine: a }); for (let i = 0; i < 30; i++) tick(100); ok(a.ps.at(-1) === 1, "plays to end after toggles");
});

if (!ran) { console.log("FAIL: no checks ran"); process.exit(1); }
console.log(`${ran - failed}/${ran} passed`);
process.exit(failed ? 1 : 0);
