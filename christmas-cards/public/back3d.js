// D3 C16: the back slot in 3D (design/D3.md r4 §3 "Depth order with the paper", §6.7, §9): rig3d.js's "folder" builder,
// the origami folding table's machine (origami.js createFolder) from its pose seam (part.pose, part.rig): the riveted base
// plate, the skeleton train with its crank and knob, the brass table, the iron post, and the eject (sleeve, ram rod, ram
// block, lip). The sheets are paper and the hopper paints over them in 2D, so both stay SVG (origami.js glOrder lists
// them after the machine; rig3d's prefix keeps them SVG). The feed bed stays SVG while three.rig.feed is off (default):
// no feed builder is registered (deferred: tunable), and page.js's glBox lets the folder go GL beside it unless they overlap.
// Rim inset as heads3d-a.js (§6.7, depth 4 px): rounded rects as convex polygons F = O ∩ (O − s) (their corner arcs
// sampled on the arc, so the chords lie inside); gears, hubs, crank and knob as turning parts eroded by e = |s|/2 in their
// own frame (gears: e ≤ tip width/4, as the heads' trains). The folder draws in a 100-unit square scaled by k and mirrored
// for a left gate; every shape is built in folder units, then mapped to stage px (a mirrored turning part: its shape
// mirrored, its angle negated).
// Deferred (tunable): rivets and the hopper's filigree stay SVG (decoration over the iron, as the heads); no outline strokes;
// the lip's depth follows its shape (polyPiece halves it while F would be empty, so it never vanishes edge-on).
import { registerRig } from "./rig3d.js";
import { fold as E } from "./cfg.js";
import { gearPts, gearGeom, gearHoles, gearAngle, TONE } from "./svg.js";
import { makeEnv, polyPiece, turnPiece, eMax, matOf, webShape, fitWeb, gearTeeth, tipWidth, circlePts, ccw } from "./heads3d-a.js";

// a rounded rect as a convex polygon, corner arcs sampled on the arc (n points each)
export function rrectPts(x, y, w, h, r = 0, n = 6) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  if (!r) return [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
  const arc = (cx, cy, a0) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + Math.PI / 2 * i / n; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; });
  return [...arc(x + w - r, y + r, -Math.PI / 2), ...arc(x + w - r, y + h - r, 0), ...arc(x + r, y + h - r, Math.PI / 2), ...arc(x + r, y + r, Math.PI)];
}
const rotU = ([x, y], deg) => { const a = deg * Math.PI / 180; return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]; };

// The machine's shapes at a pose, in stage px, in 2D paint order. Rigid: { key, cls, pts }; turning: { key, turn, at, a }.
export function folderPrims(rig, q) {
  const { box, k, R, Lu, train, TRAIN_AT, LIP_W, crankR } = rig, mx = u => R ? u : 100 - u;
  const art = ([u, v]) => [box.x + k * mx(u), box.y + k * v], ej = ([u, v]) => [box.x + k * u, box.y + k * v];
  const rect = (to, key, cls, x, y, w, h, r) => ({ key, cls, pts: rrectPts(x, y, w, h, r).map(to) });
  const out = [rect(art, "plate", "plate-fe", 0, 86, 100, 14, 3)];
  train.forEach((g, i) => {
    const at = art([TRAIN_AT[0] + g.x, TRAIN_AT[1] + g.y]), a = gearAngle(g, q.theta) * (R ? 1 : -1);
    out.push({ key: `gear ${i}`, turn: "gear", i, at, a }, { key: `hub ${i}`, turn: "hub", i, at, a });
    if (!i) out.push({ key: "crank", turn: "crank", at, a }, { key: "knob", turn: "knob", at, a });
  });
  out.push(rect(art, "table", "of-table", 30, 76, 70, 10, 1.5), rect(art, "post", "of-post", 30, 6, 5, 70, 1));
  out.push(rect(ej, "sleeve", "of-sleeve", mx(R ? 27 : 38), 66, 11, 6, 1),
    rect(ej, "ram rod", "of-ram", R ? 30 : 70 - (q.ram - 35), 68, Math.max(0, q.ram - 35), 2, 0),
    rect(ej, "ram block", "of-ram", R ? q.ram - 5 : 100 - q.ram, 65, 5, 11, 1));
  const psi = R ? q.lip : 180 - q.lip;
  out.push({ key: "lip", cls: "of-lip", pts: rrectPts(0, -LIP_W / 2, Lu, LIP_W, 1).map(p => rotU(p, psi)).map(([x, y]) => ej([mx(100) + x, 76 + y])) });
  return out;
}

// the SVG twins: every machine element that the GL draws (rivets and the hopper stay SVG)
export const twinOf = root => root ? [...root.querySelectorAll(".of-art .plate-fe, .of-art .spin, .of-table, .of-post, .of-eject > *")] : [];

export function buildFolder(ctx, { part }) {
  if (!part?.rig || !part.pose || !part.root) return { root: null };
  const { env, root, meshes, geos } = makeEnv(ctx), { THREE } = ctx, { k: K, R, train, crankR } = part.rig, E0 = eMax(env.k, env.D);
  root.name = "folder";
  const mir = P => R ? P : ccw(P.map(([x, y]) => [-x, y])), scale = P => P.map(([x, y]) => [K * x, K * y]);
  const local = (sh, f = P => mir(scale(P))) => ({ outer: f(sh.outer), holes: (sh.holes ?? []).map(f) });
  const pieces = new Map();
  function make(p) {
    env.cur = { key: p.key };
    if (p.cls) return polyPiece(env, root, p.pts, p.cls, { name: p.key });
    const wrap = new THREE.Group(); root.add(wrap);
    let tp;
    if (p.turn === "gear") { // in folder units, eroded by e/K, then scaled and mirrored
      const g = train[p.i], { N } = g, m = E.train.m, G = gearGeom(N, m), holes = gearHoles(N, m);
      const eu = fitWeb(G.rf, holes, G.n, Math.min(E0 / K, tipWidth(N, m) / 4)), tone = p.i ? "st" : "";
      tp = turnPiece(env, wrap, eu * K, ee => [webShape(G.rf, holes, G.n, ee / K), ...gearTeeth(N, m, ee / K)].filter(Boolean).map(sh => local(sh)), ctx.mat(TONE[tone]), p.key);
    } else if (p.turn === "hub") {
      const r = gearGeom(train[p.i].N, E.train.m).hub * K, e = Math.min(E0, r / 2);
      tp = turnPiece(env, wrap, e, ee => [{ outer: circlePts(r - ee, 40) }], matOf(ctx, "hub"), p.key);
    } else if (p.turn === "crank") { // round-capped stroke 2.2 units from the centre to crankR: a bar of half-width w/2 − e
      const w = 2.2 * K, e = Math.min(E0, w / 4), L = crankR * K;
      tp = turnPiece(env, wrap, e, ee => [{ outer: mir([[0, -(w / 2 - ee)], [L, -(w / 2 - ee)], [L, w / 2 - ee], [0, w / 2 - ee]]) }], matOf(ctx, "of-crank"), p.key);
    } else { // knob: circle r 1.9 units at crankR on the crank
      const r = 1.9 * K, e = Math.min(E0, r / 2), c = mir([[crankR * K, 0]])[0];
      tp = turnPiece(env, wrap, e, ee => [{ outer: circlePts(r - ee, 32, false, c) }], matOf(ctx, "of-knob"), p.key);
    }
    tp.mesh.userData.at = p.at;
    return { update: q => { wrap.position.set(q.at[0], -q.at[1], 0); tp.turn(q.a); }, tp };
  }
  const first = folderPrims(part.rig, part.pose);
  for (const p of first) pieces.set(p.key, make(p));
  function pose(pt = part) {
    const q = pt?.pose; if (!q) return;
    for (const p of folderPrims(pt.rig, q)) { const pc = pieces.get(p.key); p.cls ? pc.update(p.pts) : pc.update(p); }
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

export const RIG = { build: buildFolder };
registerRig("folder", RIG); // card.js imports this module (the C16 hook)
