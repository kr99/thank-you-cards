// Core engine (component B): builds a section per message paragraph, eases the scroll, runs each page's print clock and
// its scroll-driven lift, and owns motion on/off, ?debug and print. Numbers live in cfg.js (core); the parts come from C–H
// (page, heads, origami, ornament, backdrop, perf); K, M and O plug in through continue.js, map.js and placer.js.
// Correction (2026-11-26): instead of one data-fold shape per page -> a list (D2); resolve() keeps them all as spec.folds.
// Correction (2026-11-26, O): instead of span.fold showing the last shape in the page's corner -> O's placer puts every
//   folded item on its bracket beside the paragraph; span.fold and every .placed line are gone; part() takes {back, front, persp}.
// Corrections (2026-11-26, B4r):
//   instead of scroll-scrubbed pinned pages -> flow spacing in both modes; each page prints on its own 6.6 s clock, started by
//     a scroll threshold or a tap, waits face up, and lifts into place as the reader scrolls; a replay knob per page;
//   instead of the output tray -> no tray (nothing stacks);
//   instead of the Motion toggle alone at bottom-right -> a .controls row: origami switch, Next page, Motion.
// Corrections (2026-11-26, D3 C1/C2, design/D3.md §2): instead of a 2-state Motion switch (on/off) -> 3D / 2D / Off, a plain
//   button that cycles 3D -> 2D -> Off -> 3D (reduced motion only sets the start: Off, else 3D); 3D without WebGL, or when
//   three.js fails to load or its context is lost, shows 2D with a note line; 3D <-> 2D is a view swap inside one rAF callback
//   (no setStill, measure, scrollTo or reseed); instead of Off resetting the machinery (resetMotion) -> Off freezes it in
//   place (backdrop redraws its last moving frame) and the next start eases in from there: ys is kept, the first frame
//   after a start steps dt 0, the pages seed at the reader's scrollY.
// D3 C3 hook: makeView() builds works3d.js on C1's canvas and renderer; view.draw() draws its live passes, dispose() disposes it.
import { CFG } from "./cfg.js";
import { fx } from "./svg.js";
import { easeScroll, velocity, liftOf, stepLift, pagePose, pageSpan, coverAt, createTriggers, bottomSpace, stopY } from "./motion.js";
import { createTimelineDirector } from "./timeline.js";
import { REST, PRINT_END, createCycle, createFeed } from "./page.js";
import { HEADS, ink, createHead } from "./heads.js";
import { SHAPES, createFolder } from "./origami.js";
import { GLYPHS, glyphSVG, lightsSVG, createArm } from "./ornament.js";
import { createBackdrop } from "./backdrop.js";
import { createPerf } from "./perf.js";
import { createLabels } from "./labels.js";
import { createReplay } from "./replay.js";
import { createContinue, glideOf } from "./continue.js";
import { createMap } from "./map.js";
import { createOrigami } from "./placer.js";
import { nextState, startState, shown, hasWebGL, open3D } from "./three-gears.js";
import { createWorks3d } from "./works3d.js"; // D3 C3 hook: the GL view draws into C1's canvas
import { createRig3d } from "./rig3d.js"; // D3 C10 hook: the rig and map canvases, drawn by one offscreen renderer
import "./placer3d.js"; // D3 C12 hook: registers the GL placer arm with rig3d.js
import "./heads3d-b.js"; // D3 C13/C14 hook: registers the GL print heads (all six kinds) with rig3d.js
import "./back3d.js"; // D3 C16 hook: registers the GL folder machine (back slot) with rig3d.js
import "./arm3d.js"; // D3 C15 hook: registers the GL stamp arm with rig3d.js
import "./map3d.js"; // D3 C17 hook: registers the GL map (sea, graticule, shadows, rods, plates) with rig3d.js

const { core } = CFG, { play } = core, END = PRINT_END, RIG_UP = CFG.cycle.rigUp;
const root = document.documentElement, main = document.querySelector("main"), msg = document.getElementById("message");
const params = new URLSearchParams(location.search), DEBUG = params.has("debug");
const controls = document.querySelector(".controls");
const btn = controls.querySelector(".motion-toggle"), label = btn.querySelector(".label");
const note = controls.querySelector(".motion-note") ?? Object.assign(controls.appendChild(document.createElement("p")), { className: "motion-note" });
note.setAttribute("role", "status");
const LABEL = { "3d": "3D", "2d": "2D", off: "Off" };
const EDGES_FOR = "typewheel"; // the head that strikes letter by letter needs each glyph's right edge (D: L.edges)
const r1 = n => Math.round(n * 10) / 10;
const perf = createPerf(params.has("perf"));
const backdrop = createBackdrop(document.querySelector(".works"));

// ---- 1. build: #message > p  ->  div.lights, section.sheet > .stage > [svg.rig.back, .persp > (.page > (p, span.mark), button.rp, div.op-pg), svg.rig.front];
//      figure.map gets its own lights slot ----
function pick(registry, name, attr) {
  if (Object.hasOwn(registry, name)) return name;
  const fallback = Object.keys(registry)[0];
  console.warn(`card: ${attr}="${name}" is unknown, using "${fallback}"`);
  return fallback;
}
function resolve(p, i) {
  const d = p.dataset, machine = pick(HEADS, d.machine, "data-machine"), head = HEADS[machine];
  const feeds = head.feeds ?? Object.keys(CFG.cycle.feeds); // feed names are C's
  let feed = d.feed ?? head.feed;
  if (!feeds.includes(feed)) { console.warn(`card: data-feed="${feed}" doesn't fit ${machine}, using "${head.feed}"`); feed = head.feed; }
  // data-fold may list several shapes (DECISIONS-v4 D2); each resolves on its own; O places them all (fold: the last, for L's title).
  const names = (d.fold ?? "").trim().split(/\s+/);
  if (names.length > 3) console.warn(`card: page ${i + 1} data-fold lists ${names.length} shapes; dropping "${names.slice(3).join(" ")}" (3 at most)`);
  const folds = names.slice(0, 3).map(n => pick(SHAPES, n, "data-fold"));
  return { machine, feed, folds, fold: folds.at(-1), glyph: pick(GLYPHS, d.glyph, "data-glyph") };
}
const slot = cls => { const el = document.createElement("div"); el.className = cls; el.setAttribute("aria-hidden", "true"); return el; };

const pages = [...msg.querySelectorAll(":scope > p")].map((p, i) => {
  const spec = resolve(p, i), sheet = document.createElement("section");
  sheet.className = "sheet flow";
  sheet.innerHTML = `<div class="stage"><svg class="rig back" aria-hidden="true"></svg><div class="persp"><div class="page"></div></div>` +
                    `<svg class="rig front" aria-hidden="true"></svg></div>`;
  p.before(slot("lights"));
  p.replaceWith(sheet);
  const q = s => sheet.querySelector(s), page = q(".page");
  page.append(p);
  page.insertAdjacentHTML("beforeend", `<span class="mark" aria-hidden="true">${glyphSVG(spec.glyph)}</span>`);
  // The page is a Machine on the TimelineDirector (TL5): q = its progress 0..1 over the whole job (print + exit), written by the Director;
  // lift = the scroll half (motion.js stepLift; TL8 moves it onto a Segment); h = the handle of the host's own play (tap, knob);
  // box: its document box {top, h, cx}, cached by measure() (no per-frame reads)
  const pg = { i, spec, sheet, page, text: p, mark: q(".mark"), stage: q(".stage"), persp: q(".persp"), back: q(".rig.back"), front: q(".rig.front"),
               key: "", M: null, G: null, cycle: null, parts: [], p: NaN, drawn: "", knob: null, q: 0, lift: { shown: 0, caught: true }, h: null,
               box: { top: 0, h: 0, cx: 0 } };
  // A write of 1 with no dt is a seek (the page is already past: its lift follows the scroll at once); a natural end (dt) eases the lift in.
  pg.machine = { span: (a, b) => pageSpan(a, b, play), setProgress(v, dt) {
    if (v >= 1 && pg.q < 1) pg.lift = dt === undefined ? { shown: liftOf({ y: ys, vh, ...pg.box }, play), caught: true } : { shown: 0, caught: false };
    pg.q = v;
  } };
  return pg;
});
const figure = msg.querySelector(":scope > figure.map");
figure?.before(slot("lights"));
msg.append(slot("lights"));
const lights = [...msg.querySelectorAll(".lights")];
for (const pg of pages) pg.knob = createReplay(pg.sheet, pg.i, onKnob);
const labels = createLabels({ pages, params, redraw: () => pages.forEach(pg => pg.p = NaN), // L: test labels
  // PT3 hook (tune.js): a page pick re-resolved; a tuned value rebuilt (every page and the works; gl: the 3D view remounted)
  respec: pg => { pg.spec = resolve(pg.text, pg.i); pg.mark.innerHTML = glyphSVG(pg.spec.glyph); },
  rebuild: ({ gl = false } = {}) => { worksKey = ""; for (const pg of pages) pg.key = ""; if (gl && view) { view.dispose(); view = null; if (motion === "3d") mount3D(); } measure(); } });
// TL4/TL5: the map and every page are Machines on the TimelineDirector (design/TIMELINE.md); the gantry (TL6) and the lift (TL8) keep their old paths.
// The Director's reads: the Stop box = the bound element's document box (the map's figure is CSS-sized to its whole animation; a page's box is its
// .page, read untransformed by readPages()), the usable view's bottom inset = the fixed bottom UI (.controls and the Labels switch; hidden or zero
// rects skipped), published to --stop-bottom. Continue's glide = continue.js's Machine, cancelled when the scroll drifts.
const SNAP = params.has("snap"); // html.snap: CSS proximity snap to the Stops (off unless asked, and while Continue glides); tuned on the real card
const boxOf = el => { const r = el.getBoundingClientRect(); return { top: r.top + scrollY, h: r.height, w: r.width }; };
const pageBox = new Map(); // a page's sheet -> its cached box
const insets = () => {
  const bottom = bottomSpace([controls, document.querySelector(".lb-switch")].map(el => el?.getBoundingClientRect() ?? null), root.clientHeight);
  root.style.setProperty("--stop-bottom", `${bottom}px`);
  return { top: 0, bottom };
};
const td = createTriggers(createTimelineDirector(), {
  box: el => pageBox.get(el)?.() ?? boxOf(el),
  insets,
  docH: () => root.scrollHeight,
  scroll: () => ({ y: scrollY, vh: root.clientHeight }),
  mark: (el, on) => el.classList.toggle("stop", on),
  glide: (y0, y1, opts) => glideOf(y0, y1, opts, () => cont.cancel("drift"))
});
const map = figure ? createMap(figure, { play: () => td.play({ machine: map, from: 0 }) }) : null; // replay: knob or tap
for (const pg of pages) { pageBox.set(pg.sheet, () => pg.box); td.bind({ machine: pg.machine, el: pg.sheet }); }
if (map) td.bind({ machine: map, el: figure });
const origami = createOrigami(controls, onOrigami);

// ---- state ----
let vw = 0, vh = 0, maxY = 0, lightsW = -1, worksKey = "";
let still = false, printing = false, restoreBy = -Infinity, input = false;
let raf = 0, primed = false, fresh = true, last = 0, ys = 0, vel = 0; // eased scroll and its velocity; fresh: the first frame after a start
// D3 Motion: motion = the switch's state ("3d" | "2d" | "off"); mode = the view shown while moving ("3d" | "2d");
// why = why 3D isn't showing ("" | "gl" | "load"); view = the mounted 3D view (C3 draws into it); loading = the one load.
let motion = "3d", mode = "2d", why = "", view = null, loading = null;
// K's host (continue.js): the Director's next(); a Stop's machine -> {i} (page index or "map") for the status line.
const cont = createContinue(controls, { next: onArrive => td.next(onArrive), stopOf: m => ({ i: m === map ? "map" : pages.find(pg => pg.machine === m).i }) });

// ---- 2. measure: writes first, then one read of every page, then rebuild what changed. Never touches the Machines' progress. ----
function measure() {
  vw = root.clientWidth; vh = root.clientHeight;
  root.style.setProperty("--vw", `${vw}px`);
  root.style.setProperty("--vh", `${vh}px`);
  root.style.setProperty("--clear", `${CFG.cycle.clear}px`);
  root.style.setProperty("--rig-up", `${RIG_UP}px`);
  root.style.setProperty("--tail", `${Math.round((1 - CFG.core.play.lift.to) * vh)}px`); // the last page's centre can reach lift.to
  origami.write(vw);
  if (vw !== lightsW) { lightsW = vw; for (const el of lights) el.innerHTML = lightsSVG(vw); }
  readPages();
  const mapBox = figure && boxOf(figure);
  map?.read(mapBox.w);
  td.measure();
  cont.cancel();
  for (const pg of pages) Object.assign(pg.knob.el.style, { left: `${fx(pg.M.left + pg.M.W)}px`, top: `${fx(pg.M.top - RIG_UP)}px` });
  if (`${vw}x${vh}` !== worksKey) { worksKey = `${vw}x${vh}`; backdrop.build(vw, vh); }
  backdrop.anchor?.(pages.map(pg => pg.box), maxY, pages.map(pg => pg.spec.machine), still || printing); // G4/S: stage targets, set-piece anchors
  if (still || printing) renderStill();
  else draw(frameNow());
  labels.refresh();
}

// Pages are read untransformed (a tilted page's rects are projected): transforms off, one read of every page,
// transforms back, dirty cache cleared so the next draw() rewrites them.
function readPages() {
  const saved = pages.map(pg => pg.page.style.transform);
  for (const pg of pages) pg.page.style.transform = "none";
  const Ms = pages.map(readM);
  maxY = root.scrollHeight - vh;
  pages.forEach((pg, i) => { pg.page.style.transform = saved[i]; pg.p = NaN; });
  pages.forEach((pg, i) => {
    const { box, ...M } = Ms[i], key = JSON.stringify(M);
    pg.box = box;
    if (key === pg.key) return;
    const cycle = createCycle(M, pg.spec.feed);
    Object.assign(pg, { key, M, cycle, G: cycle.G });
    buildParts(pg);
  });
}

// M (C5 §3): stage coordinates have their origin at the rig's top-left (viewport x 0, rigUp px above the stage top):
// stage size, page box, text box in the page (px), text rows and glyph count, vh; the type-wheel page's glyph edges.
// box: the page's document box, for the triggers, the lift, the stops and the scene.
function readM(pg) {
  const st = pg.stage.getBoundingClientRect(), b = pg.page.getBoundingClientRect(), t = pg.text.getBoundingClientRect();
  const cs = getComputedStyle(pg.text); // line-height may resolve to px or to a bare number
  const lineH = parseFloat(cs.lineHeight) * (cs.lineHeight.endsWith("px") ? 1 : parseFloat(cs.fontSize)) || t.height;
  const M = { stageW: vw, stageH: r1(RIG_UP + st.height), vh, top: r1(b.top - st.top + RIG_UP), left: r1(b.left - st.left), W: r1(b.width), H: r1(b.height),
              pLeft: r1(t.left - b.left), pTop: r1(t.top - b.top), pW: r1(t.width), pH: r1(t.height),
              rows: Math.max(1, Math.round(t.height / lineH)), chars: (pg.text.textContent.match(/\S/g) ?? []).length,
              box: { top: b.top + scrollY, h: b.height, cx: b.left + b.width / 2 } };
  if (pg.spec.machine === EDGES_FOR) M.edges = glyphEdges(pg.text, b.left);
  return M;
}

function glyphEdges(p, x0) {
  const edges = [], range = document.createRange(), walk = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
  for (let n; (n = walk.nextNode());) for (let i = 0; i < n.data.length; i++) {
    if (/\s/.test(n.data[i])) continue;
    range.setStart(n, i);
    range.setEnd(n, i + 1);
    edges.push(r1(range.getBoundingClientRect().right - x0));
  }
  return edges;
}

// Every page has a rig; each part draws into its layer and aims through G. The folder (and O's placer) only while
// the origami switch is on.
function buildParts(pg) {
  const { G, spec, cycle } = pg, box = `0 0 ${fx(G.stageW)} ${fx(G.stageH)}`;
  for (const layer of [pg.back, pg.front]) { layer.replaceChildren(); layer.setAttribute("viewBox", box); }
  Object.assign(pg.persp.style, { perspective: cycle.stageCSS.perspective, perspectiveOrigin: cycle.stageCSS.origin });
  const parts = [createFeed(pg.back, G)], slots = { back: [{ name: "feed", part: parts[0] }], front: [] }; // D3 C10: rig3d's slots
  if (origami.on()) { // the folder keeps clear of this page's own head only (E: kind)
    parts.push(createFolder(pg.back, G, { shapes: spec.folds, shape: spec.fold, kind: spec.machine, lane: origami.lane() }));
    slots.back.push({ name: "folder", part: parts.at(-1) });
    const placer = origami.part({ back: pg.back, front: pg.front, persp: pg.persp }, G, spec); // O's arm goes under D's head and F's arm
    if (placer) { parts.push(placer); slots.front.push({ name: "placer", part: placer }); }
  }
  parts.push(createHead(pg.front, G, { kind: spec.machine }), createArm(pg.front, G, { mark: pg.mark }));
  slots.front.push({ name: "head", part: parts.at(-2) }, { name: "arm", part: parts.at(-1) });
  pg.parts = parts; pg.slots = slots;
  if (DEBUG) pg.front.insertAdjacentHTML("beforeend", `<g class="debug">${G.debugPts.map(([x, y]) =>
    `<circle cx="${fx(x)}" cy="${fx(y)}" r="${core.debugR}"/>`).join("")}</g>`);
}

// ---- 3. loop (motion on only): K first, then ys eases toward scrollY; the clocks read Frame.t, the lifts read ys ----
// Corrections (2026-11-25): instead of motion snapping to raw scroll (jumps with notched scroll wheels)
//   -> all machinery eases smoothly toward the scroll position over time, regardless of how the scroll arrives.
function tick(now) {
  if (root.dataset.motion !== mode) root.dataset.motion = mode; // D3: a 3D <-> 2D press swaps the view in this callback
  const t = now / 1000, dt = primed && !fresh ? Math.min(t - last, core.dtMax) : 0, prev = ys;
  ys = primed ? easeScroll(ys, scrollY, dt, core.ease, core.settle) : scrollY;
  vel = velocity(prev, ys, dt);
  primed = true;
  fresh = false;
  last = t;
  perf.frame(now);
  if (SNAP) root.classList.toggle("snap", !cont.state.playing); // K's glide drives the scroll: no snap while it runs
  if (restoreBy === -Infinity) restoreBy = t + play.restore; // the first frame after load opens the late-restore window
  td.advance(now, scrollY, root.clientHeight); // the Director's frame: clocks, triggers, the Machines' poses (and Continue's glide)
  draw({ t, dt, y: ys, vel, vh, vw, still: false });
  if (mode === "3d") view?.draw(); // C3: works3d draws the live passes from this frame's s
  raf = requestAnimationFrame(tick);
}
// The first frame after a start steps dt 0 from the kept ys (Off -> on eases in from the frozen frame, D3 M8).
const start = () => { if (!raf) { fresh = true; raf = requestAnimationFrame(tick); } };
const stop = () => { cancelAnimationFrame(raf); raf = 0; };
const resetMotion = () => { primed = false; backdrop.reset(); }; // next frame: ys = scrollY, vel = 0
const frameNow = () => still || printing
  ? { t: performance.now() / 1000, dt: 0, y: scrollY, vel: 0, vh, vw, still: true } // motion off: the scroll as is
  : { t: last, dt: 0, y: primed ? ys : scrollY, vel: primed ? vel : 0, vh, vw, still: false };

// ---- 4. draw ----
function applyCss(pg, css) {
  const s = pg.page.style;
  s.transform = css.transform;
  s.transformOrigin = css.origin;
  s.opacity = css.opacity;
}
// ink() gives the revealed share f of the text box along an axis, from its start or end edge; full ink is unclipped.
function clipOf({ axis, from, f }) {
  if (f >= 1) return "none";
  const cut = `${fx((1 - f) * 100)}%`, start = from === "start";
  const sides = axis === "x" ? [0, start ? cut : 0, 0, start ? 0 : cut] : [start ? 0 : cut, 0, start ? cut : 0, 0];
  return `inset(${sides.join(" ")})`;
}

// The Machines' poses were written by the Director this frame (pg.q); the lift's catch-up steps here (a resize's redraw has dt 0).
function draw(frame) {
  const { t, y } = frame, plays = [];
  for (const pg of pages) {
    const { q } = pg;
    if (q >= 1) pg.lift = stepLift(pg.lift, liftOf({ y, vh, ...pg.box }, play), frame.dt, play);
    const { tm, mp, md, p } = pagePose(q, pg.lift.shown, play, END), state = q <= 0 ? "idle" : q < 1 ? "play" : "printed";
    if (state === "play") plays.push({ i: pg.i, kind: pg.spec.machine, p: mp, t0: t - tm, bed: [pg.box.cx, pg.box.top + pg.box.h - y], top: pg.box.top - y }); // top: G4 set-down
    if (p === pg.p && state === pg.drawn && md === pg.md) continue;
    pg.p = p; pg.md = md;
    pg.drawn = state;
    const r = pg.cycle.at(p);
    applyCss(pg, r.css);
    pg.text.style.clipPath = clipOf(ink(pg.spec.machine, r.ph, pg.G.L));
    // PT1: the machines read the job's clock (mph), the page's own transform the scroll lift (r.css)
    const mph = { ...(mp === p ? r : pg.cycle.at(mp)).ph, turn: 0, drop: md };
    for (const part of pg.parts) part.update(mph, tm);
    if (!pg.parts.length) showFinished(pg); // no arm or folder on this page
    pg.knob.set(state, p);
    labels.page(pg, r, { state, shown: pg.lift.shown });
  }
  backdrop.draw(frame, { focus: coverAt(pages.map(pg => pg.box), y, vh), plays });
}

// ---- replay, tap ----
// Both are the host's own Segment on the page's Machine (the Director tracks a play on a bound machine as PLAYING; design §4.4).
// start: an idle page (q 0) plays from the start (tap, knob while idle).
const idle = pg => pg.q === 0 && pg.h?.state !== "playing";
function startPage(pg) {
  if (still || printing || !idle(pg)) return;
  pg.h = td.play({ machine: pg.machine, from: 0 });
}
// replay: any page prints again from p = 0; its parts are rebuilt (outside measure(), so L tags them here).
function replayPage(pg) {
  if (still || printing) return;
  pg.mark.classList.remove("inked");
  buildParts(pg);
  labels.tag(pg.stage);
  pg.p = NaN;
  pg.h = td.play({ machine: pg.machine, from: 0 });
}
function onKnob(i) { const pg = pages[i]; if (idle(pg)) startPage(pg); else replayPage(pg); }

// A tap: pointerdown and pointerup with the same id, moved under tapSlop px, not on a button or link; idle pages only.
let down = null;
msg.addEventListener("pointerdown", e => { down = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
msg.addEventListener("pointerup", e => {
  const d = down;
  down = null;
  if (!d || d.id !== e.pointerId || still || printing) return;
  if (Math.hypot(e.clientX - d.x, e.clientY - d.y) >= play.tapSlop || e.target.closest?.("button, a")) return;
  const pg = pages.find(pg => pg.sheet === e.target.closest?.(".sheet"));
  if (pg) startPage(pg);
});

// O's switch changed: every page's parts rebuilt (in still mode too: measure() rebuilds, then renders still).
function onOrigami() {
  for (const pg of pages) pg.key = "";
  measure();
}

// ---- 5. motion off and print: every page finished, nothing queued ----
// Stamp inked (F's arm); O's items show by CSS while still or printing.
function showFinished(pg) {
  pg.mark.classList.add("inked");
}
// Leaving still: the parts cache what they last drew, so start them over: classes cleared, every part rebuilt by measure().
function restartParts() {
  for (const pg of pages) {
    pg.mark.classList.remove("inked");
    pg.key = "";
  }
}

function renderStill() {
  for (const pg of pages) {
    applyCss(pg, REST);
    pg.text.style.clipPath = "none";
    showFinished(pg);
    pg.p = NaN;
  }
  const f = frameNow();
  backdrop.draw(f, { focus: 0, plays: [] });
  td.advance(performance.now(), scrollY, root.clientHeight); // still: the Director writes every machine's end state
}

function setMode(v) {
  still = v;
  root.classList.toggle("still", v); // H, L and base.css read Off from html.still
  td.still = still || printing; // no motion: the Director writes every machine's end state
}

// The page nearest mid-screen (none while still in the hero), and the scroll that shows it centred (K's stop).
function centredPage() {
  const mid = vh / 2, rects = pages.map(pg => pg.sheet.getBoundingClientRect());
  if (!rects.length || rects[0].top > mid) return null;
  const gap = r => Math.max(r.top - mid, mid - r.bottom, 0);
  return pages[rects.reduce((best, r, i) => gap(r) < gap(rects[best]) ? i : best, 0)];
}
const restY = pg => stopY(pg.box, { vh, ...insets(), maxY }); // the Stop's y: the box on the usable centre (the one fn Continue and the triggers share)

// Corrections (2026-11-25): instead of reduced motion only from the device setting -> an on/off switch;
//   the device setting is only its starting state.
// D3 (C2): no resetMotion here: Off freezes the machinery in place and the next start eases in from it.
function setStill(v) {
  const anchor = centredPage();
  setMode(v);
  if (v) stop(); else restartParts();
  measure();
  if (anchor) scrollTo(0, restY(anchor));
  if (v) renderStill(); // pages at the new scroll position; the backdrop redraws its frozen frame
  if (!v) start(); // leaving still: the Director seeds itself at the first frame, at the current scrollY
}

// ---- D3 Motion: 3D / 2D / Off ----
const glOK = () => typeof WebGLRenderingContext !== "undefined" && hasWebGL(document); // no probe where WebGL isn't defined
// What shows for the chosen state: 3D while three.js loads shows 2D with no note; the switch keeps its own label.
function apply() {
  const sh = motion === "3d" && !view && !why ? { state: "2d", note: "" } : shown(motion, !!view, why || "gl");
  label.textContent = `Motion: ${LABEL[motion]}`;
  btn.dataset.state = motion;
  note.textContent = sh.note;
  if ((sh.state === "off") !== still) setStill(!still);
  if (!still) mode = sh.state;
  if (still || !raf) root.dataset.motion = still ? "off" : mode; // moving: the next frame swaps (tick)
}
function choose(st) {
  motion = st;
  if (st === "3d" && !view) { why = ""; mount3D(); } // one try per press
  apply();
}
// Load three.js once (a press while it loads waits on the same promise; a failed load is tried again on a later 3D press),
// then mount the view. Last press wins: if the switch has moved on, nothing mounts.
async function mount3D() {
  if (!glOK()) { why = "gl"; return; }
  const r = await (loading ??= open3D({ gl: true }).then(r => { if (!r.THREE) loading = null; return r; }));
  if (motion !== "3d" || view) return;
  if (!r.THREE) why = r.why;
  else try { view = makeView(r.THREE); } catch { why = "gl"; }
  apply();
}
// C1's view: canvas.works3d (before svg.works) and its renderer; hidden by CSS unless html[data-motion="3d"]; kept in
// Off (no rebuild for Off -> 3D). Context lost (WebGL 1.0 §5.15.2): disposed, 2D + note.gl, [data-gl] marks removed;
// webglcontextrestored is not used (no preventDefault): a later 3D press mounts a new one.
function makeView(THREE) {
  const works = document.querySelector(".works"), canvas = document.createElement("canvas");
  canvas.className = "works3d";
  canvas.setAttribute("aria-hidden", "true");
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  works.before(canvas);
  let gl; // D3 C3 hook (C1 left draw() empty): a kit that fails to build leaves no canvas behind (2D + note.gl)
  try { gl = createWorks3d({ THREE, canvas, renderer, backdrop }); } catch (e) { renderer.dispose(); canvas.remove(); throw e; }
  // D3 C10 hook: the rig and map host (its renderer is made on the first GL rig part; its loss is this view's loss)
  let rigs; try { rigs = createRig3d({ THREE, pages, figure, map, onLost: () => lost() }); } catch (e) { gl.dispose(); renderer.dispose(); canvas.remove(); throw e; }
  const v = { THREE, canvas, renderer, gl, rigs, draw: () => { gl.draw(); rigs.draw(); },
              dispose() { canvas.removeEventListener("webglcontextlost", lost); rigs.dispose(); gl.dispose(); renderer.dispose(); canvas.remove(); } };
  function lost() {
    if (view !== v) return;
    v.dispose();
    view = null; why = "gl";
    for (const el of document.querySelectorAll("[data-gl]")) el.removeAttribute("data-gl");
    apply();
  }
  canvas.addEventListener("webglcontextlost", lost);
  return v;
}

function beforePrint() {
  if (printing) return;
  printing = true;
  td.still = true;
  stop();
  cont.cancel();
  root.classList.add("printing");
  renderStill();
}
function afterPrint() {
  if (!printing) return;
  printing = false;
  td.still = still; // leaving still seeds the Director at the next frame
  root.classList.remove("printing");
  if (!still) restartParts(); // printed while motion off: the finished state stays
  measure();
  if (!still) start(); // states kept: the next frame redraws from them
}

// ---- start ----
motion = startState({ reduced: matchMedia("(prefers-reduced-motion: reduce)").matches });
setMode(motion === "off");
if (motion === "3d") mount3D();
apply();
measure();
if (!still) start();
btn.addEventListener("click", () => choose(nextState(motion)));
addEventListener("resize", () => { // the phone address bar resizes the window without changing these
  if (root.clientWidth === vw && root.clientHeight === vh) return;
  measure();
  if (!still) resetMotion(); // Off stays frozen
});
new ResizeObserver(() => measure()).observe(main); // also catches the web-font swap
// A scroll the browser restores after the first frame (at load, after fonts) or from the back-forward cache resets the eased scroll
// (the backdrop's flywheel doesn't jump); the Machines land through the Director's transit rules. Any user input first closes the window.
const reseed = () => { if (still || printing) return; resetMotion(); };
for (const e of ["wheel", "touchstart", "keydown", "pointerdown", "click"]) addEventListener(e, () => { input = true; }, { passive: true }); // click: K's lever with no pointer event (a screen reader)
addEventListener("scroll", () => { if (restoreBy !== -Infinity && !input && last <= restoreBy) { restoreBy = 0; reseed(); } }, { passive: true });
addEventListener("pageshow", e => { if (e.persisted) reseed(); });
addEventListener("beforeprint", beforePrint);
addEventListener("afterprint", afterPrint);
matchMedia("print").addEventListener("change", e => e.matches ? beforePrint() : afterPrint()); // older WebViews
