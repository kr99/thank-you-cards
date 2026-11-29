// Scroll easing (component B) and the Director's DOM adapter (TL4). Pure: no DOM (the host injects reads), no clock. checks/core.check.mjs tests this file.
// Corrections (2026-11-25): instead of motion snapping to raw scroll (notched wheels made the gears jump)
//   -> every part reads one eased scroll value that approaches scrollY smoothly, however the scroll arrives.
// Correction (v3 nits, arch C1): instead of its own clamp01 and exponential approach -> svg.js's (one copy each).
import { approach, clamp01 } from "./svg.js";
import { stepTrigger, stepRest, seedTriggers } from "./trigger-core.js";

// One frame of exponential approach from ys toward y over dt seconds (time constant tau).
// Frame-rate independent (n frames of dt equal one frame of n·dt), monotone, never overshoots;
// once within `settle` px it lands exactly on y. dt <= 0 leaves ys unchanged.
export function easeScroll(ys, y, dt, tau, settle = 0) {
  if (!(dt > 0)) return ys;
  const next = approach(ys, y, dt, tau);
  return Math.abs(y - next) < settle ? y : next;
}

// Velocity (px/s) of the eased value between two frames; 0 for an empty step.
export const velocity = (ys0, ys1, dt) => dt > 0 ? (ys1 - ys0) / dt : 0;

// ---- D7 playback (B4r §4): one page's print clock, its scroll-driven lift and its states. Pure; card.js passes
// play = CFG.core.play and end = PRINT_END (page.js). Document px (top, h, y) and viewport px (c, vh).
// Corrections (2026-11-26): instead of scroll-scrubbed pinned pages -> each page prints on its own clock, started by a
//   scroll threshold or a tap, waits face up, and lifts into place as the reader scrolls.
// p over the clock: 0 at t0, exactly `end` at t0 + T, linear between (a function of t, so every frame rate agrees).
export const playP = (t, t0, T, end) => t - t0 >= T ? end : end * clamp01((t - t0) / T);
// Lift share for a page centre c (viewport px): exactly 0 at or below from·vh, exactly 1 at or above to·vh.
export const liftAt = (c, vh, { from, to }) => c >= from * vh ? 0 : c <= to * vh ? 1 : (from * vh - c) / ((from - to) * vh);
// One frame of exponential approach to target (time constant tau); dt ≤ 0 leaves v as it is.
export const easeTo = approach;
// The scroll threshold: the page's top is at or above at·vh.
export const startsAt = (top, y, vh, at) => top - y <= at * vh;
// PT1 trigger: the threshold, or the previous page's centre (viewport px, f.prevC) at or above lead·vh.
export const triggered = (f, play) => startsAt(f.top, f.y, f.vh, play.at) || (f.prevC != null && play.lead != null && f.prevC <= play.lead * f.vh);
const liftOf = ({ y, vh, top, h }, play) => liftAt(top + h / 2 - y, vh, play.lift);

// On load and on Motion on: a page at or above the threshold starts printed and caught (its lift follows the scroll at
// once); every other page starts idle.
export function seedState(f, play) {
  return startsAt(f.top, f.y, f.vh, play.at) ? { state: "printed", t0: -Infinity, shown: liftOf(f, play), caught: true }
                                             : { state: "idle", t0: 0, shown: 0, caught: true };
}

// One frame of a page's state. f = {t, dt, y, vh, top, h}. Never mutates st.
export function stepState(st, f, play, end) {
  const L = liftOf(f, play);
  if (st.state !== "printed" && f.top + f.h < f.y) return { state: "printed", t0: -Infinity, shown: L, caught: true }; // skipped past: finished, as seeded (tp = T)
  if (st.state === "idle") return triggered(f, play) ? { ...st, state: "play", t0: f.t } : st;
  if (st.state === "play") return f.t - st.t0 >= play.T + (play.exit ?? 0) ? { state: "printed", t0: st.t0, shown: 0, caught: false } : st;
  if (st.caught) return st.shown === L ? st : { ...st, shown: L };
  const shown = easeTo(st.shown, L, f.dt, play.lift.tau);
  return Math.abs(shown - L) < play.lift.snap ? { ...st, shown: L, caught: true } : { ...st, shown };
}

// The page's p: 0 idle, the clock while playing, end + (1 − end)·shown once printed (exactly 1 at shown 1).
export const pOf = (st, t, play, end) => st.state === "idle" ? 0 : st.state === "play" ? playP(t, st.t0, play.T, end)
  : st.shown >= 1 ? 1 : end + (1 - end) * st.shown;

// PT1: the machines' clock (design/PT.md §2), a function of t and the state only, never of the scroll. jobP: p for feed, print,
// stamp, fold (the play's p, then end); jobDrop: the exit, 0 → 1 over [T, T + exit] of the job's time (1 for a page
// finished without a clock, t0 −∞).
// Corrections (PT1, owner 00:34): instead of the machines reading the page's ph (turn and drop on the scroll lift) -> jobP,
//   turn 0, drop on the clock; instead of printed at T -> at T + exit, so the lift waits for the machines to leave.
export const jobP = (st, t, play, end) => st.state === "idle" ? 0 : st.state === "play" ? playP(t, st.t0, play.T, end) : end;
export function jobDrop(st, t, play) {
  if (st.state === "idle") return 0;
  const tm = Number.isFinite(st.t0) ? t - st.t0 : Infinity, ex = play.exit ?? 0;
  return ex > 0 ? clamp01((tm - play.T) / ex) : tm >= play.T ? 1 : 0;
}

// K's stops: entries {y, i}; finite y only, sorted by y (ties keep list order). Every page keeps its own stop, even at the
// same y (pages clamped at the card's end share maxY; K steps through them by index). Only a non-page entry (the map)
// within eps of a kept stop is dropped.
// Correction (K-E4 r2): instead of dropping any stop within eps of the previous -> pages never dropped (Motion off read "of 9").
export function stopsOf(list, eps) {
  const out = [];
  for (const s of list.filter(s => s && Number.isFinite(s.y)).sort((a, b) => a.y - b.y))
    if (typeof s.i === "number" || !out.some(o => Math.abs(s.y - o.y) <= eps)) out.push(s);
  return out;
}

// Share of the viewport's middle third [y + vh/3, y + 2vh/3] covered by page boxes {top, h} (document px, union), 0..1.
export function coverAt(boxes, y, vh) {
  const a = y + vh / 3, b = y + 2 * vh / 3;
  const iv = boxes.map(({ top, h }) => [Math.max(a, top), Math.min(b, top + h)]).filter(([u, v]) => v > u).sort((p, q) => p[0] - q[0]);
  let sum = 0, end = a;
  for (const [u, v] of iv) { if (v > end) { sum += v - Math.max(u, end); end = v; } }
  return clamp01(sum / (b - a));
}

// ---- TL4: the TimelineDirector's DOM adapter (design/TIMELINE.md §4.1, §4.1a). Pure: the host injects every read. ----
// Trigger values (DEFAULT, unconfirmed; TL3 is dropped, tune on the real card with html.snap): enterFrac = enter band as a share of the usable
// half-height, breakAway = Release px (floor; the core raises it to the band), flipPx, restMs = rest by clock, release = FINISHING speed (floor 5).
export const TRIGGER = { enterFrac: 0.4, breakAway: 160, flipPx: 8, restMs: 150, release: 5 };

// Space the fixed bottom UI takes: H - the highest top among present, non-zero rects ({top, width, height} in viewport px; null/absent/hidden skipped).
export const bottomSpace = (rects, H) => Math.max(0, ...rects.filter(r => r && r.width > 0 && r.height > 0).map(r => H - r.top));

// bind/measure on a Director. read = { box(el) -> {top, h} document px, insets() -> {top, bottom} px, docH() -> px, mark(el, on) } (the host's DOM).
// The Director stays pure: advance() runs the trigger core per bound machine after the clocks step and executes its act as an ordinary Segment.
// measure() re-reads boxes and insets, keeps every state, re-arms from the new geometry, mutes Release until the next rest (§4.3). Seed: first frame
// and still -> false only (a restore or fling lands through the transit rules). A play() the host makes on a bound machine (replay) is tracked as PLAYING.
export function createTriggers(td, read, cfg = TRIGGER) {
  const bound = [], play0 = td.play, advance0 = td.advance;
  let ins = { top: 0, bottom: 0 }, docH = 0, rs = null, rest = false, muted = true, seeded = false, was = td.still;
  const run = (b, act) => {
    if (act.kind === "none") return;
    const [from, to, speed] = act.kind === "seek" ? [act.p, act.p, 1] : [act.from, act.to, act.speed];
    b.h = play0({ machine: b.machine, from, to, speed });
  };
  const measure = () => {
    ins = read.insets(); docH = read.docH(); muted = true;
    for (const b of bound) { b.box = read.box(b.el); b.state = { ...b.state, armed: false }; }
    bound.sort((a, c) => a.box.top - c.box.top);
  };
  return Object.create(td, {
    measure: { value: measure },
    bind: { value({ machine, el }) {
      const b = { machine, el, box: null, state: { mode: "IDLE", lastY: null, run: 0, armed: false }, p: 0, h: null };
      bound.push(b); read.mark(el, true); measure();
      return () => { bound.splice(bound.indexOf(b), 1); read.mark(el, false); };
    } },
    play: { value(spec) {
      const h = play0(spec), b = bound.find(x => x.machine === spec.machine);
      if (b) { b.h = h; b.state = { ...b.state, mode: "PLAYING", run: 0 }; }
      return h;
    } },
    advance: { value(now, y, vh) {
      const out = advance0(now, y, vh);
      if (!bound.length) return out;
      for (const [m, p] of out) { const b = bound.find(x => x.machine === m); if (b) b.p = p; }
      const r = stepRest(rs, now, y, cfg); rs = r.state; rest = r.rest; if (rest) muted = false;
      const still = td.still, view = { y, vh, top: ins.top, bottom: ins.bottom, maxY: Math.max(0, docH - vh), rest, muted, still };
      if (was && !still) seeded = false;
      was = still;
      if (!seeded) {
        seeded = true;
        seedTriggers(bound.map(b => b.box), view, cfg, still).forEach((s, i) => { bound[i].state = s.state; run(bound[i], s.state.mode === "IDLE" ? { kind: "seek", p: 0 } : s.act); }); // IDLE draws p 0 (after still)
      } else for (const b of bound) {
        const ended = b.h?.state === "done";
        if (ended) b.h = null;
        const s = stepTrigger({ ...view, p: b.p, ended }, b.box, b.state, cfg);
        b.state = s.state; run(b, s.act);
      }
      return out;
    } },
  });
}
