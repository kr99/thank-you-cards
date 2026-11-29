// Test labels (component L): a switch that names every moving part and shows each page's live phase, so the owner
// can say "P2 cylinder, print .40: wipe lags". Off by default and then costs one button and its click handler.
// card.js calls refresh() at the end of measure() and page(pg, r, st) from draw()'s dirty branch; anything that builds
// labelled DOM outside measure() calls tag(root) after inserting it. Numbers live in cfg.js (labels). Design: design/L.md.
// Corrections (2026-11-26, B4r §8): instead of the pinned states (waiting, phases, rest, stack, flow · rest) -> the page's
//   playback state: idle, play · <phases> · p, printed · lift, printed · upright; instead of a tray tag -> none (no tray).
// PT3 (design/PT.md §3): instead of the Labels switch -> Testing & tuning: on shows the labels as before plus tune.js's
//   panel (made on the first on, so off still costs the button and its click only). card.js hands rebuild and respec on.
import { labels as L, cycle, core } from "./cfg.js";
import { fx } from "./svg.js";
import { createTune } from "./tune.js";

const SVG_NS = "http://www.w3.org/2000/svg";
const STILL = "still · rest";
// Leaf SVG shapes can't hold a <text>; their tag goes into the parent at the shape's box.
const CONTAINERS = new Set(["g", "svg", "a", "symbol"]);

export const KEYS = Object.keys(cycle.phases).filter(k => k !== "fold"); // fold reported separately

const num = n => n.toFixed(L.digits).replace(/^0(?=\.)/, "");

export function pageTitle(i, spec) {
  return `P${i + 1} · ${spec.machine} · feed ${spec.feed} · fold ${spec.fold} · glyph ${spec.glyph}`;
}

// r: the cycle's at(p); st: the page's playback state (motion.js): idle, play (the clock) or printed (the lift).
export function phaseLine(r, { st = null, still = false } = {}) {
  if (still) return STILL;
  if (!st || st.state === "idle") return "idle";
  if (st.state === "printed") return st.shown >= 1 ? "printed · upright" : `printed · lift ${num(st.shown)}`;
  let open = KEYS.filter(k => r.ph[k] > 0 && r.ph[k] < 1);
  if (!open.length) { // p on a boundary: the window holding p, ties to the later one
    let best = null;
    for (const k of KEYS) { const [a, b] = cycle.phases[k]; if (a <= r.p && r.p <= b && (!best || a >= cycle.phases[best][0])) best = k; }
    open = best ? [best] : [];
  }
  let s = open.map(k => `${k} ${num(r.ph[k])}`).join(" + ");
  if (r.ph.fold > 0 && r.ph.fold < 1) s += ` · fold ${num(r.ph.fold)}`;
  return `play · ${s} · p ${num(r.p)}`;
}

// Seed rows for v3 parts (per sheet): selector, text, anchor (a child selector inside the target, or none), below.
// below: the feed rollers sit under (or beside) the bed, so a tag above them would hide behind the page (rig.back is
// under .persp); in the stage's lower half their tag goes under them instead, but never into the bottom
// control band (L.band), where the Labels switch and Motion toggle sit (impl review r1 #1).
// Skipped where the element already carries data-label; delete a row once its owner adds one.
const SEEDS = [
  [".rig.back .feed", s => `feed rollers · ${s.feed}`, ":scope > g:last-of-type", true],
  [".rig.front .head", s => `head · ${s.machine}`],
  [".rig.front .orn-arm", s => `arm · glyph ${s.glyph}`]
];

// The switch's mount point, kept in one place: B4 moves it into the shared controls bar.
// Appended to body on its own, fixed bottom-left (critique/design-v4-r1 must 1), not inside Motion's container.
function mountSwitch(doc, btn) { doc.body.append(btn); }

const SWITCH = `<svg class="lb-icon" viewBox="0 0 20 20" aria-hidden="true">` +
  `<path class="lb-icon-string" d="M6.5 8.5C4 6 2.5 4 1.5 1.5"/>` +
  `<path class="lb-icon-tag" d="M4 9.5 9.5 4H18v12H9.5z"/><circle class="lb-icon-eyelet" cx="8.2" cy="10" r="1.7"/></svg>` +
  `<span class="lb-text">Testing &amp; tuning</span><span class="lamp" aria-hidden="true"></span>`;

export function createLabels({ pages, redraw = () => {}, doc = document, params, storage, rebuild, respec } = {}) {
  const win = doc.defaultView, root = doc.documentElement;
  params ??= new URLSearchParams(win?.location?.search ?? "");
  const store = () => storage ?? win.localStorage; // the accessor itself may throw (blocked site data)
  const read = () => { try { return store()?.getItem(L.key) ?? null; } catch { return null; } };
  const write = v => { try { store()?.setItem(L.key, v); } catch { /* no storage: nothing kept */ } };

  const show = L.show || params.has("labels"), q = params.get("labels");
  let on = q === "1" ? true : q === "0" ? false : show && read() === "1";
  // PT3: the panel's values apply now (before card.js's first measure()), and only where the switch shows
  const tune = show ? createTune({ doc, pages, store, redraw, rebuild, respec }) : null;

  const last = new Map();      // pg -> last [r, st] from page()
  const lines = new Map();     // pg -> { node, text } of the stage tag's line 2
  const tagged = new Map();    // element -> its tag
  const positioned = new Map(); // element -> its inline position before L made it relative

  let btn = null;
  if (show) {
    btn = doc.createElement("button");
    btn.className = "lb-switch";
    btn.type = "button";
    btn.setAttribute("role", "switch");
    btn.setAttribute("aria-label", "Testing and tuning");
    btn.setAttribute("aria-checked", String(on));
    btn.innerHTML = SWITCH;
    btn.addEventListener("click", () => set(!on));
    mountSwitch(doc, btn);
  }

  const isStill = () => root.classList.contains("still") || root.classList.contains("printing");
  const sheetIndex = el => { const s = el.closest(".sheet"); return s ? pages.findIndex(pg => pg.sheet === s) : -1; };

  function writeLine(pg, text) {
    const l = lines.get(pg);
    if (!l || l.text === text) return;
    l.text = text;
    l.node.textContent = text;
  }

  // Tagging runs in two passes so a refresh forces one layout, not one per tag: plan() only reads
  // (getBBox, getCTM, computed position), place() only writes.
  function plan([el, text, anchor, below = false], font) {
    if (el.namespaceURI !== SVG_NS) {
      const pos = win.getComputedStyle(el).position;
      return { el, text, html: true, static: !pos || pos === "static" };
    }
    const leaf = !CONTAINERS.has(el.localName), host = leaf ? el.parentNode : (anchor && el.querySelector(anchor)) || el;
    const measured = leaf ? el : host;
    let b = null, m = null;
    try { b = measured.getBBox?.() ?? null; } catch { /* not rendered: (0,0) */ }
    try { m = host.getCTM?.() ?? null; } catch { /* scale 1 */ }
    const k = m ? Math.hypot(m.a, m.b) || 1 : 1, size = font / k;
    let x = b?.x ?? 0, y = (b?.y ?? 0) + size, end = false;
    if (b && b.width + b.height > 0) { // keep it on the stage and off the bottom controls (axis-aligned hosts only)
      const vb = (host.ownerSVGElement ?? host).getAttribute("viewBox")?.split(/[\s,]+/).map(Number) ?? [];
      const [W, H] = [vb[2] || root.clientWidth, vb[3] || root.clientHeight], t = m ?? { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };
      const cx = b.x + b.width / 2, cy = b.y + b.height / 2, sx = t.a * cx + t.c * cy + t.e, sy = t.b * cx + t.d * cy + t.f;
      const square = !t.b && !t.c && t.a && t.d;
      if (sx > W / 2) { end = true; x = b.x + b.width; } // right-hand parts end at their right edge
      if (below && sy > H / 2) y = b.y + b.height + size + 2; // under the anchor
      if (square) {
        x = end ? Math.min(x, (W - 3 - t.e) / t.a) : Math.max(x, (3 - t.e) / t.a);
        y = Math.min(y, (H - L.band - t.f) / t.d); // baseline above the Labels/Motion band at the stage foot
      }
    }
    return { el, text, host, x, y, end, size };
  }

  function place(j) {
    let tag;
    if (j.html) {
      if (j.static && !positioned.has(j.el)) { positioned.set(j.el, j.el.style.position); j.el.style.position = "relative"; }
      tag = doc.createElement("span");
      tag.className = "lb-tag";
      tag.setAttribute("aria-hidden", "true");
      tag.textContent = j.text;
      j.el.append(tag);
    } else {
      tag = doc.createElementNS(SVG_NS, "text");
      tag.setAttribute("x", fx(j.x));
      tag.setAttribute("y", fx(j.y));
      if (j.end) tag.setAttribute("text-anchor", "end");
      tag.style.fontSize = `${fx(j.size)}px`;
      tag.textContent = j.text;
      tag.setAttribute("class", "lb-tag");
      tag.setAttribute("aria-hidden", "true");
      j.host.append(tag);
    }
    tagged.set(j.el, tag);
  }

  // [el, text, anchor, below] rows -> tags, skipping elements already tagged.
  function addTags(rows, font = fontPx()) {
    const seen = new Set(), jobs = [];
    for (const r of rows) if (!seen.has(r[0]) && !tagged.get(r[0])?.isConnected) { seen.add(r[0]); jobs.push(plan(r, font)); }
    jobs.forEach(place);
  }

  const fontPx = () => (root.clientWidth <= cycle.narrow ? L.fontNarrow : L.font);

  function labelled(rootEl) {
    const els = [...(rootEl.querySelectorAll?.("[data-label]") ?? [])];
    if (rootEl.hasAttribute?.("data-label")) els.unshift(rootEl);
    return els.map(el => { const i = sheetIndex(el); return [el, `${i >= 0 ? `P${i + 1} ` : ""}${el.getAttribute("data-label")}`]; });
  }

  // The seed rows of one page (its v3 parts, unless they carry their own data-label).
  const seedRows = (pg, i) => SEEDS.map(([sel, text, anchor, below]) => [pg.sheet.querySelector(sel), `P${i + 1} ${text(pg.spec)}`, anchor, below])
    .filter(([el]) => el && !el.hasAttribute("data-label"));

  // A page's parts rebuilt outside measure() (B4r replay) get their seed tags back too.
  function tag(rootEl) {
    if (!on || !rootEl) return;
    const rows = [];
    pages.forEach((pg, i) => { if (pg.sheet.contains(rootEl) || rootEl.contains?.(pg.sheet)) rows.push(...seedRows(pg, i)); });
    addTags([...rows, ...labelled(rootEl)]);
  }

  function removeTags() {
    for (const t of doc.querySelectorAll(".lb-tag")) t.remove();
    tagged.clear();
    lines.clear();
  }

  function refresh() {
    if (!on) return;
    removeTags();
    // reads first: every target and its geometry
    const font = fontPx(), rows = [];
    pages.forEach((pg, i) => rows.push(...seedRows(pg, i)));
    doc.querySelectorAll("#message > .lights").forEach((el, i) => { if (!el.hasAttribute("data-label")) rows.push([el, `lights ${i + 1}`]); });
    rows.push(...labelled(doc.body));
    const seen = new Set(), jobs = rows.filter(r => !seen.has(r[0]) && seen.add(r[0])).map(r => plan(r, font));
    // then writes
    root.style.setProperty("--lb-font", `${font}px`);
    root.style.setProperty("--lb-top", `${core.topBand}px`);
    pages.forEach((pg, i) => {
      const t = doc.createElement("span"), l1 = doc.createElement("span"), l2 = doc.createElement("span");
      t.className = "lb-tag lb-page";
      t.setAttribute("aria-hidden", "true");
      l1.className = "lb-l1"; l1.textContent = pageTitle(i, pg.spec);
      l2.className = "lb-l2";
      t.append(l1, l2);
      pg.stage.prepend(t);
      lines.set(pg, { node: l2, text: "" });
    });
    jobs.forEach(place);
    // Line 2 is never left blank by a rebuild: still/printing reads "still · rest"; otherwise the last [r, st].
    // Entering still drops the stored r, so leaving it never shows a pre-still phase (critique r2 nit 1).
    const still = isStill();
    if (still) last.clear();
    for (const pg of pages) {
      const l = last.get(pg);
      writeLine(pg, still ? STILL : l ? phaseLine(l[0], { st: l[1] }) : "");
    }
  }

  function strip() {
    removeTags();
    last.clear();
    for (const [el, pos] of positioned) el.style.position = pos;
    positioned.clear();
    root.style.removeProperty("--lb-font");
    root.style.removeProperty("--lb-top");
  }

  function set(v) {
    on = !!v;
    root.classList.toggle("labels", on);
    btn?.setAttribute("aria-checked", String(on));
    write(on ? "1" : "0");
    if (on) refresh(); else strip();
    tune?.show(on);
    redraw();
  }

  function page(pg, r, st) {
    if (!on) return;
    last.set(pg, [r, st]);
    writeLine(pg, phaseLine(r, { st }));
  }

  if (on) { root.classList.add("labels"); refresh(); tune?.show(true); }
  return { get on() { return on; }, set, refresh, page, tag, tune };
}
