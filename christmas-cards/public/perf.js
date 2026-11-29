// Component H: ?perf logger (design/H.md). A test aid: it reads and reports, never changes the card (no downgrades).
// card.js: createPerf(params.has("perf")) once, then perf.frame(now) on every rAF while motion runs.
// Off: the shared no-op below; no overlay, timer, listener, observer or global.
// On: load timings once (dcl, fonts, first frame); a setInterval (not rAF) closes one row per CFG.perf.window ms in
// every mode, logs it and writes the overlay; window.__cardPerf keeps the rows. The mode comes from B's html.still
// (and html.printing, document.hidden) via a MutationObserver; each flip clears the frame gap.
import { CFG } from "./cfg.js";

export const OFF = Object.freeze({ frame() {} });

const r1 = n => Math.round(n * 10) / 10;

// env: test seams only (checks/perf.check.mjs); card.js passes none. Resolved only when on.
export function createPerf(on, env = {}) {
  if (!on) return OFF;
  const P = env.cfg ?? CFG.perf;
  const doc = env.doc ?? document, root = doc.documentElement, win = doc.defaultView ?? globalThis;
  const pf = env.performance ?? globalThis.performance;
  const clock = env.clock ?? (() => pf.now());
  const log = env.log ?? ((...a) => console.log(...a));
  const every = env.setInterval ?? ((f, ms) => setInterval(f, ms));
  const MO = "MO" in env ? env.MO : (win.MutationObserver ?? globalThis.MutationObserver);
  const PO = "PO" in env ? env.PO : globalThis.PerformanceObserver;

  const longtasks = !!PO?.supportedEntryTypes?.includes?.("longtask");
  const state = { load: { dcl: null, fonts: null, first: null }, rows: [],
                  totals: { frames: 0, long: 0, worst: 0, tasks: longtasks ? 0 : null }, mode: "motion", version: 1 };
  win.__cardPerf = state;

  let last = null, wStart = clock(), frames = 0, long = 0, worst = 0, tasks = longtasks ? 0 : null;

  // ---- overlay: three lines, textContent once per window (and per load timing), no layout reads ----
  const box = doc.createElement("div");
  box.className = "perf";
  box.setAttribute("aria-hidden", "true");
  (doc.body ?? root).append(box);
  const ms = v => v == null ? "–" : Math.round(v);
  function paint(row) {
    const { dcl, fonts, first } = state.load;
    box.textContent = `${row ? row.fps : "–"} fps · ${state.mode}\n` +
      `long ${row ? row.long : 0} · worst ${row ? Math.round(row.worst) : 0} ms${row?.tasks != null ? ` · tasks ${row.tasks}` : ""}\n` +
      `dcl ${ms(dcl)} · fonts ${ms(fonts)} · 1st ${ms(first)} ms`;
  }

  // ---- load timings, each set once ----
  function setLoad(key, v) {
    if (state.load[key] != null || v == null) return;
    state.load[key] = r1(v);
    log(`[perf] ${key} ${state.load[key]} ms`);
    paint(state.rows.at(-1));
  }
  const navDcl = () => {
    const e = pf.getEntriesByType?.("navigation")?.[0];
    return e?.domContentLoadedEventEnd > 0 ? e.domContentLoadedEventEnd : e?.domContentLoadedEventStart > 0 ? e.domContentLoadedEventStart : null;
  };
  const dcl = navDcl();
  if (dcl != null) setLoad("dcl", dcl);
  // A module runs at readyState "interactive", before DOMContentLoaded fires and before the entry's End is set (impl-H-r1).
  else if (doc.readyState !== "complete")
    doc.addEventListener("DOMContentLoaded", () => setLoad("dcl", navDcl() ?? clock()), { once: true });
  if (doc.fonts?.ready) doc.fonts.ready.then(() => setLoad("fonts", clock()), () => {});

  // ---- mode: B's html.still / html.printing, and a hidden tab; any flip clears the gap ----
  const modeNow = () => root.classList.contains("printing") ? "print" : root.classList.contains("still") ? "still"
    : doc.hidden ? "hidden" : "motion";
  const remode = () => { const m = modeNow(); if (m !== state.mode) { state.mode = m; last = null; } };
  state.mode = modeNow();
  if (MO) new MO(remode).observe(root, { attributes: true, attributeFilter: ["class"] });
  doc.addEventListener("visibilitychange", remode); // hidden <-> motion is a flip, so it clears the gap too

  // ---- long tasks (Chromium only; null elsewhere) ----
  if (longtasks) new PO(list => { const n = list.getEntries().length; tasks += n; state.totals.tasks += n; })
    .observe({ type: "longtask" });

  // ---- per-window summary: a timer, so motion off still queues no rAF ----
  every(() => {
    if (state.load.dcl == null) setLoad("dcl", navDcl()); // late start (readyState "complete"): the entry, if any
    const t = clock(), el = Math.max(1, t - wStart);
    wStart = t;
    const row = { t: Math.round(t), mode: state.mode, frames, fps: Math.round(frames * 1000 / el), long, worst: r1(worst), tasks };
    state.rows.push(row);
    if (state.rows.length > P.keep) state.rows.splice(0, state.rows.length - P.keep);
    log(`[perf] ${row.fps} fps · long ${row.long} · worst ${Math.round(row.worst)} ms${tasks != null ? ` · tasks ${tasks}` : ""} · ${row.mode}`);
    paint(row);
    frames = long = worst = 0;
    if (tasks != null) tasks = 0;
  }, P.window);

  paint(null);
  return {
    frame(now) {
      if (state.load.first == null) setLoad("first", now);
      if (last != null) {
        const gap = now - last;
        if (gap > worst) worst = gap;
        if (gap > state.totals.worst) state.totals.worst = r1(gap);
        if (gap > P.long) { long++; state.totals.long++; }
      }
      last = now;
      frames++;
      state.totals.frames++;
    }
  };
}
