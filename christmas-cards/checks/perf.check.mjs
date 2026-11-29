// Component H checks (design/H.md "Checks"): node with a fake clock and fake timers, jsdom for the document
// (MutationObserver on <html>, events). Run: JSDOM_DIR=<a dir whose node_modules has jsdom> node checks/perf.check.mjs
// PERF_JS=<path to a perf.js> checks another copy (mutation runs); default public/perf.js.
import fs from "node:fs";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

const here = new URL(".", import.meta.url), pub = new URL("../public/", here);
const src = process.env.PERF_JS ? pathToFileURL(process.env.PERF_JS) : new URL("perf.js", pub);
const { createPerf, OFF } = await import(src);
const { CFG } = await import(new URL("cfg.js", pub));
const { JSDOM } = createRequire(`${process.env.JSDOM_DIR ?? process.cwd()}/`)("jsdom");

let failed = 0;
async function check(name, fn) {
  try { const note = await fn(); console.log(`PASS ${name}${note ? ` (${note})` : ""}`); }
  catch (e) { failed++; console.log(`FAIL ${name}: ${e.message}`); }
}
const ok = (cond, msg) => { if (!cond) throw new Error(msg); };
const near = (a, b, tol, what) => ok(Math.abs(a - b) <= tol, `${what}: ${a}, want ${b} ± ${tol}`);
const tick = () => new Promise(r => setTimeout(r, 0)); // lets MutationObserver records and promises land

// A fresh document and a perf instance on a fake clock. T is the clock; timers fire as T passes them.
// rig() is async: jsdom fires its own DOMContentLoaded and load after construction, so wait for those first.
async function rig({ on = true, cfg, nav = [], ready, fonts, PO } = {}) {
  const dom = new JSDOM("<!doctype html><html><head></head><body></body></html>", { url: "https://card.test/?perf" });
  const w = dom.window, doc = w.document;
  if (doc.readyState !== "complete") await new Promise(r => w.addEventListener("load", r));
  if (ready) Object.defineProperty(doc, "readyState", { get: () => ready, configurable: true });
  let hidden = false;
  Object.defineProperty(doc, "hidden", { get: () => hidden, configurable: true });
  if (fonts) doc.fonts = fonts;
  const s = { T: 0, timers: [], logs: [], listeners: 0, w, doc };
  const add = doc.addEventListener.bind(doc);
  doc.addEventListener = (...a) => { s.listeners++; return add(...a); };
  const env = { doc, cfg, clock: () => s.T, log: (...a) => s.logs.push(a.join(" ")), PO,
                performance: { getEntriesByType: t => t === "navigation" ? nav : [] },
                setInterval: (f, ms) => { s.timers.push({ f, ms, next: s.T + ms }); return s.timers.length; } };
  s.perf = createPerf(on, env);
  s.state = () => w.__cardPerf;
  s.fire = () => { for (const t of s.timers) while (t.next <= s.T + 1e-9) { t.next += t.ms; t.f(); } };
  s.to = T => { s.T = T; s.fire(); };
  // frames at fps from now for dur ms (frame at each step, then any timer due by then)
  s.run = (fps, dur) => { const t0 = s.T, n = Math.round(dur * fps / 1000); for (let i = 1; i <= n; i++) { s.T = t0 + i * 1000 / fps; s.perf.frame(s.T); s.fire(); } };
  s.gap = ms => { s.T += ms; s.perf.frame(s.T); s.fire(); };
  s.cls = (c, on) => doc.documentElement.classList.toggle(c, on);
  s.hide = async v => { hidden = v; doc.dispatchEvent(new w.Event("visibilitychange")); await tick(); };
  return s;
}

await check("1 steady 60 fps for 2 s: two rows, fps 60 ± 1, long 0, worst ≈ 16.7 ms", async () => {
  const s = await rig();
  s.perf.frame(0); // first frame at t = 0
  s.run(60, 2000);
  const rows = s.state().rows;
  ok(rows.length === 2, `${rows.length} rows`);
  for (const r of rows) { near(r.fps, 60, 1, "fps"); ok(r.long === 0, `long ${r.long}`); near(r.worst, 16.7, .05, "worst"); ok(r.mode === "motion", r.mode); }
  ok(s.state().totals.frames === 121 && s.state().totals.long === 0, JSON.stringify(s.state().totals));
  const l = await rig(); // a late timer (real intervals drift; hidden tabs throttle): fps is frames per elapsed second
  l.timers[0].next = 1250; l.run(60, 1250);
  const lr = l.state().rows[0];
  ok(lr && lr.frames === 75 && lr.fps === 60, `late timer: ${JSON.stringify(lr)}`);
  return rows.map(r => `${r.fps} fps`).join(", ");
});

await check("2 one 80 ms gap counts long 1, worst 80; 30 fps gives long 0", async () => {
  const s = await rig();
  s.perf.frame(0); s.run(60, 400); s.gap(80); s.run(60, 500); s.to(1000);
  const r = s.state().rows[0];
  ok(r && r.long === 1 && r.worst === 80, `row ${JSON.stringify(r)}`);
  ok(s.state().totals.long === 1 && s.state().totals.worst === 80, JSON.stringify(s.state().totals));
  const t = await rig();
  t.perf.frame(0); t.run(30, 2000);
  const rs = t.state().rows;
  ok(rs.length === 2 && rs.every(x => x.long === 0 && Math.abs(x.worst - 33.3) < .1 && Math.abs(x.fps - 30) <= 1), JSON.stringify(rs));
  const e = await rig(); // exactly at the threshold is not long (gap > long)
  e.perf.frame(0); e.gap(CFG.perf.long); e.to(1000);
  ok(e.state().rows[0].long === 0, "a gap equal to the threshold counted as long");
});

await check("3 gap resets: still 5 s, a hidden tab 5 s, print: no long frame; rows say still / hidden / print", async () => {
  const s = await rig();
  s.perf.frame(0); s.run(60, 500);
  s.cls("still", true); await tick();
  ok(s.state().mode === "still", `mode ${s.state().mode}`);
  s.to(s.T + 5000);
  s.cls("still", false); await tick();
  s.run(60, 500);
  ok(s.state().totals.long === 0, `long ${s.state().totals.long} after a still period`);
  const still = s.state().rows.filter(r => r.mode === "still" && r.frames === 0); // the row the flip lands in keeps its motion frames
  ok(still.length >= 4 && still.every(r => r.fps === 0 && r.frames === 0 && r.worst === 0 && r.long === 0), `still rows ${JSON.stringify(still)}`);
  await s.hide(true);
  ok(s.state().mode === "hidden", `mode ${s.state().mode}`);
  s.to(s.T + 5000);
  await s.hide(false);
  s.run(60, 500);
  ok(s.state().totals.long === 0, `long ${s.state().totals.long} after a hidden tab`);
  s.cls("printing", true); await tick();
  ok(s.state().mode === "print", `mode ${s.state().mode}`);
  s.to(s.T + 3000);
  s.cls("printing", false); await tick();
  s.run(60, 500);
  ok(s.state().totals.long === 0, `long ${s.state().totals.long} after print`);
  // and a flip that is NOT a mode change (another class) keeps the gap: a real stall still counts
  s.cls("other", true); await tick(); s.gap(120);
  ok(s.state().totals.long === 1 && s.state().totals.worst === 120, `stall missed: ${JSON.stringify(s.state().totals)}`);
});

await check("3b starts still (html.still set before creation, as in a reduced-motion start)", async () => {
  ok((await rig()).state().mode === "motion", "default mode");
  const t = await rig({ on: false }); // only for its document
  t.cls("still", true);
  createPerf(true, { doc: t.doc, clock: () => 0, log() {}, setInterval() {}, PO: null, performance: { getEntriesByType: () => [] } });
  ok(t.w.__cardPerf.mode === "still", `mode ${t.w.__cardPerf.mode}`);
});

await check(`4 ring: exactly keep (${CFG.perf.keep}) rows after keep + 10 windows, newest last`, async () => {
  const s = await rig();
  for (let i = 1; i <= CFG.perf.keep + 10; i++) s.to(i * CFG.perf.window);
  const rows = s.state().rows;
  ok(rows.length === CFG.perf.keep, `${rows.length} rows`);
  ok(rows.at(-1).t === (CFG.perf.keep + 10) * CFG.perf.window && rows[0].t === 11 * CFG.perf.window, `t ${rows[0].t}..${rows.at(-1).t}`);
  const k = await rig({ cfg: { ...CFG.perf, keep: 3 } });
  for (let i = 1; i <= 13; i++) k.to(i * CFG.perf.window);
  ok(k.state().rows.length === 3, `keep 3 -> ${k.state().rows.length}`);
});

await check("5 off: the shared no-op; no global, timer, listener or overlay", async () => {
  ok(createPerf(false) === OFF, "createPerf(false) is not the shared OFF"); // touches no global (node has no document)
  const s = await rig({ on: false });
  ok(s.perf === OFF && s.perf.frame === OFF.frame && Object.isFrozen(OFF), "not the shared no-op");
  s.perf.frame(16); s.to(5000);
  ok(s.timers.length === 0 && s.listeners === 0 && !s.doc.querySelector(".perf") && s.w.__cardPerf === undefined && !s.logs.length,
     `timers ${s.timers.length}, listeners ${s.listeners}, overlay ${!!s.doc.querySelector(".perf")}, global ${s.w.__cardPerf}, logs ${s.logs.length}`);
  ok(createPerf(0) === OFF && createPerf(null) === OFF, "falsy on not off");
});

await check("6 load timings: set once; no fonts + no navigation entry -> fonts null, dcl from the listener", async () => {
  const s = await rig({ ready: "loading" });
  await tick();
  ok(s.state().load.fonts === null && s.state().load.dcl === null && s.state().load.first === null, JSON.stringify(s.state().load));
  s.T = 312.34; s.doc.dispatchEvent(new s.w.Event("DOMContentLoaded"));
  ok(s.state().load.dcl === 312.3, `dcl ${s.state().load.dcl}`);
  s.T = 900; s.doc.dispatchEvent(new s.w.Event("DOMContentLoaded"));
  ok(s.state().load.dcl === 312.3, `dcl overwritten: ${s.state().load.dcl}`);
  s.T = 400; s.perf.frame(400); s.perf.frame(420);
  ok(s.state().load.first === 400, `first ${s.state().load.first}`);
  ok(s.state().load.fonts === null, "fonts not null without document.fonts");
  // navigation entry and fonts present
  let resolve; const ready = new Promise(r => { resolve = r; });
  const n = await rig({ nav: [{ domContentLoadedEventEnd: 250.06 }], fonts: { ready } });
  n.T = 480; resolve(); await tick();
  ok(n.state().load.dcl === 250.1 && n.state().load.fonts === 480, JSON.stringify(n.state().load));
  n.T = 999; n.doc.dispatchEvent(new n.w.Event("DOMContentLoaded"));
  ok(n.state().load.dcl === 250.1, "dcl overwritten by a late event");
  // a navigation entry whose End is still 0 (the module ran before DOMContentLoaded) -> the listener
  const z = await rig({ ready: "loading", nav: [{ domContentLoadedEventEnd: 0 }] });
  ok(z.state().load.dcl === null, "dcl taken from a 0 End");
  // a real module: readyState "interactive", End and Start still 0; the entry fills in by the time the event fires
  const navI = [{ domContentLoadedEventStart: 0, domContentLoadedEventEnd: 0 }];
  const i = await rig({ ready: "interactive", nav: navI });
  ok(i.state().load.dcl === null, "dcl set before DOMContentLoaded");
  navI[0].domContentLoadedEventStart = 205.04; i.T = 300; i.doc.dispatchEvent(new i.w.Event("DOMContentLoaded"));
  ok(i.state().load.dcl === 205, `interactive: dcl ${i.state().load.dcl}, want the entry's Start 205`);
  const j = await rig({ ready: "interactive" }); // no entry at all: the listener's own time
  j.T = 222; j.doc.dispatchEvent(new j.w.Event("DOMContentLoaded"));
  ok(j.state().load.dcl === 222, `interactive, no entry: dcl ${j.state().load.dcl}`);
  // started after load ("complete"), entry filled late: taken at the first window
  const navC = [{ domContentLoadedEventEnd: 0 }];
  const c = await rig({ nav: navC });
  navC[0].domContentLoadedEventEnd = 190; c.to(CFG.perf.window);
  ok(c.state().load.dcl === 190, `complete: dcl ${c.state().load.dcl} at the first window`);
  ok(s.logs.filter(l => /^\[perf\] (dcl|first) /.test(l)).length === 2, `load logs ${s.logs}`);
});

await check("7 console, overlay, __cardPerf shape, long tasks", async () => {
  const s = await rig();
  s.run(60, 1000); // frames at 16.7 .. 1000 ms
  const line = s.logs.find(l => /fps/.test(l));
  ok(/^\[perf\] 60 fps · long 0 · worst 17 ms · motion$/.test(line), `log "${line}"`);
  const box = s.doc.querySelector("body > div.perf");
  ok(box && box.getAttribute("aria-hidden") === "true", "no aria-hidden div.perf");
  const lines = box.textContent.split("\n");
  ok(lines.length === 3 && /^60 fps · motion$/.test(lines[0]) && /^long 0 · worst 17 ms$/.test(lines[1]) && /^dcl – · fonts – · 1st 17 ms$/.test(lines[2]), JSON.stringify(lines));
  const st = s.state();
  ok(st.version === 1 && "load" in st && Array.isArray(st.rows) && ["frames", "long", "worst", "tasks"].every(k => k in st.totals), "shape");
  ok(Object.keys(st.rows[0]).join() === "t,mode,frames,fps,long,worst,tasks" && st.rows[0].tasks === null && st.totals.tasks === null, JSON.stringify(st.rows[0]));
  // long tasks where supported
  let cb;
  class PO { static supportedEntryTypes = ["longtask"]; constructor(f) { cb = f; } observe(o) { ok(o.type === "longtask", "observe type"); } }
  const t = await rig({ PO });
  t.perf.frame(0);
  cb({ getEntries: () => [{}, {}] });
  t.run(60, 1000);
  ok(t.state().rows[0].tasks === 2 && t.state().totals.tasks === 2, `tasks ${JSON.stringify(t.state().rows[0])}`);
  t.run(60, 1000);
  ok(t.state().rows[1].tasks === 0, "tasks not reset per window");
  ok(/ · tasks 2 · motion$/.test(t.logs.find(l => /tasks/.test(l))), "tasks missing from the log");
});

await check("8 static: no rAF of its own, reads no layout, changes nothing but its overlay; print hides; clear of the toggle", async () => {
  const js = fs.readFileSync(src, "utf8").replace(/\/\/.*$/gm, ""), css = fs.readFileSync(new URL("perf.css", pub), "utf8");
  ok(!/requestAnimationFrame|getBoundingClientRect|offset(Width|Height|Top)|client(Width|Height)|getComputedStyle|scroll/.test(js), "perf.js reads layout or queues rAF");
  ok(!/classList\.(add|remove|toggle)|\.style\b|setProperty/.test(js), "perf.js writes styles or classes (a downgrade?)");
  ok(/@media print\s*{\s*\.perf\s*{\s*display:\s*none/.test(css), "print does not hide .perf");
  ok(/\.perf\s*{[^}]*pointer-events:\s*none/.test(css) && /\.perf\s*{[^}]*position:\s*fixed/.test(css), "overlay not fixed / pointer-events none");
  const bottom = +css.match(/\.perf\s*{[^}]*bottom:\s*calc\((\d+)px/)?.[1], left = css.match(/\.perf\s*{[^}]*left:\s*(\d+)px/)?.[1];
  const base = fs.readFileSync(new URL("base.css", pub), "utf8"), rule = sel => base.match(new RegExp(`\\${sel}\\s*{[^}]*}`))[0];
  const tb = +rule(".controls").match(/bottom:\s*calc\((\d+)px/)[1], th = +rule(".motion-toggle").match(/min-height:\s*(\d+)px/)[1]; // B4r: the toggle sits in .controls
  ok(bottom >= tb + th + 4 && left != null, `overlay bottom ${bottom}px vs toggle top ${tb + th}px`);
  return `overlay bottom ${bottom}px, toggle top ${tb + th}px`;
});

console.log(failed ? `\n${failed} check(s) FAILED` : "\nall perf checks passed");
process.exit(failed ? 1 : 0);
