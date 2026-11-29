// D3 C13: the print heads in 3D, part A: the rig kit every GL head uses, and the shapes the crank press, clamshell platen
// and toggle emboss draw (design/D3.md r4 §6.7; heads3d-b.js adds the cylinder, music box and type wheel shapes and
// registers the head with rig3d.js). The GL head reads heads.js's pose seam (C11): each frame it draws the SVG's own prims
// from part.rig.draw(part.pose) and moves its meshes onto them, so 2D and 3D read one pose. Look: §6.2 brass, iron and
// steel by the SVG's classes, the fixed sun; front faces at z = 0 in stage px, depth three.rig.depth behind them.
// Rim inset (§6.7, as placer3d.js): a point d behind its front face shows s = d·k px down-right, so every primitive's
// silhouette (its front face F swept by s) stays inside its 2D outline O (SC1, H3):
// - convex polygon (die plates, edges, cheeks, frames, hammers, carriages): F = O ∩ (O − s); a skeleton plate's holes H
//   are cut from F as hull(H ∪ (H − s)), so the swept face misses them.
// - circle (pins, hubs): radius r − |s|/2, centre moved by −s/2. Rod, axle, line (open strokes, round caps): centreline
//   moved by −s/2, half-width w/2 − |s|/2 (no caps; inside the capped stroke); a butt-capped line is also shortened by
//   |s·u|/2 at each end.
// - turning parts (gears, wheels, the type wheel and its driver): F = O eroded by a disc of e = |s|/2 (O ⊖ B(e)) in the
//   part's own frame, the mesh moved by −s/2 on screen: F swept by s stays within e of F, so inside O at every angle.
//   O ⊖ B(e) is built from convex pieces (each eroded exactly by moving its edges in by e) and circles (r − e); holes are
//   cut grown by e (sector holes: ri − e, ro + e, spoke half-width h − e), arcs bounding a hole sampled outside it.
// - depth: three.rig.depth, less where a part is narrow (keeps half its width, as placer3d.js): a rod or circle of
//   radius r: min(depth, r/|k|); a polygon w × h: min(depth, w/(2kx), h/(2ky)); a turning part: e = min(|k|·depth/2,
//   feature/4) (gear teeth: their tip width/4, so gears are thin: deferred: tunable).
// - paint order: each mesh renders with the depth cleared before it, in the SVG's order (frame, then the moving prims),
//   so overlaps resolve as 2D does (as placer3d.js).
// Corrections / deferred (tunable): instead of the gantry's rivets and filigree brackets in GL -> they stay SVG (the
//   head's twin marks every element but them; decoration over the iron, painted above the GL canvas as before); instead
//   of 2D's outline strokes (.6–1.4 px) -> none (fills only, as placer3d.js); instead of round 3D rods -> boxes (as
//   placer3d.js's link); instead of gear webs at the head's depth -> one thin plate per gear (its teeth set e).
import { three as T3 } from "./cfg.js";
import { gearPts, gearGeom, gearHoles, wheelGeom, wheelHoles, TONE, TAU } from "./svg.js";
import { obliqueK } from "./kit3d.js";

// ---- numbers ----
export const shear = (d, k) => [d * k[0], d * k[1]];
export const fitR = (r, d, k) => Math.min(d, r / Math.hypot(...k));
export const fitRect = (w, h, d, k) => Math.min(d, w / (2 * k[0]), h / (2 * k[1]));
export const depthOfE = (e, k) => 2 * e / Math.hypot(...k); // a turning part's depth for its erosion e (|s| = 2e)
export const eMax = (k, D = T3.rig.depth) => Math.hypot(...k) * D / 2;
// stroke widths (heads.css) and materials by SVG class (§6.2; ink matte)
export const WIDTH = { "hd-rod": 3, "hd-rod thin": 1.6, "hd-axle": 4, "hd-flute": 1 };
const MATTE = { metalness: 0, roughness: .8 };
const CLS = { "hd-iron": "--hd-iron", "hd-edge": "--brass-lo", "hd-brass": "", "hd-drum": "--brass-lo", "hd-pin": "--brass-hi", "hd-type": "--iron-lo",
              "hd-rod": "--steel", "hd-axle": "--steel-lo", "hd-roller": ["--hd-ink", MATTE], "hd-flute": ["--hd-ink-hi", MATTE], hub: "--iron",
              // C16 (back3d.js, origami.css): the folder's iron and brass
              "plate-fe": "--iron", "of-table": "", "of-post": "--iron-hi", "of-sleeve": "--iron-lo", "of-ram": "--brass-hi",
              "of-lip": "", "of-crank": "--steel", "of-knob": "--brass-hi" };
export const matOf = (ctx, cls = "") => { const c = CLS[cls.split(" ")[0]] ?? ""; return Array.isArray(c) ? ctx.mat(c[0], c[1]) : ctx.mat(c); };

// ---- polygons (px, any orientation in, area > 0 out) ----
const area2 = P => P.reduce((a, p, i) => { const q = P[(i + 1) % P.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0);
export const ccw = P => area2(P) < 0 ? P.slice().reverse() : P.slice();
// P clipped to the side of a→b where the (normalised) cross product ≥ off
function halfClip(P, a, b, off = 0) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, side = p => ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) / L - off, out = [];
  for (let j = 0; j < P.length; j++) {
    const p = P[j], q = P[(j + 1) % P.length], sp = side(p), sq = side(q);
    if (sp >= 0) out.push(p);
    if ((sp >= 0) !== (sq >= 0)) { const t = sp / (sp - sq); out.push([p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]); }
  }
  return out;
}
export const clipConvex = (P, C) => { const Q = ccw(C); return Q.reduce((out, a, i) => out.length ? halfClip(out, a, Q[(i + 1) % Q.length]) : out, ccw(P)); };
export const erodeConvex = (P, e) => { const Q = ccw(P); return Q.reduce((out, a, i) => out.length ? halfClip(out, a, Q[(i + 1) % Q.length], e) : out, Q); };
// P (convex) minus H (convex) as disjoint convex pieces: per edge of H, the part of what's left outside that edge
export function subtractConvex(P, H) {
  const Q = ccw(H), out = []; let rest = ccw(P);
  for (let i = 0; i < Q.length && rest.length >= 3; i++) {
    const a = Q[i], b = Q[(i + 1) % Q.length], piece = halfClip(rest, b, a);
    if (piece.length >= 3 && Math.abs(area2(piece)) > 1e-6) out.push(piece);
    rest = halfClip(rest, a, b);
  }
  return out;
}
// every point of H at least m inside convex P
export const insideConvex = (H, P, m = .01) => { const Q = ccw(P); return H.every(p => Q.every((a, i) => halfClip([p, p, p], a, Q[(i + 1) % Q.length], m).length)); };
export const shift = (P, [sx, sy], f = 1) => P.map(([x, y]) => [x + f * sx, y + f * sy]);
export function hull(pts) {
  const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]), cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const q of p) { while (lo.length > 1 && cr(lo.at(-2), lo.at(-1), q) <= 0) lo.pop(); lo.push(q); }
  for (const q of p.reverse()) { while (up.length > 1 && cr(up.at(-2), up.at(-1), q) <= 0) up.pop(); up.push(q); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}
// a circle as a polygon: inscribed (inside the circle) or circumscribed (outside it, for the outer edge of a hole)
export const circlePts = (r, n = 48, out = false, c = [0, 0], a0 = 0) => { const R = out ? r / Math.cos(Math.PI / n) : r;
  return Array.from({ length: n }, (_, i) => [c[0] + R * Math.cos(a0 + TAU * i / n), c[1] + R * Math.sin(a0 + TAU * i / n)]); };
// svg.js's sector hole between spokes (corner angles a, radii ri..ro) grown by e: ri − e, ro + e, the spoke half-width
// h − e; the outer arc sampled outside its circle, the inner one on it (its chords lie inside the hole)
export function sectorGrown({ ri, ro, a }, a0, a1, e, n = 12) {
  const h = ri * Math.sin(a[0] - a0), h2 = h - e, r0 = ri - e, r1 = ro + e;
  if (!(h2 > 0 && r0 > h2)) return null;
  const s0 = rho => a0 + Math.asin(h2 / rho), s1 = rho => a1 - Math.asin(h2 / rho), pol = (r, t) => [r * Math.cos(t), r * Math.sin(t)];
  const out = [], b0 = s0(r1), b1 = s1(r1), c0 = s0(r0), c1 = s1(r0), R1 = r1 / Math.cos((b1 - b0) / n / 2);
  out.push(pol(r0, c0));
  for (let i = 0; i <= n; i++) out.push(pol(i === 0 || i === n ? r1 : R1, b0 + (b1 - b0) * i / n));
  for (let i = n; i >= 0; i--) out.push(pol(r0, c0 + (c1 - c0) * i / n));
  return out;
}

// ---- geometry (px in, world out: x, −y; front at z = 0, back at −d) ----
export function prism(THREE, outer, holes, d) {
  const v = ([x, y]) => new THREE.Vector2(x, -y), sh = new THREE.Shape(outer.map(v));
  for (const h of holes) sh.holes.push(new THREE.Path(h.map(v)));
  return new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false, curveSegments: 1 }).translate(0, 0, -d);
}
export const prisms = (THREE, shapes, d) => { // [{ outer, holes }] as one geometry
  const v = ([x, y]) => new THREE.Vector2(x, -y);
  const list = shapes.map(({ outer, holes = [] }) => { const sh = new THREE.Shape(outer.map(v)); for (const h of holes) sh.holes.push(new THREE.Path(h.map(v))); return sh; });
  return new THREE.ExtrudeGeometry(list, { depth: d, bevelEnabled: false, curveSegments: 1 }).translate(0, 0, -d);
};
export const discGeo = (THREE, r, d, n = 40) => new THREE.CylinderGeometry(r, r, d, n).rotateX(Math.PI / 2).translate(0, 0, -d / 2);
export const barGeo = (THREE, hw, d) => new THREE.BoxGeometry(1, 2 * hw, d).translate(.5, 0, -d / 2);

// ---- pieces: one per prim; { update(prim) } moves or rebuilds its meshes ----
// env: { THREE, ctx, k, D, add(parent, geo, mat, name) -> mesh (paint order, depth cleared before it), drop(geo) }
const rel = P => P.map(([x, y]) => `${(x - P[0][0]).toFixed(5)},${(y - P[0][1]).toFixed(5)}`).join(" ");
// A convex polygon (or a plate: outer pts with holes). A rigid move only translates the mesh; a new shape rebuilds it,
// with its own depth: fitRect of its box, halved while F = O ∩ (O − s) comes out empty (§6.7: a part narrower than |s|
// gets less depth), so a plate turning edge-on stays a sliver, as in 2D (C13 review [should]: it vanished).
const AREA_MIN = 1e-4; // px²: below this a shape has nothing to draw (2D too)
const areaOf = P => Math.abs(P.reduce((a, p, i) => { const q = P[(i + 1) % P.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
export function polyPiece(env, parent, P0, cls, { holes0 = null, name = cls, order, src = env.cur } = {}) {
  const { THREE, k } = env, mat = matOf(env.ctx, cls), ord = order ?? env.reserve(1); // its paint slot, even if made later
  let mesh = null, key = "", at = null, d = 0, s = [0, 0];
  function shape(P, holes, dd) {
    const ss = shear(dd, k), F = clipConvex(P, shift(P, ss, -1));
    if (F.length < 3 || areaOf(F) < AREA_MIN) return null;
    const H = (holes ?? []).map(h => hull([...h, ...shift(h, ss, -1)]));
    // holes inside the face: one prism with holes; a hole that reaches the face's edge (a thin, steep plate): F − holes as
    // convex pieces
    if (H.every(h => insideConvex(h, F))) return { geo: prism(THREE, F, H, dd), s: ss };
    const pcs = H.reduce((ps, h) => ps.flatMap(q => subtractConvex(q, h)), [F]).filter(q => areaOf(q) >= AREA_MIN);
    return pcs.length ? { geo: prisms(THREE, pcs.map(outer => ({ outer })), dd), s: ss } : null;
  }
  function update(P, holes = holes0) {
    const kk = rel(P) + (holes ? "|" + holes.map(h => rel([P[0], ...h])).join("|") : "");
    if (kk === key && mesh) { mesh.position.set(P[0][0] - at[0], -(P[0][1] - at[1]), 0); return; }
    const xs = P.map(p => p[0]), ys = P.map(p => p[1]);
    let dd = fitRect(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys), env.D, k), r = null;
    if (areaOf(P) >= AREA_MIN) for (let i = 0; i < 16 && !(r = shape(P, holes, dd)); i++) dd /= 2;
    if (r) {
      if (mesh) { env.drop(mesh.geometry); mesh.geometry = r.geo; env.keep(r.geo); }
      else mesh = env.add(parent, r.geo, mat, name, ord, src);
      d = dd; s = r.s; mesh.userData.d = d; mesh.userData.s = s;
    }
    if (mesh) { mesh.visible = !!r; mesh.position.set(0, 0, 0); } // no shape: hidden, its last geometry kept (freed later)
    key = kk; at = P[0];
  }
  update(P0);
  const hide = () => { if (mesh) mesh.visible = false; key = ""; }; // gone for now (a pin turned away): the next update rebuilds
  return { update, hide, get mesh() { return mesh; }, get d() { return d; } };
}
// Open strokes: one bar per segment of a polyline (or per seg of a list), round caps unless cap "butt".
export function barsPiece(env, parent, n, w, cls, { butt = false, name = cls } = {}) {
  const { THREE, k } = env, d = fitR(w / 2, env.D, k), s = shear(d, k), hw = w / 2 - Math.hypot(...s) / 2, mat = matOf(env.ctx, cls);
  const geo = barGeo(THREE, hw, d), bars = Array.from({ length: n }, () => env.add(parent, geo, mat, name));
  bars.forEach((b, j) => { b.userData.j = j; }); // its seg's index (checks)
  env.keep(geo);
  function update(segs) {
    bars.forEach((b, i) => {
      const sg = segs[i];
      if (!sg) { b.visible = false; return; }
      let [[x0, y0], [x1, y1]] = sg; const L = Math.hypot(x1 - x0, y1 - y0), u = L ? [(x1 - x0) / L, (y1 - y0) / L] : [1, 0];
      const cut = butt ? Math.abs(s[0] * u[0] + s[1] * u[1]) / 2 : 0, len = L - 2 * cut;
      b.visible = !butt || len > 1e-6; // a round-capped zero-length stroke is a dot in SVG: a 1e-3 px bar, swept by s
      if (!b.visible) return;
      x0 += u[0] * cut; y0 += u[1] * cut;
      b.position.set(x0 - s[0] / 2, -(y0 - s[1] / 2), 0); b.rotation.z = -Math.atan2(u[1], u[0]); b.scale.x = Math.max(len, 1e-3);
      b.userData.seg = [[x0, y0], [x0 + u[0] * len, y0 + u[1] * len]]; b.userData.hw = hw; b.userData.d = d; b.userData.s = s;
    });
  }
  return { update, bars, d, hw, s };
}
// A circle: radius r − |s|/2, centre −s/2.
export function discPiece(env, parent, r, cls, name = cls) {
  const { THREE, k } = env, d = fitR(r, env.D, k), s = shear(d, k), r2 = r - Math.hypot(...s) / 2, geo = discGeo(THREE, r2, d);
  env.keep(geo);
  const mesh = env.add(parent, geo, matOf(env.ctx, cls), name);
  mesh.userData.d = d; mesh.userData.s = s; mesh.userData.r = r2;
  return { update(c) { mesh.position.set(c[0] - s[0] / 2, -(c[1] - s[1] / 2), 0); }, mesh, d, s };
}
// A turning part: shapes (convex pieces and circles, the part's own frame, y down) eroded by e, in a rotor turned by a,
// the whole moved by −s/2 on screen. make(e) -> { shapes: [{ outer, holes }] } already eroded.
export function turnPiece(env, parent, e, make, mat, name) {
  const { THREE, k } = env, d = depthOfE(e, k), s = shear(d, k), wrap = new THREE.Group(), rotor = new THREE.Group();
  wrap.position.set(-s[0] / 2, s[1] / 2, 0); wrap.add(rotor); parent.add(wrap);
  const geo = prisms(THREE, make(e), d);
  env.keep(geo);
  const mesh = env.add(rotor, geo, mat, name);
  mesh.userData.d = d; mesh.userData.s = s; mesh.userData.e = e;
  return { turn(a) { rotor.rotation.z = -a; }, mesh, d, s, e };
}

// ---- turning shapes ----
// A skeleton disc (gear body or wheel blank): circle R − e with its sector holes grown by e. null if the web can't keep
// its spokes and rim at e.
export function webShape(R, holes, n, e) {
  const H = holes.map((h, i) => sectorGrown(h, TAU * i / n, TAU * (i + 1) / n, e));
  if (H.some(h => !h || Math.max(...h.map(p => Math.hypot(...p))) >= R - e)) return null;
  return { outer: circlePts(R - e, 96), holes: H };
}
// the largest e (≤ e0) at which the web keeps spokes and rim, by halving
export const fitWeb = (R, holes, n, e0) => { let e = e0; while (e > .02 && !webShape(R, holes, n, e)) e *= .8; return e; };
// Gear teeth (svg.js gearPts: per tooth its profile, then the root point): each tooth with two points at its base angles
// inside the root circle, as a convex piece, eroded by e.
export function gearTeeth(N, m, e) {
  const pts = gearPts(N, m), per = pts.length / N, rf = gearGeom(N, m).rf, out = [];
  for (let j = 0; j < N; j++) {
    const t = pts.slice(j * per, j * per + per - 1), ang = p => Math.atan2(p[1], p[0]), rb = rf - 2 * e - 1;
    const base = [t[0], t.at(-1)].map(p => [rb * Math.cos(ang(p)), rb * Math.sin(ang(p))]);
    const F = erodeConvex(hull([...t, ...base]), e);
    if (F.length >= 3) out.push({ outer: F, holes: [] });
  }
  return out;
}
export const tipWidth = (N, m) => { const t = gearPts(N, m).slice(0, gearPts(N, m).length / N - 1), mid = t.length / 2;
  return Math.hypot(t[mid - 1][0] - t[mid][0], t[mid - 1][1] - t[mid][1]); };
export function gearPiece(env, parent, { N, m, tone }, name = "gear") {
  const G = gearGeom(N, m), holes = gearHoles(N, m), n = G.n;
  const e = fitWeb(G.rf, holes, n, Math.min(eMax(env.k, env.D), tipWidth(N, m) / 4));
  const outer = new env.THREE.Group(); parent.add(outer);
  const body = turnPiece(env, outer, e, ee => [webShape(G.rf, holes, n, ee), ...gearTeeth(N, m, ee)], env.ctx.mat(TONE[tone] ?? TONE[""]), name);
  const hub = discPiece(env, outer, G.hub, "hub", `${name} hub`);
  hub.update([0, 0]);
  return { update(p) { outer.position.set(p.at[0], -p.at[1], 0); body.turn(p.a); }, body, hub, e };
}
export function wheelPiece(env, parent, { r, tone }, name = "wheel") {
  const G = wheelGeom(r), holes = wheelHoles(r), e = fitWeb(r, holes, G.n, Math.min(eMax(env.k, env.D), r / 4));
  const outer = new env.THREE.Group(); parent.add(outer);
  const body = turnPiece(env, outer, e, ee => [webShape(r, holes, G.n, ee)], env.ctx.mat(TONE[tone] ?? TONE[""]), name);
  const hub = discPiece(env, outer, G.hub, "hub", `${name} hub`);
  hub.update([0, 0]);
  return { update(p) { outer.position.set(p.at[0], -p.at[1], 0); body.turn(p.a); }, body, hub, e };
}

// ---- prims -> pieces (heads3d-b.js adds segs, polys and parts) ----
export function kindOf(p) {
  if (p.raw != null) return p.rects ? "rects" : null;
  if (p.gear) return "gear";
  if (p.wheel) return "wheel";
  if (p.parts) return "parts";
  if (p.holes) return "plate";
  if (p.segs) return "segs";
  if (p.polys) return "polys";
  if (p.c) return "circle";
  if (Array.isArray(p.d)) return p.open ? "rod" : "poly";
  return null;
}
export const BASE = {
  rects: (env, parent, p) => { p.rects.forEach(([x0, y0, x1, y1], i) => polyPiece(env, parent, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], p.cls, { name: `frame ${i}` })); return { update() {} }; },
  plate: (env, parent, p) => { const pc = polyPiece(env, parent, p.pts, p.cls, { holes0: p.holes, name: "plate" }); return { update: q => pc.update(q.pts, q.holes), pc }; },
  poly: (env, parent, p) => { const pc = polyPiece(env, parent, p.d, p.cls); return { update: q => pc.update(q.d), pc }; },
  rod: (env, parent, p) => { const segs = q => q.d.slice(1).map((b, i) => [q.d[i], b]), pc = barsPiece(env, parent, p.d.length - 1, WIDTH[p.cls] ?? 3, p.cls);
    return { update: q => pc.update(segs(q)), pc }; },
  circle: (env, parent, p) => { const pc = discPiece(env, parent, p.r, p.cls); return { update: q => pc.update(q.c), pc }; },
  gear: (env, parent, p) => gearPiece(env, parent, p.gear),
  wheel: (env, parent, p) => wheelPiece(env, parent, p.wheel)
};

// The SVG elements a GL head hides: every child of its g.head but the gantry's rivets and filigree brackets.
export const twinOf = root => root ? [...root.children].filter(el => !el.classList?.contains("rivet") && !el.querySelector?.(".filigree")) : [];

// ---- a builder's piece environment (heads here; C16's back3d.js folder too): paint order, depth cleared per mesh ----
export function makeEnv(ctx, D = ctx.rig?.depth ?? T3.rig.depth) {
  const { THREE } = ctx, root = new THREE.Group(), meshes = [], geos = new Set();
  const env = {
    THREE, ctx, k: ctx.k ?? obliqueK(), D,
    order: 0,
    reserve(n) { const o = env.order; env.order += n; return o; }, // paint-order slots for meshes made later (pins)
    cur: null, // the prim being built ({ tag, i, kind }), kept on its meshes (checks)
    add(parent, geo, mat, name, order = env.order++, src = env.cur) {
      const me = new THREE.Mesh(geo, mat);
      me.name = name; me.userData.src = src; me.renderOrder = order; me.onBeforeRender = r => r.clearDepth(); // SVG paint order
      parent.add(me); meshes.push(me); geos.add(geo); return me;
    },
    keep: geo => geos.add(geo),
    drop: geo => { geos.delete(geo); geo.dispose(); }
  };
  return { env, root, meshes, geos };
}

// ---- the builder (rig3d.js; heads3d-b.js registers it as "head" with its own pieces) ----
export function buildHead(ctx, { part }, extra = {}) {
  if (!part?.rig || !part.pose) return { root: null };
  const { THREE } = ctx, H = { ...BASE, ...extra }, { env, root, meshes, geos } = makeEnv(ctx);
  root.name = `head ${part.kind}`;

  const piece = (p, i, tag) => {
    const kind = kindOf(p), make = H[kind];
    if (!make) throw new Error(`heads3d: no GL piece for ${part.kind} ${tag} ${i} (${kind ?? "raw"})`);
    env.cur = { tag, i, kind };
    return make(env, root, p);
  };
  part.rig.frame.forEach((p, i) => piece(p, i, "frame").update(p)); // placed once (rods and circles place on update)
  const first = part.rig.draw(part.pose).prims, moving = first.map((p, i) => piece(p, i, "prim"));
  function pose(pt = part) {
    const q = pt?.pose; if (!q) return;
    const prims = pt.rig.draw(q).prims;
    moving.forEach((pc, i) => pc.update(prims[i]));
    root.position.y = -q.dy;
    root.updateMatrixWorld(true);
  }
  pose();
  return {
    root, meshes, pose,
    opacity: () => part.pose?.o ?? 1,
    twin: () => twinOf(part.root),
    dispose() { for (const g of geos) g.dispose(); geos.clear(); }
  };
}
