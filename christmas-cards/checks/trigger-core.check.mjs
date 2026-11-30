// TL2 checks: pure trigger core, fake views, fake machine. One check per design/TIMELINE.md §4.2 row + §4.3/§4.7. node checks/trigger-core.check.mjs
import { stepTrigger, stepRest, seedTriggers, nextStop } from "../public/trigger-core.js";
import { createTimelineDirector } from "../public/timeline.js";
let failed = 0;
const ok = (c, m) => { if (!c) throw new Error(m); };
function check(name, fn) { try { fn(); console.log(`PASS ${name}`); } catch (e) { failed++; console.log(`FAIL ${name}: ${e.message}`); } }

const cfg = { enterFrac: 0.2, breakAway: 100, flipPx: 8, restMs: 100, release: 5 };
const vh = 800, box = { top: 1000, h: 400 };           // in place at y 800 (offset 0); band +-80px; fully above when y > 1400
const IN = 800, UP = 600, DOWN = 1000, PAST = 1500;    // y: in place, released up (machine moves down), released down, box above view
const mkS = (mode, lastY = IN, armed = true) => ({ mode, lastY, run: 0, armed });
const VW = (y, o = {}) => ({ y, vh, top: 0, bottom: 0, maxY: 10000, ...o });   // geometry only (seed, nextStop)
const V = (y, o = {}) => ({ ...VW(y), p: 0, ended: false, rest: true, muted: false, still: false, ...o });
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
check("h>uh-centre: a box taller than the usable view (design A: band collapses to tol) enters at its centred target, not 5 px off; overflow accepted", () => {
  const tall = { top: 1000, h: 850 }, y0 = 1000 + 425 - 400;          // target y: box centre on the usable centre (uh 800)
  const at = y => stepTrigger(V(y, { p: 0 }), tall, mkS("IDLE", y), cfg);
  is(at(y0), "PLAYING", "play", { from: 0, to: 1 }); is(at(y0 + 2), "PLAYING", "play"); is(at(y0 + 5), "IDLE", "none");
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
  const s = seedTriggers(boxes, VW(1800), cfg);
  is(s[0], "DONE", "seek", { p: 1 }); is(s[1], "PLAYING", "play", { from: 0, to: 1 }); is(s[2], "IDLE", "none");
});
check("seed: top of card (current = first) -> nothing above", () => {
  const s = seedTriggers(boxes, VW(800), cfg); is(s[0], "PLAYING", "play"); is(s[1], "IDLE", "none");
});
check("seed in Off (still): every Stop DONE seek 1, incl. the current", () => {
  for (const r of seedTriggers(boxes, VW(1800), cfg, true)) is(r, "DONE", "seek", { p: 1 });
});
check("Continue = plain next Stop below y, DONE or not; none at the end", () => {
  ok(nextStop(boxes, VW(800), cfg) === 1, "from first"); ok(nextStop(boxes, VW(1000), cfg) === 1, "between");
  ok(nextStop(boxes, VW(2800), cfg) === -1, "at last = none"); ok(nextStop(boxes, VW(9000), cfg) === -1, "past last");
  ok(nextStop(boxes, VW(0), cfg) === 0, "above first");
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

const U = { ...cfg, enterFrac: 0.05 }, B = 56, uh = vh - B;           // usable: bottom bar 56, uh 744, usable centre y+372
const VU = (y, o = {}) => V(y, { bottom: B, ...o });
const bx = (y, h = 200, off = 0) => ({ top: y + 372 - h / 2 + off, h });   // box centred on the usable centre of y (+off)
const stU = (mode, b, y, o, c = U) => stepTrigger(VU(y, o), b, mkS(mode, y), c);
check("usable-centre-enter: centred on usable centre enters; centred on full-vh centre (28px lower) does not", () => {
  is(stU("IDLE", bx(800), 800), "PLAYING", "play", { from: 0, to: 1 }); is(stU("IDLE", { top: 1100, h: 200 }, 800), "IDLE", "none");
});
check("usable-passed: bottom at y+top-1 passed, at y+top+1 not; top inset flips a box (top-inset)", () => {
  is(stepTrigger(V(800, { rest: false }), { top: 600, h: 199 }, mkS("IDLE"), cfg), "DONE", "seek", { p: 1 });
  is(stepTrigger(V(800, { rest: false }), { top: 600, h: 201 }, mkS("IDLE"), cfg), "IDLE", "none");
  const b = { top: 600, h: 220 };
  is(stepTrigger(V(800, { rest: false }), b, mkS("IDLE"), cfg), "IDLE", "none");
  is(stepTrigger(V(800, { rest: false, top: 40 }), b, mkS("IDLE"), cfg), "DONE", "seek", { p: 1 });
});
check("usable-release: off just over breakAway vs usable centre releases; full-vh measure would not", () => {
  const b = { top: 1173, h: 200 };
  is(stepTrigger(VU(800, { p: 0.4 }), b, mkS("PLAYING"), cfg), "REVERSING", "play", { to: 0 });
  is(stepTrigger(V(800, { p: 0.4 }), b, mkS("PLAYING"), cfg), "PLAYING", "none");
});
check("seed-usable: current = box on usable centre, earlier DONE, later IDLE", () => {
  const s = seedTriggers([bx(-200), bx(800), bx(1800)], VU(800), U);
  is(s[0], "DONE", "seek", { p: 1 }); is(s[1], "PLAYING", "play"); is(s[2], "IDLE", "none");
});
const nb = [bx(800), bx(1800), bx(2800)];
check("nextstop-usable + snap epsilon: next Stop by usable targets; within tol of own target = next, beyond = current", () => {
  ok(nextStop(nb, VU(0), U) === 0 && nextStop(nb, VU(800), U) === 1, "usable targets");
  ok(nextStop(nb, VU(799.5), U) === 1 && nextStop(nb, VU(800.5), U) === 1, "epsilon"); ok(nextStop(nb, VU(797), U) === 0, "beyond tol = current");
});
check("bottom-zero = full-vh function: sweep y x h", () => {
  for (const h of [100, 300, 400]) for (let y = 0; y <= 2000; y += 25) {
    const b = { top: 1000, h }, off = b.top + h / 2 - y - vh / 2;
    const r = stepTrigger(V(y, { rest: true }), b, mkS("IDLE"), cfg);
    ok((r.state.mode === "PLAYING") === (Math.abs(off) <= 80 && b.top + h >= y), `y ${y} h ${h}`);
    ok((r.state.mode === "DONE") === (b.top + h < y), `passed y ${y} h ${h}`);
  }
});
check("animsize: h<=uh inside enters; h==uh enters; h>uh enters at centre only (+-tol), no throw", () => {
  is(stU("IDLE", bx(800, 300), 800), "PLAYING", "play"); is(stU("IDLE", bx(800, uh), 800), "PLAYING", "play");
  is(stU("IDLE", bx(800, 1.2 * uh), 800), "PLAYING", "play"); is(stU("IDLE", bx(800, 1.2 * uh, 1.5), 800), "PLAYING", "play"); is(stU("IDLE", bx(800, 1.2 * uh, 3), 800), "IDLE", "none");
});
check("band-but-clipped: h=.9uh, centre 41 lower (bottom under the buttons) does not enter; aligned enters", () => {
  const c = { ...cfg, enterFrac: 0.25 }, h = 0.9 * uh;
  is(stU("IDLE", bx(800, h, 41), 800, {}, c), "IDLE", "none"); is(stU("IDLE", bx(800, h), 800, {}, c), "PLAYING", "play");
});
check("clamped: page end enters only if contained (1px past tol = no); page top with inset; nextStop skips a clamped Stop at y", () => {
  const at = (top, y, o = {}) => stepTrigger(VU(y, { maxY: 1500, ...o }), { top, h: 200 }, mkS("IDLE", y), U).state.mode;
  ok(at(2046, 1500) === "PLAYING" && at(2047, 1500) === "IDLE", "page end containment");
  ok(at(38, 0, { top: 40 }) === "PLAYING" && at(37, 0, { top: 40 }) === "IDLE", "page top containment");
  ok(nextStop([{ top: 2046, h: 200 }], VU(1500, { maxY: 1500 }), U) === -1, "clamped target == y is not next");
});
check("uh-floor: bottom >= vh gives uh = floorFrac*vh, band positive, no throw", () => {
  const r = stepTrigger(V(800, { bottom: 900 }), { top: 950, h: 100 }, mkS("IDLE"), { ...cfg, enterFrac: 0.2 });   // floor uh 400: usable centre y+200 = box centre
  is(r, "PLAYING", "play");
});
check("one-target-fn: at y = target the box enters, is the seed's current and nextStop from 10px above", () => {
  const b = bx(800);
  is(stU("IDLE", b, 800), "PLAYING", "play"); is(seedTriggers([bx(-200), b], VU(800), U)[1], "PLAYING", "play"); ok(nextStop([b], VU(790), U) === 0, "next");
});
check("armed-edge-release: Release once on crossing; unarmed PLAYING far = no re-fire", () => {
  const r = step("PLAYING", UP, { p: 0.4 }); is(r, "REVERSING", "play"); ok(r.state.armed === false, "cleared");
  is(stepTrigger(V(DOWN, { p: 0.4 }), box, mkS("PLAYING", UP, false), cfg), "PLAYING", "none");
});
check("armed-flip-while-far: REVERSING flip down far from Stop -> PLAYING once, no Release re-fire (no ping-pong)", () => {
  let r = stepTrigger(V(UP + 9, { p: 0.3 }), box, mkS("REVERSING", UP, false), cfg); is(r, "PLAYING", "play");
  for (const y of [UP + 9, UP + 20, UP + 40]) { r = stepTrigger(V(y, { p: 0.5 }), box, r.state, cfg); is(r, "PLAYING", "none"); }
});
check("armed-rearm: re-arms within breakAway in any mode, then Release fires again", () => {
  let r = stepTrigger(V(IN + 50, { rest: false }), box, mkS("PLAYING", UP, false), cfg); ok(r.state.armed, "PLAYING rearm");
  is(stepTrigger(V(UP, { p: 0.4 }), box, r.state, cfg), "REVERSING", "play");
  ok(stepTrigger(V(IN + 50, { rest: false }), box, mkS("REVERSING", UP, false), cfg).state.armed, "REVERSING rearm");
});
check("seed-armed: far current unarmed, near armed; enter row from IDLE sets armed", () => {
  ok(seedTriggers(boxes, VW(1300), cfg)[0].state.armed === false, "far"); ok(seedTriggers(boxes, VW(1850), cfg)[1].state.armed === true, "near");
  ok(stepTrigger(V(IN), box, mkS("IDLE", IN, false), cfg).state.armed === true, "enter arms");
});
check("reversing-passed-seek1: REVERSING + passed -> DONE seek 1; playing-passed-muted-stays", () => {
  is(step("REVERSING", PAST, { rest: false }, UP), "DONE", "seek", { p: 1 });
  is(step("PLAYING", PAST, { p: 0.3, muted: true }), "PLAYING", "none");
});
check("release-cfg-default: cfg.release undefined or NaN -> speed 5", () => {
  for (const release of [undefined, NaN]) is(stepTrigger(V(DOWN, { p: 0.4 }), box, mkS("PLAYING"), { ...cfg, release }), "FINISHING", "play", { speed: 5 });
});
check("seed-empty-boxes: no boxes -> no throw, nothing", () => ok(seedTriggers([], VW(0), cfg).length === 0, "empty"));
check("breakaway-ge-band: band edge enters and is never Released at once, over device heights (portrait 390x844 required; 390 landscape informational)", () => {
  for (const h of [844, 800, 390, 2000]) {
    const e = { ...cfg, enterFrac: 0.2 }, y = 1000, bandPx = Math.floor(0.2 * (h - B) / 2);
    const view = { ...V(y), vh: h, bottom: B, maxY: 1e6 }, b = { top: y + (h - B) / 2 + bandPx - 50, h: 100 }, r = stepTrigger(view, b, mkS("IDLE", y), e);
    is(r, "PLAYING", "play"); is(stepTrigger({ ...view, p: 0.1, rest: true }, b, r.state, e), "PLAYING", "none");
  }
});
check("vh-change-without-measure: same box and insets, vh 800 -> 700 gives uh 644 and the usable centre y+322 (live vh, cached insets)", () => {
  const b = { top: 1000, h: 200 }, u = { ...cfg, enterFrac: 0.05 };
  is(stepTrigger(VU(1100 - 372), b, mkS("IDLE", 0), u), "PLAYING", "play");
  is(stepTrigger(VU(1100 - 322, { vh: 700 }), b, mkS("IDLE", 0), u), "PLAYING", "play");
  is(stepTrigger(VU(1100 - 372, { vh: 700 }), b, mkS("IDLE", 0), u), "IDLE", "none");   // the old y is 50 px off the new usable centre: outside .05 of 322
});
check("page shorter than vh: maxY < 0 clamps the target to 0 (no negative scroll target)", () => {
  ok(nextStop([{ top: 300, h: 100 }], VW(0, { maxY: -100 }), cfg) === -1, "target 0 is not below y 0");
  is(stepTrigger(V(0, { maxY: -100 }), { top: 300, h: 100 }, mkS("IDLE", 0), { ...cfg, enterFrac: 1 }), "PLAYING", "play");
});
check("seed-far-current: the nearest Stop outside the band does not enter: IDLE above the reader's reach (hero), DONE once passed", () => {
  const hero = seedTriggers([{ top: 3000, h: 300 }], VW(0), cfg); is(hero[0], "IDLE", "none");
  const past = seedTriggers([{ top: 300, h: 300 }], VW(5000), cfg); is(past[0], "DONE", "seek", { p: 1 });
});

console.log(failed ? `${failed} FAILED` : "all passed"); process.exit(failed ? 1 : 0);
