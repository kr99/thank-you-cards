// Component L checks (design/L.md §7): test labels. jsdom 24, 390×844.
// Part U: createLabels() alone on small fresh documents (listeners, start state, generic data-label, phaseLine table).
// Part F: the whole card, with smoke-v4's mocked layout, manual rAF queue and stubbed ResizeObserver/matchMedia.
// Part S: smoke-v4 itself, run on a temp copy of public/ where card.js starts with labels on.
// Run: JSDOM_DIR=<a dir whose node_modules has jsdom, outside public/> node checks/labels.check.mjs
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const here = new URL(".", import.meta.url), pub = new URL("../public/", here);
const { JSDOM, VirtualConsole } = createRequire(`${process.env.JSDOM_DIR ?? process.cwd()}/`)("jsdom");
const { createLabels, phaseLine, pageTitle, KEYS } = await import(new URL("labels.js", pub));
const { labels: L, cycle, core } = await import(new URL("cfg.js", pub));
const { SHAPES } = await import(new URL("origami.js", pub));

let failed = 0;
async function check(name, fn) {
  try { const note = await fn(); console.log(`PASS ${name}${note ? ` (${note})` : ""}`); }
  catch (e) { failed++; console.log(`FAIL ${name}: ${e.message}`); }
}
const ok = (cond, msg) => { if (!cond) throw new Error(msg); };

// ---------------- Part U ----------------
const SPEC = { machine: "crank", feed: "left", fold: "crane", glyph: "star" };
function unit({ query = "", stored = null, store } = {}) {
  const dom = new JSDOM(`<!doctype html><html><body><main><article id="message">` +
    `<div class="lights"></div><section class="sheet"><div class="stage"><svg class="rig back"></svg><svg class="rig front"></svg></div></section>`.repeat(3) +
    `<div class="lights"></div></article></main><button class="motion-toggle"></button></body></html>`, { url: `https://card.test/${query}` });
  const w = dom.window, doc = w.document;
  const s = { w, doc, listeners: 0, rafs: 0, data: { [L.key]: stored } };
  const add = w.EventTarget.prototype.addEventListener;
  let counting = false; // only listeners added inside createLabels() (jsdom adds its own while loading)
  w.EventTarget.prototype.addEventListener = function (...a) { if (counting) s.listeners++; return add.apply(this, a); };
  w.requestAnimationFrame = () => ++s.rafs;
  const storage = store ?? { getItem: k => s.data[k] ?? null, setItem: (k, v) => { s.data[k] = v; } };
  s.pages = [...doc.querySelectorAll(".sheet")].map(sheet => ({ spec: SPEC, sheet, stage: sheet.querySelector(".stage"),
    back: sheet.querySelector(".rig.back"), front: sheet.querySelector(".rig.front") }));
  counting = true;
  try { s.labels = createLabels({ pages: s.pages, doc, storage }); } finally { counting = false; }
  return s;
}
const within = (p, [a, b]) => p <= a ? 0 : p >= b ? 1 : (p - a) / (b - a);
const PLAY = { state: "play" }, printed = shown => ({ state: "printed", shown });
const R = (p, s = 0) => ({ p, s, ph: Object.fromEntries(Object.entries(cycle.phases).map(([k, w]) => [k, within(p, w)])) });

await check("1 off: one switch, one listener (its click), no html.labels, no tags, no rAF; page()/refresh()/tag() write nothing", () => {
  const u = unit();
  ok(!u.labels.on && !u.doc.documentElement.classList.contains("labels"), "started on");
  ok(u.doc.querySelectorAll(".lb-switch").length === 1, "switch count");
  ok(u.listeners === 1, `${u.listeners} listeners added`);
  const mo = new u.w.MutationObserver(() => {});
  mo.observe(u.doc, { subtree: true, childList: true, characterData: true, attributes: true });
  u.labels.page(u.pages[0], R(.5), PLAY); u.labels.refresh(); u.labels.tag(u.doc.body);
  ok(mo.takeRecords().length === 0 && !u.doc.querySelector(".lb-tag"), "wrote while off");
  ok(u.rafs === 0, `${u.rafs} rAF`);
  u.labels.set(true); // page() kept nothing while off, so line 2 starts empty, not at that r
  ok(u.doc.querySelector(".lb-l2").textContent === "", `line 2 "${u.doc.querySelector(".lb-l2").textContent}" after on`);
  u.labels.page(u.pages[0], R(.5), PLAY);
  ok(u.doc.querySelector(".lb-l2").textContent === "play · print .63 · fold .91 · p .50", "page() while on did not write");
  mo.takeRecords();
  u.labels.page(u.pages[0], R(.5), PLAY); // same string: no write
  ok(mo.takeRecords().length === 0, "an unchanged line 2 was rewritten");
  return `KEYS ${KEYS.join(",")}`;
});

await check("3 phaseLine table (CFG phases, 2 digits; idle / play / printed)", () => {
  const want = [[R(0), null, "idle"], [R(.5), { state: "idle" }, "idle"], [R(.1), PLAY, "play · feed .33 · fold .18 · p .10"],
    [R(.3), PLAY, "play · print .00 · fold .55 · p .30"], [R(.5), PLAY, "play · print .63 · fold .91 · p .50"],
    [R(.65), PLAY, "play · stamp .30 · p .65"], [R(.8), PLAY, "play · turn .29 + drop .44 · p .80"],
    [R(.72), printed(.4), "printed · lift .40"], [R(1), printed(1), "printed · upright"]];
  for (const [r, st, s] of want) ok(phaseLine(r, { st }) === s, `p ${r.p} ${st?.state}: "${phaseLine(r, { st })}" != "${s}"`);
  ok(phaseLine(R(.5), { st: PLAY, still: true }) === "still · rest", "still");
  ok(pageTitle(1, { machine: "cylinder", feed: "bottom", fold: "boat", glyph: "snowflake" }) === "P2 · cylinder · feed bottom · fold boat · glyph snowflake", "pageTitle");
});

await check("8 start state: storage, throwing storage, ?labels beats storage, show:false", () => {
  ok(unit({ stored: "1" }).labels.on, 'stored "1" did not start on');
  const thrower = { getItem() { throw new Error("blocked"); }, setItem() { throw new Error("blocked"); } };
  const t = unit({ store: thrower });
  ok(!t.labels.on, "throwing getItem started on");
  t.doc.querySelector(".lb-switch").click(); // setItem throws too: still no exception
  ok(t.labels.on, "click with throwing setItem");
  ok(unit({ query: "?labels=1", stored: "0" }).labels.on, '?labels=1 lost to "0"');
  ok(!unit({ query: "?labels=0", stored: "1" }).labels.on, '?labels=0 lost to "1"');
  const show = L.show;
  try {
    L.show = false;
    const a = unit({ stored: "1" });
    ok(!a.doc.querySelector(".lb-switch") && !a.labels.on && a.listeners === 0, 'show:false: switch shown or stored "1" started on');
    const b = unit({ query: "?labels=1" });
    ok(b.doc.querySelector(".lb-switch") && b.labels.on, "show:false + ?labels=1: not on with a switch");
  } finally { L.show = show; }
});

await check("9 generic data-label: P{n} prefix inside a sheet, none outside, tag(root) after refresh, no-op when off", () => {
  const u = unit({ stored: "1" }), { doc } = u, NS = "http://www.w3.org/2000/svg";
  const g = doc.createElementNS(NS, "g"); g.setAttribute("data-label", "crane rail"); u.pages[2].back.append(g);
  const div = doc.createElement("div"); div.setAttribute("data-label", "conveyor"); doc.body.append(div);
  u.labels.refresh();
  ok(g.querySelector("text.lb-tag")?.textContent === "P3 crane rail", `rig tag: ${g.querySelector("text.lb-tag")?.textContent}`);
  ok(div.querySelector("span.lb-tag")?.textContent === "conveyor", `outside tag: ${div.querySelector("span.lb-tag")?.textContent}`);
  const late = doc.createElement("div"); late.innerHTML = `<i data-label="item 2 · boat"></i>`; late.setAttribute("data-label", "dispenser");
  doc.body.append(late); u.labels.tag(late); u.labels.tag(late);
  ok(late.querySelectorAll(":scope > .lb-tag").length === 1 && late.querySelector("i > .lb-tag")?.textContent === "item 2 · boat", "tag(root) missed or doubled");
  u.labels.set(false);
  const off = doc.createElement("div"); off.setAttribute("data-label", "x"); doc.body.append(off); u.labels.tag(off);
  ok(!doc.querySelector(".lb-tag"), "tag() while off tagged");
});

await check("9b SVG placement (getBBox/getCTM stubbed): end-anchor on the right, left clamp, feed tag under its rollers and above the control band, scaled font, throwing getBBox", () => {
  const u = unit({ stored: "1" }), { doc, w } = u, NS = "http://www.w3.org/2000/svg";
  const nums = (el, a) => el.getAttribute(a)?.split(",").map(Number);
  w.SVGElement.prototype.getBBox = function () {
    if (this.getAttribute("data-bb") === "throw") throw new Error("not rendered");
    const [x, y, width, height] = nums(this, "data-bb") ?? [0, 0, 0, 0];
    return { x, y, width, height };
  };
  w.SVGElement.prototype.getCTM = function () { const [a, b, c, d, e, f] = nums(this, "data-ctm") ?? [1, 0, 0, 1, 0, 0]; return { a, b, c, d, e, f }; };
  const [W, H] = [390, 844], pg = u.pages[0], font = L.fontNarrow; // jsdom clientWidth 0: narrow
  for (const l of [pg.back, pg.front]) l.setAttribute("viewBox", `0 0 ${W} ${H}`);
  const g = (parent, attrs) => { const e = doc.createElementNS(NS, "g"); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); parent.append(e); return e; };
  const right = g(pg.front, { "data-label": "right", "data-bb": "340,100,60,20" });
  const left = g(pg.front, { "data-label": "left", "data-bb": "-10,100,40,20" });
  const scaled = g(pg.back, { "data-label": "scaled", "data-bb": "0,0,100,100", "data-ctm": "0.5,0,0,0.5,20,300" });
  const broken = g(pg.front, { "data-label": "broken", "data-bb": "throw" });
  const feed = g(pg.back, { class: "feed" }), rollers = g(feed, { "data-bb": "-20,-20,40,40", "data-ctm": "1,0,0,1,100,820" });
  const feedMid = g(u.pages[1].back, { class: "feed" }), rollersMid = g(feedMid, { "data-bb": "-20,-20,40,40", "data-ctm": "1,0,0,1,100,600" });
  u.pages[1].back.setAttribute("viewBox", `0 0 ${W} ${H}`);
  u.labels.refresh();
  const t = el => el.querySelector(":scope > text.lb-tag"), at = (el, a) => +t(el).getAttribute(a);
  ok(t(right).getAttribute("text-anchor") === "end" && at(right, "x") <= W - 3, `right: anchor ${t(right).getAttribute("text-anchor")}, x ${at(right, "x")}`);
  ok(!t(left).hasAttribute("text-anchor") && at(left, "x") >= 3, `left: x ${at(left, "x")}`);
  ok(parseFloat(t(scaled).style.fontSize) === font / .5, `scaled font ${t(scaled).style.fontSize}`);
  ok(at(broken, "x") === 0 && at(broken, "y") === font, `throwing getBBox: ${at(broken, "x")},${at(broken, "y")}`);
  const yLow = at(rollers, "y") + 820, yMid = at(rollersMid, "y") + 600;
  ok(t(rollers).textContent === "P1 feed rollers · left" && yLow <= H - L.band, `corner rollers: baseline ${yLow} in the control band (> ${H - L.band})`);
  ok(yMid > 620 && yMid <= H - L.band, `mid rollers: baseline ${yMid} not under them`);
  return `corner baseline ${yLow}, mid ${yMid}`;
});

// ---------------- Part F: the whole card (smoke-v4's harness) ----------------
let html = fs.readFileSync(new URL("index.html", pub), "utf8").replace(/<script type="module"[^>]*><\/script>/, "")
  .replace(/<link rel="stylesheet" href="([\w-]+\.css)">/g, (_, f) => `<style>${fs.readFileSync(new URL(f, pub), "utf8")}</style>`);
const vc = new VirtualConsole(); vc.on("jsdomError", () => {});
const dom = new JSDOM(html, { url: "https://card.test/", pretendToBeVisual: true, virtualConsole: vc });
const w = dom.window, d = w.document, root = d.documentElement;
const VW = 390, VH = 844;
let Y = 0, now = 0, rafId = 0;
const rafQ = new Map(), roCallbacks = [], mqListeners = {};
const G = globalThis;
for (const k of ["document", "location", "NodeFilter", "Node"]) G[k] = w[k];
for (const k of ["getComputedStyle", "addEventListener", "removeEventListener", "dispatchEvent"]) G[k] = w[k].bind(w);
Object.defineProperty(G, "scrollY", { get: () => Y, configurable: true });
Object.defineProperty(w, "scrollY", { get: () => Y });
G.scrollTo = (x, y) => { Y = y; };
G.requestAnimationFrame = f => { rafQ.set(++rafId, f); return rafId; };
G.cancelAnimationFrame = id => rafQ.delete(id);
G.matchMedia = q => ({ matches: false, addEventListener: (e, f) => { mqListeners[q] = f; } });
G.ResizeObserver = class { constructor(cb) { roCallbacks.push(cb); } observe() {} disconnect() {} };
const frames = (n, ms = 1000 / 60) => { for (let i = 0; i < n; i++) { now += ms; const fs = [...rafQ.values()]; rafQ.clear(); fs.forEach(f => f(now)); } };
// smoke-v4's mocked layout: #message's children stacked (lights 56, sheet 316, figure 200); page = sheet top + 8, x 16, vw − 32, 300.
const SLOT = 56, SHEET = 316, PAGE = 300, FIG = 200, TOP = 776;
let clientW = VW;
Object.defineProperty(root, "clientWidth", { get: () => clientW });
Object.defineProperty(root, "clientHeight", { get: () => VH });
const box = (top, left, width, height) => ({ top, left, width, height, bottom: top + height, right: left + width, x: left, y: top });
const tilted = el => { const pg = el.closest?.(".page"); return pg && pg.style.transform && pg.style.transform !== "none"; };
const hOf = el => el.matches(".lights") ? SLOT : el.matches(".sheet") ? SHEET : el.matches("figure.map") ? FIG : 0;
function layout() {
  const m = new Map();
  let y = TOP;
  for (const el of d.getElementById("message").children) { m.set(el, y); y += hOf(el); }
  return { m, end: y };
}
const pageTopOf = i => layout().m.get(sheets()[i]) + 8;
Object.defineProperty(root, "scrollHeight", { get: () => layout().end + Math.max(96, parseFloat(root.style.getPropertyValue("--tail")) || 0) });
w.Element.prototype.getBoundingClientRect = function () {
  const { m } = layout(), owner = this.closest("#message > *");
  if (!owner || !m.has(owner)) return box(0, 0, 0, 0);
  const t = m.get(owner) - Y;
  let b;
  if (owner.matches(".lights")) b = this === owner ? box(t, 0, clientW, SLOT) : box(0, 0, 0, 0);
  else if (owner.matches("figure.map")) b = box(t, 16, clientW - 32, FIG);
  else if (this.matches(".sheet, .stage, .persp")) b = box(t, 0, clientW, SHEET);
  else if (this.matches(".page")) b = box(t + 8, 16, clientW - 32, PAGE);
  else if (this.matches(".page p")) b = box(t + 28, 36, clientW - 72, PAGE - 40);
  else b = box(0, 0, 0, 0);
  if (tilted(this)) b = box(b.top + b.height / 2, b.left, b.width, b.height / 2);
  return b;
};
w.Range.prototype.getBoundingClientRect = function () {
  const i = this.startOffset, s = tilted(this.startContainer.parentElement) ? .5 : 1, top = this.startContainer.parentElement.closest(".page").getBoundingClientRect().top;
  return box(top + 20 + Math.floor(i / 40) * 28 * s, (36 + (i % 40) * 8) * s, 8 * s, 28 * s);
};
Object.defineProperty(w.HTMLElement.prototype, "offsetHeight", { get() { return this.getBoundingClientRect().height; } });
const errors = [];
const origError = console.error, origWarn = console.warn;
console.error = (...a) => errors.push(a.join(" "));
console.warn = (...a) => errors.push(`warn: ${a.join(" ")}`);
let loadError = null;
try { await import(new URL("card.js", pub)); } catch (e) { loadError = e; }

const sw = d.querySelector(".lb-switch"), motion = d.querySelector(".motion-toggle");
const sheets = () => [...d.querySelectorAll("#message .sheet")];
const pageTags = () => [...d.querySelectorAll(".lb-page")];
const line2 = () => pageTags().map(t => t.querySelector(".lb-l2").textContent);
// data-fold may be a list (DECISIONS-v4 D2); card.js shows, and L titles, the last name.
const specs = () => [...d.querySelectorAll("#message .page > p")].map(p => ({ ...p.dataset, fold: p.dataset.fold.trim().split(/\s+/).at(-1), folds: p.dataset.fold.trim().split(/\s+/).join(" ") }));
const hidden = el => { for (let e = el; e && e !== d.body; e = e.parentElement) { const cs = w.getComputedStyle(e); if (cs.display === "none" || cs.visibility === "hidden") return e; } return null; };
const svgTags = (sheet, prefix) => [...sheet.querySelectorAll("text.lb-tag")].filter(t => t.textContent.startsWith(prefix));

await check("F1 off at load: one switch on body, no tags, no html.labels; frames add no tag; the card's one loop only", () => {
  ok(!loadError, `card.js threw: ${loadError?.stack}`);
  ok(sw && sw.parentElement === d.body && d.querySelectorAll(".lb-switch").length === 1, "switch not appended to body");
  ok(!motion.contains(sw) && sw.nextElementSibling !== motion, "switch placed with the Motion toggle");
  ok(!root.classList.contains("labels") && !d.querySelector(".lb-tag"), "on at load");
  ok(rafQ.size === 1, `${rafQ.size} rAF`);
  Y = 2000; frames(60);
  ok(!d.querySelector(".lb-tag") && rafQ.size === 1, "frames tagged while off");
});

await check("F2 on via click: aria, storage; one stage tag per page with pageTitle; head/feed/arm per page, folder where built; lights", () => {
  sw.click();
  ok(sw.getAttribute("aria-checked") === "true" && root.classList.contains("labels"), "aria/class");
  ok(w.localStorage.getItem(L.key) === "1", `storage ${w.localStorage.getItem(L.key)}`);
  ok(pageTags().length === 12, `${pageTags().length} stage tags`); // 12 pages (DECISIONS-v4 D1; kids split 2026-11-27)
  pageTags().forEach((t, i) => {
    ok(t.parentElement === sheets()[i].querySelector(".stage") && t === t.parentElement.firstElementChild, `page ${i + 1} tag not the stage's first child`);
    ok(t.querySelector(".lb-l1").textContent === pageTitle(i, specs()[i]), `page ${i + 1} title "${t.querySelector(".lb-l1").textContent}"`);
  });
  ok(pageTags()[1].querySelector(".lb-l1").textContent === "P2 · cylinder · feed bottom · fold star · glyph snowflake", "P2 title");
  let folders = 0;
  sheets().forEach((s, i) => {
    const sp = specs()[i], n = `P${i + 1} `, folder = !!s.querySelector(".of-folder");
    folders += folder;
    for (const [pre, sel, want] of [[`${n}head · ${sp.machine}`, ".head", 1], [`${n}feed rollers · ${sp.feed}`, ".feed > g:last-of-type", 1],
                                    [`${n}folder · ${sp.folds}`, ".of-folder", +folder], [`${n}arm · glyph ${sp.glyph}`, ".orn-arm", 1]]) {
      const t = svgTags(s, pre);
      ok(t.length === want && (!want || t[0].parentElement.matches(sel)), `page ${i + 1}: ${t.length} "${pre}" tags (parent ${t[0]?.parentElement.getAttribute("class")})`);
    }
  });
  const lights = d.querySelectorAll("#message > .lights");
  ok(lights.length === pageTags().length + 2 && lights.length === 14 && [...lights].every((l, i) => l.querySelector(":scope > .lb-tag")?.textContent === `lights ${i + 1}` && l.style.position === "relative"), "lights tags");
  ok(!d.querySelector("#message p .lb-tag"), "a tag inside a paragraph");
  return `${folders} folders at ${VW}, ${lights.length} lights`;
});

await check("F4 live: line 2 follows the page (idle, play, printed · lift .00, printed · upright); a settled page's tag is not rewritten", async () => {
  const i = 8, top = pageTopOf(i), at = (y, n) => { Y = y; frames(n); return line2()[i]; };
  ok(at(Y, 1) === "idle", `below the threshold: "${line2()[i]}"`);
  ok(/^play · .+ · p \.\d\d$/.test(at(top - .9 * VH, 60)), `playing: "${line2()[i]}"`);
  const play = line2()[i];
  ok(at(top - .9 * VH, Math.ceil((core.play.T + core.play.exit) * 60)) === "printed · lift .00", `after T + exit (PT1), low: "${line2()[i]}"`);
  ok(at(top + PAGE / 2 - .5 * VH, 150) === "printed · upright", `centred: "${line2()[i]}"`);
  const mo = new w.MutationObserver(() => {});
  mo.observe(pageTags()[i], { subtree: true, childList: true, characterData: true }); // page 10 may be playing now
  frames(10);
  const recs = mo.takeRecords();
  ok(recs.length === 0, `a settled frame rewrote a tag: ${recs.map(r => (r.target.parentElement ?? r.target).closest?.(".lb-page")?.textContent).slice(0, 3)}`);
  mo.disconnect();
  return play;
});

await check("F5 motion off with labels on: still · rest after on, Motion off, resize; no rAF; off -> on drops it at once", () => {
  const allStill = where => ok(line2().every(s => s === "still · rest"), `${where}: ${JSON.stringify(line2())}`);
  // D3 C1: Motion cycles 3D -> 2D -> Off -> 3D; toOff presses until Off (two presses from a moving state)
  const toOff = () => { for (let i = 0; i < 3 && !root.classList.contains("still"); i++) motion.click(); };
  sw.click(); toOff(); // labels off, then motion off
  ok(root.classList.contains("still"), "motion not off");
  sw.click(); allStill("labels on while still");
  motion.click(); toOff(); allStill("Motion on then off");
  Y = 2400; clientW = 391; w.dispatchEvent(new w.Event("resize"));
  w.dispatchEvent(new w.Event("scroll")); roCallbacks.forEach(cb => cb([])); frames(3);
  ok(rafQ.size === 0, `${rafQ.size} rAF queued`);
  allStill("after resize");
  clientW = VW; w.dispatchEvent(new w.Event("resize"));
  allStill("resize back");
  motion.click(); // off -> on
  ok(!root.classList.contains("still") && rafQ.size === 1, "motion not back on");
  ok(line2().every(s => s && s !== "still · rest"), `right after Motion on: ${JSON.stringify(line2())}`);
  frames(120);
  ok(line2().every(s => /^(idle|play · |printed · )/.test(s)), `after frames: ${JSON.stringify(line2())}`);
  return line2().join(" | ");
});

await check("F6 idempotent: measure() ×3 on settled pages keeps one tag per target and the same non-empty line 2", () => {
  frames(150);
  const before = line2(), count = d.querySelectorAll(".lb-tag").length;
  for (let k = 0; k < 3; k++) roCallbacks.forEach(cb => cb([]));
  ok(d.querySelectorAll(".lb-tag").length === count, `${count} -> ${d.querySelectorAll(".lb-tag").length} tags`);
  const doubled = [...d.querySelectorAll("*")].filter(el => el.querySelectorAll(":scope > .lb-tag").length > 1);
  ok(!doubled.length, `${doubled.length} elements with two tags`);
  ok(JSON.stringify(line2()) === JSON.stringify(before) && before.every(Boolean), `${JSON.stringify(before)} -> ${JSON.stringify(line2())}`);
  ok(roCallbacks.length === 1, `${roCallbacks.length} ResizeObservers`);
  return `${count} tags`;
});

await check("F10 static CSS hides switch and tags for print; html.printing hides them in the page", () => {
  const css = fs.readFileSync(new URL("labels.css", pub), "utf8");
  const media = /@media print\s*\{([^{}]*\{[^}]*\})\s*\}/.exec(css)?.[1] ?? "";
  ok(/\.lb-switch/.test(media) && /\.lb-tag/.test(media) && /display:\s*none/.test(media), "no @media print hide rule");
  ok(/html\.printing \.lb-switch,\s*html\.printing \.lb-tag\s*\{[^}]*display:\s*none/.test(css), "no html.printing hide rule");
  w.dispatchEvent(new w.Event("beforeprint"));
  const seen = [sw, ...d.querySelectorAll("span.lb-tag")].filter(el => !hidden(el));
  w.dispatchEvent(new w.Event("afterprint"));
  ok(!seen.length, `${seen.length} visible while printing (${seen[0]?.className})`);
  ok(rafQ.size === 1 && line2().every(Boolean), "not restored after print");
});

await check("F7 off again: zero tags, lights position restored, storage \"0\", no html.labels; frames add nothing", () => {
  sw.click();
  ok(!d.querySelector(".lb-tag") && !root.classList.contains("labels") && sw.getAttribute("aria-checked") === "false", "tags or class left");
  ok([...d.querySelectorAll(".lights")].every(l => l.style.position === ""), "lights position not restored");
  ok(w.localStorage.getItem(L.key) === "0", `storage ${w.localStorage.getItem(L.key)}`);
  Y = 1500; frames(60);
  ok(!d.querySelector(".lb-tag"), "tagged after off");
});

await check("F end: no exceptions, console errors or warnings", () => {
  ok(!errors.length, errors.join(" | "));
});
console.error = origError; console.warn = origWarn;

// ---------------- Part S: smoke-v4 with labels on ----------------
await check("11 smoke-v4 passes with labels on (temp copy: card.js passes ?labels=1)", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "labels-smoke-"));
  try {
    const top = fileURLToPath(new URL("../", here));
    fs.cpSync(path.join(top, "public"), path.join(tmp, "public"), { recursive: true });
    fs.mkdirSync(path.join(tmp, "checks"));
    fs.copyFileSync(path.join(top, "checks/smoke-v4.mjs"), path.join(tmp, "checks/smoke-v4.mjs"));
    fs.cpSync(path.join(top, "checks/fixtures"), path.join(tmp, "checks/fixtures"), { recursive: true });
    fs.copyFileSync(path.join(top, "BRIEF-v3.md"), path.join(tmp, "BRIEF-v3.md"));
    fs.cpSync(path.join(top, "copy"), path.join(tmp, "copy"), { recursive: true }); // smoke reads the v4 copy (D1, D6)
    const card = path.join(tmp, "public/card.js"), src = fs.readFileSync(card, "utf8");
    ok(src.includes("createLabels({ pages, params,"), "card.js hook not found");
    fs.writeFileSync(card, src.replace("createLabels({ pages, params,", 'createLabels({ pages, params: new URLSearchParams("labels=1"),'));
    // every mode must actually have labels on: add a step to the copy that says so
    const sm = path.join(tmp, "checks/smoke-v4.mjs"), smoke = fs.readFileSync(sm, "utf8");
    fs.writeFileSync(sm, smoke.replace('check("end:', 'check("L labels on", () => ok(root.classList.contains("labels") && d.querySelectorAll(".lb-page").length === 12, "labels off"));\ncheck("end:'));
    const r = spawnSync(process.execPath, [sm], { encoding: "utf8", env: process.env });
    const out = r.stdout + r.stderr;
    ok(r.status === 0, out.split("\n").filter(l => /FAIL/.test(l)).join(" | ") || out.slice(-400));
    const labelled = (out.match(/^PASS L labels on/gm) ?? []).length;
    ok(labelled >= 12, `labels-on step passed in ${labelled} modes`);
    return `${(out.match(/^PASS/gm) ?? []).length} smoke steps passed, labels on in ${labelled} modes`;
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});

console.log(failed ? `\n${failed} L check(s) FAILED` : "\nall L checks passed");
process.exit(failed ? 1 : 0);
