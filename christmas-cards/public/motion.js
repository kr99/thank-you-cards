// Scroll easing (component B) and the Director's DOM adapter (TL4). Pure: no DOM (the host injects reads), no clock. checks/core.check.mjs tests this file.
// Corrections (2026-11-25): instead of motion snapping to raw scroll (notched wheels made the gears jump)
//   -> every part reads one eased scroll value that approaches scrollY smoothly, however the scroll arrives.
// Correction (v3 nits, arch C1): instead of its own clamp01 and exponential approach -> svg.js's (one copy each).
import { approach, clamp01 } from "./svg.js";
import { stepTrigger, stepRest, seedTriggers, nextStop, targetY } from "./trigger-core.js";
import { trigger as TRIGGER } from "./cfg.js";
export { TRIGGER }; // DEFAULT values live in cfg.js (unconfirmed by the owner)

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
// The lift's target share for a page whose box is {top, h} (document px) at scroll y.
export const liftOf = ({ y, vh, top, h }, play) => liftAt(top + h / 2 - y, vh, play.lift);

// The lift's catch-up (the scroll half of a printed page; TL8 moves it onto a Segment). lift = {shown, caught}; never mutates. A caught lift
// follows the scroll exactly; otherwise shown eases toward the target L and lands (caught) within play.lift.snap of it.
export function stepLift(lift, L, dt, play) {
  if (lift.caught) return lift.shown === L ? lift : { shown: L, caught: true };
  const shown = easeTo(lift.shown, L, dt, play.lift.tau);
  return Math.abs(shown - L) < play.lift.snap ? { shown: L, caught: true } : { shown, caught: false };
}

// A page is a Machine (TL5): its progress q runs the whole job, tm = q·(T + exit) s of the job's clock (design/PT.md §2: a function of q only,
// never of the scroll). mp = the machines' p (the print, then end), md = the exit 0 → 1 over [T, T + exit] (PT1), tm = the parts' clock,
// p = the page's own p: the print while q < 1, then end + (1 − end)·shown (exactly 1 at shown 1) on the scroll lift.
// Corrections (PT1, owner 00:34): instead of the machines reading the page's ph (turn and drop on the scroll lift) -> mp,
//   turn 0, drop on the clock; instead of printed at T -> at T + exit, so the lift waits for the machines to leave.
export function pagePose(q, shown, play, end) {
  const ex = play.exit ?? 0, tm = q * (play.T + ex), mp = playP(tm, 0, play.T, end);
  const md = ex > 0 ? clamp01((tm - play.T) / ex) : tm >= play.T ? 1 : 0;
  return { tm, mp, md, p: q < 1 ? mp : shown >= 1 ? 1 : end + (1 - end) * shown };
}
export const pageSpan = (a, b, play) => Math.abs(b - a) * (play.T + (play.exit ?? 0));

// Share of the viewport's middle third [y + vh/3, y + 2vh/3] covered by page boxes {top, h} (document px, union), 0..1.
export function coverAt(boxes, y, vh) {
  const a = y + vh / 3, b = y + 2 * vh / 3;
  const iv = boxes.map(({ top, h }) => [Math.max(a, top), Math.min(b, top + h)]).filter(([u, v]) => v > u).sort((p, q) => p[0] - q[0]);
  let sum = 0, end = a;
  for (const [u, v] of iv) { if (v > end) { sum += v - Math.max(u, end); end = v; } }
  return clamp01(sum / (b - a));
}

// ---- TL4: the TimelineDirector's DOM adapter (design/TIMELINE.md §4.1, §4.1a). Pure: the host injects every read. ----

// The Stop y for a box in a view {vh, top, bottom, maxY}: the box centred on the usable centre (the one fn the triggers and Continue share).
export const stopY = (box, view, cfg = TRIGGER) => targetY(box, view, cfg);

// Space the fixed bottom UI takes: H - the highest top among present, non-zero rects ({top, width, height} in viewport px; null/absent/hidden skipped).
export const bottomSpace = (rects, H) => Math.max(0, ...rects.filter(r => r && r.width > 0 && r.height > 0).map(r => H - r.top));

// bind/measure/next on a Director. read = { box(el) -> {top, h} document px, insets() -> {top, bottom} px, docH() -> px, scroll() -> {y, vh} (live), mark(el, on),
// glide(y0, y1, opts) -> a Machine that scrolls from y0 to y1 (Continue's scroll segment, continue.js) } (the host's DOM).
// next(onArrive) = Continue: scrolls to the PLAIN next Stop below (the usable-centre target, Off: instantly) as a Segment on that Machine, then the normal enter
// row starts the Stop's machine (the glide's end counts as rest); no Stop below: nothing (owner, at the card's end). A second call mid-glide retargets to the
// Stop after. Returns {machine, handle} (the target Stop's machine, the glide's handle) or null; onArrive(machine) runs when the glide ends.
// The Director stays pure: advance() runs the trigger core per bound machine after the clocks step and executes its act as an ordinary Segment.
// measure() re-reads boxes and insets, keeps every state, re-arms from the new geometry, mutes Release until the next rest (§4.3). Seed: first frame
// and still -> false only (a restore or fling lands through the transit rules). A play() the host makes on a bound machine (replay) is tracked as PLAYING.
export function createTriggers(td, read, cfg = TRIGGER) {
  const bound = [], play0 = td.play, advance0 = td.advance;
  let ins = { top: 0, bottom: 0 }, docH = 0, rs = null, rest = false, muted = true, seeded = false, was = td.still;
  let glide = null, glided = false;  // the glide {h, to} (live while h is playing); a glide ended this frame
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
    next: { value(onArrive) {
      const at = read.scroll(), live = glide?.h.state === "playing"; // the live scroll, not the last frame's: with motion Off no frame runs
      const view = { y: live ? glide.to : at.y, vh: at.vh, top: ins.top, bottom: ins.bottom, maxY: Math.max(0, docH - at.vh) };
      const i = nextStop(bound.map(b => b.box), view, cfg);
      if (i < 0) return null;
      if (live) glide.h.cancel();
      const to = targetY(bound[i].box, view, cfg), machine = bound[i].machine;
      const h = play0({ machine: read.glide(at.y, to,{ easeIn: live ? 0 : undefined }), from: 0, to: 1, then: () => { glided = true; onArrive?.(machine); } });
      glide = h.state === "playing" ? { h, to } : null; // Off: an instant seek, nothing to retarget
      return { machine, handle: h };
    } },
    advance: { value(now, y, vh) {
      const out = advance0(now, y, vh);
      if (!bound.length) return out;
      for (const [m, p] of out) { const b = bound.find(x => x.machine === m); if (b) b.p = p; }
      const r = stepRest(rs, now, y, cfg, glided); rs = r.state; rest = r.rest; glided = false; if (rest) muted = false;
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
