// Trigger core (TL2). Pure: no DOM, no clock, no globals. design/TIMELINE.md §4.1-4.3, §4.7.
// box = {top, h} (document px, cached by measure()). cfg = {enterFrac, breakAway, flipPx, restMs, release}.
// Per-machine view = {y, vh, p, ended, rest, muted, still}: p = the Director's record, ended = its segment ended this frame.
// state = {mode: IDLE|PLAYING|REVERSING|FINISHING|DONE, lastY, run}. act = {kind:"none"} | {kind:"play",from,to,speed} | {kind:"seek",p}.
const NONE = { kind: "none" };
const play = (from, to, speed = 1) => ({ kind: "play", from, to, speed });
const seek = p => ({ kind: "seek", p });
const offsetOf = (box, y, vh) => box.top + box.h / 2 - y - vh / 2;       // Stop box centre minus view centre; 0 = in place
const inBand = (box, y, vh, cfg) => Math.abs(offsetOf(box, y, vh)) <= cfg.enterFrac * vh / 2;
const passed = (box, y) => box.top + box.h < y;                          // fully above the view

// Rest by clock: y unchanged for restMs. segEnd = the Director's scroll segment just ended (counts as rest).
export function stepRest(rs, now, y, cfg, segEnd = false) {
  const next = rs && rs.y === y ? rs : { y, since: now };
  return { state: next, rest: segEnd || now - next.since >= cfg.restMs };
}

export function stepTrigger(view, box, state, cfg) {
  const dy = state.lastY == null ? 0 : view.y - state.lastY;
  const to = (mode, act) => ({ state: { mode, lastY: view.y, run: 0 }, act });
  const stay = { state: { ...state, lastY: view.y }, act: NONE };
  let mode = state.mode, run = state.run;
  if (view.still) return mode === "DONE" ? stay : to("DONE", seek(1));
  if (view.ended && (mode === "PLAYING" || mode === "FINISHING")) return to("DONE", NONE);
  if (view.ended && mode === "REVERSING") return to("IDLE", NONE);
  if (mode === "DONE") return stay;
  if ((mode === "IDLE" || mode === "REVERSING") && passed(box, view.y)) return to("DONE", seek(1));
  const off = offsetOf(box, view.y, view.vh), here = view.rest && inBand(box, view.y, view.vh, cfg);
  if (mode === "IDLE") return here ? to("PLAYING", play(view.p, 1)) : stay;
  if (mode === "PLAYING") {
    if (view.muted || Math.abs(off) <= cfg.breakAway) return stay;
    return off > 0 ? to("REVERSING", play(view.p, 0)) : to("FINISHING", play(view.p, 1, Math.max(5, cfg.release)));
  }
  const opposite = mode === "REVERSING" ? dy > 0 : dy < 0;               // hysteresis: a run of >= flipPx against the heading
  run = opposite ? run + Math.abs(dy) : dy === 0 ? run : 0;
  const flip = run >= cfg.flipPx;
  if (mode === "REVERSING") {
    if (flip || here) return to("PLAYING", play(view.p, 1));
  } else if (flip) return to("REVERSING", play(view.p, 0));
  return { state: { ...state, lastY: view.y, run }, act: NONE };
}

// seed (reload, restore, bfcache, measure(), still -> false): above the current Stop = DONE, current = enters at once, below = IDLE.
// Current = the Stop whose centre is nearest the view centre (ties: earlier). still = all DONE. boxes in document order.
export function seedTriggers(boxes, y, vh, still = false) {
  const dist = boxes.map(b => Math.abs(offsetOf(b, y, vh)));
  const cur = dist.indexOf(Math.min(...dist));
  return boxes.map((_, i) => {
    const mk = (mode, act) => ({ state: { mode, lastY: y, run: 0 }, act });
    if (still || i < cur) return mk("DONE", seek(1));
    return i === cur ? mk("PLAYING", play(0, 1)) : mk("IDLE", NONE);
  });
}

// Continue: the PLAIN next Stop below the current y (DONE or not): index into boxes, or -1 (do nothing).
export const nextStop = (boxes, y, vh) => boxes.findIndex(b => b.top + b.h / 2 - vh / 2 > y);
