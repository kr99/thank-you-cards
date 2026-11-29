// Replay knob (component B, B4r §5): a brass crank knob on a riveted iron bracket at each page's top-right corner.
// A native button: "Print page N" while idle (the tap's keyboard and screen-reader route), "Replay page N" otherwise.
// It turns once over a play (--rp, in turns). card.js places it (left/top) and calls set() from draw's dirty branch.
import { PRINT_END as END } from "./page.js"; // v3 nits (arch C2): instead of cycle.phases.turn[0] read here
const SVG = `<svg viewBox="-15 -15 30 30" aria-hidden="true">` +
  `<path class="rp-bracket" d="M-14 -6h8v-8h12v8h8v12h-8v8h-12v-8h-8z"/>` +
  [[-11, 0], [11, 0], [0, -11], [0, 11]].map(([x, y]) => `<circle class="rivet" cx="${x}" cy="${y}" r="1.3"/>`).join("") +
  `<g class="rp-knob"><circle class="rp-face" r="8.5"/>` +
  `<path class="rp-arrow" d="M-4.6 -3.2A5.6 5.6 0 1 1 -5.4 1.6"/><path class="rp-head" d="M-7.4 -4.6l3.4 -.2-.8 3.3z"/>` +
  `<path class="rp-crank" d="M0 0L6.8 -6.8"/><circle class="rp-handle" cx="6.8" cy="-6.8" r="2.1"/><circle class="rp-hub" r="1.6"/></g>` +
  `<circle class="rp-lamp" cx="-10" cy="-10" r="1.8"/></svg>`;

// o (M, design/M.md §1): mount (default the sheet's .persp), name ("page N"), verbs ([idle, otherwise]), end (p of one
// full turn, default END), label (data-label). Pages pass none.
export function createReplay(sheet, i, onPress, o = {}) {
  const { mount = sheet.querySelector(".persp"), name = `page ${i + 1}`, verbs = ["Print", "Replay"], end = END, label: tag = "replay" } = o;
  const el = sheet.ownerDocument.createElement("button");
  el.type = "button";
  el.className = "rp rp-idle";
  el.setAttribute("data-label", tag);
  el.setAttribute("aria-label", `${verbs[0]} ${name}`);
  el.innerHTML = SVG;
  el.addEventListener("click", () => onPress(i));
  mount.append(el);
  let turns = NaN, label = `${verbs[0]} ${name}`, cls = "rp-idle";
  return {
    el,
    set(state, p) {
      const t = Math.min(1, p / end);
      if (t !== turns) { turns = t; el.style.setProperty("--rp", `${+t.toFixed(4)}turn`); }
      const l = `${verbs[state === "idle" ? 0 : 1]} ${name}`;
      if (l !== label) { label = l; el.setAttribute("aria-label", l); }
      const c = state === "idle" ? "rp-idle" : state === "play" ? "rp-play" : "rp-done";
      if (c !== cls) { el.classList.replace(cls, c); cls = c; }
    }
  };
}
