// Component F checks (design/F.md "Checks"). Run: node checks/ornament.check.mjs
// JSDOM_DIR=<a dir whose node_modules has jsdom, outside public/> adds markup parsing and createArm's DOM writes;
// LUCIDE_DIR=<an unpacked lucide-static@0.460.0 tarball's package/ dir> adds a byte-for-byte compare of the copied
// icons and LICENSE. Geometry comes from C's real rigGeom; expectations are worked out here, not read back from F.
import fs from "node:fs";
import { createRequire } from "node:module";
import { rigGeom, createCycle } from "../public/page.js";
import { HEADS, headRig } from "../public/heads.js";
import { boxOf } from "../public/svg.js";
import { GLYPHS, glyphSVG, armRig, createArm, lightsGeom, lightsSVG } from "../public/ornament.js";
import { orn as O, cycle as C } from "../public/cfg.js";

const pub = new URL("../public/", import.meta.url), read = f => fs.readFileSync(new URL(f, pub), "utf8");
let failed = 0;
function check(name, fn) {
  try { const note = fn(); console.log(`PASS ${name}${note ? ` (${note})` : ""}`); }
  catch (e) { failed++; console.log(`FAIL ${name}: ${e.message}`); }
}
const ok = (cond, msg) => { if (!cond) throw new Error(msg); };
const JSDOM_DIR = process.env.JSDOM_DIR, LUCIDE_DIR = process.env.LUCIDE_DIR;
const dom = JSDOM_DIR && new (createRequire(`${JSDOM_DIR}/`)("jsdom").JSDOM)("<!doctype html><body></body>");
const NAMES = ["star", "snowflake", "holly-cog", "bell", "bauble", "tree-pine", "gift"]; // DESIGN-v3 §4
const LUCIDE = ["star", "snowflake", "bell", "tree-pine", "gift"];
const SCREENS = [[390, 844], [1280, 900], [430, 932], [768, 1024], [844, 390]], HS = [150, 200, 260, 320, 380, 450, 520];
const within = (p, [a, b]) => p <= a ? 0 : p >= b ? 1 : (p - a) / (b - a);
const phAt = p => Object.fromEntries(Object.entries(C.phases).map(([k, w]) => [k, within(p, w)]));
const PH = (stamp, o = {}) => ({ feed: 1, print: 1, stamp, turn: 0, fold: 1, drop: 0, ...o });
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]], len = v => Math.hypot(...v);

// M as card.js measures a page in its flow stage (C5 §3): stageW = vw, the rig rigUp px above the stage top, page 8 px in. tokens.css --page-pad.
function measure(vw, vh, H) {
  const W = Math.min(vw - 32, 620), pad = vw <= C.narrow ? [20, 20] : [30, 24];
  return { stageW: vw, stageH: C.rigUp + H + 16, vh, top: C.rigUp + 8, left: (vw - W) / 2, W, H, pLeft: pad[0], pTop: pad[1],
           pW: W - 2 * pad[0], pH: H - 2 * pad[1], rows: 5, chars: 100 };
}
function* pages(screens = SCREENS) {
  for (const [vw, vh] of screens) for (const H of HS) for (const feed of Object.keys(C.feeds)) {
    const M = measure(vw, vh, H), G = rigGeom(M, feed);
    yield { M, G, tag: `${vw}x${vh} H${H} ${feed}` };
  }
}
const quadOf = (G, x0, y0, w, h, pose) => [[x0, y0], [x0 + w, y0], [x0 + w, y0 + h], [x0, y0 + h]].map(([x, y]) => G.proj(x, y, pose).slice(0, 2));
const Qquad = (M, G, pose) => quadOf(G, M.pLeft, M.pTop, M.pW, M.pH, pose);
function inPoly(p, poly) { // strictly inside a convex quad (either winding)
  let sign = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], c = (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
    if (Math.abs(c) < 1e-9) return false;
    if (sign && Math.sign(c) !== sign) return false;
    sign = Math.sign(c);
  }
  return true;
}
const seg = (a, b, n = 12) => Array.from({ length: n + 1 }, (_, i) => [a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]);
// Every drawn point of the arm in a state (stage px): bracket corners, links, elbow gear rim, hand die and handle.
function armPts(rig, a, withBracket = true) {
  const { S, b, C: c, hh, sc } = rig, gr = 1.1 * sc * 6, off = sub(a.P, c);
  const bracket = withBracket ? [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [S[0] + u * b / 2, S[1] + v * b / 2]) : [];
  const gear = Array.from({ length: 16 }, (_, i) => [a.E[0] + gr * Math.cos(i * Math.PI / 8), a.E[1] + gr * Math.sin(i * Math.PI / 8)]);
  const die = rig.face.flatMap(p => [[p[0] + off[0], p[1] + off[1]], [p[0] + off[0], p[1] + off[1] - 3 * rig.k]]);
  return [...bracket, ...seg(S, a.E), ...seg(a.E, a.T), ...gear, ...die, ...seg(a.T, [a.T[0], a.T[1] + hh], 4)].map(([x, y]) => [x, y + a.dy]);
}
const STAMPS = Array.from({ length: 401 }, (_, i) => i / 400);

check("1 registry: the 7 §4 names, 24-unit viewBox, currentColor 2-unit stroke; customs tagged", () => {
  ok(JSON.stringify(Object.keys(GLYPHS)) === JSON.stringify(NAMES), `names ${Object.keys(GLYPHS)}`);
  const html = read("index.html"), used = [...html.matchAll(/data-glyph="([^"]+)"/g)].map(m => m[1]);
  ok(used.length === 12 && used.every(n => n in GLYPHS), `index.html data-glyph ${used}`); // 12 pages (DECISIONS-v4 D1; kids split 2026-11-27)
  for (const n of NAMES) {
    const s = glyphSVG(n);
    ok(/viewBox="0 0 24 24"/.test(s) && /stroke="currentColor"/.test(s) && /stroke-width="2"/.test(s) && /fill="none"/.test(s), `${n}: ${s.slice(0, 120)}`);
    ok(!/#[0-9a-f]{3,6}\b|rgb\(/i.test(s) && !/NaN|undefined/.test(s), `${n}: a fixed colour or bad number`);
    ok(GLYPHS[n].src === (LUCIDE.includes(n) ? "lucide" : "custom"), `${n}: tagged ${GLYPHS[n].src}`);
    if (dom) {
      const box = dom.window.document.createElement("div");
      box.innerHTML = glyphSVG(n);
      ok(box.firstElementChild?.tagName.toLowerCase() === "svg" && box.querySelectorAll("path,line,rect,circle").length >= 1, `${n}: no shapes parsed`);
      for (const f of box.querySelectorAll("[fill]:not(svg)")) ok(f.getAttribute("fill") === "currentColor", `${n}: fill ${f.getAttribute("fill")}`);
    }
  }
  const src = read("ornament.js");
  ok(/custom, not Lucide: a holly/.test(src) && /custom, not Lucide: a bauble/.test(src), "custom glyphs not tagged in the source");
  return dom ? "parsed in jsdom" : "SKIP parse (set JSDOM_DIR)";
});

check("2 attribution: ISC LICENSE with both copyright lines, version and icon names", () => {
  const src = read("ornament.js"), head = src.slice(0, src.indexOf("import "));
  for (const s of ["ISC License", "Cole Bemis", "Lucide Contributors", "Permission to use, copy, modify, and/or distribute", "lucide-static@0.460.0", ...LUCIDE])
    ok(head.includes(s), `header lacks "${s}"`);
  if (!LUCIDE_DIR) return "SKIP tarball compare (set LUCIDE_DIR)";
  const lic = fs.readFileSync(`${LUCIDE_DIR}/LICENSE`, "utf8").trimEnd().split("\n").map(l => l ? `// ${l}` : "//").join("\n");
  ok(head.includes(lic), "header LICENSE differs from the tarball's");
  ok(JSON.parse(fs.readFileSync(`${LUCIDE_DIR}/package.json`, "utf8")).version === "0.460.0", "tarball is not 0.460.0");
  for (const n of LUCIDE) {
    const file = fs.readFileSync(`${LUCIDE_DIR}/icons/${n}.svg`, "utf8"), els = GLYPHS[n].body.match(/<[^>]+\/>/g);
    const want = file.split("\n").filter(l => /^ {2}<\w/.test(l)).map(l => l.trim());
    ok(JSON.stringify(els) === JSON.stringify(want), `${n}: elements differ from the tarball`);
  }
  return "byte-for-byte vs tarball";
});

// base.css .mark: right/bottom inset and side, wide and narrow.
function markCSS() {
  const css = read("base.css"), wide = css.match(/\.mark \{[^}]*right: ([\d.]+)px; bottom: ([\d.]+)px; width: ([\d.]+)px; height: ([\d.]+)px/);
  const narrow = css.match(/max-width: 420px\) \{ \.mark \{ right: ([\d.]+)px; bottom: ([\d.]+)px; width: ([\d.]+)px; height: ([\d.]+)px/);
  ok(wide && narrow, "base.css .mark rules not found");
  return [wide, narrow].map(m => ({ inset: +m[1], size: +m[3] }));
}
check("3 mark: base.css size = orn.mark, centred on G.glyph; inside the page and clear of the <p> box", () => {
  const [wide, narrow] = markCSS();
  ok(wide.size === O.mark.size && narrow.size === O.mark.sizeNarrow, `CSS ${wide.size}/${narrow.size} vs cfg ${O.mark.size}/${O.mark.sizeNarrow}`);
  ok(C.markInset[0] === wide.inset + wide.size / 2 && C.markInset[1] === narrow.inset + narrow.size / 2, `markInset ${C.markInset}`);
  let n = 0;
  for (const [vw, vh] of [[390, 844], [1280, 900]]) for (const H of HS) {
    const M = measure(vw, vh, H), G = rigGeom(M, "left"), s = G.narrow ? O.mark.sizeNarrow : O.mark.size, [gx, gy] = G.glyph;
    const [x0, y0, x1, y1] = [gx - s / 2, gy - s / 2, gx + s / 2, gy + s / 2];
    ok(x0 >= 0 && y0 >= 0 && x1 <= M.W && y1 <= M.H, `${vw} H${H}: mark ${x0},${y0}..${x1},${y1} outside the page`);
    ok(x0 >= M.pLeft + M.pW || y0 >= M.pTop + M.pH, `${vw} H${H}: mark overlaps the <p> box`);
    ok(M.W - x1 >= 2 && M.H - y1 >= 2, `${vw} H${H}: less than 2 px spare`);
    n++;
  }
  return `${n} pages`;
});

check("4 contact: face centre on C at contact; shoulder band and bracket clear at 390x844; reach; elbow continuous; never over text", () => {
  let n = 0, worstC = 0;
  for (const { M, G, tag } of pages()) {
    const rig = armRig(G), a = rig.at(PH(O.arm.contact)), off = sub(a.P, rig.C);
    const face = rig.face.map(p => [p[0] + off[0], p[1] + off[1]]), cen = [face.reduce((s, p) => s + p[0], 0) / 4, face.reduce((s, p) => s + p[1], 0) / 4];
    const [cx, cy] = G.proj(...G.glyph), e = len(sub(cen, [cx, cy]));
    worstC = Math.max(worstC, e);
    ok(e <= .5, `${tag}: stamp centre ${e.toFixed(2)} px off C`);
    const page = quadOf(G, 0, 0, M.W, M.H), R = G.proj(M.W, M.H)[0], q = Qquad(M, G);
    if (M.stageW === 390) {
      const r = len(sub(rig.S, rig.C)) / (2 * rig.l);
      ok(r >= .3 && r <= .9, `${tag}: |S−C| = ${r.toFixed(2)}·(l1+l2)`);
      for (const p of armPts(rig, rig.at(PH(0))).slice(0, 4)) ok(!inPoly(p, page) && p[0] > R, `${tag}: bracket corner ${p} on the flat page`);
    }
    let prev = null, prevE = null;
    for (const s of STAMPS) {
      const st = rig.at(PH(s)), reach = len(sub(st.T, rig.S));
      ok(reach <= 2 * rig.l - 2 + 1e-9, `${tag}: reach ${reach.toFixed(2)} > l1+l2−2 at stamp ${s}`);
      ok(Math.abs(len(sub(st.E, rig.S)) - rig.l) < 1e-6 && Math.abs(len(sub(st.T, st.E)) - rig.l) < 1e-6, `${tag}: link lengths broken at ${s}`);
      const bend = Math.atan2(...sub(st.E, rig.S).reverse()) - Math.atan2(...sub(st.T, st.E).reverse());
      const w = Math.atan2(Math.sin(bend), Math.cos(bend));
      if (prev != null) ok(Math.abs(w - prev) < .12 && len(sub(st.E, prevE)) < 6, `${tag}: elbow jumps at stamp ${s} (${prev.toFixed(3)} -> ${w.toFixed(3)})`);
      prev = w; prevE = st.E;
      for (const p of armPts(rig, st)) ok(!inPoly(p, q), `${tag}: arm over the text at stamp ${s} (${p.map(v => v.toFixed(1))})`);
      // Flow stage (C5): below the stage foot is the light-string slot before the next page, not the old toggle band; the
      // bed-level margin bracket (centred on bedY) reaches b/2 − 8 = 4 px into it. Bound: half the slot.
      for (const p of armPts(rig, st)) ok(p[1] <= G.stageH + O.lights.h / 2, `${tag}: arm below the stage at stamp ${s}`);
    }
    n++;
  }
  return `${n} pages, worst centre ${worstC.toFixed(3)} px`;
});

check("5 ink: false at contact − ε, true at contact, reversible, written only on change", () => {
  const rig = armRig(rigGeom(measure(390, 844, 260), "left")), c = O.arm.contact;
  ok(!rig.at(PH(c - 1e-9)).inked && rig.at(PH(c)).inked && rig.at(PH(1)).inked && !rig.at(PH(0)).inked, "rig.at(…).inked");
  if (!dom) return "SKIP DOM writes (set JSDOM_DIR)";
  const d = dom.window.document, front = d.createElementNS("http://www.w3.org/2000/svg", "svg"), mark = d.createElement("span");
  let writes = 0;
  const real = mark.classList, cl = { contains: k => real.contains(k), toggle: (k, f) => { writes++; return real.toggle(k, f); },
                                       add: () => { throw new Error("add"); }, remove: () => { throw new Error("remove"); } };
  Object.defineProperty(mark, "classList", { get: () => cl });
  const arm = createArm(front, rigGeom(measure(390, 844, 260), "left"), { mark });
  const seq = [0, .2, c - 1e-6, c, c + .1, 1, 1, c + .2, c - 1e-6, 0, c];
  const want = [false, false, false, true, true, true, true, true, false, false, true];
  seq.forEach((s, i) => { arm.update(PH(s)); ok(real.contains("inked") === want[i], `stamp ${s}: inked ${real.contains("inked")}`); });
  ok(writes === 3, `${writes} class writes for 3 changes`);
  ok(!/NaN|Infinity|undefined/.test(front.innerHTML), "arm markup has a bad number");
  const before = front.innerHTML; arm.update(PH(c)); ok(front.innerHTML === before, "unchanged ph rewrote the arm");
  return "3 writes for 3 changes";
});

check("6 exit: while visible during the turn, no arm point inside the page's projected box at G.poseAt(ph); gone at drop = 1", () => {
  let n = 0;
  for (const { M, G, tag } of pages()) {
    const rig = armRig(G);
    for (let p = C.phases.turn[0]; p <= 1; p += .002) {
      const ph = phAt(p), a = rig.at(ph);
      if (a.o <= 0) continue;
      const pose = G.poseAt(ph), box = quadOf(G, 0, 0, M.W, M.H, pose);
      const xs = box.map(q => q[0]), ys = box.map(q => q[1]);
      for (const [x, y] of armPts(rig, a)) ok(x < Math.min(...xs) || x > Math.max(...xs) || y < Math.min(...ys) || y > Math.max(...ys),
        `${tag}: arm (${x.toFixed(1)}, ${y.toFixed(1)}) inside the page box at p ${p.toFixed(3)}`);
    }
    const end = rig.at(phAt(1));
    ok(end.o === 0 && end.dy < 0, `${tag}: opacity ${end.o} at drop 1`);
    n++;
  }
  return `${n} pages`;
});

check("7 lights: bulbs inside, pitch kept, caps on the wire, colours cycle, deterministic; CSS twinkles only opacity in .lights", () => {
  const css = read("base.css"), slot = +css.match(/--card-lights-h: ([\d.]+)px/)[1];
  ok(slot === O.lights.h, `base.css --card-lights-h ${slot} vs orn.lights.h ${O.lights.h}`);
  const COL = ["red", "green", "gold", "blue"];
  let n = 0;
  for (let w = 320; w <= 1920; w += 37) {
    const g = lightsGeom(w), pitch = w <= C.narrow ? O.lights.pitchNarrow : O.lights.pitch;
    const nums = g.wire.match(/-?[\d.]+/g).map(Number), P = [0, 2, 4, 6].map(i => [nums[i], nums[i + 1]]);
    const bez = t => { let q = P; while (q.length > 1) q = q.slice(1).map((b, i) => [q[i][0] + (b[0] - q[i][0]) * t, q[i][1] + (b[1] - q[i][1]) * t]); return q[0]; };
    const yAt = x => { let lo = 0, hi = 1; for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (bez(m)[0] < x) lo = m; else hi = m; } return bez(lo)[1]; };
    ok(g.bulbs.length >= 1, `${w}: no bulbs`);
    g.bulbs.forEach((b, i) => {
      ok(b.colour === COL[i % 4], `${w}: bulb ${i} ${b.colour}`);
      ok(Math.abs(b.y - yAt(b.x)) <= .5, `${w}: bulb ${i} cap ${Math.abs(b.y - yAt(b.x)).toFixed(2)} px off the wire`);
      const ext = 20 * Math.abs(Math.sin(b.ang)) + 5.6 * Math.cos(b.ang);
      ok(b.x - ext >= 0 && b.x + ext <= w && b.y + 20 <= O.lights.h, `${w}: bulb ${i} outside the string box`);
      if (i) ok(b.x - g.bulbs[i - 1].x >= pitch - 1, `${w}: spacing ${(b.x - g.bulbs[i - 1].x).toFixed(1)} < ${pitch - 1}`);
      ok(b.dur >= O.lights.twinkle[0] && b.dur <= O.lights.twinkle[1] && b.tw >= 0 && b.tw < 4, `${w}: bulb ${i} twinkle ${b.dur}/${b.tw}`);
    });
    const strip = s => s.replace(/orn-l\d+/g, "ID");
    ok(strip(lightsSVG(w)) === strip(lightsSVG(w)) && JSON.stringify(lightsGeom(w)) === JSON.stringify(g), `${w}: not deterministic`);
    n++;
  }
  const ids = Array.from({ length: 9 }, () => lightsSVG(390)).join("").match(/id="[^"]+"/g);
  ok(new Set(ids).size === ids.length, "gradient ids repeat across strings");
  if (dom) {
    const box = dom.window.document.createElement("div");
    box.innerHTML = lightsSVG(390);
    ok(box.querySelectorAll("svg .orn-glow").length === lightsGeom(390).bulbs.length && box.querySelectorAll("radialGradient").length === 4, "lights markup did not parse");
  }
  // ornament.css: every animation rule is inside .lights; keyframes touch opacity only.
  const ocss = read("ornament.css").replace(/\/\*[\s\S]*?\*\//g, "");
  const frames = [...ocss.matchAll(/@keyframes\s+([\w-]+)\s*\{((?:[^{}]*\{[^}]*\})*)\s*\}/g)];
  ok(frames.length === 4, `${frames.length} keyframes`);
  for (const f of frames) for (const decl of f[2].matchAll(/([\w-]+)\s*:/g)) ok(decl[1] === "opacity", `@keyframes ${f[1]} animates ${decl[1]}`);
  const rules = ocss.replace(/@keyframes[^{]*\{(?:[^{}]*\{[^}]*\})*\s*\}/g, "");
  for (const r of rules.matchAll(/([^{}]+)\{([^}]*)\}/g)) if (/animation|transition/.test(r[2]))
    ok(r[1].split(",").every(sel => sel.trim().startsWith(".lights ")), `animation outside .lights: ${r[1].trim()}`);
  return `${n} widths`;
});

check("8 contrast: --orn-ink on --paper-lo ≥ 3:1", () => {
  const all = read("tokens.css") + read("ornament.css"), v = n => all.match(new RegExp(`${n}:\\s*(#[0-9a-f]{6})`, "i"))[1];
  const lum = hex => { const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(x => x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
  const [a, b] = [lum(v("--orn-ink")), lum(v("--paper-lo"))].sort((x, y) => y - x), r = (a + .05) / (b + .05);
  ok(r >= 3, `ratio ${r.toFixed(2)}`);
  return `${r.toFixed(2)}:1`;
});

// D's head as drawn at one moment, part by part, risen by dy: a wheel or gear (centre and r) as its circle, any other part as its box.
function headParts(hr, ph) {
  const h = hr.at(ph);
  return [...hr.frame, ...h.prims].map(p => {
    const o = p.at ?? p.c;
    if (p.raw == null && o && p.r != null) return { c: [o[0], o[1] + h.dy], r: p.r };
    const b = boxOf(p.raw != null ? p.box : p.pts ?? (Array.isArray(p.d) ? p.d : []));
    return { ...b, top: b.top + h.dy, bottom: b.bottom + h.dy };
  });
}
const inPart = ([x, y], b) => b.c ? Math.hypot(x - b.c[0], y - b.c[1]) < b.r : x > b.left && x < b.right && y > b.top && y < b.bottom;
// The pages() heights, plus the one-line signature page (index.html: the type wheel fed from the bottom) at 70–110 px.
function* stampPages() {
  for (const pg of pages()) yield* Object.keys(HEADS).filter(k => !HEADS[k].feeds || HEADS[k].feeds.includes(pg.G.feed)).map(kind => ({ ...pg, kind }));
  for (const [vw, vh] of SCREENS) for (const H of [70, 90, 110]) {
    const M = measure(vw, vh, H), G = rigGeom(M, "bottom");
    yield { M, G, kind: "typewheel", tag: `${vw}x${vh} H${H} bottom` };
  }
}
check("9 heads: through ph.stamp, no arm point inside D's head as drawn at the same moment (every machine each feed allows)", () => {
  let n = 0;
  for (const { G, kind, tag } of stampPages()) {
    const rig = armRig(G), hr = headRig(kind, G);
    for (const s of STAMPS) {
      const parts = headParts(hr, PH(s)), hit = armPts(rig, rig.at(PH(s))).find(p => parts.some(b => inPart(p, b)));
      ok(!hit, `${tag} ${kind}: arm (${hit?.map(v => v.toFixed(1))}) inside the head at stamp ${s}`);
    }
    n++;
  }
  return `${n} page × machine pairs`;
});


// C5 §6: in the flow stage nothing may draw above the stage's rig top (Y 0), or it covers the page above. Every arm point
// over p 0..1 (step .01), while visible (opacity > .01), at 360, 390 and 1280, H 70–520, every feed.
check("10 stage top: every arm point has Y ≥ 0 over p 0..1 while visible (360, 390, 1280; H 70–520; every feed)", () => {
  let n = 0, worst = Infinity, at = "";
  for (const [vw, vh] of [[360, 740], [390, 844], [1280, 900]]) for (const H of [70, 120, 200, 320, 450, 520]) for (const feed of Object.keys(C.feeds)) {
    const cyc = createCycle(measure(vw, vh, H), feed), rig = armRig(cyc.G);
    for (let i = 0; i <= 100; i++) {
      const a = rig.at(cyc.at(i / 100).ph);
      if (a.o <= .01) continue;
      for (const [, y] of armPts(rig, a)) { n++; if (y < worst) { worst = y; at = `${vw} H${H} ${feed} p ${i / 100}`; } }
    }
  }
  ok(worst >= 0, `arm point at Y ${worst.toFixed(1)} (${at})`);
  return `${n} points, highest Y ${worst.toFixed(1)} (${at})`;
});

console.log(failed ? `\n${failed} F check(s) FAILED` : "\nall F checks passed");
process.exit(failed ? 1 : 0);
