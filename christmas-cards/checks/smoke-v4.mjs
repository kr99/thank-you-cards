// Smoke test of the whole card in jsdom (design/B4r.md §9 "smoke-v4"; replaces smoke-v3). No real layout: rects are
// mocked, rAF is a manual queue on a fake clock, matchMedia and ResizeObserver are stubbed.
// Run: JSDOM_DIR=<a dir whose node_modules has jsdom 24, outside public/> node checks/smoke-v4.mjs
// With no argument it runs every mode in its own process (card.js is a module, imported once per process).
// "seams" runs on a temp copy of public/ with checks/fixtures/seams/ (spies for K, M, O and a backdrop wrapper) laid over it.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const MODES = {
  on: "motion on @390×844", off: "start with reduced motion @390×844", debug: "?debug, motion on", perf: "?perf", typo: "bad data-* must be caught",
  "on-mid": "motion on, loaded at page 4's stop", "on-360": "@360×740", "off-360": "@360×740, motion off", "on-1280": "@1280×900",
  "off-1280": "@1280×900, motion off", "on-844x390": "@844×390", "off-844x390": "@844×390, motion off", seams: "spies on K, M, O and the backdrop", jump: "a fresh load, then one jump (backdrop spied)",
  restore: "a scroll restored late (first .5 s, no input) re-seeds once", "restore-late": "a scroll after the restore window does not re-seed",
  jobs: "PT1 J2b: machines on the job's time, the lift after the exit"
};
const SIZES = { 360: [360, 740], 1280: [1280, 900], "844x390": [844, 390] };
const here = new URL(".", import.meta.url), realPub = new URL("../public/", here);
const mode = process.argv[2];

if (!mode) { // ---- driver ----
  let failed = 0;
  for (const m of Object.keys(MODES)) {
    const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url), m], { encoding: "utf8", env: process.env });
    process.stdout.write(`\n== ${m}: ${MODES[m]}\n${r.stdout}${r.stderr}`);
    // (O r2.4, critique/impl-M-r3) a mode that ran no check fails: a failed import in the child (e.g. a seams fixture
    // missing an export) is swallowed by its handlers and exits 0 with no output
    const ran = (r.stdout.match(/^PASS/gm) ?? []).length;
    if (!ran) process.stdout.write(`FAIL ${m}: ran no checks (exit ${r.status})\n`);
    if (r.status !== 0 || !ran) failed++;
  }
  console.log(failed ? `\n${failed} mode(s) FAILED` : "\nall smoke modes passed");
  process.exit(failed ? 1 : 0);
}

// ---- one mode ----
const [VW, VH] = SIZES[mode.split("-")[1]] ?? [390, 844], reduce = mode.startsWith("off");
let pub = realPub;
if (mode === "seams" || mode === "jump") {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "smoke-v4-"));
  fs.cpSync(fileURLToPath(realPub), tmp, { recursive: true });
  const fxDir = new URL("fixtures/seams/", here);
  for (const f of fs.readdirSync(fxDir)) fs.writeFileSync(path.join(tmp, f), fs.readFileSync(new URL(f, fxDir), "utf8").replaceAll("../../../public/", realPub.href));
  pub = pathToFileURL(tmp + path.sep);
  process.on("exit", () => fs.rmSync(tmp, { recursive: true, force: true }));
}
const { JSDOM, VirtualConsole } = createRequire(`${process.env.JSDOM_DIR ?? process.cwd()}/`)("jsdom");
let failed = 0;
function check(name, fn) {
  try { const note = fn(); console.log(`PASS ${name}${note ? ` (${note})` : ""}`); }
  catch (e) { failed++; console.log(`FAIL ${name}: ${e.message}`); }
}
const ok = (cond, msg) => { if (!cond) throw new Error(msg); };

// Brief paragraphs, parsed from BRIEF-v3 "## Text", plus the v4 copy (DECISIONS-v4 D1, D6). 12 pages (kids split 2026-11-27); the sign is last.
const brief = fs.readFileSync(new URL("../BRIEF-v3.md", here), "utf8").split("\n## Text")[1].split("\n## ")[0];
const PARAS = [...brief.matchAll(/^\d\. (?:class="sign": )?(.+)$/gm)].map(m => m[1].trim());
const copyLine = (f, tag) => fs.readFileSync(new URL(`../copy/${f}`, here), "utf8").split("\n").find(l => l.startsWith(`${tag}: `)).slice(tag.length + 2).trim();
// instead of one kids paragraph -> three, one per child (owner comment 2026-11-27): Garrett, Ellie, Parker (copy/parker-v1.md).
PARAS.splice(3, 1, ...PARAS[3].split(/ (?=Ellie )/), copyLine("parker-v1.md", "Text"));
PARAS.splice(8, 0, copyLine("travel-v1.md", "P-NL"), copyLine("travel-v1.md", "P-FR"));
const N = 12, SIGN = N - 1;

// index.html with the module script removed and every local stylesheet inlined (so jsdom can cascade display rules).
const read = f => fs.readFileSync(new URL(f, pub), "utf8");
let html = read("index.html").replace(/<script type="module"[^>]*><\/script>/, "")
  .replace(/<link rel="stylesheet" href="([\w-]+\.css)">/g, (_, f) => `<style>${read(f)}</style>`);
if (mode === "typo") html = html.replace('data-machine="crank" data-feed="left" data-fold="crane heart"', 'data-machine="crnak" data-feed="left" data-fold="crane heart boat bird"')
  .replace('data-glyph="gift"', 'data-glyph="gfit"').replace('data-fold="boat star"', 'data-fold="boat sTar"');

const cssNoise = [];
const vc = new VirtualConsole();
vc.on("jsdomError", e => cssNoise.push(e.message)); // jsdom's own CSS parser gaps, not the card's errors
const query = { debug: "?debug", perf: "?perf" }[mode] ?? "";
const dom = new JSDOM(html, { url: `https://card.test/${query}`, pretendToBeVisual: true, virtualConsole: vc });
const w = dom.window, d = w.document, root = d.documentElement;

// ---- environment ----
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
const intervals = [];
if (mode === "perf") { G.setInterval = (f, ms) => intervals.push({ f, ms }); G.clearInterval = () => {}; }
G.matchMedia = q => ({ matches: q.includes("reduced-motion") ? reduce : false, addEventListener: (e, f) => { mqListeners[q] = f; } });
G.ResizeObserver = class { constructor(cb) { roCallbacks.push(cb); } observe() {} disconnect() {} };
const frames = (n, ms = 1000 / 60) => { for (let i = 0; i < n; i++) { now += ms; const q = [...rafQ.values()]; rafQ.clear(); q.forEach(f => f(now)); } };
const seconds = s => frames(Math.ceil(s * 60));

// Mocked layout (B4r §9): #message's children stacked from the hero's foot: lights 56, sheet 316 (stage = sheet, x 0,
// width vw; page = sheet top + 8, x 16, width vw − 32, 300 tall; text inset 20), figure.map 200 (x 16). Same in both modes.
// A page with a live inline transform reads back squashed, as a tilted page's projected rects would.
const SLOT = 56, SHEET = 316, PAGE = 300, FIG = 200, TOP = Math.round(.92 * VH);
const FOOT = () => Math.max(96, parseFloat(root.style.getPropertyValue("--tail")) || 0); // main's bottom padding (base.css)
let clientW = VW;
Object.defineProperty(root, "clientWidth", { get: () => clientW });
Object.defineProperty(root, "clientHeight", { get: () => VH });
const box = (top, left, width, height) => ({ top, left, width, height, bottom: top + height, right: left + width, x: left, y: top });
const tilted = el => { const pg = el.closest?.(".page"); return pg && pg.style.transform && pg.style.transform !== "none"; };
const hOf = el => el.matches(".lights") ? SLOT : el.matches(".sheet") ? SHEET : el.matches("figure.map") ? FIG : 0;
function layout() { // document top of every #message child
  const m = new Map();
  let y = TOP;
  for (const el of d.getElementById("message").children) { m.set(el, y); y += hOf(el); }
  return { m, end: y };
}
Object.defineProperty(root, "scrollHeight", { get: () => layout().end + FOOT() });
const S = () => G.__seams;
w.Element.prototype.getBoundingClientRect = function () {
  const { m } = layout(), owner = this.closest("#message > *");
  if (!owner || !m.has(owner)) return box(0, 0, 0, 0);
  const t = m.get(owner) - Y;
  let b;
  if (owner.matches(".lights")) b = this === owner ? box(t, 0, clientW, SLOT) : box(0, 0, 0, 0);
  else if (owner.matches("figure.map")) b = box(t, 16, clientW - 32, FIG);
  else if (this.matches(".sheet, .stage, .persp")) b = box(t, 0, clientW, SHEET);
  else if (this.matches(".page")) { b = box(t + 8, 16, clientW - 32, PAGE); S()?.log.push("read"); }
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
Object.defineProperty(w.HTMLElement.prototype, "offsetWidth", { get() { return this.getBoundingClientRect().width; } });
// Page i's document top (the page box, not the sheet), centre and K's centred stop, before the card is built too.
const pageTopPre = i => TOP + (i + 1) * SLOT + i * SHEET + (i >= 6 ? SLOT + FIG : 0) + 8;
const pageTop = i => layout().m.get(d.querySelectorAll("#message > .sheet")[i]) + 8;
const stopOf = i => Math.min(Math.max(pageTop(i) + PAGE / 2 - VH / 2, 0), root.scrollHeight - VH);
if (mode === "on-mid") Y = pageTopPre(3) + PAGE / 2 - VH / 2;

// Capture console problems from the card.
const errors = [], warns = [];
const origWarn = console.warn, origError = console.error;
console.warn = (...a) => { warns.push(a.join(" ")); };
console.error = (...a) => { errors.push(a.join(" ")); };
process.on("uncaughtException", e => { errors.push(`uncaught: ${e.stack}`); });

// ---- load ----
let loadError = null;
try { await import(new URL("card.js", pub)); } catch (e) { loadError = e; }
const { HEADS } = await import(new URL("heads.js", pub)), { SHAPES, shapeSVG } = await import(new URL("origami.js", pub)), { GLYPHS } = await import(new URL("ornament.js", pub));
const { gearAngle, layoutTrain, deg } = await import(new URL("svg.js", pub));
const { core, cycle, works } = await import(new URL("cfg.js", pub)), { coverAt } = await import(new URL("motion.js", pub));
const PT = core.play.T + core.play.exit, TAU5 /* PT1: a job is T + exit */ = 5 * core.play.lift.tau, END = cycle.phases.turn[0];

const btn = d.querySelector(".motion-toggle"), label = () => btn.querySelector(".label").textContent;
// D3 C1: Motion cycles 3D -> 2D -> Off -> 3D (instead of on/off); toOff presses until Off, toOn presses Off -> 3D.
const toOff = () => { for (let i = 0; i < 3 && !root.classList.contains("still"); i++) btn.click(); };
const toOn = () => { if (root.classList.contains("still")) btn.click(); };
const sheets = () => [...d.querySelectorAll("#message .sheet")];
const pagesEl = () => [...d.querySelectorAll("#message .page")];
const texts = () => [...d.querySelectorAll("#message .page p")];
const knobs = () => [...d.querySelectorAll("#message .rp")].filter(k => !k.closest("figure.map")); // the pages' (M has its own)
const state = i => ["idle", "play", "done"].find(s => knobs()[i].classList.contains(`rp-${s}`));
const rpTurns = i => parseFloat(knobs()[i].style.getPropertyValue("--rp")) || 0;
const st = i => pagesEl()[i].style;
const isRest = i => st(i).transform === "none" && st(i).opacity === "1" && st(i).transformOrigin === "50% 50%";
const isFlat = i => st(i).transform.startsWith(`rotateX(${cycle.flat}`) && st(i).opacity === "1";
const spin0 = () => d.querySelector(".works .spin")?.getAttribute("transform");
const hidden = el => { for (let e = el; e && e !== d.body; e = e.parentElement) { const cs = w.getComputedStyle(e); if (cs.display === "none" || cs.visibility === "hidden") return e; } return null; };
function pagesFinished(where) {
  pagesEl().forEach((pg, i) => {
    const p = pg.querySelector("p");
    ok(p.textContent.trim().length > 0, `${where}: page ${i + 1} has no text`);
    ok(isRest(i), `${where}: page ${i + 1} not at rest (${st(i).transform} / ${st(i).opacity})`);
    ok(p.style.clipPath === "none", `${where}: page ${i + 1} text clipped (${p.style.clipPath})`);
    ok(pg.querySelector(".mark").classList.contains("inked") && !pg.querySelector(".fold"), `${where}: page ${i + 1} not inked (or a span.fold left)`);
    const h = hidden(p);
    ok(!h, `${where}: page ${i + 1} hidden by ${h?.className || h?.tagName}`);
  });
}
function tap(el, dx, dy = 0) {
  const ev = (type, x, y) => { const e = new w.MouseEvent(type, { bubbles: true, clientX: x, clientY: y }); el.dispatchEvent(e); };
  ev("pointerdown", 100, 200); ev("pointerup", 100 + dx, 200 + dy);
}

if (mode === "typo") { // ---- the resolver check must bite ----
  check("typo: unknown data-machine, data-glyph and fold item each warn and fall back; a 4-name fold list warns and keeps 3", () => {
    ok(!loadError, `load threw: ${loadError?.stack}`);
    for (const s of ['data-machine="crnak"', 'data-glyph="gfit"', 'data-fold="sTar"']) ok(warns.some(x => x.includes(s)), `no warning for ${s}: ${JSON.stringify(warns)}`);
    ok(warns.some(x => /page 1 data-fold lists 4 shapes; dropping "bird"/.test(x)), `no >3 warning: ${JSON.stringify(warns)}`);
    ok(sheets().length === N, "a bad attribute dropped a page");
  });
  process.exit(failed ? 1 : 0);
}

if (mode === "jobs") { // ---- PT1 (design/PT.md §2): card-level J2b ----
  const machines = i => [...sheets()[i].querySelectorAll("svg [transform], svg [opacity], svg [style]")].filter(e => !e.closest(".page, .rp"))
    .map(e => `${e.getAttribute("transform")}|${e.getAttribute("opacity")}|${e.style.opacity}|${e.style.transform}`).join(";");
  check("J2b a finished job's machines don't move with scroll; the page lifts only after the exit (T + exit), even when centred", () => {
    ok(!loadError && !errors.length, `load: ${loadError?.stack ?? errors.join(" | ")}`);
    frames(2);
    Y = stopOf(0); seconds(PT + .3); // TL5: a page plays when its Stop is reached (no scroll threshold)
    ok(state(0) === "done", `page 1 after T + exit: ${state(0)}`);
    const a = machines(0);
    ok(a.length > 0, "page 1 has no machine parts to compare");
    let n = 0;
    for (const y of [pageTop(0) + PAGE / 2 - .5 * VH, pageTop(0) - .7 * VH, pageTop(0) + 100, pageTop(0) - .9 * VH]) {
      Y = y; seconds(1.2); ok(machines(0) === a, `page 1's machines moved with scroll alone at Y ${y}`); n++;
    }
    // replay while centred: flat (no lift) through T + exit, then it lifts
    Y = pageTop(0) + PAGE / 2 - .5 * VH; seconds(TAU5 + .5); ok(isRest(0), "page 1 not at rest when centred");
    knobs()[0].click(); frames(1);
    const f0 = now, endAt = f0 + 1000 * PT;
    while (now < endAt - 40) { frames(1); ok(state(0) === "play" && st(0).transform.startsWith(`rotateX(${cycle.flat}`), `page 1 left flat at ${((now - f0) / 1000).toFixed(2)} s: ${state(0)} ${st(0).transform}`); n++; }
    seconds(TAU5 + .5);
    ok(state(0) === "done" && isRest(0), `page 1 after the replay: ${state(0)} ${st(0).transform}`);
    return `${n} frames and positions`;
  });
  process.exit(failed ? 1 : 0);
}

check("1 load: no exceptions, no console.error, no resolver warning", () => {
  ok(!loadError, `card.js threw: ${loadError?.stack}`);
  ok(!errors.length, `errors: ${errors.join(" | ")}`);
  ok(!warns.length, `warnings: ${warns.join(" | ")}`);
  ok(rafQ.size === (reduce ? 0 : 1), `${rafQ.size} rAF queued`);
  return cssNoise.length ? `${cssNoise.length} jsdom CSS-parser notices ignored` : "";
});

check(`2 pages: ${N} sheets, ${N + 2} lights, one figure; every data-* resolves`, () => {
  ok(sheets().length === N && pagesEl().length === N && texts().length === N, `sheets ${sheets().length}, pages ${pagesEl().length}, p ${texts().length}`);
  ok(d.querySelectorAll("#message > .lights").length === N + 2 && d.querySelectorAll("#message > figure.map").length === 1, "lights or figure");
  pagesEl().forEach((pg, i) => ok(pg.querySelector(":scope > p + .mark:last-child"), `page ${i + 1}: not p, span.mark (span.fold is gone with O)`));
  texts().forEach((p, i) => {
    const { machine, feed, fold, glyph } = p.dataset, folds = fold.trim().split(/\s+/);
    ok(machine in HEADS && glyph in GLYPHS, `page ${i + 1}: ${machine}/${glyph}`);
    ok(folds.every(n => n in SHAPES), `page ${i + 1}: folds ${fold}`);
    ok(!HEADS[machine].feeds || HEADS[machine].feeds.includes(feed), `page ${i + 1}: feed ${feed} not allowed for ${machine}`);
  });
});

check("3 text: #message matches the brief and copy/ verbatim, brackets visible, signature last", () => {
  ok(PARAS.length === N, `parsed ${PARAS.length} paragraphs`);
  texts().forEach((p, i) => ok(p.textContent === PARAS[i], `page ${i + 1}: "${p.textContent}" != "${PARAS[i]}"`));
  ok(texts()[SIGN].classList.contains("sign") && d.querySelectorAll(".sign").length === 1, "class=sign not only on the last page");
  // instead of one fixed span ("[The search paid off, and]", gone with today's work-paragraph edit) -> every bracketed span
  // in the expected text shows, and there is at least one (2026-11-27, kids split).
  const all = texts().map(p => p.textContent).join(""), spans = PARAS.join("").match(/\[[^\]]+\]/g) ?? [];
  ok(spans.length && spans.every(b => all.includes(b)), "brackets lost");
});

check("4 flow: no --sec, no sticky stage in the CSS; every sheet has a rig, hidden only under html.still", () => {
  ok(sheets().every(s => !s.style.getPropertyValue("--sec")), "a sheet has --sec");
  for (const f of ["base.css", "page.css"]) ok(!/position:\s*sticky/.test(read(f)), `${f} still has a sticky stage`);
  sheets().forEach((s, i) => ok(s.querySelector(".stage > svg.rig.back") && s.querySelector(".stage > svg.rig.front"), `sheet ${i + 1} has no rig`));
  const rigShown = () => [...d.querySelectorAll("svg.rig")].every(r => w.getComputedStyle(r).display !== "none");
  const rigHidden = () => [...d.querySelectorAll("svg.rig")].every(r => w.getComputedStyle(r).display === "none");
  ok(root.classList.contains("still") ? rigHidden() : rigShown(), `rig display wrong (still ${root.classList.contains("still")})`);
});

// The first .works .spin is the driver of the first train shown (G4: train 4 on phones), turned k·y by the eased scroll
// (or the raw scroll while still).
const T0of = () => works.trains[+(/^t(\d+)g0$/.exec(d.querySelector(".works .spin")?.dataset.wk ?? "")?.[1] ?? 0)];
const poseAt = y => { const T0 = T0of(); return `rotate(${deg(gearAngle(layoutTrain(T0)[0], T0.k * y))})`; };

if (reduce) {
  check("11 still: every page at REST, inked and placed; no rAF after a resize, a scroll and a tick; backdrop at the raw scroll", () => {
    ok(root.classList.contains("still") && btn.dataset.state === "off" && label() === "Motion: Off" && root.dataset.motion === "off", "did not start still");
    pagesFinished("start");
    Y = 2400; clientW = VW + 1; w.dispatchEvent(new w.Event("resize"));
    w.dispatchEvent(new w.Event("scroll")); roCallbacks.forEach(cb => cb([])); frames(3);
    ok(rafQ.size === 0, `${rafQ.size} rAF queued`);
    pagesFinished("after resize");
    ok(spin0() === poseAt(2400), `backdrop not at the raw scroll: ${spin0()} vs ${poseAt(2400)}`);
    clientW = VW; w.dispatchEvent(new w.Event("resize"));
  });
  check("9b tap while still: ignored (no rAF, page stays at REST)", () => {
    tap(texts()[4], 2); frames(2);
    ok(rafQ.size === 0 && isRest(4), "tap acted while still");
  });
  check("11b toggling on seeds the Director at the current Y (§4.7): the Stops above are done, the current one plays at once, below idle", () => {
    Y = stopOf(4); btn.click(); // setStill scrolls back to the centred page's stop
    frames(2); // the seed's play writes its start frame (p 0) in the first frame
    const y = Y;
    pagesEl().forEach((_, i) => {
      const want = i < 4 ? "done" : i === 4 ? "play" : "idle";
      ok(state(i) === want, `page ${i + 1}: ${state(i)}, want ${want} (top ${pageTop(i) - y} of vh ${VH})`);
      if (want === "idle") ok(Number(st(i).opacity) === 0, `idle page ${i + 1} visible`);
    });
    seconds(PT + TAU5); // the current Stop plays a whole job (T + exit), then the lift settles
    ok(isRest(4), `page 5 not REST at its stop: ${st(4).transform}`);
    toOff(); frames(2);
    ok(rafQ.size === 0, "toggled back off but a rAF is queued");
    pagesFinished("toggled twice");
  });
} else if (!["on-mid", "jump", "restore", "restore-late"].includes(mode)) {
  check("5 play: idle at Y 0 (hidden by opacity only); printed and flat after T at .9·vh; REST at centre .5·vh; flat again when scrolled back", () => {
    frames(2);
    pagesEl().forEach((pg, i) => {
      ok(state(i) === "idle" && Number(st(i).opacity) === 0 && st(i).transform !== "none", `page ${i + 1} at Y 0: ${state(i)} ${st(i).opacity} ${st(i).transform}`);
      const h = hidden(pg.querySelector("p"));
      ok(!h, `idle page ${i + 1} hidden by display/visibility on ${h?.className || h?.tagName}`);
    });
    // TL5: a page starts at its Stop at rest (the Director's enter row), not on a scroll threshold; mid-way it is still idle
    Y = pageTop(0) - .9 * VH; seconds(1);
    ok(state(0) === "idle", `page 1 off its Stop: ${state(0)}`);
    Y = stopOf(0); seconds(.5);
    ok(state(0) === "play", `page 1 at its Stop at rest: ${state(0)}`);
    seconds(PT + TAU5);
    ok(state(0) === "done" && isRest(0), `page 1 at its Stop after T + exit: ${state(0)} ${st(0).transform} / ${st(0).opacity}`);
    Y = pageTop(0) - .9 * VH; seconds(1);
    ok(state(0) === "done" && isFlat(0), `page 1 scrolled back: ${state(0)} ${st(0).transform} / ${st(0).opacity}`);
  });
  check("4b eased scroll: a 2000 px jump turns the margin gears gradually, then lands exactly", () => {
    Y = 0; seconds(2);
    ok(spin0() === poseAt(0), `not settled at 0: ${spin0()}`);
    Y = 2000; frames(1);
    const a = parseFloat(spin0().slice(7)), z = parseFloat(poseAt(2000).slice(7));
    ok(a > 0 && a < z * .3, `after one frame the gear is at ${a}° of ${z}°: not eased`);
    frames(150);
    ok(spin0() === poseAt(2000), `did not land: ${spin0()} vs ${poseAt(2000)}`);
    Y = 0; seconds(2);
  });
}

if (mode === "on-mid") {
  check("6 on-mid: on the first frame the Stops above page 4 are done, page 4 plays at once, the rest idle; none vanishes after being shown", () => {
    frames(2); // the seed's play writes its start frame (p 0) in the first frame
    const y = Y;
    pagesEl().forEach((_, i) => {
      const want = i < 3 ? "done" : i === 3 ? "play" : "idle";
      ok(state(i) === want, `page ${i + 1}: ${state(i)}, want ${want} (top ${pageTop(i) - y})`);
    });
    const seen = new Set();
    for (let k = 0; k < 400; k++) {
      Y = y + 120 * Math.sin(k / 40); frames(1);
      pagesEl().forEach((_, i) => { const o = Number(st(i).opacity); if (o > 0) seen.add(i); else ok(!seen.has(i), `page ${i + 1} went back to opacity 0`); });
    }
    return "pages 1-3 done, page 4 playing at load";
  });
}

if (mode === "on" || mode === "seams") {
  check("8 replay: idle knob reads Print and starts the page; printed knob reads Replay, drops p to 0 and keeps focus; REST again by T + 5τ", () => {
    Y = 0; seconds(1);
    const j = pagesEl().findIndex((_, i) => state(i) === "idle"), n = j + 1, k = knobs()[j];
    ok(state(j) === "idle" && k.getAttribute("aria-label") === `Print page ${n}`, `idle label: ${k.getAttribute("aria-label")}`);
    k.click(); frames(2);
    ok(state(j) === "play" && k.getAttribute("aria-label") === `Replay page ${n}`, `after Print: ${state(j)} ${k.getAttribute("aria-label")}`);
    Y = stopOf(j); seconds(PT + TAU5);
    ok(state(j) === "done" && isRest(j), `page ${n} not REST: ${st(j).transform}`);
    k.focus(); k.click(); frames(1);
    ok(Number(st(j).opacity) < .05 && state(j) === "play" && k.getAttribute("aria-label") === `Replay page ${n}`, `after Replay: ${st(j).opacity} ${state(j)}`);
    ok(d.activeElement === k, "focus left the knob");
    ok(!pagesEl()[j].querySelector(".mark").classList.contains("inked"), "replay kept the stamp inked");
    seconds(PT + TAU5 + 2 / 60); // PT1: T + exit (7.6 s) falls between 60 Hz frames, so the 5τ catch-up can end a frame later
    ok(isRest(j) && pagesEl()[j].querySelector(".mark").classList.contains("inked"), `not REST after the replay: ${st(j).transform}`);
    if (root.classList.contains("labels")) {
      const tags = [...sheets()[j].querySelectorAll("text.lb-tag")].map(t => t.textContent), count = pre => tags.filter(t => t.startsWith(pre)).length;
      const folder = !!sheets()[j].querySelector(".of-folder");
      for (const [pre, want] of [[`P${n} head`, 1], [`P${n} feed rollers`, 1], [`P${n} arm`, 1], [`P${n} folder`, folder ? 1 : 0]]) ok(count(pre) === want, `${pre}: ${count(pre)} tags after the replay`);
      return `page ${n}; tags kept after the rebuild`;
    }
    return `page ${n}`;
  });
  check("9 tap: a 3 px tap starts an idle page; 20 px doesn't; on a knob the tap path doesn't run", () => {
    Y = 0; seconds(1);
    tap(texts()[9], 3); frames(2);
    ok(state(9) === "play", `3 px tap: page 10 ${state(9)}`);
    tap(texts()[8], 20); frames(2);
    ok(state(8) === "idle", `20 px drag started page 9`);
    tap(knobs()[8], 1); frames(2); // page 9 is still idle; the knob's own click is check 8
    ok(state(8) === "idle", "a pointer tap on a knob started page 9 through the tap path");
  });
  if (mode !== "seams") check("T4 map on the Director (real map; seams runs a spy, S5 covers it): blank at the hero; at its Stop at rest it plays to the base fit; Off shows the end state at once; back On un-prints it below the reader", () => {
    const fig = d.querySelector("#message > figure.map"), a = () => (fig.getBoundingClientRect().width / 1000).toFixed(4);
    const atEnd = () => [...fig.querySelectorAll(".mp-pl")].every(e => e.getAttribute("transform") === `matrix(${a()} 0 0 ${a()} 0.00 0.00)`);
    Y = 0; seconds(1); ok(!atEnd() && fig.querySelector("button.rp").getAttribute("aria-label") === "Play the map", `printed or not idle at the hero: atEnd ${atEnd()}, label ${fig.querySelector("button.rp").getAttribute("aria-label")}, Y ${Y}, fig top ${fig.getBoundingClientRect().top}`);
    const top = fig.getBoundingClientRect().top + Y; Y = Math.round(top + (FIG - VH) / 2); seconds(.5);
    ok(!atEnd() && fig.querySelector("button.rp").getAttribute("aria-label") === "Replay the map", "did not start at its Stop at rest");
    seconds(13); ok(atEnd(), "not at the base fit after T");
    toOff(); ok(atEnd(), "Off: not the end state"); toOn(); Y = 0; seconds(1); ok(!atEnd(), "On at the hero: still printed");
  });

}

if (mode === "restore" || mode === "restore-late") {
  const late = mode === "restore-late";
  check(late ? "R2 a scroll after the restore window (no input) runs the rules: page 4 plays, nothing re-seeds"
             : "R1 late restore: a scroll in the first .5 s with no input re-seeds at the restored y (page 4 REST at once); a second one doesn't", () => {
    frames(late ? 40 : 3);
    ok(state(3) === "idle", `page 4 at Y 0: ${state(3)}`);
    Y = stopOf(3); w.dispatchEvent(new w.Event("scroll")); frames(2);
    frames(60); // TL5: no re-seed; the Director's transit rules: the Stops passed are done, the one landed on plays after rest
    ok(state(3) === "play", `page 4: ${state(3)}`);
    // a Stop passed (fully above the view) is done; a partly visible one stays idle until its own Stop (trigger-core: IDLE -> DONE only when passed)
    for (let i = 0; i < 3; i++) ok(state(i) === (pageTop(i) + PAGE < Y ? "done" : "idle"), `page ${i + 1}: ${state(i)}`);
    ok(state(0) === "done" && state(1) === "done", "pages 1-2 not done");
    if (late) return;
    Y = stopOf(6); w.dispatchEvent(new w.Event("scroll")); frames(60);
    ok(state(6) === "play", `a second early scroll: page 7: ${state(6)}`);
  });
}

if (mode === "jump") { // fresh, so no earlier check has printed the pages above
  check("7 jump: scrollTo page 8's stop from Y 0; pages above end printed at REST, none plays above the viewport; on-screen pages reach REST by T + 5τ", () => {
    frames(2);
    const n0 = S()?.scenes.length ?? 0;
    w.dispatchEvent(new w.Event("wheel")); // user input: the jump's scroll event is not a restore
    Y = stopOf(7); w.dispatchEvent(new w.Event("scroll")); frames(120);
    ok(state(7) === "play", `page 8 re-seeded instead of playing: ${state(7)}`);
    pagesEl().forEach((_, i) => { if (pageTop(i) + PAGE < Y) ok(state(i) === "done" && isRest(i), `page ${i + 1} above: ${state(i)} ${st(i).transform}`); });
    if (S()) for (const { frame, scene } of S().scenes.slice(n0))
      for (const pl of scene.plays) ok(pageTop(pl.i) + PAGE >= frame.y, `page ${pl.i + 1} played above the viewport at y ${frame.y.toFixed(0)}`);
    seconds(PT + TAU5);
    for (let i = 0; i <= 7; i++) if (i === 7 || pageTop(i) + PAGE < Y) ok(isRest(i), `page ${i + 1} not REST after T + 5τ: ${state(i)} ${st(i).transform}`); // a partly visible page above stays idle (not passed)
    const started = pagesEl().map((_, i) => i).filter(i => state(i) === "done" && pageTop(i) + PAGE >= Y);
    return `on-screen pages that played: ${started.map(i => i + 1).join(", ")}${S() ? `; ${S().scenes.length - n0} scenes spied` : ""}`;
  });
}

if (!reduce) {
  check(`10 knobs: ${N} visible with motion on; display none under html.still and html.printing; print CSS hides .rp and .controls`, () => {
    ok(knobs().length === N && knobs().every(k => w.getComputedStyle(k).display !== "none"), "knobs missing or hidden");
    root.classList.add("still"); ok(knobs().every(k => w.getComputedStyle(k).display === "none"), "shown under html.still"); root.classList.remove("still");
    root.classList.add("printing"); ok(knobs().every(k => w.getComputedStyle(k).display === "none"), "shown under html.printing"); root.classList.remove("printing");
    const print = read("base.css").match(/@media print\s*\{([\s\S]*?)\n\}/)[1];
    ok(/\.controls/.test(print) && /\.rp\b/.test(print) && /@media print\s*\{\s*\.rp\s*\{\s*display:\s*none/.test(read("replay.css")), "print hide list");
    knobs().forEach((k, i) => ok(k.style.left.endsWith("px") && k.style.top.endsWith("px"), `knob ${i + 1} not placed`));
  });
  check("12 resize mid-play: measure() runs, the page's clock carries on (no reset)", () => {
    Y = 0; seconds(1);
    const i = 9;
    if (state(i) !== "play") knobs()[i].click();
    frames(30);
    ok(state(i) === "play", `page ${i + 1} not playing (${state(i)})`);
    const before = rpTurns(i);
    clientW = VW + 7; w.dispatchEvent(new w.Event("resize"));
    ok(rpTurns(i) === before, "measure() moved the clock");
    frames(30);
    ok(state(i) === "play" && rpTurns(i) > before, `after resize: ${state(i)} ${rpTurns(i)} vs ${before}`);
    clientW = VW; w.dispatchEvent(new w.Event("resize"));
    return `turns ${before.toFixed(3)} -> ${rpTurns(i).toFixed(3)}`;
  });
}

check("13 controls: Motion in nav.controls (order 2), L's switch outside; .controls fixed bottom-right; print hides .controls", () => {
  const nav = d.querySelector('nav.controls[aria-label="Card controls"]');
  ok(nav && nav.contains(btn) && !nav.querySelector(".lb-switch"), "controls content");
  const lb = d.querySelector(".lb-switch");
  ok(!lb || lb.parentElement === d.body, "Labels switch not on body");
  const css = read("base.css").replace(/\/\*[\s\S]*?\*\//g, "");
  const rule = sel => css.match(new RegExp(`(?:^|\\n)${sel.replace(".", "\\.")}\\s*\\{([^}]*)\\}`))?.[1] ?? "";
  ok(!/position:\s*fixed/.test(rule(".motion-toggle")) && /order:\s*2/.test(rule(".motion-toggle")), `.motion-toggle: ${rule(".motion-toggle")}`);
  ok(/position:\s*fixed/.test(rule(".controls")) && /right:\s*12px/.test(rule(".controls")), `.controls: ${rule(".controls")}`);
  ok(/max-width:\s*479\.98px/.test(read("labels.css")), "L's switch is not icon-only below 480 px");
});

check("14 folds: every data-fold has 2–3 names, one O slot per name (seams, jump: O is a spy); figure.map is followed by .lights and the NL sheet", () => {
  texts().forEach((p, i) => {
    const names = p.dataset.fold.trim().split(/\s+/);
    ok(names.length >= 2 && names.length <= 3, `page ${i + 1}: ${names.length} names`);
    if (mode === "seams" || mode === "jump") return; // both lay the seam fixtures (the O spy) over the copy
    const slots = [...sheets()[i].querySelectorAll(".op-pg .op-slot")].map(el => el.getAttribute("data-label").split(" · ")[2]);
    ok(slots.length === names.length && [...slots].sort().join() === [...names].sort().join(), `page ${i + 1}: O slots ${slots} vs ${names}`);
  });
  const fig = d.querySelector("#message > figure.map"), a = fig.nextElementSibling, b = a?.nextElementSibling;
  ok(fig.previousElementSibling.matches(".lights") && a?.matches(".lights") && b?.matches(".sheet") && b.querySelector("p").textContent.startsWith("In October 2024"), "figure order");
});

if (mode === "seams") {
  const s = S();
  check("S1 next: from the hero each press (the Director's next) reaches the next Stop in order, a page's or the map's (one map); the page it reaches plays and is REST after T + exit + 5τ; the card's end does nothing", () => {
    Y = 0; seconds(1);
    const seen = [];
    for (let k = 0; k < N + 3; k++) {
      const before = pagesEl().map((_, j) => state(j));
      const r = s.host.next(); if (!r) break;
      const i = s.host.stopOf(r.machine).i; seen.push(i);
      seconds(1); // the glide
      // a page already DONE (printed by an earlier check) stays done; an idle one starts when Continue arrives
      if (i !== "map") { ok(state(i) === (before[i] === "idle" ? "play" : "done"), `page ${i + 1} (was ${before[i]}) after Continue arrived: ${state(i)}`); seconds(PT + TAU5); ok(isRest(i), `page ${i + 1} not REST at its Stop`); }
    }
    const pg = seen.filter(x => x !== "map");
    ok(seen.filter(x => x === "map").length === 1 && pg.length >= N - 1 && pg.every((x, j) => x === j), `walk ${seen.join(",")}`);
    ok(s.host.next() === null, "a press at the card's end moved");
  });
  check("S2 host: the lever's cancels on resize, Motion toggle and beforeprint", () => {
    Y = 0; seconds(1);
    const c0 = s.cancels;
    clientW = VW + 3; w.dispatchEvent(new w.Event("resize")); ok(s.cancels > c0, "no cancel on resize");
    const c1 = s.cancels; toOff(); ok(s.cancels > c1, "no cancel on toggle"); toOn();
    const c2 = s.cancels; w.dispatchEvent(new w.Event("beforeprint")); ok(s.cancels > c2, "no cancel on beforeprint"); w.dispatchEvent(new w.Event("afterprint"));
    clientW = VW; w.dispatchEvent(new w.Event("resize"));
    seconds(2);
  });
  check("S3 scene: plays holds exactly the playing pages (p in [0, .72), bed = [cx, top + h − ys]); focus = coverAt; plays empty while still", () => {
    Y = 0; seconds(1);
    knobs()[4].click(); knobs()[6].click(); frames(30);
    const { frame, scene } = s.scenes.at(-1), playing = pagesEl().map((_, i) => i).filter(i => state(i) === "play");
    // instead of .sort() (string order: 11 before 4, wrong once a page index reaches 10) -> numeric (kids split, 2026-11-27)
    ok(JSON.stringify(scene.plays.map(p => p.i).sort((a, b) => a - b)) === JSON.stringify(playing), `plays ${scene.plays.map(p => p.i)} vs ${playing}`);
    for (const p of scene.plays) {
      ok(p.p >= 0 && p.p < END && p.kind === texts()[p.i].dataset.machine && Number.isFinite(p.t0), `play ${JSON.stringify(p)}`);
      ok(p.bed[0] === clientW / 2 && Math.abs(p.bed[1] - (pageTop(p.i) + PAGE - frame.y)) < 1e-6, `bed ${p.bed}`);
    }
    const boxes = pagesEl().map((_, i) => ({ top: pageTop(i), h: PAGE }));
    ok(scene.focus === coverAt(boxes, frame.y, VH), `focus ${scene.focus}`);
    toOff();
    ok(s.scenes.at(-1).scene.plays.length === 0 && s.scenes.at(-1).scene.focus === 0, "plays while still");
    toOn(); frames(2);
  });
  check("S4 origami seam: write(vw) before the first page read in each measure(); part({back, front, persp}) once per page build while on; off: no folder", () => {
    s.log.length = 0; roCallbacks.forEach(cb => cb([]));
    const iw = s.log.findIndex(x => x.startsWith("write")), ir = s.log.indexOf("read");
    ok(iw >= 0 && ir > iw, `log ${s.log.slice(0, 5)}`);
    if (state(1) === "idle") { knobs()[1].click(); frames(2); } // an idle page's knob only starts it; a replay (knob on a started page) rebuilds the parts
    const p0 = s.parts; knobs()[1].click(); frames(1); ok(s.parts === p0 + 1, "part() not called on the rebuild");
    const L = s.layers, sh = sheets()[1];
    ok(L && L.back === sh.querySelector(".rig.back") && L.front === sh.querySelector(".rig.front") && L.persp === sh.querySelector(".persp"), "part() layers are not {back, front, persp}");
    const p1 = s.parts; s.setOrigami(false);
    ok(s.parts === p1 && !d.querySelector(".of-folder"), "folder built while off");
    s.setOrigami(true);
    ok(s.parts === p1 + N, `part() calls on: ${s.parts - p1}`);
    frames(2);
  });
  check("S5 map seam (M): createMap(figure, host) with host.play(); the Director binds the figure (class stop), reads its width per measure and writes its pose (p 0 at the seed, p 1 in still, none at rest)", () => {
    const L = s.mapLog;
    ok(s.figure?.matches("figure.map") && typeof s.mapHost?.play === "function", "host");
    ok(s.figure.classList.contains("stop"), "figure not bound as a Stop");
    const ps = L.filter(x => x[0] === "p"); // p1: still (Off, print); in between: S1's Continue played the map
    ok(L.includes("read") && ps[0] === "p0" && ps.includes("p1") && ps.every(x => Number.isFinite(+x.slice(1)) && +x.slice(1) >= 0 && +x.slice(1) <= 1), `log ${L.slice(0, 6)}`);
    const n0 = L.length; frames(3); ok(L.length === n0, `an idle map was written: ${L.slice(n0)}`);
  });
}

check("15 print: still render, nothing queued; aria, label and scroll untouched; restored after", () => {
  const aria = btn.dataset.state, lab = label(), y = Y, q = rafQ.size;
  for (const [how, on, off] of [["events", () => w.dispatchEvent(new w.Event("beforeprint")), () => w.dispatchEvent(new w.Event("afterprint"))],
                                ["matchMedia fallback", () => mqListeners.print({ matches: true }), () => mqListeners.print({ matches: false })]]) {
    on();
    ok(root.classList.contains("printing") && rafQ.size === 0, `${how}: not printing or rAF queued`);
    pagesFinished(`print ${how}`);
    ok(btn.dataset.state === aria && label() === lab && Y === y, `${how}: toggle or scroll changed`);
    off();
    ok(!root.classList.contains("printing") && rafQ.size === q, `${how}: not restored (${rafQ.size} rAF)`);
  }
});

// O's switch at card level (design/O.md §8 P14; seams and jump spy on O). The 4-name typo page keeps 3 slots.
if (mode !== "seams" && mode !== "jump") check("14o origami switch: holders and arms on; off clears them; on brings them back; still shows every item with no rAF (also off -> on while still); replay clears a holder's items", () => {
  const sw = d.querySelector(".controls .op-switch"), q = s => d.querySelectorAll(s).length;
  const arms = () => q("g.op-arm"), pgs = () => q(".op-pg"), folders = () => q(".of-folder"), shown = () => [...d.querySelectorAll(".op-item")].every(el => !hidden(el));
  ok(sw && sw.parentElement.firstElementChild === sw && sw.getAttribute("role") === "switch", "O's switch is not first in .controls");
  ok(pgs() === N && arms() === folders() && arms() > 0 && !q("span.fold"), `on: ${pgs()} holders, ${arms()} arms, ${folders()} folders`);
  if (mode === "typo") ok(sheets()[0].querySelectorAll(".op-slot").length === 3, "a 4-name list does not keep 3 slots");
  const still0 = root.classList.contains("still");
  if (!still0) {
    const i = [...Array(N).keys()].find(j => state(j) === "done" && sheets()[j].querySelector(".op-item.on"));
    if (i !== undefined) { knobs()[i].click(); ok(!sheets()[i].querySelector(".op-item.on"), `replay left page ${i + 1}'s items on`); }
  }
  sw.click();
  ok(!pgs() && !arms() && !folders() && root.classList.contains("no-origami") && sw.getAttribute("aria-checked") === "false", `off: ${pgs()} ${arms()} ${folders()}`);
  sw.click();
  ok(pgs() === N && arms() === folders() && !root.classList.contains("no-origami"), `on again: ${pgs()} holders, ${arms()} arms`);
  if (!still0) toOff();
  ok(root.classList.contains("still") && rafQ.size === 0 && shown(), `still, O on: rAF ${rafQ.size}, every item shown ${shown()}`);
  sw.click();
  ok(!q(".op-item") && rafQ.size === 0, "still, O off: items left or rAF queued");
  sw.click();
  ok(pgs() === N && shown() && [...d.querySelectorAll("g.op-arm")].every(hidden) && rafQ.size === 0, `still, off -> on: ${pgs()} holders, shown ${shown()}, rAF ${rafQ.size}`);
  if (!still0) { toOn(); frames(2); }
});

if (mode === "debug") {
  check("debug: G.debugPts drawn on every page; a tilted page is measured untransformed", () => {
    const fronts = [...d.querySelectorAll(".rig.front")];
    ok(fronts.length === N && fronts.every(f => f.querySelectorAll(".debug circle").length > 0), "debug points missing");
    const ys = () => [...fronts[2].querySelectorAll(".debug circle")].map(c => +c.getAttribute("cy"));
    const before = ys();
    pagesEl()[2].style.transform = "rotateX(60deg)";
    roCallbacks.forEach(cb => cb([]));
    ok(JSON.stringify(ys()) === JSON.stringify(before), `M read through the tilt: ${before} -> ${ys()}`);
  });
}
if (mode === "perf") {
  check("8p ?perf fills window.__cardPerf", () => {
    const logs = [], log = console.log;
    console.log = (...a) => { logs.push(a.join(" ")); };
    try { frames(120); intervals[0].f(); intervals[0].f(); } finally { console.log = log; }
    const P = w.__cardPerf ?? G.__cardPerf;
    ok(P && P.version === 1 && P.rows.length === 2 && P.rows[0].frames > 0 && P.totals.frames >= 120, `__cardPerf ${JSON.stringify(P?.rows)}`);
    ok(d.querySelector("body > .perf"), "no overlay");
  });
} else check("8n no ?perf: no __cardPerf, no overlay", () => ok(w.__cardPerf === undefined && G.__cardPerf === undefined && !d.querySelector(".perf"), "perf is on without ?perf"));

check("end: still no exceptions or console errors", () => ok(!errors.length, errors.join(" | ")));
console.warn = origWarn; console.error = origError;
process.exit(failed ? 1 : 0);
