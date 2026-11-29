// PT3 checks (design/PT.md §3, §4: TT1–TT5): the Testing & tuning switch and panel (public/tune.js, labels.js, cfg tune).
// Run from /home/user: JSDOM_DIR=/home/user node /mnt/project-files/xmas-card/checks/tune.check.mjs
// Part U: createLabels() on small documents: TT1 (no switch and no panel when labels.show is false; ?labels shows both),
//   TT5 (storage blocked: the panel works, nothing persists), persistence, the control list (every key a writable cfg
//   property, ranges), TT3's parse (the copy text runs as JS on a fresh cfg module and sets the tuned values).
// Part R: the whole card in jsdom (smoke-v4's mocked layout, a fake clock, Math.random seeded), one child process per
//   render: 12 moments .25 s apart while the reader scrolls in 30 px a step (the triggers); the map scrolled in from below
//   the fold (14 moments, map.at) and held still for its play (26 moments .5 s apart); back, every page replayed at once and
//   40 moments more, 8 at the end of the card (the deck), then Motion Off. Time runs in frames of at most .1 s (core.dtMax); each moment's DOM (tags and the panel left out) hashed. TT2 (2D): each control, set through the
//   panel's own input, changes some moment's hash against the same run with nothing set (at 1280, else at 390); keys
//   drawn in 3D only (cfg tune.views) are TT2's 3D part (checks/tune.shot.mjs). Reload keys are set through storage at load.
//   TT3: every control at its alt value through storage, against a temp copy of public/ whose cfg.js ends with the copy
//   text: the same hashes. TT2-Off: a rebuild key changed while Motion is Off changes the still render.
// TT4 (390 px in Chrome) and TT2 in 3D: checks/tune.shot.mjs.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

// moments: the triggers while scrolling in, the map (in, then its play), the job (every page replayed), its exit and the lift, the end; then Off
const N_TRIGGER = 12, N_MAPIN = 14, N_MAP = 26, N_MOMENTS = 40, N_END = 8, N_HASH = N_TRIGGER + N_MAPIN + N_MAP + N_MOMENTS + N_END + 1;
const here = new URL(".", import.meta.url), realPub = new URL("../public/", here);
const { JSDOM, VirtualConsole } = createRequire(`${process.env.JSDOM_DIR ?? process.cwd()}/`)("jsdom");

if (process.argv[2] === "--render") await render(JSON.parse(process.argv[3]));
else await main();

// ---------------- a child: one render ----------------
// job: { pub, size: [w, h], set: {key: v}, how: "none" | "live" | "stored", off: {key: v} (set while Off), copy: bool }
async function render(job) {
  const pub = new URL(job.pub), [VW, VH] = job.size;
  let seed = 12345; Math.random = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  const read = f => fs.readFileSync(new URL(f, pub), "utf8");
  const html = read("index.html").replace(/<script type="module"[^>]*><\/script>/, "")
    .replace(/<link rel="stylesheet" href="([\w-]+\.css)">/g, (_, f) => `<style>${read(f)}</style>`);
  const vc = new VirtualConsole(); vc.on("jsdomError", () => {});
  const dom = new JSDOM(html, { url: "https://card.test/?labels=1", pretendToBeVisual: true, virtualConsole: vc });
  const w = dom.window, d = w.document, root = d.documentElement;
  let Y = 0, now = 0, rafId = 0;
  const rafQ = new Map(), G = globalThis, errors = [];
  for (const k of ["document", "location", "NodeFilter", "Node"]) G[k] = w[k];
  for (const k of ["getComputedStyle", "addEventListener", "removeEventListener", "dispatchEvent"]) G[k] = w[k].bind(w);
  Object.defineProperty(G, "scrollY", { get: () => Y, configurable: true });
  Object.defineProperty(w, "scrollY", { get: () => Y });
  G.scrollTo = (x, y) => { Y = y; };
  G.requestAnimationFrame = w.requestAnimationFrame = f => { rafQ.set(++rafId, f); return rafId; };
  G.cancelAnimationFrame = w.cancelAnimationFrame = id => rafQ.delete(id);
  G.matchMedia = q => ({ matches: false, addEventListener: () => {} });
  G.ResizeObserver = class { constructor() {} observe() {} disconnect() {} };
  Object.defineProperty(G, "performance", { value: { now: () => now }, configurable: true });
  const frames = (n, ms = 1000 / 60) => { for (let i = 0; i < n; i++) { now += ms; const q = [...rafQ.values()]; rafQ.clear(); q.forEach(f => f(now)); } };
  const SLOT = 56, SHEET = 316, PAGE = 300, FIG = 200, TOP = Math.round(.92 * VH);
  Object.defineProperty(root, "clientWidth", { get: () => VW });
  Object.defineProperty(root, "clientHeight", { get: () => VH });
  const box = (top, left, width, height) => ({ top, left, width, height, bottom: top + height, right: left + width, x: left, y: top });
  const tilted = el => { const pg = el.closest?.(".page"); return pg && pg.style.transform && pg.style.transform !== "none"; };
  const hOf = el => el.matches(".lights") ? SLOT : el.matches(".sheet") ? SHEET : el.matches("figure.map") ? FIG : 0;
  const layout = () => { const m = new Map(); let y = TOP; for (const el of d.getElementById("message").children) { m.set(el, y); y += hOf(el); } return { m, end: y }; };
  Object.defineProperty(root, "scrollHeight", { get: () => layout().end + 96 });
  w.Element.prototype.getBoundingClientRect = function () {
    const { m } = layout(), owner = this.closest("#message > *");
    if (!owner || !m.has(owner)) return box(0, 0, 0, 0);
    const t = m.get(owner) - Y;
    let b;
    if (owner.matches(".lights")) b = this === owner ? box(t, 0, VW, SLOT) : box(0, 0, 0, 0);
    else if (owner.matches("figure.map")) b = box(t, 16, VW - 32, FIG);
    else if (this.matches(".sheet, .stage, .persp")) b = box(t, 0, VW, SHEET);
    else if (this.matches(".page")) b = box(t + 8, 16, VW - 32, PAGE);
    else if (this.matches(".page p")) b = box(t + 28, 36, VW - 72, PAGE - 40);
    else b = box(0, 0, 0, 0);
    if (tilted(this)) b = box(b.top + b.height / 2, b.left, b.width, b.height / 2);
    return b;
  };
  w.Range.prototype.getBoundingClientRect = function () {
    const i = this.startOffset, s = tilted(this.startContainer.parentElement) ? .5 : 1, top = this.startContainer.parentElement.closest(".page").getBoundingClientRect().top;
    return box(top + 20 + Math.floor(i / 40) * 28 * s, (36 + (i % 40) * 8) * s, 8 * s, 28 * s);
  };
  Object.defineProperty(w.HTMLElement.prototype, "offsetHeight", { get() { return this.getBoundingClientRect().height; } });
  Object.defineProperty(w.HTMLElement.prototype, "offsetWidth", { get() { return this.getBoundingClientRect().width; } });

  const { tune: TU } = await import(new URL("cfg.js", pub));
  if (job.how === "stored") w.localStorage.setItem(TU.key, JSON.stringify(job.set));
  const figTop = () => layout().m.get(d.querySelector("#message > figure.map")) ?? 4000;
  Y = Math.max(0, figTop() - VH - 200);
  const origError = console.error, origWarn = console.warn;
  console.error = (...a) => errors.push(a.join(" ")); console.warn = (...a) => errors.push(`warn: ${a.join(" ")}`);
  try { await import(new URL("card.js", pub)); } catch (e) { errors.push(`card.js: ${e.stack}`); }
  const panel = () => d.querySelector(".tn-panel");
  const setUI = (key, v) => {
    const r = panel()?.querySelector(`.tn-row[data-key="${key}"]`), m = /^pick\.(\d+)\.(\w+)$/.exec(key);
    const pr = m && panel()?.querySelector(`.tn-row[data-pick="${m[1]}"][data-attr="${m[2]}"]`);
    const el = pr ? pr.querySelector("select, input") : r?.querySelector(".tn-num, .tn-check, .tn-colour");
    if (!el) { errors.push(`no control ${key}`); return; }
    if (el.type === "checkbox") el.checked = v; else el.value = String(v);
    el.dispatchEvent(new w.Event("change", { bubbles: true }));
  };
  const snap = () => {
    const c = d.body.cloneNode(true);
    for (const el of c.querySelectorAll(".lb-tag, .tn-panel")) el.remove();
    return crypto.createHash("sha1").update(c.innerHTML).digest("hex").slice(0, 12);
  };
  frames(4);
  if (job.how === "live") { for (const [k, v] of Object.entries(job.set)) setUI(k, v); }
  frames(2);
  const hashes = [], probes = [], probe = job.probe ? new Function("d", job.probe) : null; // probe: debugging, a value per moment
  // a moment: ms of time in frames of at most 100 ms (card.js clamps a frame's dt to core.dtMax .1 s, so one long frame
  // would advance the jobs and the map by only .1 s), then a hash
  const moment = (dy, ms) => { Y += dy; for (let left = ms - 1000 / 60; left > 0; left -= 100) frames(1, Math.min(100, left)); frames(1);
    hashes.push(snap()); if (probe) probes.push(probe(d)); };
  for (let i = 0; i < N_TRIGGER; i++) moment(30, 250); // the triggers (play.at, play.lead, map.at): pages start as they scroll in
  // the map: from just below the fold, scrolled in to .53 vh (map.at: it starts once its top is above at·vh), then held
  // still for its play (map.T 12 s)
  const Y0 = Y; Y = figTop() - VH;
  for (let i = 0; i < N_MAPIN; i++) moment(30, 250);
  for (let i = 0; i < N_MAP; i++) moment(0, 500);
  Y = Y0;
  for (const k of d.querySelectorAll("button.rp")) k.click(); // then every page replays at once
  frames(1);
  for (let i = 0; i < N_MOMENTS; i++) moment(30, 250); // the job, its exit, the lift; the map plays
  Y = Math.max(0, root.scrollHeight - VH); // the end: the deck set piece
  for (let i = 0; i < N_END; i++) moment(0, 250);
  const motion = d.querySelector(".motion-toggle");
  for (let i = 0; i < 3 && motion.dataset.state !== "off"; i++) { motion.click(); frames(1); }
  frames(2); hashes.push(snap());
  if (job.off) { for (const [k, v] of Object.entries(job.off)) setUI(k, v); frames(2); hashes.push(snap()); }
  let text = null; // the panel's own Copy values (no clipboard in jsdom: the lines land in its textarea)
  if (job.copy) { panel()?.querySelector(".tn-copy")?.click(); text = panel()?.querySelector(".tn-out")?.value || null; }
  console.error = origError; console.warn = origWarn;
  process.stdout.write(JSON.stringify({ hashes, errors, text, probes }));
  process.exit(0);
}

// ---------------- the driver ----------------
async function main() {
  let failed = 0, ran = 0;
  async function check(name, fn) {
    try { const note = await fn(); ran++; console.log(`PASS ${name}${note ? ` (${note})` : ""}`); }
    catch (e) { failed++; console.log(`FAIL ${name}: ${e.message}`); }
  }
  const ok = (cond, msg) => { if (!cond) throw new Error(msg); };
  const CFG = await import(new URL("cfg.js", realPub));
  const { createLabels } = await import(new URL("labels.js", realPub));
  const { controlList, copyText } = await import(new URL("tune.js", realPub));
  const { labels: L, tune: TU } = CFG;

  // ---- Part U ----
  function unit({ query = "", store, pages = 6 } = {}) {
    const dom = new JSDOM(`<!doctype html><html><body><main><article id="message">` +
      `<section class="sheet"><div class="stage"><svg class="rig back"></svg><svg class="rig front"></svg></div><div class="page"><p data-machine="crank" data-feed="left" data-fold="crane heart" data-glyph="star">Page text here.</p></div></section>`.repeat(pages) +
      `</article></main></body></html>`, { url: `https://card.test/${query}` });
    const w = dom.window, doc = w.document, data = {};
    w.requestAnimationFrame = f => (f(0), 1);
    const storage = store ?? { getItem: k => data[k] ?? null, setItem: (k, v) => { data[k] = v; }, removeItem: k => { delete data[k]; } };
    const calls = { redraw: 0, rebuild: 0, gl: 0, respec: 0 };
    const pgs = [...doc.querySelectorAll(".sheet")].map((sheet, i) => ({ i, spec: { machine: "crank", feed: "left", fold: "heart", glyph: "star" }, sheet,
      stage: sheet.querySelector(".stage"), back: sheet.querySelector(".rig.back"), front: sheet.querySelector(".rig.front"), text: sheet.querySelector("p") }));
    const labels = createLabels({ pages: pgs, doc, storage, redraw: () => calls.redraw++, rebuild: ({ gl }) => { calls.rebuild++; if (gl) calls.gl++; },
      respec: () => calls.respec++ });
    return { w, doc, labels, data, calls, pages: pgs };
  }
  const snapshot = () => controlList().map(c => [c.key, JSON.stringify(c.get())]);
  const restore = snap => { const by = new Map(controlList().map(c => [c.key, c])); for (const [k, v] of snap) by.get(k).set(JSON.parse(v)); };
  const DEF = snapshot();
  const list = controlList();
  const alt = c => {
    if (c.type === "bool") return !c.def;
    if (c.type === "colour") return c.def.toLowerCase() === "#80c0ff" ? "#ff8040" : "#80c0ff";
    const span = c.max - c.min; let v = c.def + .3 * span;
    if (v > c.max) v = c.def - .3 * span;
    if (c.int) { v = Math.round(v); if (v === c.def) v = c.def + 1 <= c.max ? c.def + 1 : c.def - 1; }
    return +v.toPrecision(6);
  };

  await check("TT1 show:false: no switch and no panel in the DOM; ?labels=1 shows both; show:true but off: no panel until on", () => {
    const show = L.show;
    try {
      L.show = false;
      const a = unit({ query: "?labels" });
      ok(a.doc.querySelector(".lb-switch") && !a.labels.on && !a.doc.querySelector(".tn-panel"), "?labels (no value): switch missing, or on, or a panel while off");
      a.doc.querySelector(".lb-switch").click();
      ok(a.doc.querySelector(".tn-panel:not([hidden])"), "?labels then on: no panel");
      const b = unit();
      ok(!b.doc.querySelector(".lb-switch") && !b.doc.querySelector(".tn-panel") && !b.labels.tune, "show:false: switch or panel present");
      ok(b.doc.querySelector(".lb-switch") === null, "switch");
    } finally { L.show = show; }
    const c = unit();
    ok(c.doc.querySelector(".lb-switch") && !c.doc.querySelector(".tn-panel"), "show:true, off: a panel in the DOM");
    ok(c.doc.querySelector(".lb-switch .lb-text").textContent === "Testing & tuning" && c.doc.querySelector(".lb-switch").getAttribute("aria-label") === "Testing and tuning", "switch name");
    c.doc.querySelector(".lb-switch").click();
    const p = c.doc.querySelector(".tn-panel");
    ok(p && !p.hidden, "on: no panel");
    c.doc.querySelector(".lb-switch").click();
    ok(p.hidden && c.doc.querySelectorAll(".tn-panel").length === 1, "off: panel not hidden");
    return `${p.querySelectorAll(".tn-row[data-key]").length} controls, ${p.querySelectorAll(".tn-row[data-pick]").length} picks in ${p.querySelectorAll("details").length} groups`;
  });

  await check("TT2a every control's key is a writable cfg property (set, read back, restore); defaults from cfg; ranges hold the default", () => {
    const bad = [];
    for (const c of list) {
      const v0 = c.get(), v = alt(c);
      if (JSON.stringify(v0) !== JSON.stringify(c.def)) bad.push(`${c.key}: default ${c.def} vs cfg ${v0}`);
      c.set(v);
      if (JSON.stringify(c.get()) !== JSON.stringify(v)) bad.push(`${c.key}: wrote ${v}, read ${c.get()}`);
      c.set(v0);
      if (c.type === "num" && !(c.min <= c.def && c.def <= c.max)) bad.push(`${c.key}: default ${c.def} outside [${c.min}, ${c.max}]`);
      if (c.type === "num" && !c.key.startsWith("three.sun.dir") && !c.key.startsWith("three.env.fill.dir") && under(TU.share, c.key) && (c.min < 0 || c.max > 1)) bad.push(`${c.key}: share out of [0, 1]`);
    }
    ok(!bad.length, bad.slice(0, 5).join("; "));
    ok(JSON.stringify(snapshot()) === JSON.stringify(DEF), "not restored");
    const keys = new Set(list.map(c => c.key)), want = ["three.env.k", "three.env.fill.dir[0]", "three.env.fill.k", "three.env.fill.c", "core.play.at",
      "core.play.lead", "core.play.exit", "heads.drop.rise", "three.setO", "three.wk.bevel", "three.pl.round", "three.deck.plate", "map.z.usa@peak", "heads.withdraw"];
    ok(want.every(k => keys.has(k)), `missing ${want.filter(k => !keys.has(k))}`);
    return `${list.length} controls (${list.filter(c => c.kind === "live").length} live, ${list.filter(c => c.kind === "rebuild").length} rebuild, ${list.filter(c => c.kind === "gl").length} gl, ${list.filter(c => c.kind === "reload").length} reload)`;
  });
  function under(listS, key) { return listS.trim().split(/\s+/).some(p => key === p || key.startsWith(`${p}.`) || key.startsWith(`${p}[`)); }

  await check("TT2b the panel's input writes cfg and applies by kind (live: redraw; rebuild; gl: rebuild + remount); reset; Reset all", () => {
    const u = unit({ query: "?labels=1" }), p = u.doc.querySelector(".tn-panel");
    const set = (key, v) => { const n = p.querySelector(`.tn-row[data-key="${key}"] .tn-num`); n.value = String(v); n.dispatchEvent(new u.w.Event("change", { bubbles: true })); };
    try {
      set("core.play.T", 8); ok(CFG.core.play.T === 8 && u.calls.redraw >= 1 && u.calls.rebuild === 0, `live: T ${CFG.core.play.T}, ${JSON.stringify(u.calls)}`);
      set("heads.crank.R", 20); ok(CFG.heads.crank.R === 20 && u.calls.rebuild === 1 && u.calls.gl === 0, `rebuild: ${JSON.stringify(u.calls)}`);
      set("three.env.k", 1.5); ok(CFG.three.env.k === 1.5 && u.calls.gl === 1, `gl: ${JSON.stringify(u.calls)}`);
      set("heads.crank.R", 999); ok(CFG.heads.crank.R === list.find(c => c.key === "heads.crank.R").max, `not clamped: ${CFG.heads.crank.R}`);
      ok(p.querySelector('.tn-row[data-key="heads.crank.R"]').classList.contains("tn-changed"), "changed mark");
      p.querySelector('.tn-row[data-key="heads.crank.R"] .tn-reset').click(); ok(CFG.heads.crank.R === 14, "reset");
      const pk = p.querySelector('.tn-row[data-pick="4"][data-attr="machine"] select'); pk.value = "clamshell"; pk.dispatchEvent(new u.w.Event("change", { bubbles: true }));
      ok(u.pages[4].text.dataset.machine === "clamshell" && u.calls.respec === 1, "pick");
      p.querySelector(".tn-all").click();
      ok(JSON.stringify(snapshot()) === JSON.stringify(DEF) && u.pages[4].text.dataset.machine === "crank", "Reset all");
      ok(!u.data[TU.key], `storage after Reset all: ${u.data[TU.key]}`);
    } finally { restore(DEF); }
  });

  await check("TT5 storage blocked (every access throws): the panel works, nothing persists, no exception; persistence otherwise (applied at creation)", () => {
    let tries = 0;
    const thrower = { getItem() { tries++; throw new Error("blocked"); }, setItem() { tries++; throw new Error("blocked"); }, removeItem() { tries++; throw new Error("blocked"); } };
    try {
      const u = unit({ query: "?labels=1", store: thrower }), p = u.doc.querySelector(".tn-panel");
      const n = p.querySelector('.tn-row[data-key="orn.arm.lift"] .tn-num'); n.value = "40"; n.dispatchEvent(new u.w.Event("change", { bubbles: true }));
      ok(CFG.orn.arm.lift === 40 && u.calls.rebuild === 1, "blocked: the change did not apply");
      ok(tries > 0, "storage never tried");
      restore(DEF);
      const v = unit({ query: "?labels=1" }); // a working store: the value persists and comes back at creation
      const m = v.doc.querySelector('.tn-row[data-key="orn.arm.lift"] .tn-num'); m.value = "40"; m.dispatchEvent(new v.w.Event("change", { bubbles: true }));
      ok(JSON.parse(v.data[TU.key])["orn.arm.lift"] === 40, `stored ${v.data[TU.key]}`);
      restore(DEF);
      const stored = { getItem: k => k === TU.key ? JSON.stringify({ "orn.arm.lift": 33, "pick.5.glyph": "bell", nope: 1 }) : null, setItem() {}, removeItem() {} };
      const s2 = unit({ store: stored });
      ok(CFG.orn.arm.lift === 33 && s2.pages[5].text.dataset.glyph === "bell" && s2.calls.respec === 1, `not applied at creation: ${CFG.orn.arm.lift}`);
      restore(DEF);
      const show = L.show; L.show = false;
      try { unit({ store: stored }); ok(CFG.orn.arm.lift === JSON.parse(DEF.find(([k]) => k === "orn.arm.lift")[1]), "applied with the switch hidden"); } finally { L.show = show; }
    } finally { restore(DEF); }
    return `${tries} blocked storage calls`;
  });

  await check("TT3a the copy text parses as JS; run on a fresh cfg module it sets every tuned value (blocks grouped; picks as comments)", () => {
    const sub = list.filter((c, i) => i % 3 === 0);
    try {
      for (const c of sub) c.set(alt(c));
      const want = new Map(controlList().map(c => [c.key, JSON.stringify(c.get())]));
      const text = copyText(sub, [{ i: 4, text: "Ellie started piano", attrs: { machine: "clamshell", feed: "right", fold: "crane", glyph: "bell" } }]);
      new Function(text); // parses
      restore(DEF);
      const fresh = Object.fromEntries(Object.entries(CFG).map(([k, v]) => [k, structuredClone(v)]));
      new Function(...Object.keys(fresh), text)(...Object.values(fresh));
      const bad = sub.filter(c => { const r = c.key.replace(/@peak$/, ""); const v = new Function(...Object.keys(fresh), `return ${r.replace(/\[(\d+)\]/g, "[$1]")}`)(...Object.values(fresh));
        return c.peak ? !JSON.stringify(v).includes(String(want.get(c.key) && JSON.parse(want.get(c.key)))) : JSON.stringify(v) !== want.get(c.key); });
      ok(!bad.length, `not reproduced: ${bad.slice(0, 4).map(c => c.key)}`);
      const blocks = [...text.matchAll(/^\/\/ --- (\w+)/gm)].map(m => m[1]);
      ok(new Set(blocks).size === blocks.length, `a block twice: ${blocks}`);
      ok(/^\/\/ page 5 \("Ellie started piano"\): data-machine="clamshell"/m.test(text), "pick line");
      return `${sub.length} keys, ${text.split("\n").length} lines, blocks ${blocks.join(" ")}`;
    } finally { restore(DEF); }
  });

  // ---- Part R ----
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "tune-check-"));
  process.on("exit", () => fs.rmSync(tmpRoot, { recursive: true, force: true }));
  const self = fileURLToPath(import.meta.url);
  const run = job => new Promise(res => {
    const p = spawn(process.execPath, [self, "--render", JSON.stringify({ pub: realPub.href, size: [1280, 900], how: "none", set: {}, ...job })], { env: process.env });
    let out = "", err = "";
    p.stdout.on("data", b => out += b); p.stderr.on("data", b => err += b);
    p.on("close", code => { try { res(JSON.parse(out)); } catch { res({ hashes: [], errors: [`child exit ${code}: ${err.slice(-400)}`] }); } });
  });
  const diff = (a, b) => a.hashes.filter((h, i) => h !== b.hashes[i]).length;
  // baselines per way of setting: none (stored keys), and a no-op set through the panel for live and rebuild keys (the
  // same apply with the default value), so a rebuild alone never counts as a change
  const noop = { live: { "core.play.T": CFG.core.play.T }, rebuild: { "heads.crank.R": CFG.heads.crank.R } };
  const base = {}, sizes = { 1280: [1280, 900], 390: [390, 844] };
  for (const sz of ["1280", "390"]) base[sz] = { none: await run({ size: sizes[sz] }), live: await run({ size: sizes[sz], how: "live", set: noop.live }),
    rebuild: await run({ size: sizes[sz], how: "live", set: noop.rebuild }) };
  const again = await run({});
  await check("R0 the render is repeatable and clean (two runs, nothing set: same hashes; no errors); a no-op panel set changes nothing", () => {
    const all = Object.values(base).flatMap(b => Object.values(b));
    ok(all.every(r => r.hashes.length === N_HASH), `hashes ${all.map(r => r.hashes.length)}: ${all.flatMap(r => r.errors).slice(0, 2)}`);
    ok(!diff(base[1280].none, again), `${diff(base[1280].none, again)} moments differ with nothing set`);
    const errs = all.flatMap(r => r.errors).filter(e => !/^warn: card: data-/.test(e));
    ok(!errs.length, errs.slice(0, 3).join(" | "));
    return `${new Set(base[1280].none.hashes).size} distinct of ${N_HASH} at 1280; no-op live/rebuild vs none: ${diff(base[1280].live, base[1280].none)}/${diff(base[1280].rebuild, base[1280].none)} moments`;
  });

  // the ladder keys are drawn in 2D too, but only on ladder pages (placer.js §4.3 step 6), and the mocked layout has none:
  // tune.shot.mjs "TT2 ladder" checks them in Chrome at 800 px, 2D and 3D
  const LADDER = ["origami.arm.tight.reach"];
  const two = list.filter(c => c.views.includes("2d") && !LADDER.includes(c.key));
  const rows = [], miss = [];
  const pool = async (items, n, fn) => { const q = [...items]; await Promise.all(Array.from({ length: n }, async () => { while (q.length) await fn(q.shift()); })); };
  const jobs = [...two.map(c => ({ key: c.key, how: c.kind === "reload" ? "stored" : "live", v: alt(c), b: c.kind === "reload" ? "none" : c.kind === "live" ? "live" : "rebuild" })),
    ...[["pick.4.machine", "clamshell"], ["pick.5.glyph", "bell"], ["pick.5.fold", "heart"]].map(([key, v]) => ({ key, how: "live", v, b: "rebuild" }))];
  // the alt value (+30% of the range, else −30%), at 1280 then 390; then the other side of the default (a fade can be
  // masked on one side: a head that rises over the rig top fades by heads.drop.edge before a longer drop.fade ends)
  const lo = key => { const c = list.find(q => q.key === key); if (!c || !(c.type === "num" || c.peak)) return null;
    let v = c.def - .3 * (c.max - c.min); if (v < c.min) v = c.def + .3 * (c.max - c.min) <= c.max ? null : c.min; if (v == null) return null;
    if (c.int) v = Math.round(v); v = +v.toPrecision(6); return v === c.def || v === alt(c) ? null : v; };
  await pool(jobs, 3, async j => {
    let r, n = 0, at = "";
    for (const v of [j.v, lo(j.key)].filter(v => v != null)) {
      const set = { [j.key]: v };
      r = await run({ how: j.how, set }); n = diff(r, base[1280][j.b]); at = `1280 (${v})`;
      if (!n) { r = await run({ how: j.how, set, size: sizes[390] }); n = diff(r, base[390][j.b]); at = `390 (${v})`; }
      if (n) break;
    }
    const errs = r.errors.filter(e => !/^warn: card: data-/.test(e));
    rows.push(`${j.key} ${n}@${at}`);
    if (!n || errs.length) miss.push(`${j.key} (${n} moments; ${errs.slice(0, 1)})`);
  });
  await check(`TT2 (2D, jsdom) every control drawn in 2D, set through the panel, changes the render (${two.length} keys + 3 picks; ${LADDER.join(" ")}: tune.shot TT2 ladder)`, () => {
    ok(!miss.length, `no change or errors: ${miss.join("; ")}`);
    return rows.length > 12 ? `${rows.slice(0, 6).join(", ")} … (all ${rows.length})` : rows.join(", ");
  });
  fs.writeFileSync(path.join(fileURLToPath(new URL("out/", here)), "tune-tt2.txt"), rows.join("\n") + "\n");

  await check("TT2-Off a rebuild key changed while Motion is Off changes the still render (heads.crank.R, orn.arm.lift)", async () => {
    const r = await run({ off: { "heads.crank.R": 20, "orn.arm.lift": 40 } });
    ok(r.hashes.length === N_HASH + 1 && r.hashes[N_HASH] !== r.hashes[N_HASH - 1], `Off: ${r.hashes[N_HASH - 1]} -> ${r.hashes[N_HASH]} (${r.errors.slice(0, 1)})`);
  });

  await check("TT3 every control at its alt value through storage = a cfg.js copy with the copy text pasted at its end (same hashes at every moment)", async () => {
    const set = Object.fromEntries(list.map(c => [c.key, alt(c)]));
    const tuned = await run({ how: "stored", set, copy: true });
    ok(tuned.text, `no copy text from the panel (${tuned.errors.slice(0, 2)})`);
    new Function(tuned.text);
    const dir = path.join(tmpRoot, "pub");
    fs.cpSync(fileURLToPath(realPub), dir, { recursive: true });
    fs.appendFileSync(path.join(dir, "cfg.js"), "\n" + tuned.text);
    const pasted = await new Promise(res => {
      const p = spawn(process.execPath, [self, "--render", JSON.stringify({ pub: pathToFileURL(dir + path.sep).href, size: [1280, 900], how: "none", set: {} })], { env: process.env });
      let out = ""; p.stdout.on("data", b => out += b); p.on("close", () => { try { res(JSON.parse(out)); } catch { res({ hashes: [], errors: ["child"] }); } });
    });
    ok(pasted.hashes.length === N_HASH && !diff(tuned, pasted), `${diff(tuned, pasted)} of ${N_HASH} moments differ (${pasted.errors.slice(0, 2)})`);
    ok(diff(tuned, base[1280].none) > 0, "the tuned render equals the default one");
    return `${tuned.text.split("\n").length} lines; differs from default at ${diff(tuned, base[1280].none)} moments`;
  });

  console.log(failed || !ran ? `${failed} tune check(s) FAILED${ran ? "" : " (none ran)"}` : `all tune checks passed (${ran})`);
  process.exit(failed || !ran ? 1 : 0);
}
