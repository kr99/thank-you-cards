// Testing & tuning panel (PT3, design/PT.md §3): L's switch now reads "Testing & tuning"; while it is on, labels.js shows
// this panel too. One <details> per machine (cfg.js tune.groups); each control shows its cfg key, a range and a number
// input (a select for a page pick, a checkbox or colour where the value is one) and a reset. A change writes the cfg
// object's property and applies it by its kind (cfg tune.kind): live (redraw), rebuild (card measure() with every key
// cleared), gl (rebuild plus the 3D view remounted) or reload (the value is stored, then the page reloads: read once).
// "Copy values" gives the changed keys only, as cfg.js lines grouped by block (assignments to paste at the end of
// cfg.js), plus the changed page picks as index.html comment lines. Values persist per viewer in localStorage (tune.key,
// try/catch), applied when the panel's host is made (before card.js's first measure()), and only where the switch shows.
// Corrections (PT3): instead of picks reproduced by the cfg paste -> comment lines for index.html (the picks live there,
//   not in cfg.js); instead of a reload for every key read once -> only the ones listed (map.T, map.at, map.walls: map.js
//   reads them at createMap; map.bob.amp at its import, so stored values also apply when this module is evaluated, before
//   map.js; map.z: the map paints only as its clock moves); instead of plant.crown/.deck rebuilt -> gl (three-gears.js
//   builds the 3D crown and deck at mount).
//   All of it is deferred: tunable.
import * as CFG from "./cfg.js";
import { GLYPHS } from "./ornament.js";
import { SHAPES } from "./origami.js";

const TU = CFG.tune;
const words = s => (s ?? "").trim().split(/\s+/).filter(Boolean);
const under = (list, key) => words(list).some(p => key === p || key.startsWith(`${p}.`) || key.startsWith(`${p}[`));
const isNum = v => typeof v === "number" && Number.isFinite(v);
const isColour = v => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);
const round = v => +(+v).toPrecision(6);

// "heads.crank.R" -> { obj, prop } (the object that holds it); "three.sun.dir[1]" -> the array and 1
function ref(key) {
  const parts = key.replace(/\[(\d+)\]/g, ".$1").split(".");
  let obj = CFG;
  for (const p of parts.slice(0, -1)) { obj = obj?.[p]; if (obj == null) return null; }
  const prop = parts.at(-1);
  return obj && prop in obj ? { obj, prop } : null;
}

// One control per number, boolean or colour under a key (arrays by element, objects by property). def: the value cfg.js
// had when this module first read it (at import, before any stored value), so a control's default never is a tuned value.
const DEFS = new Map(), first = (key, v) => { if (!DEFS.has(key)) DEFS.set(key, v); return DEFS.get(key); };
const PEAK = new WeakMap(); // keyframes -> the indices at their default peak (found once, so a moved peak keeps its keys)
const peakAt = keys => { if (!PEAK.has(keys)) { const top = Math.max(...keys.map(k => k[1])); PEAK.set(keys, keys.map((k, i) => k[1] === top ? i : -1).filter(i => i >= 0)); } return PEAK.get(keys); };
function expand(key, group, out) {
  if (key.endsWith("@peak")) {
    const base = key.slice(0, -5), r = ref(base), keys = r?.obj[r.prop];
    if (!Array.isArray(keys)) return;
    const at = peakAt(keys);
    out.push({ key, base, group, peak: true, def: first(key, keys[at[0]][1]), get: () => r.obj[r.prop][at[0]][1], set: v => { for (const i of at) r.obj[r.prop][i][1] = v; } });
    return;
  }
  const r = ref(key);
  if (!r) { console.warn(`tune: no cfg key ${key}`); return; }
  const v = r.obj[r.prop];
  if (Array.isArray(v)) { v.forEach((e, i) => (isNum(e) || typeof e === "boolean") && expand(`${key}[${i}]`, group, out)); return; }
  if (v && typeof v === "object") { for (const k of Object.keys(v)) expand(`${key}.${k}`, group, out); return; }
  if (!isNum(v) && typeof v !== "boolean" && !isColour(v)) return;
  out.push({ key, group, def: first(key, v), type: isNum(v) ? "num" : typeof v === "boolean" ? "bool" : "colour",
             get: () => r.obj[r.prop], set: x => { r.obj[r.prop] = x; } });
}

function bounds(c) {
  const o = Object.entries(TU.over ?? {}).find(([p]) => c.key === p || c.key.startsWith(`${p}[`) || c.key.startsWith(`${p}.`));
  let [min, max] = o ? o[1] : c.def === 0 ? [0, 1] : [c.def * TU.range[0], c.def * TU.range[1]].sort((a, b) => a - b);
  const share = under(TU.share, c.base ?? c.key), int = under(TU.int, c.key);
  if (share) { min = Math.max(0, min); max = Math.min(1, max); }
  if (int) { min = Math.round(min); max = Math.max(min + 1, Math.round(max)); }
  return { min: round(min), max: round(max), step: int ? 1 : round((max - min) / 200) || .001, int };
}
const kindOf = key => under(TU.kind?.reload, key) ? "reload" : under(TU.kind?.gl, key) ? "gl" : under(TU.kind?.live, key) ? "live" : "rebuild";
const viewsOf = key => under(TU.views?.["3d"], key) ? ["3d"] : under(TU.views?.["2d"], key) ? ["2d"] : ["2d", "3d"];

// The control list: every cfg control (in group order), then the page picks.
export function controlList() {
  const out = [];
  for (const [group, keys] of TU.groups) for (const k of words(keys)) expand(k, group, out);
  for (const c of out) Object.assign(c, c.type === "num" || c.peak ? bounds(c) : {}, { kind: kindOf(c.base ?? c.key), views: viewsOf(c.key) });
  return out;
}
const PICK = { machine: () => Object.keys(CFG.heads.machines), feed: () => Object.keys(CFG.cycle.feeds), glyph: () => Object.keys(GLYPHS),
               fold: null }; // fold: a list of shape names (text)
export const shapes = () => Object.keys(SHAPES);

// The copy text: changed keys as cfg.js assignments grouped by block; picks as index.html comments.
export function copyText(changed, picks = []) {
  const lines = ["// Testing & tuning: changed values. Paste at the end of public/cfg.js (after every block)."];
  let block = "";
  const order = Object.keys(CFG), at = c => order.indexOf(c.key.split(/[.[]/)[0]);
  for (const c of [...changed].sort((a, b) => at(a) - at(b))) { // stable: the panel's order inside a block
    const b = c.key.split(/[.[]/)[0];
    if (b !== block) { block = b; lines.push(`// --- ${b} ---`); }
    if (c.peak) { const r = ref(c.base); lines.push(`${c.base} = ${JSON.stringify(r.obj[r.prop])};`); }
    else lines.push(`${c.key} = ${JSON.stringify(c.type === "num" ? round(c.get()) : c.get())};`);
  }
  if (picks.length) {
    lines.push("// --- index.html (page picks: set these attributes on the page's <p>) ---");
    for (const p of picks) lines.push(`// page ${p.i + 1} ("${p.text}"): ${Object.entries(p.attrs).map(([a, v]) => `data-${a}="${v}"`).join(" ")}`);
  }
  return lines.join("\n") + "\n";
}

// pages: card.js's pages (text: the <p>); redraw / rebuild({ gl }) / respec(pg): card.js hooks; store(): the storage.
export function createTune({ doc = document, pages = [], store = () => null, redraw = () => {}, rebuild = () => {}, respec = () => {} } = {}) {
  const win = doc.defaultView;
  const list = controlList(), byKey = new Map(list.map(c => [c.key, c]));
  const pickPages = (TU.picks ?? []).map(i => pages[i]).filter(pg => pg?.text);
  const pickDef = new Map(pickPages.map(pg => [pg, { ...attrsOf(pg) }]));
  const read = () => { try { return JSON.parse(store()?.getItem(TU.key) ?? "null") ?? {}; } catch { return {}; } };
  const write = () => {
    const o = {};
    for (const c of list) if (changed(c)) o[c.key] = c.get();
    for (const pg of pickPages) for (const [a, v] of Object.entries(attrsOf(pg))) if (v !== pickDef.get(pg)[a]) o[`pick.${pg.i}.${a}`] = v;
    try { const s = store(); if (Object.keys(o).length) s?.setItem(TU.key, JSON.stringify(o)); else s?.removeItem?.(TU.key); } catch { /* none kept */ }
  };
  function attrsOf(pg) { const d = pg.text.dataset; return { machine: d.machine ?? "", feed: d.feed ?? "", fold: d.fold ?? "", glyph: d.glyph ?? "" }; }
  const changed = c => c.type === "num" || c.peak ? round(c.get()) !== round(c.def) : c.get() !== c.def;

  // stored values: applied now (before the first measure); unknown keys are dropped
  for (const [k, v] of Object.entries(read())) {
    const m = /^pick\.(\d+)\.(machine|feed|fold|glyph)$/.exec(k);
    if (m) { const pg = pickPages.find(p => p.i === +m[1]); if (pg && typeof v === "string") { pg.text.dataset[m[2]] = v; respec(pg); } continue; }
    applyOne(byKey.get(k), v);
  }

  let panel = null, out = null, pending = false, want = null;
  const RANK = { live: 0, rebuild: 1, gl: 2 };
  // apply on the next frame, once per frame however many inputs arrived (a dragged range)
  function schedule(kind) {
    if (kind === "reload") { write(); win.location.reload(); return; }
    want = want == null || RANK[kind] > RANK[want] ? kind : want;
    if (pending) return;
    pending = true;
    const run = () => { pending = false; const k = want; want = null; if (k === "live") redraw(); else rebuild({ gl: k === "gl" }); };
    if (win.requestAnimationFrame) win.requestAnimationFrame(run); else run();
  }
  function setValue(c, v, { apply = true } = {}) {
    if (c.type === "num" || c.peak) { v = Math.min(c.max, Math.max(c.min, +v)); if (c.int) v = Math.round(v); if (!Number.isFinite(v)) return; }
    c.set(v);
    sync(c);
    write();
    if (apply) schedule(c.kind);
  }
  function setPick(pg, attr, v) {
    pg.text.dataset[attr] = v;
    respec(pg);
    write();
    syncPick(pg);
    schedule("rebuild");
  }

  const esc = s => String(s).replace(/[&<>"]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]);
  function row(c) {
    const name = c.key.replace(/^.*?\.(?=[^.]*$)/, ""), id = `tn-${c.key.replace(/[^\w]+/g, "-")}`;
    const input = c.type === "bool" ? `<input id="${id}" type="checkbox" class="tn-check">`
      : c.type === "colour" ? `<input id="${id}" type="color" class="tn-colour">`
      : `<input type="range" class="tn-range" min="${c.min}" max="${c.max}" step="${c.step}" aria-label="${esc(c.key)}">` +
        `<input id="${id}" type="number" class="tn-num" min="${c.min}" max="${c.max}" step="${c.int ? 1 : "any"}" inputmode="decimal">`;
    return `<div class="tn-row" data-key="${esc(c.key)}" data-kind="${c.kind}"><label class="tn-name" for="${id}">${esc(name)}</label>` +
      `<code class="tn-key">${esc(c.key)}</code><span class="tn-in">${input}</span>` +
      `<button type="button" class="tn-reset" aria-label="Reset ${esc(c.key)}">Reset</button>` +
      (c.kind === "reload" ? `<span class="tn-note">applies after a reload</span>` : "") +
      (c.views.join() === "2d" ? `<span class="tn-note">2D only (the 3D view doesn't change)</span>` : "") + `</div>`; // PT3 fix: cfg tune.views
  }
  function pickRows(pg) {
    const text = pg.text.textContent.trim().split(/\s+/).slice(0, 3).join(" ");
    return `<details class="tn-group" data-group="pick-${pg.i}"><summary>Page ${pg.i + 1} picks (${esc(text)}…)</summary>` +
      ["machine", "feed", "glyph"].map(a => `<div class="tn-row" data-pick="${pg.i}" data-attr="${a}"><label class="tn-name">${a}</label>` +
        `<code class="tn-key">index.html p ${pg.i + 1} data-${a}</code><span class="tn-in"><select class="tn-sel">` +
        PICK[a]().map(o => `<option>${esc(o)}</option>`).join("") + `</select></span>` +
        `<button type="button" class="tn-reset" aria-label="Reset data-${a}">Reset</button></div>`).join("") +
      `<div class="tn-row" data-pick="${pg.i}" data-attr="fold"><label class="tn-name">fold</label><code class="tn-key">index.html p ${pg.i + 1} data-fold</code>` +
      `<span class="tn-in"><input type="text" class="tn-text" spellcheck="false" aria-label="data-fold (shapes: ${esc(shapes().join(", "))})"></span>` +
      `<button type="button" class="tn-reset" aria-label="Reset data-fold">Reset</button></div></details>`;
  }
  const rowOf = c => panel?.querySelector(`.tn-row[data-key="${c.key}"]`); // keys hold no quotes
  function sync(c) {
    const r = rowOf(c);
    if (!r) return;
    const v = c.get();
    if (c.type === "bool") r.querySelector("input").checked = v;
    else if (c.type === "colour") r.querySelector("input").value = v;
    else { r.querySelector(".tn-range").value = v; const n = r.querySelector(".tn-num"); if (doc.activeElement !== n) n.value = round(v); }
    r.classList.toggle("tn-changed", changed(c));
  }
  function syncPick(pg) {
    const a = attrsOf(pg);
    for (const r of panel?.querySelectorAll(`.tn-row[data-pick="${pg.i}"]`) ?? []) {
      const at = r.dataset.attr, el = r.querySelector("select, input");
      if (doc.activeElement !== el) el.value = a[at];
      r.classList.toggle("tn-changed", a[at] !== pickDef.get(pg)[at]);
    }
  }
  function build() {
    panel = doc.createElement("section");
    panel.className = "tn-panel";
    panel.setAttribute("aria-label", "Testing and tuning");
    const groups = [...new Set(list.map(c => c.group))];
    panel.innerHTML = `<div class="tn-head"><span class="tn-title">Testing &amp; tuning</span>` +
      `<button type="button" class="tn-copy">Copy values</button><button type="button" class="tn-all">Reset all</button></div>` +
      `<p class="tn-status" role="status"></p><textarea class="tn-out" readonly hidden aria-label="Changed values (cfg.js lines)"></textarea>` +
      groups.map(g => `<details class="tn-group" data-group="${esc(g)}"><summary>${esc(g)}</summary>${list.filter(c => c.group === g).map(row).join("")}</details>`).join("") +
      pickPages.map(pickRows).join("");
    out = panel.querySelector(".tn-out");
    panel.addEventListener("input", onInput);
    panel.addEventListener("change", onInput);
    panel.addEventListener("click", onClick);
    for (const c of list) sync(c);
    for (const pg of pickPages) syncPick(pg);
    doc.body.append(panel);
  }
  function onInput(e) {
    const r = e.target.closest(".tn-row");
    if (!r) return;
    if (r.dataset.pick != null) {
      const pg = pickPages.find(p => p.i === +r.dataset.pick), v = e.target.value.trim();
      if (r.dataset.attr === "fold" && e.type === "input") return; // a typed list applies on change
      if (pg && v && v !== attrsOf(pg)[r.dataset.attr]) setPick(pg, r.dataset.attr, v);
      return;
    }
    const c = byKey.get(r.dataset.key);
    if (!c) return;
    if (c.kind === "reload" && e.type === "input" && e.target.type === "range") return; // reload once, on release
    if (c.type === "bool") setValue(c, e.target.checked);
    else if (c.type === "colour") setValue(c, e.target.value);
    else if (e.target.value !== "") setValue(c, e.target.value);
  }
  function onClick(e) {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.classList.contains("tn-copy")) return copy();
    if (b.classList.contains("tn-all")) return resetAll();
    if (!b.classList.contains("tn-reset")) return;
    const r = b.closest(".tn-row");
    if (r.dataset.pick != null) { const pg = pickPages.find(p => p.i === +r.dataset.pick); setPick(pg, r.dataset.attr, pickDef.get(pg)[r.dataset.attr]); }
    else { const c = byKey.get(r.dataset.key); setValue(c, c.def); }
  }
  function resetAll() {
    const kinds = new Set();
    for (const c of list) if (changed(c)) { c.set(c.def); sync(c); kinds.add(c.kind); }
    for (const pg of pickPages) {
      const d = pickDef.get(pg), a = attrsOf(pg);
      if (Object.keys(d).some(k => a[k] !== d[k])) { Object.assign(pg.text.dataset, d); respec(pg); syncPick(pg); kinds.add("rebuild"); }
    }
    write();
    status("All values back to cfg.js.");
    if (kinds.has("reload")) win.location.reload();
    else if (kinds.size) schedule(kinds.has("gl") ? "gl" : kinds.has("rebuild") ? "rebuild" : "live");
  }
  const text = () => copyText(list.filter(changed), pickPages.filter(pg => Object.entries(attrsOf(pg)).some(([a, v]) => v !== pickDef.get(pg)[a]))
    .map(pg => ({ i: pg.i, text: pg.text.textContent.trim().split(/\s+/).slice(0, 3).join(" "), attrs: attrsOf(pg) })));
  function status(s) { const el = panel?.querySelector(".tn-status"); if (el) el.textContent = s; }
  async function copy() {
    const t = text(), n = list.filter(changed).length;
    out.value = t;
    try { await win.navigator.clipboard.writeText(t); out.hidden = true; status(`Copied ${n} changed value${n === 1 ? "" : "s"}.`); }
    catch { out.hidden = false; out.focus(); out.select(); status("Copy blocked here: the lines are selected below."); }
  }

  return {
    list, text,
    show(on) { if (on && !panel) build(); if (panel) panel.hidden = !on; },
    set: (key, v) => { const c = byKey.get(key); if (c) setValue(c, v); },
    get panel() { return panel; }
  };
}

const applyOne = (c, v) => { if (c && (c.type === "num" || c.peak ? isNum(v) : c.type === "bool" ? typeof v === "boolean" : isColour(v))) c.set(v); };
// Stored values also apply as this module is first evaluated (labels.js imports it before card.js imports map.js), so a
// value that a later module reads at its own import (map.bob.amp: map.js's plates) loads tuned too. Only where the switch
// shows (labels.show or ?labels), as createTune; no document (node checks): nothing. Defaults are read first (DEFS).
(function early() {
  const list = controlList(); // fills DEFS with cfg.js's own values
  let stored = null;
  try {
    const w = typeof document !== "undefined" ? document.defaultView : null; // the page's window, as labels.js (doc.defaultView)
    if (!w || !(CFG.labels.show || new URLSearchParams(w.location.search).has("labels"))) return;
    stored = JSON.parse(w.localStorage.getItem(TU.key) ?? "null");
  } catch { return; }
  const byKey = new Map(list.map(c => [c.key, c]));
  for (const [k, v] of Object.entries(stored ?? {})) applyOne(byKey.get(k), v);
})();
