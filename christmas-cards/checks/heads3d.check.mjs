// D3 C13/C14: the GL print heads (public/heads3d-a.js, heads3d-b.js) against heads.js's pose seam and its SVG. Run from
// /home/user:   JSDOM_DIR=/home/user node /mnt/project-files/xmas-card/checks/heads3d.check.mjs
// (a folder whose node_modules has jsdom and three; JSDOM_DIR, else the cwd).
// HV visible (C13 review [should]): every piece whose 2D shape has more than 1 px² shows in GL, at 201 print samples a page.
// HB0 build: rig3d.js has "head" registered (heads3d-b.js's RIG); every prim of every kind has meshes, in the SVG's paint
//   order (frame, then prims; renderOrder rising, depth cleared before each); z in [−depth, 0]; opacity() = pose.o;
//   twin() = the g.head's children but rivets and filigree; dispose frees every geometry; a part with no rig builds nothing.
// H2 heads (D3 §9): at heads.contact the GL silhouette's bottom = 2D's strike edge to .05 px: the die's front edge
//   (crank, clamshell, emboss), the roller line (cylinder), the struck row's hammer heads (musicbox). The type wheel's
//   slugs turn, so their GL bottom sits inside 2D's by at most their erosion's lift (deferred: tunable; logged).
// H3 heads (D3 §9, §6.7): every prim's projected 3D silhouette (its vertices and triangle-edge midpoints, front and back,
//   through the oblique camera) lies inside its 2D outline to .05 px, at 50 posed samples a page; the outlines are worked
//   out here from the prims' data (svg.js gearPts and sector holes, rects, round- or butt-capped strokes, circles, polys,
//   the Geneva star's outline), not from the builder.
// A check that ran no case fails; the run fails if any check fails or none ran.
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

const DIR = process.env.JSDOM_DIR ?? process.cwd(), pub = new URL("../public/", import.meta.url);
const { JSDOM } = createRequire(`${DIR}/`)("jsdom");
const THREE = await import(pathToFileURL(`${DIR}/node_modules/three/build/three.module.js`));
const HB = await import(new URL("heads3d-b.js", pub)), HA = await import(new URL("heads3d-a.js", pub)), R3 = await import(new URL("rig3d.js", pub));
const { rigGeom } = await import(new URL("page.js", pub));
const { HEADS, createHead } = await import(new URL("heads.js", pub));
const { gearPts, gearHoles, wheelHoles, gearGeom, wheelGeom } = await import(new URL("svg.js", pub));
const { materials, obliqueK } = await import(new URL("kit3d.js", pub));
const { three: T3, heads: D, cycle: C } = await import(new URL("cfg.js", pub));

let failed = 0, ran = 0;
const ok = (c, m) => { if (!c) throw new Error(m); };
async function check(name, fn) {
  const t = Date.now(); ran++;
  try { const note = await fn(); console.log(`PASS ${name}${note ? ` (${note})` : ""} [${((Date.now() - t) / 1000).toFixed(1)} s]`); }
  catch (e) { failed++; console.log(`FAIL ${name}: ${e.message}`); }
}
const TAU = 2 * Math.PI, k = obliqueK(), DEPTH = T3.rig.depth, TOL = .05, KINDS = Object.keys(HEADS), STRIKE = ["crank", "clamshell", "emboss"];
const ctx = { THREE, k, css: () => "#a07a3a", mat: materials(THREE, () => "#a07a3a").get, rig: T3.rig };

// pages as card.js measures them (heads.check.mjs's measure; the type wheel's glyph edges evenly spread)
function measure(vw, vh, H, kind) {
  const W = Math.min(vw - 32, 620), pad = vw <= 420 ? [20, 20] : [30, 24], pH = H - 2 * pad[1];
  const M = { stageW: vw, stageH: C.rigUp + H + 16, vh, top: C.rigUp + 8, left: (vw - W) / 2, W, H, pLeft: pad[0], pTop: pad[1],
              pW: W - 2 * pad[0], pH, rows: Math.max(1, Math.round(pH / 29)), chars: 120 };
  if (kind === "typewheel") { const n = 21; M.edges = Array.from({ length: n }, (_, i) => M.pLeft + 10 + (M.pW - 20) * (i + 1) / n); M.chars = n; M.rows = 1; }
  return M;
}
const PAGES = [];
for (const kind of KINDS) for (const [vw, vh] of [[390, 844], [1280, 900]]) for (const H of [200, 380]) for (const feed of HEADS[kind].feeds ?? Object.keys(C.feeds)) {
  const doc = new JSDOM(`<svg><g class="front"></g></svg>`).window.document, front = doc.querySelector(".front");
  const M = measure(vw, vh, H, kind), part = createHead(front, rigGeom(M, feed), { kind });
  PAGES.push({ tag: `${kind} ${vw} H${H} ${feed}`, kind, M, part });
}
const PH = (t, o = {}) => ({ feed: t, print: t, stamp: 0, turn: 0, fold: t, drop: 0, ...o });
// 50 samples a page, seeded: the ends, contact, the withdraw and the exit (rise, fade) among them
function* samples(part) {
  let seed = 11; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
  for (let i = 0; i < 50; i++) {
    const t = i === 0 ? 0 : i === 1 ? D.contact : i === 49 ? 1 : rnd();
    const ph = PH(t, i % 7 === 6 ? { print: 1, feed: 1, stamp: rnd() } : i % 11 === 10 ? { print: 1, feed: 1, stamp: 1, drop: rnd() * .5 } : {});
    part.update(ph); yield ph;
  }
}

// projection: world (x, −y, z) -> stage px (a point z behind the front face shows −z·k down-right)
const proj = v => [v.x - v.z * k[0], -v.y - v.z * k[1]];
function pointsOf(me) { // unique vertices and unique triangle-edge midpoints, projected; with z
  me.updateWorldMatrix(true, false);
  const g = me.geometry, p = g.attributes.position, idx = g.index, v = new THREE.Vector3(), id = new Map(), W = [], ix = [];
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const key = `${v.x.toFixed(5)} ${v.y.toFixed(5)} ${v.z.toFixed(5)}`;
    if (!id.has(key)) { id.set(key, W.length); v.applyMatrix4(me.matrixWorld); W.push([v.x, v.y, v.z]); } ix.push(id.get(key)); }
  const out = W.map(w => ({ s: proj({ x: w[0], y: w[1], z: w[2] }), z: w[2] })), tri = idx ? Array.from(idx.array, i => ix[i]) : ix, seen = new Set();
  for (let t = 0; t + 2 < tri.length; t += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) {
    const i = Math.min(tri[t + a], tri[t + b]), j = Math.max(tri[t + a], tri[t + b]), key = i * 1e6 + j;
    if (i === j || seen.has(key)) continue; seen.add(key);
    const A = W[i], B = W[j], m = { x: (A[0] + B[0]) / 2, y: (A[1] + B[1]) / 2, z: (A[2] + B[2]) / 2 };
    out.push({ s: proj(m), z: m.z });
  }
  return out;
}

// ---- 2D outlines (the head's own px; signed distance outside, ≤ 0 inside) ----
const segD = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy, u = L2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2)) : 0;
  return Math.hypot(p[0] - a[0] - u * dx, p[1] - a[1] - u * dy); };
const union = fs => p => { let m = Infinity; for (const f of fs) { const v = f(p); if (v <= 0) return v; if (v < m) m = v; } return m; };
const circle = (c, r) => p => Math.hypot(p[0] - c[0], p[1] - c[1]) - r;
const capsule = (a, b, r) => p => segD(p, a, b) - r;
function rings(R) { // even-odd over rings: inside -> −edge distance, else +edge distance (edges kept in y bands, for speed)
  const E = R.flatMap(pts => pts.map((a, i) => [a, pts[(i + 1) % pts.length]])), ys = E.flatMap(([a, b]) => [a[1], b[1]]);
  const y0 = Math.min(...ys), y1 = Math.max(...ys), NB = Math.max(1, Math.min(512, E.length >> 2)), h = (y1 - y0) / NB || 1;
  const band = Array.from({ length: NB }, () => []), bi = y => Math.max(0, Math.min(NB - 1, Math.floor((y - y0) / h)));
  for (const e of E) for (let b = bi(Math.min(e[0][1], e[1][1])); b <= bi(Math.max(e[0][1], e[1][1])); b++) band[b].push(e);
  const dist = p => { let dm = Infinity; for (const [a, b] of E) dm = Math.min(dm, segD(p, a, b)); return dm; };
  return p => {
    if (p[1] < y0 || p[1] > y1) return dist(p);
    let inside = false, dm = Infinity; // inside: the depth to the nearest edge in its band (a bound; only outside counts)
    for (const e of band[bi(p[1])]) { const [[xi, yi], [xj, yj]] = e; dm = Math.min(dm, segD(p, e[0], e[1]));
      if ((yi > p[1]) !== (yj > p[1]) && p[0] < (xj - xi) * (p[1] - yi) / (yj - yi) + xi) inside = !inside; }
    return inside ? -dm : dist(p);
  };
}
const polygon = P => rings([P]);
const butt = (a, b, w) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n = [-(b[1] - a[1]) / L * w / 2, (b[0] - a[0]) / L * w / 2];
  return polygon([[a[0] + n[0], a[1] + n[1]], [b[0] + n[0], b[1] + n[1]], [b[0] - n[0], b[1] - n[1]], [a[0] - n[0], a[1] - n[1]]]); };
const arc = (r, a0, a1, n = 64) => Array.from({ length: n + 1 }, (_, i) => [r * Math.cos(a0 + (a1 - a0) * i / n), r * Math.sin(a0 + (a1 - a0) * i / n)]);
const sector = ({ ri, ro, a }) => [...arc(ro, a[1], a[2]), ...arc(ri, a[3], a[0])]; // svg.js sectorHole: p1 -> p2, arc ro, p3 -> p4, arc ri back
const place = (P, at, a = 0) => P.map(([x, y]) => [at[0] + x * Math.cos(a) - y * Math.sin(a), at[1] + x * Math.sin(a) + y * Math.cos(a)]); // SVG translate(at) rotate(a)
const W2 = { "hd-rod": 3, "hd-rod thin": 1.6, "hd-axle": 4, "hd-flute": 1 }; // heads.css stroke widths
function outlineOf(p, me) {
  const nm = me.name, kind = me.userData.src.kind;
  switch (kind) {
    case "rects": return union(p.rects.map(([x0, y0, x1, y1]) => polygon([[x0, y0], [x1, y0], [x1, y1], [x0, y1]])));
    case "plate": return rings([p.pts, ...p.holes]);
    case "poly": return polygon(p.d);
    case "circle": return circle(p.c, p.r);
    case "rod": return union(p.d.slice(1).map((b, i) => capsule(p.d[i], b, W2[p.cls] / 2)));
    case "segs": { const w = p.w ?? W2[p.cls]; return union(p.segs.map(([a, b]) => p.cap === "butt" ? butt(a, b, w) : capsule(a, b, w / 2))); }
    case "polys": return polygon(p.polys[+nm.split(" ").at(-1)]);
    case "gear": { const { N, m } = p.gear;
      if (nm.endsWith("hub")) return circle(p.at, gearGeom(N, m).hub);
      return rings([place(gearPts(N, m), p.at, p.a), ...gearHoles(N, m).map(h => place(sector(h), p.at, p.a))]); }
    case "wheel": { const { r } = p.wheel;
      if (nm.endsWith("hub")) return circle(p.at, wheelGeom(r).hub);
      return rings([place(arc(r, 0, TAU, 256), p.at, p.a), ...wheelHoles(r).map(h => place(sector(h), p.at, p.a))]); }
    case "parts": {
      const P = pts => place(pts, p.at, p.a);
      if (nm === "slugs") return union(p.parts.filter(q => q.rect).map(({ rect: [x0, y0, x1, y1], a }) =>
        polygon(P([[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)])))));
      if (nm === "star") return polygon(P(p.parts.find(q => q.star).star));
      if (nm === "crank") { const q = p.parts.find(q => q.open), [a, b] = P(q.d); return capsule(a, b, W2[q.cls] / 2); }
      const q = p.parts.find(q => q.c && q.cls === nm); ok(q, `no part circle ${nm}`);
      return circle(P([q.c])[0], q.r);
    }
  }
  throw new Error(`no outline for ${kind} ${nm}`);
}
const primOf = (part, src) => src.tag === "frame" ? part.rig.frame[src.i] : part.rig.draw(part.pose).prims[src.i];

await check("HB0 build: registered; meshes for every prim, in SVG paint order with depth cleared; z in [−depth, 0]; opacity = pose.o; twin = g.head's children but rivets/filigree; dispose; no rig -> no root", () => {
  ok(R3.rigBuilder("head") === HB.RIG, "rig3d has no head builder from heads3d-b.js");
  ok(HB.RIG.build(ctx, { part: {} }).root === null && HB.RIG.build(ctx, { part: null }).root === null, "a part without a rig builds a root");
  let n = 0, meshes = 0;
  for (const { tag, part } of PAGES) {
    part.update(PH(0));
    const inst = HB.RIG.build(ctx, { part, name: "head", slot: "front" }), prims = part.rig.draw(part.pose).prims;
    const has = new Set(inst.meshes.map(m => `${m.userData.src.tag} ${m.userData.src.i}`));
    part.rig.frame.forEach((p, i) => ok(has.has(`frame ${i}`), `${tag}: frame ${i} has no mesh`));
    prims.forEach((p, i) => ok(has.has(`prim ${i}`), `${tag}: prim ${i} has no mesh`));
    const rank = m => (m.userData.src.tag === "frame" ? 0 : 1e4) + m.userData.src.i, by = inst.meshes.slice().sort((a, b) => a.renderOrder - b.renderOrder);
    ok(new Set(inst.meshes.map(m => m.renderOrder)).size === inst.meshes.length, `${tag}: renderOrder repeats`);
    ok(by.every((m, i) => !i || rank(by[i - 1]) <= rank(m)), `${tag}: meshes out of SVG paint order`);
    let cleared = 0; inst.meshes.forEach(m => m.onBeforeRender({ clearDepth: () => cleared++ }));
    ok(cleared === inst.meshes.length, `${tag}: depth cleared ${cleared}/${inst.meshes.length}`);
    for (const ph of samples(part)) {
      inst.pose(part);
      ok(Math.abs(inst.opacity() - part.pose.o) < 1e-12, `${tag}: opacity ${inst.opacity()} vs ${part.pose.o}`);
      for (const me of inst.meshes) if (me.visible) for (const { z } of pointsOf(me)) { n++; ok(z <= 1e-6 && z >= -DEPTH - 1e-6, `${tag}: ${me.name} z ${z}`); }
    }
    const kids = [...part.root.children], tw = inst.twin(), keep = kids.filter(el => !el.classList.contains("rivet") && !el.querySelector(".filigree"));
    ok(tw.length === keep.length && tw.every((el, i) => el === keep[i]), `${tag}: twin ${tw.length} of ${kids.length}`);
    ok(tw.every(el => !el.classList.contains("rivet") && !el.querySelector(".filigree")), `${tag}: twin hides a rivet or filigree`);
    const geos = new Set(inst.meshes.map(m => m.geometry)); let freed = 0; for (const g of geos) g.addEventListener("dispose", () => freed++);
    inst.dispose(); ok(freed === geos.size, `${tag}: dispose freed ${freed}/${geos.size}`);
    meshes += inst.meshes.length;
  }
  ok(n > 0 && PAGES.length >= 2 * KINDS.length, `no vertex checked (${PAGES.length} pages)`);
  return `${PAGES.length} pages, ${meshes} meshes, ${n} points`;
});

// the 2D area (px²) of the shape a mesh stands for: a mesh must show whenever its 2D shape has more than 1 px²
const area = P => Math.abs(P.reduce((a, q, i) => { const r = P[(i + 1) % P.length]; return a + q[0] * r[1] - r[0] * q[1]; }, 0)) / 2;
function area2D(p, me) {
  switch (me.userData.src.kind) {
    case "poly": return area(p.d);
    case "plate": return area(p.pts) - p.holes.reduce((a, h) => a + area(h), 0);
    case "polys": { const P = p.polys[+me.name.split(" ").at(-1)]; return P ? area(P) : 0; }
    case "segs": { const sg = p.segs[me.userData.j]; return sg ? Math.hypot(sg[1][0] - sg[0][0], sg[1][1] - sg[0][1]) * (p.w ?? W2[p.cls]) : 0; }
    default: return Infinity; // rects, rods, circles, gears, wheels, parts: never empty
  }
}
await check("HV heads: every prim piece with a 2D area over 1 px² has a visible GL mesh (201 print samples a page)", () => {
  let n = 0, hid = 0; const bad = [];
  for (const { tag, part } of PAGES) {
    const inst = HB.RIG.build(ctx, { part });
    for (let i = 0; i <= 200; i++) {
      part.update(PH(i / 200)); inst.pose(part);
      for (const me of inst.meshes) {
        const a = area2D(primOf(part, me.userData.src), me); n++;
        if (!me.visible && a <= 1) hid++;
        if (!me.visible && a > 1 && bad.length < 4) bad.push(`${tag} print ${(i / 200).toFixed(3)}: ${me.name} hidden, 2D area ${a.toFixed(1)} px²`);
      }
    }
    inst.dispose();
  }
  ok(n > 0, "no mesh checked");
  ok(!bad.length, bad.join("; "));
  return `${n} mesh states; ${hid} hidden with a 2D area ≤ 1 px²`;
});

await check("H2 heads: at contact the GL silhouette's bottom = 2D's strike edge (≤ .05 px); the type wheel's within its slugs' erosion lift", () => {
  let n = 0; const bad = [], worst = {}, lift = {};
  const bottom = (inst, f) => Math.max(...inst.meshes.filter(m => m.visible && f(m)).flatMap(m => pointsOf(m).map(q => q.s[1])));
  for (const { tag, kind, M, part } of PAGES) {
    const inst = HB.RIG.build(ctx, { part });
    const at = ph => { part.update(ph); inst.pose(part); return { prims: part.rig.draw(part.pose).prims, dy: part.pose.dy, probe: part.rig.draw(part.pose).probe }; };
    const cases = [];
    if (STRIKE.includes(kind)) { const { prims, dy, probe } = at(PH(D.contact)), i = prims.findIndex(p => p.cls === "hd-edge");
      cases.push({ want: Math.max(...probe.face.map(q => q[1])) + dy, got: bottom(inst, m => m.userData.src.tag === "prim" && m.userData.src.i === i) }); }
    if (kind === "cylinder") { const { dy } = at(PH(.5)), R = part.rig.frame.find(p => p.cls === "hd-roller");
      cases.push({ want: Math.max(...R.d.map(q => q[1])) + dy, got: bottom(inst, m => m.userData.src.tag === "frame" && part.rig.frame[m.userData.src.i] === R) }); }
    if (kind === "musicbox") for (let r = 1; r <= M.rows; r++) { const { prims, dy, probe } = at(PH(r / M.rows)), hs = prims.map((p, i) => [p, i]).filter(([p]) => p.cls === "hd-brass");
      cases.push({ want: Math.max(...probe.contact.map(q => q[1])) + dy, got: bottom(inst, m => m.userData.src.tag === "prim" && hs.some(([, i]) => i === m.userData.src.i)) }); }
    if (kind === "typewheel") { // strike j at mid-dwell: the driver half a turn from the pin's deepest point
      const BE = Math.PI / 2 - Math.PI / D.geneva.n, K = M.edges.length;
      for (let j = 0; j < K; j += 5) { const { prims, dy } = at(PH((Math.PI + TAU * j - BE) / (TAU * K - 2 * BE))), i = prims.findIndex(p => p.parts?.some(q => q.rect)), p = prims[i];
        const P = place(p.parts.filter(q => q.rect).flatMap(({ rect: [x0, y0, x1, y1], a }) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)])), p.at, p.a);
        const sl = inst.meshes.find(m => m.name === "slugs"), e = sl.userData.e, s = sl.userData.s;
        cases.push({ want: Math.max(...P.map(q => q[1])) + dy, got: bottom(inst, m => m === sl), lift: e - s[1] / 2 }); }
    }
    for (const c of cases) {
      n++; const d = c.got - c.want; worst[kind] = Math.max(worst[kind] ?? 0, Math.abs(d));
      if (c.lift != null) { lift[kind] = c.lift; if (!(d <= TOL && d >= -c.lift - TOL) && bad.length < 4) bad.push(`${tag}: ${c.got.toFixed(3)} vs ${c.want.toFixed(3)} (lift ≤ ${c.lift.toFixed(3)})`); }
      else if (Math.abs(d) > TOL && bad.length < 4) bad.push(`${tag}: ${c.got.toFixed(3)} vs ${c.want.toFixed(3)}`);
    }
    inst.dispose();
  }
  ok(n > 0, "no contact checked");
  ok(!bad.length, bad.join("; "));
  return `${n} contacts; worst |Δ| ${Object.entries(worst).map(([k2, v]) => `${k2} ${v.toFixed(3)}`).join(", ")}; type wheel lift bound ${lift.typewheel?.toFixed(3)}`;
});

await check("H3 heads: every prim's projected 3D silhouette inside its 2D outline (≤ .05 px), 50 posed samples a page", () => {
  const worst = {}; let n = 0; const bad = [];
  for (const { tag, kind, part } of PAGES) {
    const inst = HB.RIG.build(ctx, { part });
    for (const ph of samples(part)) {
      inst.pose(part);
      const dy = part.pose.dy;
      for (const me of inst.meshes) {
        if (!me.visible) continue;
        const f = outlineOf(primOf(part, me.userData.src), me), key = `${kind} ${me.userData.src.kind}`;
        for (const { s } of pointsOf(me)) {
          const e = f([s[0], s[1] - dy]); n++; worst[key] = Math.max(worst[key] ?? -Infinity, e);
          if (e > TOL && bad.length < 4) bad.push(`${tag} print ${ph.print.toFixed(3)} ${me.name} (${s.map(v => v.toFixed(2))}) ${e.toFixed(3)} px out`);
        }
      }
    }
    inst.dispose();
  }
  ok(n > 0, "no point checked");
  ok(!bad.length, bad.join("; "));
  return `${n} points; most outside: ${Object.entries(worst).map(([k2, v]) => `${k2} ${v.toFixed(3)}`).join(", ")}`;
});

if (!PAGES.length) { failed++; console.log("FAIL no head page built"); }
console.log(failed ? `${failed} heads3d check(s) FAILED` : `all heads3d checks passed (${ran})`);
process.exit(failed || !ran ? 1 : 0);
