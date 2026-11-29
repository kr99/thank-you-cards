// Component M checks (design/M.md r2 §9, plus BRIEF-M-r1's review fixes). Run from /home/user:
//   JSDOM_DIR=/home/user node /mnt/project-files/xmas-card/checks/map.check.mjs
// PUB=<a copy of public/> runs against a mutant copy. JSDOM_DIR adds the DOM checks (M11–M15); skipped without it.
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import fs from "node:fs";
import crypto from "node:crypto";

const pub = process.env.PUB ? pathToFileURL(process.env.PUB.replace(/\/?$/, "/")) : new URL("../public/", import.meta.url);
const Mm = await import(new URL("map.js", pub)), { map: C, core } = await import(new URL("cfg.js", pub));
const { PLATES, MARKS, CALLOUTS } = await import(new URL("mapdata.js", pub));
const { project, views, poseAt, matrixOf, sceneAt, PL } = Mm;
const src = f => fs.readFileSync(new URL(f, pub), "utf8");

let failed = 0;
function check(name, fn) {
  try { const note = fn(); console.log(`PASS ${name}${note ? ` (${note})` : ""}`); }
  catch (e) { failed++; console.log(`FAIL ${name}: ${e.message}`); }
}
const ok = (c, msg) => { if (!c) throw new Error(msg); };
const r1 = v => +v.toFixed(1);
const WS = [314, 344, 620]; // 360, 390, 844/1280 (W 620 for both wide viewports)
const ORDER = ["africa", "greenland", "canada", "mexico", "cuba", "usa", "iceland", "ireland", "gb", "iberia", "scandinavia", "europe", "fr", "nl"];
const inPoly = ([x, y], P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
  const [xi, yi] = P[i], [xj, yj] = P[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
const segX = (p, q, r, s) => cross(p, q, r) * cross(p, q, s) < 0 && cross(r, s, p) * cross(r, s, q) < 0;
const edges = P => P.map((p, i) => [p, P[(i + 1) % P.length]]);
const ptSeg = (p, [a, b]) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy, t = L ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L)) : 0;
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); };
const segSeg = (s, t) => segX(...s, ...t) ? 0 : Math.min(ptSeg(s[0], t), ptSeg(s[1], t), ptSeg(t[0], s), ptSeg(t[1], s));
const rectPts = ([x0, y0, x1, y1]) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const boxGap = (a, b) => Math.max(a[0] - b[2], b[0] - a[2], a[1] - b[3], b[1] - a[3]); // < 0: overlap
const segBox = (s, b) => (inPoly(s[0], rectPts(b)) || inPoly(s[1], rectPts(b))) ? 0 : Math.min(...edges(rectPts(b)).map(e => segSeg(s, e)));
const polysOverlap = (A, B) => inPoly(A[0], B) || inPoly(B[0], A) || edges(A).some(e => edges(B).some(f => segX(...e, ...f)));
const xf = (M, P) => P.map(([x, y]) => [M[0] * x + M[1], M[0] * y + M[2]]);

// ---- M1–M3 data ----
check("M1 data: ≥3 vertices, simple, inside the crop, ≤220 in all, unique ids in draw order", () => {
  ok(JSON.stringify(PLATES.map(p => p.id)) === JSON.stringify(ORDER), "draw order");
  let n = 0;
  for (const p of PLATES) { n += p.pts.length; ok(p.pts.length >= 3, p.id);
    ok(p.pts.every(([lo, la]) => lo >= C.crop.lon[0] && lo <= C.crop.lon[1] && la >= C.crop.lat[0] && la <= C.crop.lat[1]), `${p.id} crop`);
    const E = edges(p.pts); for (let i = 0; i < E.length; i++) for (let j = i + 2; j < E.length; j++) if (!(i === 0 && j === E.length - 1)) ok(!segX(...E[i], ...E[j]), `${p.id} self-intersects`); }
  ok(n <= 220, `${n} vertices`);
  return `${n} vertices`;
});
check("M2 places: cities in their plates, in no other; sea points in none", () => {
  const C2 = { nl: [[4.9, 52.37], [4.49, 52.16]], fr: [[2.35, 48.86]], usa: [[-104.99, 39.74]], canada: [[-79.38, 43.65]], mexico: [[-99.13, 19.43]], cuba: [[-82.38, 23.13]],
    greenland: [[-51.7, 64.18]], iceland: [[-21.9, 64.15]], africa: [[3.06, 36.75], [31.24, 30.04]], iberia: [[-3.7, 40.42]], gb: [[-.13, 51.5]], ireland: [[-6.26, 53.35]],
    scandinavia: [[10.75, 59.91]], europe: [[13.4, 52.52], [12.5, 41.9]] };
  for (const [id, pts] of Object.entries(C2)) for (const q of pts) { const hits = PLATES.filter(p => inPoly(q, p.pts)).map(p => p.id); ok(hits.length === 1 && hits[0] === id, `${q} in ${hits}`); }
  for (const q of [[-40, 40], [-90, 25], [-85, 60], [3, 56], [-4, 45.5], [18, 35]]) ok(!PLATES.some(p => inPoly(q, p.pts)), `sea ${q}`);
  for (const k of MARKS) ok(inPoly([k.lon, k.lat], PLATES.find(p => p.id === k.plate).pts), k.id);
});
check("M3 tiling: raster .2°: overlap ≤ 2% of the smaller plate; listed borders share ≥ 2 vertices", () => {
  const cnt = {}, both = {};
  for (let lo = -128; lo < 34; lo += .2) for (let la = 14; la < 72; la += .2) { const h = PLATES.filter(p => inPoly([lo + .1, la + .1], p.pts)).map(p => p.id);
    for (const id of h) cnt[id] = (cnt[id] || 0) + 1; if (h.length > 1) both[h.join()] = (both[h.join()] || 0) + 1; }
  for (const [k, v] of Object.entries(both)) { const [a, b] = k.split(","); ok(v <= .02 * Math.min(cnt[a], cnt[b]), `${k} ${v}`); }
  const P = Object.fromEntries(PLATES.map(p => [p.id, p.pts.map(String)]));
  for (const [a, b] of [["usa", "canada"], ["usa", "mexico"], ["europe", "fr"], ["europe", "nl"], ["fr", "iberia"]]) ok(P[a].filter(v => P[b].includes(v)).length >= 2, `${a}–${b}`);
});
// M4 (bytes) removed: the owner dropped size limits (20:41, "don't optimize for constraints you can't verify exist").

// ---- M5–M10 pose and scene ----
check("M5 pose: pure; rate-bounded at 1/2000 steps; m = 0 plates off-frame; m = 1 exactly the base fit", () => {
  let worst = [0, 0, 0, 0];
  for (const W of [344, 620]) {
    const V = views(W);
    ok(JSON.stringify(poseAt(.37, V)) === JSON.stringify(poseAt(.37, V)), "impure");
    let a = poseAt(0, V), sa = sceneAt(0, W, V);
    for (let i = 1; i <= 2000; i++) { const m = i / 2000, b = poseAt(m, V), sb = sceneAt(m, W, V);
      for (const id in b.plates) { const dz = Math.abs(b.plates[id].z - a.plates[id].z), dk = Math.abs(b.plates[id].k / a.plates[id].k - 1);
        ok(dz <= 2 && dk <= .003, `${id} at m ${m}: Δz ${r1(dz)}, Δk/k ${dk.toFixed(4)}`); worst[0] = Math.max(worst[0], dz); }
      const dc = Math.hypot(b.cam.cx - a.cam.cx, b.cam.cy - a.cam.cy), dZ = Math.abs(Math.log(b.cam.Z / a.cam.Z));
      ok(dc <= 6 && dZ <= .025, `camera at ${m}: ${r1(dc)} units, Δln Z ${dZ.toFixed(3)}`); worst[1] = Math.max(worst[1], dc);
      // visible marks, dots and callouts: ≤ 4 px of their own motion beyond the camera's, scale ≤ .03 per step
      for (const k in sb.marks) { const g = sb.marks[k], h = sa.marks[k]; if (Math.max(g.s, h.s) > .05) { ok(Math.abs(g.s - h.s) <= .03, `${k} scale at ${m}`); worst[2] = Math.max(worst[2], Math.hypot(g.x - h.x, g.y - h.y)); } }
      sb.co.forEach((c, j) => { const d = sa.co[j]; if (c.s > .05) { ok(Math.abs(c.s - d.s) <= .03 && Math.abs(c.e - d.e) <= .03, `callout ${j} scale at ${m}`); worst[3] = Math.max(worst[3], Math.hypot(c.x - d.x, c.y - d.y)); } });
      a = b; sa = sb; }
    const H = W * C.aspect, s0 = sceneAt(0, W, V);
    for (const p of PL) { const q = xf(s0.M[p.id], p.w), xs = q.map(v => v[0]), ys = q.map(v => v[1]);
      ok(Math.max(...xs) < 0 || Math.min(...xs) > W || Math.max(...ys) < 0 || Math.min(...ys) > H, `${p.id} on frame at m 0`); }
    const P1 = poseAt(1, V), s1 = sceneAt(1, W, V), base = `matrix(${(W / 1000).toFixed(4)} 0 0 ${(W / 1000).toFixed(4)} 0.00 0.00)`;
    ok(P1.cam === V.full && Object.values(P1.plates).every(p => p.z === 0 && p.dx === 0 && p.dy === 0 && p.k === 1), "m 1 not at rest");
    ok(PL.every(p => `matrix(${s1.M[p.id][0].toFixed(4)} 0 0 ${s1.M[p.id][0].toFixed(4)} ${s1.M[p.id][1].toFixed(2)} ${s1.M[p.id][2].toFixed(2)})`.replace(/-0\.00/g, "0.00") === base), "m 1 matrix");
  }
  return `max Δz ${r1(worst[0])}, camera ${r1(worst[1])} units, mark ${r1(worst[2])} px, callout ${r1(worst[3])} px per step (marks and callouts ride the camera)`;
});
check("M6 parallax: for a pan, screen displacement ratio = k ratio (1e-9)", () => {
  const V = views(344); let n = 0;
  for (let i = 0; i < C.cam.length - 1; i++) { const a = V[C.cam[i][1]], b = { ...a, cx: V[C.cam[i + 1][1]].cx, cy: V[C.cam[i + 1][1]].cy };
    if (a.cx === b.cx && a.cy === b.cy) continue;
    const pa = { k: 1.2, dx: 0, dy: 0 }, pb = { k: .95, dx: 0, dy: 0 }, d = (p) => { const m0 = matrixOf(p, a, 344), m1 = matrixOf(p, b, 344); return Math.hypot(m1[1] - m0[1], m1[2] - m0[2]); };
    ok(Math.abs(d(pa) / d(pb) - 1.2 / .95) < 1e-9, `move ${i}`); n++; }
  return `${n} moves`;
});
check("M7 depth and independence", () => {
  const V = views(344), u = PL.find(p => p.id === "usa"); let usaMin = 1e9, euMin = 1e9, euMax = -1e9;
  for (let m = .32; m <= .4; m += .005) { const s = sceneAt(m, 344, V), z = s.P.plates.usa.z; ok(z >= 150 && s.P.plates.usa.k >= 1.15, `usa z ${r1(z)} at ${m}`);
    ok((u.bb[2] - u.bb[0]) * s.M.usa[0] >= .75 * 344, `usa width at ${m}`); }
  for (let m = .58; m <= .86; m += .005) euMax = Math.max(euMax, poseAt(m, V).plates.europe.z);
  ok(euMax >= 130, `europe peak ${r1(euMax)} over .58–.86`);
  const curves = {};
  for (let i = 0; i <= 200; i++) { const P = poseAt(i / 200, V); usaMin = Math.min(usaMin, P.plates.usa.z); euMin = Math.min(euMin, P.plates.europe.z);
    for (const id in P.plates) curves[id] = (curves[id] || "") + P.plates[id].z.toFixed(2); }
  ok(usaMin < 0 && euMin < 0, "usa or europe never further");
  ok(new Set(Object.values(curves)).size >= 10, "fewer than 10 distinct z curves");
  ok(new Set(PL.map(p => `${p.s}`)).size === PL.length, "slide-in starts not distinct");
});
check("M8 draw order: overlapping plates, the later one is never deeper (−1), every .005 at W 344 and 620", () => {
  let pairs = 0;
  for (const W of [344, 620]) { const V = views(W);
    for (let i = 0; i <= 200; i++) { const s = sceneAt(i / 200, W, V), Q = PL.map(p => xf(s.M[p.id], p.w));
      for (let b = 1; b < PL.length; b++) for (let a = 0; a < b; a++) if (polysOverlap(Q[a], Q[b])) { pairs++;
        ok(s.P.plates[PL[b].id].z >= s.P.plates[PL[a].id].z - 1, `${PL[b].id} under ${PL[a].id} at m ${i / 200}, W ${W}`); } } }
  return `${pairs} overlapping pairs checked`;
});
// Visible items of a scene: glyph boxes, dots, callout boxes (emblem inside), leaders (segments); route dots.
const GB = { pin: [-4.5, -18, 4.5, 0], mill: [-7, -18, 7, 0], tower: [-6, -18, 6, 0] };
function items(s) {
  const B = [], L = s.leads.map(l => [[l[0], l[1]], [l[2], l[3]]]);
  for (const k of MARKS) { const g = s.marks[k.id], b = GB[k.glyph]; if (g.s > .05) B.push([k.id, [g.x + b[0] * g.s, g.y + b[1] * g.s, g.x + b[2] * g.s, g.y + b[3] * g.s]]); }
  for (const [id, d] of Object.entries(s.dots)) if (d.s > .05) B.push([`${id} dot`, [d.x - 3 * d.s, d.y - 3 * d.s, d.x + 3 * d.s, d.y + 3 * d.s]]);
  s.co.forEach((c, j) => { if (c.s > .05) B.push([`callout ${j}`, [c.x - c.w * c.s, c.y, c.x, c.y + c.h * c.s]]); });
  return { B, L };
}
check("M9 sizes and fit: NL ≥ 44 px, France ≥ 110 px in their holds; Z ≤ zoomMax; pairwise clear (2 px); rest inside the bezel", () => {
  const nl = PL.find(p => p.id === "nl"), fr = PL.find(p => p.id === "fr");
  for (const W of [314, 344]) { const V = views(W);
    for (let m = .6; m <= .64; m += .005) ok((nl.bb[2] - nl.bb[0]) * sceneAt(m, W, V).M.nl[0] >= 44, `NL width at ${m}, W ${W}`);
    for (let m = .84; m <= .88; m += .005) ok((fr.bb[2] - fr.bb[0]) * sceneAt(m, W, V).M.fr[0] >= 110, `France width at ${m}, W ${W}`);
    ok(Object.values(V).every(v => v.Z <= C.zoomMax), "zoomMax"); }
  ok(C.callout.font >= 11 && C.marks.px >= 16, "text or glyph too small");
  let n = 0;
  for (const [W, ms] of [[314, [1, .61, .86]], [344, [1, .61, .86]], [620, [1, .61, .86]]]) for (const m of ms) {
    const s = sceneAt(m, W), { B, L } = items(s);
    for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) { n++; ok(boxGap(B[i][1], B[j][1]) >= 2, `${B[i][0]} / ${B[j][0]} at m ${m}, W ${W}: gap ${r1(boxGap(B[i][1], B[j][1]))}`); }
    for (const l of L) for (const [id, b] of B) { const own = [l[0], l[1]].some(p => p[0] >= b[0] - 1 && p[0] <= b[2] + 1 && p[1] >= b[1] - 1 && p[1] <= b[3] + 1);
      if (!own) { n++; ok(segBox(l, b) >= 2, `leader through ${id} at m ${m}, W ${W}`); } }
    const shared = (a, b) => a.some(p => b.some(q => Math.hypot(p[0] - q[0], p[1] - q[1]) < .5)); // a leader's own ends
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) if (!shared(L[i], L[j])) { n++; ok(segSeg(L[i], L[j]) >= 2, `leaders ${i}/${j} at m ${m}, W ${W}`); }
    if (m === 1) { const H = s.H; for (const [id, b] of B) ok(b[0] >= 4.5 && b[1] >= 4.5 && b[2] <= W - 4.5 && b[3] <= H - 4.5, `${id} outside the bezel at W ${W}`); }
  }
  return `${n} pairs`;
});
check("M9b route dots never sit under a callout (review fix), every .005 at W 314, 344 and 620", () => {
  const r = C.route.r;
  for (const W of WS) { const V = views(W); for (let i = 0; i <= 200; i++) { const s = sceneAt(i / 200, W, V);
    for (const c of s.co) if (c.s > .05) for (const R of s.routes) for (const [x, y] of R.dots)
      ok(!(x > c.x - c.w * c.s - r && x < c.x + r && y > c.y - r && y < c.y + c.h * c.s + r), `route dot under a callout at m ${i / 200}, W ${W}`); } }
});
check("M10 routes: ends on the USA centroid and the pins; control above; dots non-decreasing 0 → all; plane only inside the window", () => {
  const V = views(344), usa = PL.find(p => p.id === "usa"), last = [0, 0];
  for (let i = 0; i <= 400; i++) { const m = i / 400, s = sceneAt(m, 344, V);
    s.routes.forEach((r, j) => { const A = xf(s.M.usa, [usa.c])[0], k = MARKS.find(q => q.id === ["amsterdam", "paris"][j]), B = xf(s.M[k.plate], [project(k.lon, k.lat)])[0], w = C.route.win[j];
      ok(Math.hypot(r.A[0] - A[0], r.A[1] - A[1]) <= .5 && Math.hypot(r.B[0] - B[0], r.B[1] - B[1]) <= .5, "ends");
      ok(r.Q[1] < Math.min(r.A[1], r.B[1]), "control not above");
      ok(r.dots.length >= last[j] && (m <= w[0] ? r.dots.length === 0 : m >= w[1] ? r.dots.length === C.route.dots : true), `dots ${r.dots.length} at ${m}`); last[j] = r.dots.length;
      ok(!r.plane || (m > w[0] && m < w[1]), "plane outside its window"); }); }
});
// The family's home region, as hashes only (D3 PR1: its names are never written under public/ or checks/; critique
// impl-D3-C1C2 nit; the list itself was reviewed in impl-M-r1). Names: lower-cased with each whitespace run as one space,
// matched anywhere in text normalised the same way (the old regex's \s+); abbreviations: whole words, case kept. Each hash is
// the first 16 hex digits of SHA-256; lens: the names' lengths, the windows the scan hashes.
const HOME = { names: new Set(["75371f5a57ca5232", "0f562a2224deec0b", "c8c9dab7760a72dd", "492d6c14c94b1824", "da7d07c4539e5977", "f23707ad09e360c6", "2801d508f5c92833", "a0aadfc140df8f33", "891a2f529ebbb8fa", "8c41d6e37d0b85d1", "aec6e9200847dcb0", "44667e270fc0880a", "ed2df5b58f98ef3c", "cb3b6375fbc50c52", "3bf83def9776082a", "37959e676eb2eff7", "81fbb61394ca87b1", "5ba4c5ad7f67ea1a", "e5787dfc0650cea9", "e3d20cfbf492621b", "6ea553e5dda82e71", "3da88abf11d729ad", "9c8bfb02adb30698", "6740388cbd1e67a1", "bfaa2286f630d862", "ebdbe1dc7f249c53", "ed5b098a04391208", "7a6ba4e0e56ba5c9", "8c8f38b0d1872849"]),
  lens: [4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 18], abbr: new Set(["cf80f848926bad85", "e0053ffe23c391b3"]) };
const HOME_BOX = { lon: [-114.05, -109.04], lat: [36.99, 42.0] };
const sha16 = t => crypto.createHash("sha256").update(t).digest("hex").slice(0, 16);
// The offset of the first home name or abbreviation in text, or -1 (the term itself is never printed).
function homeAt(text) {
  const t = text.toLowerCase().replace(/\s+/g, " ");
  for (let i = 0; i < t.length; i++) for (const L of HOME.lens) if (i + L <= t.length && HOME.names.has(sha16(t.slice(i, i + L)))) return i;
  for (const m of text.matchAll(/\w+/g)) if (HOME.abbr.has(sha16(m[0]))) return m.index;
  return -1;
}
const shipped = (dir = new URL(".", pub)) => fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? shipped(new URL(`${e.name}/`, dir))
  : /\.(js|mjs|css|html|svg|json|txt|md)$/i.test(e.name) ? [new URL(e.name, dir)] : []);
check("Privacy: no shipped file in public/ names or hints at the home region; no mark or route start inside it", () => {
  ok(HOME.names.size === 29 && HOME.abbr.size === 2 && HOME.lens.length, "the home matcher is empty: zero cases");
  const files = shipped(), hits = [];
  for (const u of files) { const at = homeAt(fs.readFileSync(u, "utf8")); if (at >= 0) hits.push(`${u.pathname.split("/public/").pop()} at ${at}`); }
  ok(!hits.length, hits.join("; "));
  const inBox = (lo, la) => lo >= HOME_BOX.lon[0] && lo <= HOME_BOX.lon[1] && la >= HOME_BOX.lat[0] && la <= HOME_BOX.lat[1];
  for (const k of MARKS) ok(!inBox(k.lon, k.lat) && !/home/i.test(`${k.id} ${k.name}`), `mark ${k.id} at home`);
  const [x0, y0] = project(HOME_BOX.lon[0], HOME_BOX.lat[1]), [x1, y1] = project(HOME_BOX.lon[1], HOME_BOX.lat[0]), c = PL.find(p => p.id === "usa").c;
  ok(!(c[0] >= x0 && c[0] <= x1 && c[1] >= y0 && c[1] <= y1), "routes start inside the home region");
  return `${files.length} files scanned`;
});
check("Motion rules: no rAF, timers, observers or media queries in map.js", () => {
  ok(!/requestAnimationFrame|setTimeout|setInterval|Observer|matchMedia|prefers-reduced-motion/.test(src("map.js")), "map.js schedules or reads the device setting");
});

// ---- DOM (M11–M15) ----
const JSDOM_DIR = process.env.JSDOM_DIR;
const JSDOM = JSDOM_DIR && createRequire(`${JSDOM_DIR}/`)("jsdom").JSDOM;
const dcheck = (name, fn) => JSDOM ? check(name, fn) : console.log(`SKIP ${name} (needs JSDOM_DIR)`);
function mount({ W = 344, top = 2000, vh = 844, still = () => false } = {}) {
  const html = src("index.html"), fig = html.match(/<figure class="map"[\s\S]*?<\/figure>/)[0];
  const dom = new JSDOM(`<!doctype html><body><main id="message">${fig}</main></body>`), d = dom.window.document, f = d.querySelector("figure.map");
  Object.defineProperty(d.documentElement, "clientHeight", { value: vh, configurable: true });
  Object.defineProperty(d.documentElement, "scrollHeight", { value: 9000, configurable: true });
  const geo = { W, top, h: W * C.aspect };
  f.getBoundingClientRect = () => ({ top: geo.top, height: geo.h, width: geo.W, left: 16 });
  const M = Mm.createMap(f, { still });
  M.read();
  return { dom, d, f, M, geo };
}
const fr = (t, y, o = {}) => ({ t, dt: o.dt ?? 1 / 60, y, vh: 844, vw: 390, vel: 0, still: false, ...o });
dcheck("M11 DOM build: caption, svg hidden, knob, labels, no foreign refs, no home", () => {
  const { f } = mount();
  ok(!f.hasAttribute("role") && !f.hasAttribute("aria-label"), "figure has role or aria-label");
  const cap = f.querySelector("figcaption.map-alt")?.textContent ?? ""; ok(/Amsterdam/.test(cap) && /Leiden/.test(cap) && /Paris/.test(cap), "caption");
  ok(f.querySelectorAll(".map-frame > svg[aria-hidden=true]").length === 1, "svg");
  const b = f.querySelectorAll("button.rp"); ok(b.length === 1 && b[0].getAttribute("aria-label") === "Play the map" && b[0].getAttribute("data-label") === "map · replay", "knob");
  const labels = [...f.querySelectorAll("[data-label]")].map(e => e.getAttribute("data-label"));
  for (const want of ["USA", "Canada", "Mexico", "Cuba", "Greenland", "Iceland", "Africa", "Iberia", "Great Britain", "Ireland", "Scandinavia", "Europe", "France", "Netherlands",
    "Amsterdam pin", "Leiden windmill", "Paris pin", "Eiffel Tower", "route 2024", "route 2025", "rod USA", "rod Europe", "rod Netherlands", "rod France", "callout 2024", "callout 2025", "replay"])
    ok(labels.includes(`map · ${want}`), `label map · ${want}`);
  ok(!f.querySelector("image") && !/href="(?!#)|url\((?!#)/.test(f.innerHTML), "foreign reference");
  ok(homeAt(f.innerHTML) < 0, "home in markup");
  const co = [...f.querySelectorAll(".co-box")]; ok(co.length === 2 && co.every(r => +r.getAttribute("fill-opacity") < 1), "callouts not translucent (review fix)");
  ok([...f.querySelectorAll(".co-t")].every(t => t.getAttribute("textLength")), "textLength");
});
dcheck("M12 player: threshold, once, T, skip, seed, knob, tap, still, step false", () => {
  const T = C.T, at = C.at;
  let { M } = mount({ top: 2000 });
  M.seed(fr(0, 0)); M.update(fr(0, 0), true); ok(M.state.state === "idle", "not idle");
  M.update(fr(1, 2000 - at * 844 - 5), true); ok(M.state.state === "idle", "started early");
  let y = 2000 - at * 844, t = 2; M.update(fr(t, y), true); ok(M.state.state === "play" && M.state.m === 0, "no start at threshold");
  for (let i = 0; i < 12 / (1 / 60) + 3; i++) M.update(fr(t += 1 / 60, y), true);
  ok(M.state.state === "printed" && M.state.m === 1, `not printed after T: ${M.state.state}`);
  // exactly 1 at T: step by dt .1 → printed after T / .1 frames
  ({ M } = mount({ top: 2000 })); M.seed(fr(0, 0)); M.update(fr(0, 2000, { dt: 0 }), true); let n = 0;
  while (M.state.state === "play") { M.update(fr(n, 2000, { dt: .0625 }), true); n++; if (M.state.state === "play") ok(M.state.m < 1, "m 1 early"); }
  ok(n === T / .0625 && M.state.m === 1, `printed after ${n} frames of .0625 s`);
  // a hidden tab: one 30 s frame advances at most dtMax
  ({ M } = mount({ top: 2000 })); M.seed(fr(0, 0)); M.update(fr(0, 2000), true); M.update(fr(30, 2000, { dt: 30 }), true);
  ok(M.state.m <= core.dtMax / T + 1e-9, `jumped to m ${M.state.m}`);
  // skipped past: printed without playing; seeded above the threshold: printed
  ({ M } = mount({ top: 2000 })); M.seed(fr(0, 0)); M.update(fr(1, 5000), true); ok(M.state.state === "printed" && M.state.m === 1, "skip");
  ({ M } = mount({ top: 100 })); M.seed(fr(0, 0)); ok(M.state.state === "printed" && M.state.m === 1, "seed printed");
  // knob restarts from 0 while printed or playing
  const k = mount({ top: 100 }); M = k.M; M.seed(fr(0, 0)); k.f.querySelector("button.rp").click(); M.update(fr(1, 0), false);
  ok(M.state.state === "play" && M.state.m === 0, "knob restart");
  M.update(fr(1.5, 0, { dt: .05 }), true); ok(M.state.m > 0, "not playing"); k.f.querySelector("button.rp").click(); M.update(fr(1.6, 0), false); ok(M.state.m === 0, "knob while playing");
  // update(frame, false) never changes state
  const s0 = JSON.stringify(M.state); M.update(fr(5, 99999), false); ok(JSON.stringify(M.state) === s0, "step false changed state");
  // taps: 3 px starts an idle map, 20 px doesn't, on the knob doesn't run the tap path, still ignores both
  const tap = (g, dx, target = g.f) => { const E = g.dom.window.Event, ev = (type, x) => { const e = new E(type, { bubbles: true }); Object.assign(e, { pointerId: 1, clientX: x, clientY: 10 }); return e; };
    target.dispatchEvent(ev("pointerdown", 10)); target.dispatchEvent(ev("pointerup", 10 + dx)); };
  let g = mount(); g.M.seed(fr(0, 0)); tap(g, 20, g.f.querySelector(".map-frame")); ok(g.M.state.state === "idle", "20 px tap started");
  tap(g, 3, g.f.querySelector(".map-frame")); ok(g.M.state.state === "play", "3 px tap didn't start");
  g = mount(); g.M.seed(fr(0, 0)); tap(g, 0, g.f.querySelector("button.rp")); ok(g.M.state.state === "idle", "tap on the knob ran the tap path");
  const still = true; g = mount({ still: () => still }); g.M.seed(fr(0, 0)); tap(g, 0, g.f.querySelector(".map-frame")); g.f.querySelector("button.rp").click();
  ok(g.M.state.state === "idle", "still: tap or knob started it");
});
dcheck("M13 writes: printed at rest with moving y, zero writes; still frame draws m 1 and keeps the state", () => {
  const g = mount({ top: 100 }), proto = g.dom.window.Element.prototype, set = proto.setAttribute; let w = 0;
  g.M.seed(fr(0, 0)); g.M.update(fr(0, 0), true);
  proto.setAttribute = function (...a) { w++; return set.apply(this, a); };
  for (let i = 1; i < 30; i++) g.M.update(fr(i / 60, i * 7), true);
  ok(w === 0, `${w} writes at rest`);
  const h = mount({ top: 2000 }); h.M.seed(fr(0, 0)); h.M.update(fr(0, 2000), true); h.M.update(fr(.1, 2000), true); w = 0;
  proto.setAttribute = set; const p2 = h.dom.window.Element.prototype, set2 = p2.setAttribute;
  const st = JSON.stringify({ ...h.M.state, m: 0 }); p2.setAttribute = function (...a) { w++; return set2.apply(this, a); };
  h.M.update(fr(.2, 2000, { still: true }), false); ok(w > 0 && JSON.stringify({ ...h.M.state, m: 0 }) === st, `still frame: ${w} writes, ${st} -> ${JSON.stringify({ ...h.M.state, m: 0 })}`);
  const fig = h.f, base = `matrix(${(.344).toFixed(4)} 0 0 ${(.344).toFixed(4)} 0.00 0.00)`;
  ok([...fig.querySelectorAll(".mp-pl")].every(e => e.getAttribute("transform") === base), "still frame not at rest");
  p2.setAttribute = set2;
  // while playing, a node is written only when its string changes: two frames at the same m write nothing
  h.M.update(fr(.3, 2000, { dt: .05 }), true); w = 0; p2.setAttribute = function (...a) { w++; return set2.apply(this, a); };
  h.M.update(fr(.3, 2000, { dt: 0 }), true); p2.setAttribute = set2; ok(w === 0, `${w} writes for an unchanged m`);
  // and across frames with a new m, no node is written with the string it already holds
  let same = 0, all = 0; p2.setAttribute = function (k, v) { all++; if (this.getAttribute(k) === String(v)) same++; return set2.call(this, k, v); };
  for (let i = 0; i < 40; i++) h.M.update(fr(.3 + i * .05, 2000, { dt: .05 }), true);
  p2.setAttribute = set2; ok(all > 0 && same === 0, `${same} of ${all} writes repeated a node's string`);
});
dcheck("M14 resize: new W updates the viewBox and matrices, writes no path d, keeps the state", () => {
  const g = mount({ top: 100 }); g.M.seed(fr(0, 0)); g.M.update(fr(0, 0), true);
  const st = JSON.stringify(g.M.state), proto = g.dom.window.Element.prototype, set = proto.setAttribute, keys = [];
  proto.setAttribute = function (k, v) { keys.push([this.getAttribute("class"), k]); return set.call(this, k, v); };
  g.geo.W = 620; g.geo.h = 372; g.M.read(); g.M.update(fr(1, 0), false); proto.setAttribute = set;
  ok(g.f.querySelector("svg").getAttribute("viewBox") === "0 0 620.00 372.00", "viewBox");
  ok(!keys.some(([c, k]) => k === "d" && c !== "mp-leads" && c !== "mp-route" && c !== "mp-rod"), "path d written on resize");
  ok(JSON.stringify(g.M.state) === st, "state changed");
  ok([...g.f.querySelectorAll(".mp-pl")].every(e => e.getAttribute("transform") === "matrix(0.6200 0 0 0.6200 0.00 0.00)"), "matrices");
});
check("M15 CSS: aspect-ratio, visually hidden caption, print rules, no transitions while still", () => {
  const s = src("map.css");
  ok(/\.map-frame\s*\{[^}]*aspect-ratio:\s*5\s*\/\s*3/.test(s) && /overflow:\s*hidden/.test(s), "frame");
  ok(/\.map-alt\s*\{[^}]*clip-path/.test(s) && !/\.map-alt\s*\{[^}]*display:\s*none/.test(s), "caption");
  ok(/@media print[\s\S]*break-inside:\s*avoid[\s\S]*print-color-adjust:\s*exact/.test(s), "print");
  ok(/html\.still[^{]*\{[^}]*transition:\s*none/.test(s) && !/transition:(?!\s*none)/.test(s), "transitions");
});

console.log(failed ? `${failed} M check(s) FAILED` : "all M checks passed");
process.exitCode = failed ? 1 : 0;
