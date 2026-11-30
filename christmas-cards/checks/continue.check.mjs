// Checks for K, the Next page lever (design/K.md r4.1 §7).
// Run: cd /home/user && JSDOM_DIR=/home/user node /mnt/project-files/xmas-card/checks/continue.check.mjs
// Part U is plain Node. Part D runs the whole card in jsdom with smoke-v4's mocked layout, manual rAF queue and stubs,
// on a temp copy of public/ with checks/fixtures/cont/ overlaid (a spy on K's host); each mode is its own process.
// D13 re-runs smoke-v4 and labels.check with the real K.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = new URL(".", import.meta.url), realPub = new URL("../public/", here);
const MODES = { on: "motion on @390×844", off: "start with reduced motion", "off-short": "reduced motion, the last two pages short (both clamp to maxY)", labels: "?labels=1" };
const mode = process.argv[2];
let failed = 0;
function check(name, fn) {
  try { const note = fn(); console.log(`PASS ${name}${note ? ` (${note})` : ""}`); }
  catch (e) { failed++; console.log(`FAIL ${name}: ${e.message}`); }
}
const ok = (cond, msg) => { if (!cond) throw new Error(msg); };
const read = (f, base = realPub) => fs.readFileSync(new URL(f, base), "utf8");

if (!mode) {
  // ---------------- Part U: pure helpers ----------------
  const { profileOf, firstSentence, statusOf } = await import(new URL("continue.js", realPub));
  const { nextStop } = await import(new URL("trigger-core.js", realPub));
  const { cont: C, trigger: TR } = await import(new URL("cfg.js", realPub));
  // Boxes 400 px tall on a 1000 px viewport (no insets): target y = top + 200 - 500, clamped to [0, maxY]; here 100, 500, 900 (the map's box).
  const view = (y, maxY = 5000) => ({ y, vh: 1000, top: 0, bottom: 0, maxY });
  const boxes = [{ top: 400, h: 400 }, { top: 800, h: 400 }, { top: 1200, h: 400 }];
  check("U1 nextStop (TL5: the plain next Stop below, trigger-core): a target within tol of y is not next, one beyond tol is; -1 past the last", () => {
    const t = TR.tol ?? 2;
    ok(nextStop(boxes, view(100 - t - .01), TR) === 0 && nextStop(boxes, view(100 - t), TR) === 1 && nextStop(boxes, view(100), TR) === 1, "tol edge");
    ok(nextStop(boxes, view(900), TR) === -1, "past the last");
  });
  check("U1b nextStop at the card's end: Stops clamped to the same maxY give one press (owner-level flag: the second is reached by position, not Continue)", () => {
    const end = [{ top: 3000, h: 400 }, { top: 3400, h: 400 }, { top: 3600, h: 400 }]; // targets 2700, then 3000 (clamped to maxY) twice
    ok(nextStop(end, view(0, 3000), TR) === 0 && nextStop(end, view(2700, 3000), TR) === 1 && nextStop(end, view(3000, 3000), TR) === -1, "same-maxY stops");
  });
  const mono = (P, y0, y1, n = 5000) => {
    const s = Math.sign(y1 - y0);
    let prev = P.at(0);
    for (let k = 1; k <= n; k++) { const y = P.at(P.dur * k / n); if ((y - prev) * s < -1e-9) return false; prev = y; }
    return true;
  };
  check("U3 profile shape: at(0) = y0, at(dur) === y1 exactly (and after), monotone, no step above the top speed", () => {
    for (const [y0, y1] of [[0, 700], [1200, 300], [5, 2000]]) {
      const P = profileOf(y0, y1);
      ok(P.at(0) === y0 && P.at(P.dur) === y1 && P.at(P.dur + 1) === y1, `${y0}→${y1} ends`);
      ok(mono(P, y0, y1), `${y0}→${y1} not monotone`);
      let worst = 0;
      for (let t = 0; t + .001 <= P.dur; t += .001) worst = Math.max(worst, Math.abs(P.at(t + .001) - P.at(t)));
      ok(worst <= C.fast * .001 * 1.01, `${y0}→${y1}: step ${worst.toFixed(3)} px per ms`);
    }
  });
  check("U4 pace: constant fast between the ramps (±0.5%); dur = D + (easeIn + easeOut)/2", () => {
    const P = profileOf(0, 1800), D = 1800 / C.fast;
    ok(Math.abs(P.dur - (D + (C.easeIn + C.easeOut) / 2)) < 1e-12, `dur ${P.dur}`);
    for (let t = C.easeIn + .01; t < P.dur - C.easeOut - .01; t += .05) {
      const v = (P.at(t + .001) - P.at(t)) / .001;
      ok(Math.abs(v - C.fast) <= C.fast * .005, `speed ${v.toFixed(1)} at ${t.toFixed(2)}`);
    }
  });
  check("U5 short hop: 10 px gives dur = 2D (ramps scaled), ends exact, monotone", () => {
    const P = profileOf(300, 310), D = 10 / C.fast;
    ok(Math.abs(P.dur - 2 * D) < 1e-12 && P.at(P.dur) === 310 && mono(P, 300, 310), `dur ${P.dur} vs ${2 * D}`);
  });
  check("U6 clamp: 20 000 px either way → D = maxS; 900 px → D = 1", () => {
    const ramps = (C.easeIn + C.easeOut) / 2;
    ok(Math.abs(profileOf(0, 20000).dur - (C.maxS + ramps)) < 1e-12 && Math.abs(profileOf(20000, 0).dur - (C.maxS + ramps)) < 1e-12, "maxS");
    ok(Math.abs(profileOf(0, 900).dur - (1 + ramps)) < 1e-12, "900 px");
  });
  check("U7 status strings (no Back to top: the card's end does nothing)", () => {
    ok(statusOf({ i: 6 }, 10, "In October. More.") === "Paragraph 7 of 10. In October.", "page");
    ok(statusOf({ i: "map" }, 10, "") === "Travel map", "map");
  });
  check("U8 firstSentence: first \". \", brackets gone, long cut at a space with …, the sign kept whole", () => {
    ok(firstSentence("One  two.  Three four.") === "One two.", "first sentence");
    ok(firstSentence("[Every year] reminds us. Then") === "Every year reminds us.", "brackets");
    const long = Array.from({ length: 60 }, (_, k) => `word${k}`).join(" "), s = firstSentence(long);
    ok(s.endsWith("…") && s.length <= C.sayMax + 1 && long.startsWith(s.slice(0, -1)) && long[s.length - 1] === " ", `long: ${s}`);
    ok(firstSentence("With love, the Robinsons") === "With love, the Robinsons", "sign");
  });

  // ---------------- D11, D14, D9c: static ----------------
  const css = read("continue.css");
  check("D11 static CSS: the plate's box rules, the 599/600 queries, the ratchet only while playing; still and print rules in base.css", () => {
    const plate = css.match(/\.ct-lever\s*\{([^}]*)\}/)[1];
    for (const r of [/order:\s*1/, /min-height:\s*44px/, /position:\s*relative/, /width:\s*96px/, /white-space:\s*nowrap/]) ok(r.test(plate), `.ct-lever lacks ${r}`);
    ok(!/overflow/.test(plate) && /\.ct-long, \.ct-short\s*\{[^}]*overflow:\s*hidden/.test(css), "the text, not the plate, is clipped (L's tag above the plate must show)");
    ok(/@media \(max-width: 599\.98px\)\s*\{\s*\.ct-long\s*\{\s*display:\s*none/.test(css), "narrow query");
    ok(/@media \(min-width: 600px\)\s*\{[^}]*\.ct-short\s*\{\s*display:\s*none;?\s*\}\s*\.ct-lever\s*\{\s*width:\s*170px/.test(css), "wide query");
    ok([...css.matchAll(/animation:/g)].length === 1 && /\.ct-lever\.playing \.ct-ratchet\s*\{\s*animation:/.test(css), "ratchet animation not only under .playing");
    const base = read("base.css");
    ok(/html\.still \*[^{]*\{[^}]*animation:\s*none[^}]*transition:\s*none/.test(base), "html.still kills animation/transition");
    ok(/@media print\s*\{\s*[^{]*\.controls/.test(base), ".controls not hidden in print");
  });
  check("D14 fit budget: 12 + L ≤ vw − 12 − (44 + 8 + K + 8 + Motion) − 8 at 360, 390, 479, 480, 599, 600, 1280", () => {
    const narrowK = +css.match(/\.ct-lever\s*\{[^}]*width:\s*(\d+)px/)[1], wideQ = +css.match(/@media \(min-width: (\d+)px\)[^}]*\.ct-short/)[1];
    const wideK = +css.match(/\.ct-lever\s*\{\s*width:\s*(\d+)px/)[1], lQ = Math.ceil(+read("labels.css").match(/@media \(max-width: ([\d.]+)px\)/)[1]);
    const motion = read("base.css").match(/\.motion-toggle\s*\{[^}]*\}/)[0], fixedW = motion.match(/(?:^|[\s;{])(?:min-)?width:\s*(\d+)px/);
    ok(!fixedW || +fixedW[1] <= 120, `.motion-toggle width ${fixedW?.[1]} > 120`);
    const M = 120, slack = [];
    for (const vw of [360, 390, 479, 480, 599, 600, 1280]) {
      const L = vw < lQ ? 44 : 110, K = vw < wideQ ? narrowK : wideK, s = (vw - 12 - (44 + 8 + K + 8 + M) - 8) - (12 + L);
      ok(s >= 0, `${vw}: ${s} px over`);
      slack.push(`${vw}:${s}`);
    }
    return `assumes Motion ≤ 120 px ("Motion off", EB Garamond 15 px); unmeasured; slack ${slack.join(" ")}`;
  });
  check("D9c static: no scroll-behavior in any public CSS; card.js calls cont.cancel( only in measure() and beforePrint() (setStill runs measure)", () => {
    for (const f of fs.readdirSync(realPub).filter(f => f.endsWith(".css"))) ok(!/(^|[^-\w])scroll-behavior\s*:/m.test(read(f)), `${f} sets scroll-behavior`); // PT3: the property itself (overscroll-behavior is another)
    // the glide's own drift callback (cont.cancel("drift") in the Director's read) is K cancelling itself, not a host cancel
    const card = read("card.js").replace(/\/\/.*$/gm, "").replace(/cont\.cancel\("drift"\)/, ""), n = (card.match(/cont\.cancel\(/g) ?? []).length;
    const body = name => card.slice(card.indexOf(`function ${name}(`)).split(/\n}\n/)[0];
    ok(n === 2 && /cont\.cancel\(/.test(body("measure")) && /cont\.cancel\(/.test(body("beforePrint")) && /\bmeasure\(\)/.test(body("setStill")), `${n} cont.cancel( call sites`);
  });

  // ---------------- Part D: one process per mode ----------------
  for (const m of Object.keys(MODES)) {
    const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url), m], { encoding: "utf8", env: process.env });
    process.stdout.write(`== ${m}: ${MODES[m]}\n${r.stdout}${r.stderr}`);
    if (r.status !== 0) failed++;
  }
  // ---------------- D13: no regressions ----------------
  if (process.env.K_NO_D13) console.log("SKIP D13 (K_NO_D13 set)");
  else for (const f of ["smoke-v4.mjs", "labels.check.mjs"]) check(`D13 ${f} passes with the real K`, () => {
    const r = spawnSync(process.execPath, [fileURLToPath(new URL(f, here))], { encoding: "utf8", env: process.env });
    const out = r.stdout + r.stderr;
    ok(r.status === 0, out.split("\n").filter(l => /FAIL/.test(l)).join(" | ") || out.slice(-300));
    return `${(out.match(/^PASS/gm) ?? []).length} steps`;
  });
  console.log(failed ? `\n${failed} K check(s) FAILED` : "\nall K checks passed");
  process.exit(failed ? 1 : 0);
}

// ================= Part D: one mode =================
const VW = 390, VH = 844, reduce = mode.startsWith("off");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "cont-check-"));
process.on("exit", () => fs.rmSync(tmp, { recursive: true, force: true }));
fs.cpSync(fileURLToPath(realPub), tmp, { recursive: true });
fs.renameSync(path.join(tmp, "continue.js"), path.join(tmp, "continue.real.js"));
fs.copyFileSync(fileURLToPath(new URL("fixtures/cont/continue.js", here)), path.join(tmp, "continue.js"));
const pub = pathToFileURL(tmp + path.sep);
const { JSDOM, VirtualConsole } = createRequire(`${process.env.JSDOM_DIR ?? process.cwd()}/`)("jsdom");
let html = read("index.html", pub).replace(/<script type="module"[^>]*><\/script>/, "")
  .replace(/<link rel="stylesheet" href="([\w-]+\.css)">/g, (_, f) => `<style>${read(f, pub)}</style>`);
const vc = new VirtualConsole(); vc.on("jsdomError", () => {});
const dom = new JSDOM(html, { url: `https://card.test/${mode === "labels" ? "?labels=1" : ""}`, pretendToBeVisual: true, virtualConsole: vc });
const w = dom.window, d = w.document, root = d.documentElement;

// ---- environment (smoke-v4's) ----
let Y = 0, now = 0, rafId = 0;
const rafQ = new Map(), roCallbacks = [];
const G = globalThis;
for (const k of ["document", "location", "NodeFilter", "Node"]) G[k] = w[k];
for (const k of ["getComputedStyle", "addEventListener", "removeEventListener", "dispatchEvent"]) G[k] = w[k].bind(w);
Object.defineProperty(G, "scrollY", { get: () => Y, configurable: true });
Object.defineProperty(w, "scrollY", { get: () => Y });
let maxY = Infinity;
G.scrollTo = (x, y) => { Y = Math.min(Math.max(y, 0), maxY); };
G.requestAnimationFrame = f => { rafQ.set(++rafId, f); return rafId; };
G.cancelAnimationFrame = id => rafQ.delete(id);
G.matchMedia = q => ({ matches: q.includes("reduced-motion") ? reduce : false, addEventListener() {} });
G.ResizeObserver = class { constructor(cb) { roCallbacks.push(cb); } observe() {} disconnect() {} };
const NP = 12; // pages in index.html: 10 -> 12 with the kids split (owner comment 2026-11-27)
const SLOT = 56, SHEET = 316, PAGE = 300, FIG = 200, TOP = Math.round(.92 * VH), SHORT = 140; // off-short: the last two sheets
let clientW = VW;
Object.defineProperty(root, "clientWidth", { get: () => clientW });
Object.defineProperty(root, "clientHeight", { get: () => VH });
const box = (top, left, width, height) => ({ top, left, width, height, bottom: top + height, right: left + width, x: left, y: top });
const tilted = el => { const pg = el.closest?.(".page"); return pg && pg.style.transform && pg.style.transform !== "none"; };
const sheets_ = () => [...d.querySelectorAll("#message > .sheet")];
const sheetH = el => mode === "off-short" && sheets_().indexOf(el) >= NP - 2 ? SHORT : SHEET;
const hOf = el => el.matches(".lights") ? SLOT : el.matches(".sheet") ? sheetH(el) : el.matches("figure.map") ? FIG : 0;
function layout() {
  const m = new Map();
  let y = TOP;
  for (const el of d.getElementById("message").children) { m.set(el, y); y += hOf(el); }
  return { m, end: y };
}
const height = () => layout().end + (root.classList.contains("still") ? 96 : Math.max(96, parseFloat(root.style.getPropertyValue("--tail")) || 0)); // base.css: html.still main
Object.defineProperty(root, "scrollHeight", { get: height });
w.Element.prototype.getBoundingClientRect = function () {
  const { m } = layout(), owner = this.closest("#message > *");
  if (!owner || !m.has(owner)) return box(0, 0, 0, 0);
  const t = m.get(owner) - Y;
  let b;
  if (owner.matches(".lights")) b = this === owner ? box(t, 0, clientW, SLOT) : box(0, 0, 0, 0);
  else if (owner.matches("figure.map")) b = box(t, 16, clientW - 32, FIG);
  else if (this.matches(".sheet, .stage, .persp")) b = box(t, 0, clientW, sheetH(owner));
  else if (this.matches(".page")) b = box(t + 8, 16, clientW - 32, sheetH(owner) - 16);
  else if (this.matches(".page p")) b = box(t + 28, 36, clientW - 72, sheetH(owner) - 56);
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
const errors = [];
const origError = console.error;
console.error = (...a) => errors.push(a.join(" "));
console.warn = () => {}; // fold names pending E4

let loadError = null;
try { await import(new URL("card.js", pub)); } catch (e) { loadError = e; }
const S = G.__cont;
const { core, cont } = await import(new URL("cfg.js", pub)), { profileOf, statusOf } = await import(new URL("continue.real.js", pub));
maxY = height() - VH;
const FR = 1000 / 60;
const frames = n => { for (let i = 0; i < n; i++) { now += FR; S.frame++; const q = [...rafQ.values()]; rafQ.clear(); q.forEach(f => f(now)); } };
const seconds = s => frames(Math.ceil(s * 60));
const lever = d.querySelector(".ct-lever"), statusEl = d.querySelector(".ct-status"), motion = d.querySelector(".motion-toggle");
const motionState = () => motion.dataset.state; // D3 C1: "3d" | "2d" | "off", the switch's chosen state
// The Stops the Director binds, from the mocked layout: a page's box = its .page (top + 8, sheet - 16), the map's = its figure; y = motion.js stopY on no insets.
const { stopY: stopYof } = await import(new URL("motion.js", pub));
const DOCMAX = maxY;
const stops = () => {
  const { m } = layout(), view = { vh: VH, top: 0, bottom: 0, maxY: DOCMAX };
  const all = [...d.getElementById("message").children].filter(el => el.matches(".sheet, figure.map")).map(el => el.matches(".sheet")
    ? { i: sheets_().indexOf(el), box: { top: m.get(el) + 8, h: sheetH(el) - 16 } } : { i: "map", box: { top: m.get(el), h: FIG } });
  return all.sort((a, b) => a.box.top - b.box.top).map(({ i, box }) => ({ i, y: stopYof(box, view) }));
};
const stopY = i => stops().find(s => s.i === i).y;
const playing = () => S.inst.state.playing;
const knobs = () => [...d.querySelectorAll("#message .rp")];
const stateOf = i => ["idle", "play", "done"].find(s => knobs()[i].classList.contains(`rp-${s}`));
const rp = i => parseFloat(knobs()[i].style.getPropertyValue("--rp")) || 0;
const fire = (el, type, init = {}) => el.dispatchEvent(new (type.startsWith("key") ? w.KeyboardEvent : w.Event)(type, { bubbles: true, cancelable: true, ...init }));
const go = y => { Y = y; w.dispatchEvent(new w.Event("scroll")); };
// Run until K is idle (cap n frames); returns {n, ys, always} with every Y seen and whether .playing held throughout.
function glide(cap = 600, each) {
  const ys = [Y];
  let n = 0, always = true;
  while (playing() && n < cap) { frames(1); n++; ys.push(Y); each?.(n); if (playing() && !lever.classList.contains("playing")) always = false; }
  return { n, ys, always, arrivedFrame: S.frame };
}
const monotone = (ys, s) => ys.every((y, k) => !k || (y - ys[k - 1]) * s >= -1e-9);

check("D1 mount: lever (button, data-label continue, aria Next page) before Motion in .controls, order 1; an empty status inside", () => {
  ok(!loadError, `card.js threw: ${loadError?.stack}`);
  const nav = d.querySelector("nav.controls");
  ok(lever && nav.contains(lever) && lever.type === "button" && lever.dataset.label === "continue", "lever");
  ok(lever.compareDocumentPosition(motion) & w.Node.DOCUMENT_POSITION_FOLLOWING, "lever not before Motion");
  ok(w.getComputedStyle(lever).order === "1" && lever.getAttribute("aria-label") === "Next page", "order or aria");
  ok(statusEl && nav.contains(statusEl) && statusEl.getAttribute("role") === "status" && statusEl.textContent === "", "status");
  ok(!nav.querySelector(".lb-switch"), "L's switch in .controls");
});

if (mode === "off") {
  check("D10 Motion off: a press jumps to the next stop on the same call; no rAF, no .playing; status set; at the last stop a press does nothing", () => {
    ok(root.classList.contains("still") && rafQ.size === 0, "not still");
    lever.click();
    ok(Y === stopY(0) && rafQ.size === 0 && !lever.classList.contains("playing"), `Y ${Y}`);
    ok(statusEl.textContent.startsWith(`Paragraph 1 of ${NP}. `), statusEl.textContent);
    lever.click();
    ok(Y === stopY(1), "second jump");
    go(stops().at(-1).y);
    const said = statusEl.textContent;
    lever.click();
    ok(S.nexts.at(-1).r === null && Y === stops().at(-1).y && statusEl.textContent === said && rafQ.size === 0 && lever.getAttribute("aria-label") === "Next page", `end: Y ${Y}`);
  });
} else if (mode === "off-short") {
  // OWNER-LEVEL (TL5 notes): the plain next Stop is the first target > y + tol, so pages clamped to the same maxY at the card's end cannot both be reached by Continue.
  check(`D15 Motion off, the last two pages (${NP - 1}, ${NP}) clamped to maxY: Continue reaches page ${NP - 1} (the first at maxY) and then does nothing; page ${NP} is entered by position`, () => {
    const st = stops().filter(s => s.i !== "map");
    ok(st.length === NP && st[NP - 2].y === DOCMAX && st[NP - 1].y === DOCMAX && st[NP - 3].y < DOCMAX, `stops ${JSON.stringify(stops())}`);
    const said = [];
    for (let k = 0; k < NP + 4; k++) { const n = S.nexts.length; lever.click(); if (S.nexts.length > n && !S.nexts.at(-1).r) break; said.push(statusEl.textContent.split(". ")[0]); }
    const paras = said.filter(s => s.startsWith("Paragraph"));
    ok(paras.length === NP - 1 && paras.every((s, j) => s === `Paragraph ${j + 1} of ${NP}`) && Y === DOCMAX, said.join(" | "));
  });
} else {
  frames(2);
  const c0 = S.hostCancels; // B's measure() at load cancels (a no-op while idle)
  check(`D3 hero: at Y 0 a press glides to page 1's stop; status Paragraph 1 of ${NP}`, () => {
    lever.click(); const g = glide();
    ok(Y === stopY(0) && statusEl.textContent.startsWith(`Paragraph 1 of ${NP}. `), `Y ${Y} status ${statusEl.textContent}`);
    return `${g.n} frames`;
  });
  check("D9b plain presses: hero → page 1 → page 2: no host cancels, lastCancel null, arrives exactly", () => {
    lever.click(); glide();
    ok(Y === stopY(1) && S.hostCancels === c0 && S.inst.state.lastCancel === null, `Y ${Y}, cancels ${S.hostCancels}, last ${S.inst.state.lastCancel}`);
  });
  if (mode === "labels") {
    check("D12 labels: the lever holds one .lb-tag reading continue; aria unchanged", () => {
      const tags = lever.querySelectorAll(".lb-tag");
      ok(root.classList.contains("labels") && tags.length === 1 && tags[0].textContent === "continue", `${tags.length} tags: ${tags[0]?.textContent}`);
      ok(lever.getAttribute("aria-label") === "Next page", "aria changed");
    });
  } else {
    check("D2 next page (page 4 idle at the press): glides to page 4's stop, .playing throughout, dur ±2 frames, one arrival, then page 4 plays (its enter row, no replay); its clock never steps back", () => {
      go(stopY(2)); frames(60);
      ok(stateOf(3) === "idle", `page 4 not idle at the press: ${stateOf(3)}`);
      const n0 = S.arrivals.length, y0 = Y, want = Math.ceil(profileOf(y0, stopY(3)).dur * 60) + 1, turns = [rp(3)];
      lever.click(); const g = glide(600, () => turns.push(rp(3)));
      ok(Y === stopY(3) && g.always && Math.abs(g.n - want) <= 2, `Y ${Y} vs ${stopY(3)}, ${g.n} frames vs ${want}, playing held ${g.always}`);
      ok(S.arrivals.length === n0 + 1 && S.arrivals.at(-1).frame === g.arrivedFrame, `arrivals ${JSON.stringify(S.arrivals.slice(n0))} at frame ${g.arrivedFrame}`);
      frames(3); turns.push(rp(3));
      ok(stateOf(3) === "play" && rp(3) > 0 && monotone(turns, 1), `page 4 after: ${stateOf(3)}, turns ${turns.slice(-4)}`);
      ok(knobs()[3].getAttribute("aria-label") === "Replay page 4", "knob");
      return `${g.n} frames`;
    });
    check("D2 (page 4 printed at the press): parts not rebuilt; status = statusOf on page 4's live text", () => {
      seconds(core.play.T + 2);
      go(stopY(2)); frames(60);
      ok(stateOf(3) === "done", `page 4: ${stateOf(3)}`);
      const first = d.querySelectorAll("#message .sheet")[3].querySelector(".rig.back").firstElementChild;
      lever.click(); glide();
      ok(Y === stopY(3) && stateOf(3) === "done", `Y ${Y}, ${stateOf(3)}`);
      ok(d.querySelectorAll("#message .sheet")[3].querySelector(".rig.back").firstElementChild === first, "page 4's parts were rebuilt");
      const text = d.querySelectorAll("#message .sheet")[3].querySelector("p").textContent;
      ok(statusEl.textContent === statusOf({ i: 3 }, NP, text) && statusEl.textContent.startsWith(`Paragraph 4 of ${NP}. `), statusEl.textContent);
    });
    // (impl O r2) instead of "no map stop while M is a stub" -> the map leg: M (map.js) now gives a real stop
    check(`D4 map leg: one map stop among the ${NP} page stops, in y order; from the stop before it a press glides to the map (status Travel map, no start); the next press goes on; from the top, presses visit every page and the map in order and count ${NP} paragraphs`, () => {
      const st = stops(), mi = st.findIndex(s => s.i === "map"), nP = st.filter(s => s.i !== "map").length;
      ok(st.filter(s => s.i === "map").length === 1 && mi > 0 && nP === NP, `map stop at ${mi} of ${st.length}, ${nP} pages`);
      ok(st.every((s, k) => !k || s.y >= st[k - 1].y), `stops out of y order: ${st.map(s => `${s.i}@${s.y}`).join(" ")}`);
      go(st[mi - 1].y); frames(5);
      lever.click(); glide();
      ok(Y === st[mi].y && statusEl.textContent === "Travel map", `at the map: Y ${Y} vs ${st[mi].y}, "${statusEl.textContent}"`);
      const want = s => s.i === "map" ? "Travel map" : `Paragraph ${s.i + 1} of ${NP}. `;
      if (st[mi + 1]) {
        lever.click(); glide();
        ok(Y === st[mi + 1].y && statusEl.textContent.startsWith(want(st[mi + 1])), `after the map: Y ${Y}, "${statusEl.textContent}"`);
      }
      go(0); frames(5);
      const seen = [];
      for (let k = 0; k < st.length; k++) { lever.click(); glide(); seen.push([Y, statusEl.textContent]); }
      ok(seen.every(([y, t], k) => y === st[k].y && t.startsWith(want(st[k]))), `walk: ${seen.map(([y, t], k) => `${y}/${st[k].y} ${t.slice(0, 14)}`).join("; ")}`);
      const said = statusEl.textContent, y = Y;
      lever.click(); frames(3);
      ok(S.nexts.at(-1).r === null && Y === y && statusEl.textContent === said && !playing() && lever.querySelector(".ct-long").textContent === "Next page", "a press at the card's end did something");
      return `${st.length} stops, the map ${mi + 1}th`;
    });
    check("D5 skip: a second press 0.3 s in ends at page 5's stop; .playing never drops; Y never moves back; one arrival, page 5's", () => {
      go(stopY(2)); frames(5);
      const n0 = S.arrivals.length;
      lever.click(); const a = glide(18); lever.click(); const b = glide();
      ok(Y === stopY(4) && a.always && b.always && monotone([...a.ys, ...b.ys], 1), `Y ${Y} vs ${stopY(4)}`);
      const ar = S.arrivals.slice(n0);
      ok(ar.length === 1 && S.host.stopOf(ar[0].machine).i === 4, `arrivals ${JSON.stringify(ar.map(a => S.host.stopOf(a.machine)))}`);
    });
    check("D5b held Enter: the first keydown is not prevented, every repeat is", () => {
      const ev = rep => { const e = new w.KeyboardEvent("keydown", { key: "Enter", repeat: rep, bubbles: true, cancelable: true }); lever.dispatchEvent(e); return e.defaultPrevented; };
      ok(!ev(false), "first Enter prevented");
      for (let k = 0; k < 9; k++) ok(ev(true), `repeat ${k + 1} not prevented`);
    });
    check("D6 end (owner decision a): at the last stop the lever still reads Next page and a press does nothing: no scroll, no .playing, status kept", () => {
      go(stops().at(-1).y); frames(2);
      const said = statusEl.textContent, n = S.nexts.length;
      ok(lever.querySelector(".ct-long").textContent === "Next page" && lever.querySelector(".ct-short").textContent === "Next" && lever.getAttribute("aria-label") === "Next page", "texts");
      lever.click(); frames(30);
      ok(S.nexts.length === n + 1 && S.nexts.at(-1).r === null && Y === stops().at(-1).y && !playing() && !lever.classList.contains("playing") && statusEl.textContent === said, `Y ${Y}, status ${statusEl.textContent}`);
    });
    check("D7 reader cancels (wheel, touch, pointer, scroll keys, Space, drift, a replay knob); converses don't", () => {
      const press = () => { go(stopY(1)); frames(2); lever.click(); frames(5); ok(playing(), "not playing"); };
      const stopped = (name, act, reason) => {
        press(); act();
        ok(!playing() && !lever.classList.contains("playing") && S.inst.state.lastCancel === reason, `${name}: playing ${playing()}, ${S.inst.state.lastCancel}`);
        const y = Y; frames(5); ok(Y === y, `${name}: K wrote after the cancel`);
      };
      stopped("wheel", () => fire(d.body, "wheel"), "wheel");
      stopped("touchstart", () => fire(d.body, "touchstart"), "touch");
      stopped("pointerdown", () => fire(d.body, "pointerdown"), "pointer");
      for (const key of ["ArrowDown", "PageDown", "Home", "End", " "]) stopped(`key ${key}`, () => fire(d.body, "keydown", { key }), "key");
      stopped("drift", () => { Y += 50; frames(1); }, "drift");
      stopped("replay knob", () => fire(knobs()[8], "pointerdown"), "pointer");
      const kept = (name, act) => { press(); act(); frames(1); ok(playing(), `${name} cancelled`); glide(); };
      kept("touchstart on the lever", () => fire(lever, "touchstart"));
      kept("pointerdown on the lever", () => fire(lever, "pointerdown"));
      kept("Space on the lever", () => fire(lever, "keydown", { key: " " }));
      const lb = d.querySelector(".lb-switch");
      if (lb) kept("pointerdown on the labels switch", () => fire(lb, "pointerdown"));
    });
    check("D8 host cancels: a resize, a Motion toggle and beforeprint each stop K (lastCancel host)", () => {
      const press = () => { go(stopY(1)); frames(2); lever.click(); frames(5); ok(playing(), "not playing"); };
      press(); clientW = VW + 5; w.dispatchEvent(new w.Event("resize"));
      ok(!playing() && S.inst.state.lastCancel === "host", "resize"); clientW = VW; w.dispatchEvent(new w.Event("resize"));
      // D3 C1: Motion cycles 3D -> 2D -> Off -> 3D. 3D -> 2D is a view swap (no measure): the glide carries on;
      // 2D -> Off runs setStill -> measure(), which cancels it.
      ok(motionState() === "3d", `Motion not at 3D before the toggle: ${motionState()}`);
      press(); const h0 = S.hostCancels; motion.click();
      ok(motionState() === "2d" && playing() && S.hostCancels === h0, `3D -> 2D cancelled the glide (${S.hostCancels - h0} host cancels)`);
      motion.click(); ok(motionState() === "off" && !playing() && S.inst.state.lastCancel === "host", "toggle to Off");
      motion.click(); frames(2);
      press(); w.dispatchEvent(new w.Event("beforeprint")); ok(!playing() && S.inst.state.lastCancel === "host", "beforeprint");
      w.dispatchEvent(new w.Event("afterprint")); frames(2);
    });
    check("D9a plain scroll never cancels: idle, 40 steps through the card with no input → no cancel from B", () => {
      const c0 = S.hostCancels;
      for (let k = 0; k <= 40; k++) { go((maxY * k) / 40); frames(5); }
      ok(S.hostCancels === c0 && !playing(), `${S.hostCancels - c0} host cancels`);
    });
    check("D9d read-back: when the browser clamps a write short of the target (the page got shorter), K follows Y and ends without a drift cancel", () => {
      go(stopY(1)); frames(2);
      const cap = maxY; maxY = stopY(2) - 20;
      lever.click(); glide();
      maxY = cap;
      ok(Y === stopY(2) - 20 && S.inst.state.lastCancel === null, `Y ${Y}, lastCancel ${S.inst.state.lastCancel}`);
    });
    check("D10 Motion off after toggling: a press jumps, no rAF, no .playing", () => {
      for (let i = 0; i < 3 && motionState() !== "off"; i++) motion.click(); // 3D -> 2D -> Off (D3 C1); at most one cycle
      ok(root.classList.contains("still"), "not still");
      go(stopY(2)); lever.click();
      ok(Y === stopY(3) && rafQ.size === 0 && !lever.classList.contains("playing"), `Y ${Y}`);
      motion.click(); frames(2);
    });
  }
}
check("D end: no exceptions or console errors", () => ok(!errors.length, errors.join(" | ")));
console.error = origError;
process.exit(failed ? 1 : 0);
