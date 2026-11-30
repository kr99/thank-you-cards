// Trigger core (TL2/TL2b). Pure: no DOM, no clock, no globals. design/TIMELINE.md §4.1-4.3, §4.1a, §4.7. Exports: checks + TL4 adapter only.
// box = {top, h} (document px, the CSS-sized wrapper rect, cached by measure()). cfg = {enterFrac, breakAway, flipPx, restMs, release, tol = 2, floorFrac = .5}.
// Per-machine view = {y, vh, top, bottom, maxY, p, ended, rest, muted, still}: top/bottom = usable insets (px), p = the Director's record, ended = its segment ended this frame.
// state = {mode: IDLE|PLAYING|REVERSING|FINISHING|DONE, lastY, run, armed}. act = {kind:"none"} | {kind:"play",from,to,speed} | {kind:"seek",p}.
const NONE = { kind: "none" };
const play = (from, to, speed = 1) => ({ kind: "play", from, to, speed });
const seek = p => ({ kind: "seek", p });
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const tolOf = cfg => cfg.tol ?? 2;
const usable = (view, cfg) => Math.max(view.vh - view.top - view.bottom, (cfg.floorFrac ?? 0.5) * view.vh);   // uh
// The ONE target fn: target y = box centre on the usable centre, clamped to the page; off = target - y (> 0: box lower than in place).
const rawY = (box, view, cfg) => box.top + box.h / 2 - view.top - usable(view, cfg) / 2;
const targetY = (box, view, cfg) => clamp(rawY(box, view, cfg), 0, Math.max(0, view.maxY));   // a page shorter than vh: maxY < 0 -> y 0
export { targetY };
const offsetOf =(box, view, cfg) => targetY(box, view, cfg) - view.y;
const bandOf = (box, view, cfg) => Math.min(cfg.enterFrac * usable(view, cfg) / 2, Math.max(0, (usable(view, cfg) - box.h) / 2) + tolOf(cfg));
const breakOf = (box, view, cfg) => Math.max(cfg.breakAway, bandOf(box, view, cfg));                       // >= band: enter implies armed
const inBand = (box, view, cfg) => {
  if (Math.abs(offsetOf(box, view, cfg)) > bandOf(box, view, cfg)) return false;
  const uh = usable(view, cfg), t = tolOf(cfg);
  const clamped = targetY(box, view, cfg) !== rawY(box, view, cfg);
  return !clamped || box.h > uh || (box.top >= view.y + view.top - t && box.top + box.h <= view.y + view.top + uh + t);
};
const passed = (box, view) => box.top + box.h < view.y + view.top;                                      // fully above the usable view

// Rest by clock: y unchanged for restMs. segEnd = the Director's scroll segment just ended (counts as rest).
export function stepRest(rs, now, y, cfg, segEnd = false) {
  const next = rs && rs.y === y ? rs : { y, since: now };
  return { state: next, rest: segEnd || now - next.since >= cfg.restMs };
}

export function stepTrigger(view, box, state, cfg) {
  const dy = state.lastY == null ? 0 : view.y - state.lastY;
  const off = offsetOf(box, view, cfg), ba = breakOf(box, view, cfg);
  const armed = state.armed || Math.abs(off) <= ba;                      // re-arms every frame, every mode
  const to = (mode, act, arm = armed) => ({ state: { mode, lastY: view.y, run: 0, armed: arm }, act });
  const stay = { state: { ...state, lastY: view.y, armed }, act: NONE };
  let mode = state.mode, run = state.run;
  if (view.still) return mode === "DONE" ? stay : to("DONE", seek(1));
  if (view.ended && (mode === "PLAYING" || mode === "FINISHING")) return to("DONE", NONE);
  if (view.ended && mode === "REVERSING") return to("IDLE", NONE);
  if (mode === "DONE") return stay;
  if ((mode === "IDLE" || mode === "REVERSING") && passed(box, view)) return to("DONE", seek(1));
  const here = view.rest && inBand(box, view, cfg);
  if (mode === "IDLE") return here ? to("PLAYING", play(view.p, 1)) : stay;
  if (mode === "PLAYING") {
    if (view.muted || !armed || Math.abs(off) <= ba) return stay;       // Release is an edge: only from armed
    return off > 0 ? to("REVERSING", play(view.p, 0), false) : to("FINISHING", play(view.p, 1, Math.max(5, cfg.release) || 5), false);
  }
  const opposite = mode === "REVERSING" ? dy > 0 : dy < 0;               // hysteresis: a run of >= flipPx against the heading
  run = opposite ? run + Math.abs(dy) : dy === 0 ? run : 0;
  const flip = run >= cfg.flipPx;
  if (mode === "REVERSING") {
    if (flip || here) return to("PLAYING", play(view.p, 1));
  } else if (flip) return to("REVERSING", play(view.p, 0));
  return { state: { ...state, lastY: view.y, run, armed }, act: NONE };
}

// seed (first frame, still -> false): above the current Stop = DONE, current = enters at once, below = IDLE.
// Current = the Stop whose target is nearest (ties: earlier); a current outside the enter band does not enter: DONE if passed, else IDLE (the hero, a far-away reload).
// armed = within breakAway. still = all DONE. boxes in document order; view has no p/rest.
export function seedTriggers(boxes, view, cfg, still = false) {
  const dist = boxes.map(b => Math.abs(offsetOf(b, view, cfg)));
  const cur = dist.indexOf(Math.min(...dist));
  return boxes.map((b, i) => {
    const mk = (mode, act) => ({ state: { mode, lastY: view.y, run: 0, armed: dist[i] <= breakOf(b, view, cfg) }, act });
    if (still || i < cur) return mk("DONE", seek(1));
    if (i !== cur) return mk("IDLE", NONE);
    return Math.abs(offsetOf(b, view, cfg)) <= bandOf(b, view, cfg) ? mk("PLAYING", play(0, 1)) : passed(b, view) ? mk("DONE", seek(1)) : mk("IDLE", NONE);
  });
}

// Continue: the PLAIN next Stop below the current y (DONE or not): first clamped target > y + tol (a snapped y is within tol of its own): index into boxes, or -1 (do nothing).
export const nextStop = (boxes, view, cfg) => boxes.findIndex(b => offsetOf(b, view, cfg) > tolOf(cfg));
