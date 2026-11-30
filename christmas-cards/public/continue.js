// Next page lever (component K, design/K.md r4.1). A brass lever in .controls: owner, "Continue goes to the next animation and starts it".
// A press asks the TimelineDirector (td.next, TL5) to scroll to the next Stop below, a Segment on this file's glide Machine (one tween at
// cont.fast); on arrival the Director's own enter row starts that Stop's machine. A second press while gliding retargets to the Stop after.
// At the card's end a press does nothing (owner). Motion off: a press jumps. The reader's own input (wheel, touch, pointer, scroll keys, a
// scrollbar drag) cancels; plain scrolling never does. No rAF and no tick of its own: the Director's frame writes the glide.
// Host (card.js): { next(onArrive) -> {machine, handle} | null, still(), stopOf(machine) -> {i} (i = page index or "map") }.
// Correction (TL5): instead of K's stops list, `at`, tick, "Back to top" and host.start -> the Director's next() (design/TIMELINE.md §4.4, §4.6).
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
import { cont } from "./cfg.js";
import { smootherInt } from "./svg.js";

// ---- pure helpers ----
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

export const statusOf = (stop, nPages, text) => stop.i === "map" ? "Travel map" : `Paragraph ${stop.i + 1} of ${nPages}. ${firstSentence(text)}`;

// The scroll Machine (design/TIMELINE.md §4.6): p 0 → 1 over the profile's wall time (span = dur), scrollTo on each write, read back so a clamp
// ends it; a scroll that moved by more than C.slack since the last write is the reader's (scrollbar drag): onDrift() (the lever cancels).
export function glideOf(y0, y1, opts, onDrift, C = cont) {
  const prof = profileOf(y0, y1, opts, C);
  let last = y0;
  return {
    span: () => prof.dur,
    setProgress(p) {
      if (Math.abs(scrollY - last) > C.slack) return onDrift();
      scrollTo(0, prof.at(p * prof.dur));
      last = scrollY;
    }
  };
}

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
    return { cancel() {}, get state() { return { playing: false, target: null, lastCancel: null }; } };
  }
  const motion = mount.querySelector(".motion-toggle"); // DOM order = reading order: K before Motion (CSS order agrees)
  (motion ?? mount).insertAdjacentHTML(motion ? "beforebegin" : "beforeend", `<button class="ct-lever" type="button" data-label="continue" aria-label="Next page">${ICON}` +
    `<span class="ct-long">Next page</span><span class="ct-short">Next</span></button><p class="ct-status" role="status"></p>`);
  const btn = mount.querySelector(".ct-lever"), status = mount.querySelector(".ct-status");
  let playing = false, target = null, handle = null, lastCancel = null;

  const pageCount = () => document.querySelectorAll("#message .sheet").length;
  const textOf = i => document.querySelectorAll("#message .sheet")[i]?.querySelector("p")?.textContent ?? "";
  function announce(stop) { // cleared first, so a repeat re-announces
    status.textContent = "";
    status.textContent = statusOf(stop, pageCount(), textOf(stop.i));
  }
  function stop(reason) {
    if (!playing) return;
    handle?.cancel();
    playing = false; lastCancel = reason;
    btn.classList.remove("playing");
  }
  function arrive(machine) {
    playing = false;
    btn.classList.remove("playing");
    announce(host.stopOf(machine));
  }
  function press() { // nothing below: do nothing (owner)
    const r = host.next(arrive);
    if (!r) return;
    handle = r.handle; target = host.stopOf(r.machine);
    if (handle.state !== "playing") return arrive(r.machine); // Off: the Director jumped
    playing = true; lastCancel = null; // a press mid-glide retargets: the Director cancelled the old glide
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

  return {
    cancel(reason = "host") { stop(reason); },
    get state() { return { playing, target, lastCancel }; }
  };
}
