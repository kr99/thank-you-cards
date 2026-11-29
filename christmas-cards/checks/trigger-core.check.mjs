// TL2 checks: pure trigger core, fake views, fake machine. One check per design/TIMELINE.md §4.2 row + §4.3/§4.7. node checks/trigger-core.check.mjs
import { stepTrigger, stepRest, seedTriggers, nextStop } from "../public/trigger-core.js";
import { createTimelineDirector } from "../public/timeline.js";
let failed = 0;
const ok = (c, m) => { if (!c) throw new Error(m); };
function check(name, fn) { try { fn(); console.log(`PASS ${name}`); } catch (e) { failed++; console.log(`FAIL ${name}: ${e.message}`); } }

const cfg = { enterFrac: 0.2, breakAway: 100, flipPx: 8, restMs: 100, release: 5 };
const vh = 800, box = { top: 1000, h: 400 };           // in place at y 800 (offset 0); band +-80px; fully above when y > 1400
const IN = 800, UP = 600, DOWN = 1000, PAST = 1500;    // y: in place, released up (machine moves down), released down, box above view
const mkS = (mode, lastY = IN) => ({ mode, lastY, run: 0 });
const V = (y, o = {}) => ({ y, vh, p: 0, ended: false, rest: true, muted: false, still: false, ...o });
const step = (mode, y, o, lastY) => stepTrigger(V(y, o), box, mkS(mode, lastY), cfg);
const is = (r, mode, kind, extra = {}) => {
  ok(r.state.mode === mode, `mode ${r.state.mode} != ${mode}`);
  ok(r.act.kind === kind, `act ${r.act.kind} != ${kind}`);
  for (const k in extra) ok(r.act[k] === extra[k], `act.${k} ${r.act[k]} != ${extra[k]}`);
};

check("row1 IDLE enter at rest in band -> PLAYING play(0,1)", () => is(step("IDLE", IN, { p: 0 }), "PLAYING", "play", { from: 0, to: 1, speed: 1 }));
check("row1b IDLE enter between Stops (band edge, fling missed the snap)", () => is(step("IDLE", IN + 70), "PLAYING", "play", { from: 0, to: 1 }));
check("row1c IDLE not at rest or outside band: stays IDLE", () => {
  is(step("IDLE", IN, { rest: false }), "IDLE", "none");
  is(step("IDLE", IN + 90), "IDLE", "none");
});
check("row2 PLAYING within breakAway: ignored", () => is(step("PLAYING", IN + 99, { p: 0.4 }), "PLAYING", "none"));
check("row3 PLAYING Release up -> REVERSING play(p,0)", () => is(step("PLAYING", UP, { p: 0.4 }), "REVERSING", "play", { from: 0.4, to: 0, speed: 1 }));
check("row4 PLAYING Release down -> FINISHING play(p,1,RELEASE)", () => is(step("PLAYING", DOWN, { p: 0.4 }), "FINISHING", "play", { from: 0.4, to: 1, speed: 5 }));
check("row4b RELEASE floor 5 even if cfg lower", () => {
  const r = stepTrigger(V(DOWN, { p: 0.4 }), box, mkS("PLAYING"), { ...cfg, release: 2 });
  ok(r.act.speed === 5, `speed ${r.act.speed}`);
  const f = stepTrigger(V(DOWN, { p: 0.4 }), box, mkS("PLAYING"), { ...cfg, release: 9 });
  ok(f.act.speed === 9, `speed ${f.act.speed}`);
});
check("row5 REVERSING flip down (>= flipPx) -> PLAYING play(p,1) speed 1", () => is(step("REVERSING", UP + 8, { p: 0.3 }, UP), "PLAYING", "play", { from: 0.3, to: 1, speed: 1 }));
check("row5b REVERSING small peek (< flipPx) does not flip; accumulates across frames; same-direction travel resets", () => {
  let r = stepTrigger(V(UP + 5, { p: 0.3 }), box, mkS("REVERSING", UP), cfg);
  is(r, "REVERSING", "none");
  r = stepTrigger(V(UP + 9, { p: 0.3 }), box, r.state, cfg); is(r, "PLAYING", "play", { to: 1 });
  r = stepTrigger(V(UP + 5, { p: 0.3 }), box, mkS("REVERSING", UP), cfg);
  r = stepTrigger(V(UP, { p: 0.3 }), box, r.state, cfg); ok(r.state.run === 0, "same-direction travel resets run");
  r = stepTrigger(V(UP + 5, { p: 0.3 }), box, r.state, cfg); is(r, "REVERSING", "none");
});
check("row6 FINISHING flip up -> REVERSING play(p,0) speed 1", () => is(step("FINISHING", DOWN - 8, { p: 0.7 }, DOWN), "REVERSING", "play", { from: 0.7, to: 0, speed: 1 }));
check("row6b FINISHING small jitter up does not flip", () => is(step("FINISHING", DOWN - 3, { p: 0.7 }, DOWN), "FINISHING", "none"));
check("row7 REVERSING back at the Stop at rest -> PLAYING play(p,1)", () => is(step("REVERSING", IN, { p: 0.2 }, IN), "PLAYING", "play", { from: 0.2, to: 1 }));
check("row7b REVERSING back at Stop but not at rest: keeps reversing", () => is(step("REVERSING", IN, { p: 0.2, rest: false }, IN), "REVERSING", "none"));
check("row8 PLAYING segment ends -> DONE", () => is(step("PLAYING", IN, { p: 1, ended: true }), "DONE", "none"));
check("row8b FINISHING segment ends -> DONE", () => is(step("FINISHING", DOWN, { p: 1, ended: true }), "DONE", "none"));
check("row9 REVERSING segment ends -> IDLE; re-entry replays", () => {
  const r = step("REVERSING", UP, { p: 0, ended: true }); is(r, "IDLE", "none");
  is(stepTrigger(V(IN), box, r.state, cfg), "PLAYING", "play", { from: 0, to: 1 });
});
check("row10 DONE stays done: enter, Release either way, passed", () => {
  for (const y of [IN, UP, DOWN, PAST]) is(step("DONE", y), "DONE", "none");
});
check("row11 still -> DONE, seek 1 once (any mode); already DONE = none", () => {
  for (const m of ["IDLE", "PLAYING", "REVERSING", "FINISHING"]) is(step(m, IN, { still: true }), "DONE", "seek", { p: 1 });
  is(step("DONE", IN, { still: true }), "DONE", "none");
});

check("transit fling: IDLE passed downward without resting -> seek 1 DONE", () => is(step("IDLE", PAST, { rest: false }), "DONE", "seek", { p: 1 }));
check("transit: passed judged only when fully above (still visible = no pop)", () => is(step("IDLE", 1399, { rest: false }), "IDLE", "none"));
check("transit: IDLE passed upward (box below view) = no change", () => is(step("IDLE", 0, { rest: false }), "IDLE", "none"));
check("transit: PLAYING scrolled past follows Release row once (FINISHING), not a seek", () => {
  const r = step("PLAYING", PAST, { p: 0.3, rest: false }); is(r, "FINISHING", "play", { from: 0.3, to: 1, speed: 5 });
  is(stepTrigger(V(PAST, { p: 0.3, rest: false }), box, r.state, cfg), "FINISHING", "none");
});
check("transit: long fling over N Stops = N seeks, zero concurrent plays", () => {
  const boxes = [0, 1, 2, 3].map(i => ({ top: 1000 + i * 1000, h: 400 }));
  const acts = boxes.map(b => stepTrigger(V(9000, { rest: false }), b, mkS("IDLE"), cfg).act.kind);
  ok(acts.every(k => k === "seek"), acts.join());
});
check("geometry mute: PLAYING ignores Release while muted, classifies after", () => {
  is(step("PLAYING", DOWN, { p: 0.4, muted: true }), "PLAYING", "none");
  is(step("PLAYING", DOWN, { p: 0.4 }), "FINISHING", "play");
});
check("rest by clock: rest only after restMs unchanged; y change restarts; segEnd = rest", () => {
  let r = stepRest(null, 0, 500, cfg); ok(!r.rest, "fresh not rest");
  r = stepRest(r.state, 99, 500, cfg); ok(!r.rest, "99ms");
  r = stepRest(r.state, 100, 500, cfg); ok(r.rest, "100ms");
  r = stepRest(r.state, 150, 501, cfg); ok(!r.rest, "moved");
  r = stepRest(r.state, 160, 501, cfg, true); ok(r.rest, "segment end counts as rest");
});

const boxes = [0, 1, 2].map(i => ({ top: 1000 + i * 1000, h: 400 }));   // Stop y = 800, 1800, 2800
check("seed: above = DONE seek 1, current = PLAYING at once, below = IDLE", () => {
  const s = seedTriggers(boxes, 1800, vh);
  is(s[0], "DONE", "seek", { p: 1 }); is(s[1], "PLAYING", "play", { from: 0, to: 1 }); is(s[2], "IDLE", "none");
});
check("seed: top of card (current = first) -> nothing above", () => {
  const s = seedTriggers(boxes, 800, vh); is(s[0], "PLAYING", "play"); is(s[1], "IDLE", "none");
});
check("seed in Off (still): every Stop DONE seek 1, incl. the current", () => {
  for (const r of seedTriggers(boxes, 1800, vh, true)) is(r, "DONE", "seek", { p: 1 });
});
check("Continue = plain next Stop below y, DONE or not; none at the end", () => {
  ok(nextStop(boxes, 800, vh) === 1, "from first"); ok(nextStop(boxes, 1000, vh) === 1, "between");
  ok(nextStop(boxes, 2800, vh) === -1, "at last = none"); ok(nextStop(boxes, 9000, vh) === -1, "past last");
  ok(nextStop(boxes, 0, vh) === 0, "above first");
});

check("fake view story drives Director: enter, release up reverses, flip down resumes from p, ends DONE", () => {
  const td = createTimelineDirector(), m = { p: 0, setProgress(p) { m.p = p; }, span: (a, b) => Math.abs(b - a) * 2 };
  let st = { mode: "IDLE", lastY: null, run: 0 }, h = null, t = 0, y = IN;
  const frame = (dy, rest = true) => {
    t += 100; y += dy; td.advance(t, y, vh);
    const r = stepTrigger(V(y, { p: m.p, rest, ended: !!h && h.state === "done" }), box, st, cfg); st = r.state;
    if (r.act.kind === "play") h = td.play({ machine: m, from: r.act.from, to: r.act.to, speed: r.act.speed });
    if (r.act.kind === "seek") td.play({ machine: m, from: r.act.p, to: r.act.p });
    return r.act;
  };
  const adv = ms => { for (let i = 0; i < ms / 100; i++) td.advance(t += 100, y, vh); };   // DT_MAX clamps a longer gap
  td.advance(0, y, vh);
  ok(frame(0).kind === "play", "enter");
  adv(400); ok(m.p > 0.1 && m.p < 0.5, `playing p=${m.p}`);
  const p0 = m.p; ok(frame(690 - IN).kind === "play", "release up"); ok(h.state === "playing", "reversing");
  adv(300); ok(m.p < p0, "reversed");
  const a = frame(20, false); ok(a.kind === "play" && a.from === m.p && a.to === 1, "flip down continues from current p");
  const p1 = m.p; adv(100); ok(m.p > p1, "forward again");
  for (let i = 0; i < 30; i++) { td.advance(t += 100, y, vh); frame(0); }
  ok(m.p === 1 && st.mode === "DONE", `end ${m.p} ${st.mode}`);
});

console.log(failed ? `${failed} FAILED` : "all passed"); process.exit(failed ? 1 : 0);
