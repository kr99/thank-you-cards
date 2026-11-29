// Next page lever (component K, design/K.md r4.1). A brass lever in .controls: each press glides (one tween at cont.fast)
// to the next stop B gives (a page centred in flow, or the map) and, on arrival, asks B to start that page (a no-op
// unless it is idle). A second press while gliding skips to the stop after. On the last stop it reads "Back to top".
// Motion off: a press jumps. The reader's own input (wheel, touch, pointer, scroll keys, a scrollbar drag) cancels;
// plain scrolling never does. No rAF of its own: B calls tick(now) first in each motion-on frame.
// Host (card.js, B4r): { stops() -> [{y, i}] (i = page index or "map"), still(), start(i), replay(i) }; K never replays.
// Corrections (2026-11-26):
//   instead of a paced scroll through each pinned page (pageS/gapS) -> one fast tween to the next page; the page's own print clock plays it (D7, owner 15:03).
//   instead of each repeat of a held Enter skipping a page -> a held Enter is one press (critique K-r2).
//   instead of a second press queuing another page -> it skips to the stop after the current target (coordinator, after critique K-r1).
//   instead of the status naming only the paragraph number -> it also reads the arrived paragraph's first sentence (coordinator, after critique K-r1).
//   instead of the next stop by y alone -> by index from the stop K arrived at, so pages sharing maxY each get a press (K-E4 r2).
// Agent decision, not an owner correction (adherence-r1 #39, #62; relogged 2026-11-28): BRIEF-v4 calls it "Continue"; K
//   shows "Next page", "Next" below 600 px (B4r said 480; moved for fit, critique K-r2). Open: the owner hasn't been asked
//   "Continue" or "Next page" (DESIGN-v4 open question 2, default keep). The code names (continue.js, createContinue,
//   data-label "continue") stay as they are until he answers (arch C6).
import { cont, core } from "./cfg.js";
import { smootherInt } from "./svg.js";

// ---- pure helpers ----
// The next stop: while `from` is still within C.ahead of `at` (the stop K last arrived at), the one after it in the list,
// even at the same y (pages clamped at the card's end share maxY); otherwise the first stop with y > from + C.ahead.
export function nextStop(stops, from, C = cont, at = null) {
  const k = at ? stops.findIndex(s => s.i === at.i) : -1;
  if (k >= 0 && Math.abs(from - stops[k].y) <= C.ahead) return stops[k + 1] ?? null;
  return stops.find(s => s.y > from + C.ahead) ?? null;
}

const I = smootherInt; // ∫ smootherstep, I(1) = .5 (svg.js; v3 nits, arch C1: instead of a hand-rolled copy here)
// Wall-time profile from y0 to y1: constant C.fast px/s between smootherstep speed ramps; D clamped to C.maxS.
// at(0) = y0, at(τ ≥ dur) === y1, monotone.
export function profileOf(y0, y1, opts = {}, C = cont) {
  const D = Math.min(Math.abs(y1 - y0) / C.fast, C.maxS);
  if (!(D > 0)) return { dur: 0, at: () => y1 };
  let ei = opts.easeIn ?? C.easeIn, eo = C.easeOut;
  if (D < (ei + eo) / 2) { const k = 2 * D / (ei + eo); ei *= k; eo *= k; }
  const dur = D + (ei + eo) / 2;
  const u = t => t <= ei ? ei * I(t / ei) : t >= dur - eo ? D - eo * I((dur - t) / eo) : ei / 2 + (t - ei);
  return { dur, at: t => t >= dur ? y1 : t <= 0 ? y0 : y0 + (y1 - y0) * Math.min(Math.max(u(t) / D, 0), 1) };
}

// First sentence for speech: whitespace collapsed, brackets removed (they mark unconfirmed words), cut after ". ",
// "! " or "? "; over C.sayMax, cut at the last space before it plus "…".
export function firstSentence(text, C = cont) {
  let s = text.replace(/[[\]]/g, "").replace(/\s+/g, " ").trim();
  const m = /[.!?] /.exec(s);
  if (m) s = s.slice(0, m.index + 1);
  if (s.length > C.sayMax) { const cut = s.lastIndexOf(" ", C.sayMax); s = `${s.slice(0, cut > 0 ? cut : C.sayMax)}…`; }
  return s;
}

const TEXTS = { next: { long: "Next page", short: "Next", aria: "Next page" },
                back: { long: "Back to top", short: "Top", aria: "Back to top of the card" } };
export const textsOf = which => TEXTS[which];
export const statusOf = (stop, nPages, text) => stop === "top" ? "Top of the card"
  : stop.i === "map" ? "Travel map" : `Paragraph ${stop.i + 1} of ${nPages}. ${firstSentence(text)}`;

// ---- the lever: an iron quadrant, a copper ratchet and pawl, an iron arm with a glass knob (the lamp) ----
const ICON = `<svg class="ct-icon" viewBox="0 0 22 30" width="22" height="30" aria-hidden="true">` +
  `<path class="ct-quad" d="M10 24L1.4 11.7A15 15 0 0 1 15.1 9.9Z"/><path class="ct-slot" d="M3.1 14.2A12 12 0 0 1 14.1 12.7"/>` +
  `<g class="ct-ratchet"><path d="M14 24L13.9 28.6L12 27.5L7.9 29.6L8 27.5L4.1 25L6 24L6.1 19.4L8 20.5L12.1 18.4L12 20.5L15.9 23Z"/>` +
  `<circle class="rivet" cx="10" cy="24" r="1.6"/></g><path class="ct-pawl" d="M19.6 29.4L14.2 27.6L15 26.3Z"/>` +
  `<g class="ct-arm"><rect x="8.8" y="8" width="2.4" height="16" rx="1"/><circle class="ct-knob" cx="10" cy="6" r="3.4"/></g></svg>`;
const SCROLL_KEYS = new Set(["PageUp", "PageDown", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Home", "End"]);

export function createContinue(mount, host) {
  if (!mount) {
    console.warn("continue: no .controls");
    return { tick() {}, cancel() {}, get state() { return { playing: false, back: false, target: null, lastCancel: null }; } };
  }
  const motion = mount.querySelector(".motion-toggle"); // DOM order = reading order: K before Motion (CSS order agrees)
  (motion ?? mount).insertAdjacentHTML(motion ? "beforebegin" : "beforeend", `<button class="ct-lever" type="button" data-label="continue" aria-label="Next page">${ICON}` +
    `<span class="ct-long">Next page</span><span class="ct-short">Next</span></button><p class="ct-status" role="status"></p>`);
  const btn = mount.querySelector(".ct-lever"), status = mount.querySelector(".ct-status");
  const long = btn.querySelector(".ct-long"), short = btn.querySelector(".ct-short");
  let playing = false, back = false, target = null, at = null, prof = null, tau = 0, prev = null, last = 0, lastCancel = null, shown = "next";

  const pageCount = () => host.stops().filter(s => s.i !== "map").length;
  const textOf = i => document.querySelectorAll("#message .sheet")[i]?.querySelector("p")?.textContent ?? "";
  function setText() { // dirty-checked; while playing the text stays as at the press
    if (playing) return;
    const which = nextStop(host.stops(), scrollY, cont, at) ? "next" : "back";
    if (which === shown) return;
    shown = which;
    const t = textsOf(which);
    long.textContent = t.long; short.textContent = t.short; btn.setAttribute("aria-label", t.aria);
  }
  function announce(stop) { // cleared first, so a repeat re-announces
    status.textContent = "";
    status.textContent = statusOf(stop, pageCount(), stop === "top" ? "" : textOf(stop.i));
  }
  function stop(reason) {
    if (!playing) return;
    playing = false; lastCancel = reason;
    btn.classList.remove("playing");
  }
  function arrive() {
    playing = false;
    btn.classList.remove("playing");
    at = back ? null : target;
    if (back) announce("top");
    else { if (typeof target.i === "number") host.start(target.i); announce(target); } // the map starts on its own threshold
    setText();
  }
  function press() {
    const stops = host.stops();
    if (host.still()) { // jump: every page is already printed
      const t = nextStop(stops, scrollY, cont, at);
      at = t;
      scrollTo(0, t ? t.y : 0);
      announce(t ?? "top");
      setText();
      return;
    }
    if (playing) { // skip: retarget to the stop after, from where the glide is now
      const next = back ? null : nextStop(stops, target.y, cont, target);
      if (next) { prof = profileOf(last, next.y, { easeIn: 0 }); target = next; tau = 0; prev = null; }
      return;
    }
    target = nextStop(stops, scrollY, cont, at); back = !target;
    prof = profileOf(scrollY, back ? 0 : target.y);
    playing = true; tau = 0; prev = null; last = scrollY; lastCancel = null;
    btn.classList.add("playing");
  }

  btn.addEventListener("click", press);
  btn.addEventListener("keydown", e => { if (e.key === "Enter" && e.repeat) e.preventDefault(); }); // a held Enter is one press
  const outside = e => !btn.contains(e.target);
  const opts = { passive: true, capture: true };
  addEventListener("wheel", () => stop("wheel"), opts);
  addEventListener("touchstart", e => { if (outside(e)) stop("touch"); }, opts);
  addEventListener("pointerdown", e => { if (outside(e) && !e.target.closest?.(".lb-switch")) stop("pointer"); }, opts);
  addEventListener("keydown", e => { if (SCROLL_KEYS.has(e.key) || (e.key === " " && outside(e))) stop("key"); }, opts);
  addEventListener("scroll", setText, { passive: true }); // the text only: scrolling never cancels

  return {
    tick(now) {
      if (!playing) return;
      if (Math.abs(scrollY - last) > cont.slack) return stop("drift"); // the reader dragged the scrollbar
      tau += prev == null ? 0 : Math.min(now - prev, core.dtMax * 1000) / 1000; // a hidden tab resumes where it left off
      prev = now;
      scrollTo(0, prof.at(tau));
      last = scrollY; // read back: absorbs rounding and clamping
      if (tau >= prof.dur) arrive();
    },
    cancel(reason = "host") { stop(reason); },
    get state() { return { playing, back, target, lastCancel }; }
  };
}
