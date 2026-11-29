// D3 C15: the stamp arm in 3D (design/D3.md r4 §6.7; rig3d.js hosts it last in the front slot, after the head). The arm
// reads ornament.js's pose seam (part.pose: rig.at(ph) and the elbow's turn) and the rig's own geometry (armRig,
// handGeom), so 2D and 3D read one pose. Look: §6.2 brass, iron and steel by the SVG's classes, the fixed sun; front faces
// at z = 0 in stage px, depth three.rig.stampDepth behind them.
// Rim inset (§6.7, with heads3d-a.js's kit): a point d behind its front face shows s = d·k px down-right, so every
// primitive's silhouette stays inside its 2D outline O:
// - bracket plate and handle (rounded rects): right and bottom edges pulled in by s, corner radius kept (depth at most
//   (side − 2r)/k so the face keeps it); die face and side (convex quads): F = O ∩ (O − s);
// - links and the inked lip (round-capped strokes): one bar per segment, centreline moved by −s/2, half-width w/2 − |s|/2;
// - pivots: radius r − |s|/2, centre moved by −s/2; the elbow gear: heads3d-a.js gearPiece (eroded by e, thin).
// - narrow primitives keep half their width (fitR / fitRect, as heads3d-a.js): the lip (1.2 px) is .86 px deep.
// Paint order: each mesh renders with the depth cleared before it, in the SVG's order (plate, link, link hi, elbow gear,
// die side, die, lip, handle, hand pivot, shoulder pivot). The twin (data-gl) is every arm element but the bracket's
// filigree and rivets and the handle's knurl, which stay SVG (decor over the GL, as the heads' rivets).
// Corrections / deferred (tunable): instead of the filigree, rivets and knurl in GL -> SVG (painted over the GL arm, so the
// links no longer cover the bracket's filigree in 3D); instead of 2D's outline strokes (.7–1.5 px) -> none (fills only);
// instead of round joins and caps on the links -> bars meeting under the elbow gear and the pivots.
import { three as T3 } from "./cfg.js";
import { obliqueK } from "./kit3d.js";
import { handGeom } from "./ornament.js";
import { shear, fitR, fitRect, clipConvex, shift, prism, barGeo, discGeo, gearPiece } from "./heads3d-a.js";
import { registerRig } from "./rig3d.js";

// stroke widths (ornament.css), wide / narrow
export const LINK_W = { lo: [5, 4], hi: [2.6, 2] }, LIP_W = 1.2;
const MAT = { plate: "--iron", lo: "--brass-lo", hi: "", die: "", side: "--brass-lo", lip: ["--orn-ink", { metalness: 0, roughness: .8 }],
              handle: "--steel", pivot: "--brass-hi" };
const matOf = (ctx, key) => { const m = MAT[key]; return Array.isArray(m) ? ctx.mat(m[0], m[1]) : ctx.mat(m); };

// a rounded rect [x0, y0, x1, y1], radius r, as a polygon (arcs inscribed)
export function rrPts([x0, y0, x1, y1], r, n = 6) {
  const R = Math.max(0, Math.min(r, (x1 - x0) / 2, (y1 - y0) / 2));
  if (!R) return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  const arc = (cx, cy, a0) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + Math.PI / 2 * i / n; return [cx + R * Math.cos(a), cy + R * Math.sin(a)]; });
  return [...arc(x1 - R, y0 + R, -Math.PI / 2), ...arc(x1 - R, y1 - R, 0), ...arc(x0 + R, y1 - R, Math.PI / 2), ...arc(x0 + R, y0 + R, Math.PI)];
}
// the rounded rect's front face and depth: edges pulled in by s at right and bottom, radius kept
export function rrFace(box, r, D, k) {
  const w = box[2] - box[0], h = box[3] - box[1], d = Math.min(fitRect(w, h, D, k), ...(r ? [(w - 2 * r) / k[0], (h - 2 * r) / k[1]] : []));
  const s = shear(d, k);
  return { d, s, pts: rrPts([box[0], box[1], box[2] - s[0], box[3] - s[1]], r) };
}

export function buildArm(ctx, { part }) {
  if (!part?.rig || !part.pose) return { root: null };
  const { THREE } = ctx, k = ctx.k ?? obliqueK(), D = ctx.rig?.stampDepth ?? T3.rig.stampDepth, { rig } = part, { S, b, sc } = rig;
  const root = new THREE.Group(), meshes = [], geos = new Set(), w = part.narrow ? 1 : 0;
  root.name = "stamp arm";
  const env = {
    THREE, ctx, k, D, order: 0, cur: null,
    add(parent, geo, mat, name, order = env.order++) {
      const me = new THREE.Mesh(geo, mat);
      me.name = name; me.renderOrder = order; me.onBeforeRender = r => r.clearDepth(); // SVG paint order
      parent.add(me); meshes.push(me); geos.add(geo); return me;
    },
    keep: geo => geos.add(geo), drop: geo => { geos.delete(geo); geo.dispose(); }
  };
  const poly = (parent, P, d, key, name) => { // convex polygon: F = O ∩ (O − s)
    const F = clipConvex(P, shift(P, shear(d, k), -1)), me = env.add(parent, prism(THREE, F, [], d), matOf(ctx, key), name);
    me.userData.d = d; return me;
  };
  const rr = (parent, box, r, key, name) => { const f = rrFace(box, r, D, k), me = env.add(parent, prism(THREE, f.pts, [], f.d), matOf(ctx, key), name); me.userData.d = f.d; return me; };
  const disc = (parent, r, key, name) => {
    const d = fitR(r, D, k), s = shear(d, k), me = env.add(parent, discGeo(THREE, r - Math.hypot(...s) / 2, d).translate(-s[0] / 2, s[1] / 2, 0), matOf(ctx, key), name);
    me.userData.d = d; me.userData.r = r - Math.hypot(...s) / 2; return me;
  };
  const bars = (parent, n, wd, key, name) => {
    const d = fitR(wd / 2, D, k), s = shear(d, k), hw = wd / 2 - Math.hypot(...s) / 2, geo = barGeo(THREE, hw, d), mat = matOf(ctx, key);
    const list = Array.from({ length: n }, () => { const me = env.add(parent, geo, mat, name); me.userData.d = d; me.userData.hw = hw; return me; });
    return { list, place(segs) { list.forEach((me, i) => { const [[x0, y0], [x1, y1]] = segs[i], L = Math.hypot(x1 - x0, y1 - y0);
      me.visible = L > 1e-6; me.position.set(x0 - s[0] / 2, -(y0 - s[1] / 2), 0); me.rotation.z = -Math.atan2(y1 - y0, x1 - x0); me.scale.x = Math.max(L, 1e-6);
      me.userData.seg = segs[i]; }); } };
  };
  // fixed: the bracket plate; then the links, the elbow gear, the hand, the shoulder pivot
  rr(root, [S[0] - b / 2, S[1] - b / 2, S[0] + b / 2, S[1] + b / 2], 2, "plate", "plate");
  const lo = bars(root, 2, LINK_W.lo[w], "lo", "link"), hi = bars(root, 2, LINK_W.hi[w], "hi", "link hi");
  const gear = gearPiece(env, root, { N: 10, m: 1.1 * sc, tone: "st" }, "elbow");
  const hand = new THREE.Group(); root.add(hand);
  const H = handGeom(rig);
  poly(hand, H.side, fitRect(...span(H.side), D, k), "side", "die side");
  poly(hand, H.top, fitRect(...span(H.top), D, k), "die", "die");
  bars(hand, 1, LIP_W, "lip", "lip").place([[H.bl, H.br]]);
  rr(hand, [-H.hw, -H.hh, H.hw, H.y0], H.hw / 2, "handle", "handle");
  disc(hand, 2.2 * sc, "pivot", "hand pivot").position.set(0, H.hh, 0);
  disc(root, 3.2 * sc, "pivot", "pivot").position.set(S[0], -S[1], 0);
  function pose(pt = part) {
    const a = pt?.pose; if (!a) return;
    const segs = [[S, a.E], [a.E, a.T]];
    lo.place(segs); hi.place(segs);
    gear.update({ at: a.E, a: a.ang });
    hand.position.set(a.P[0], -a.P[1], 0);
    root.position.y = -a.dy;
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
const span = P => { const xs = P.map(p => p[0]), ys = P.map(p => p[1]); return [Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)]; };
// The SVG elements the GL arm hides: every element of g.orn-arm but the bracket's filigree and rivets and the knurl.
export function twinOf(root) {
  if (!root) return [];
  const keep = el => el.matches?.(".filigree, .rivet, .orn-knurl, .lb-tag") || el.querySelector?.(".filigree, .rivet, .orn-knurl, .lb-tag");
  const out = [], walk = el => { for (const c of el.children) { if (!keep(c)) out.push(c); else if (!c.matches(".filigree, .rivet, .orn-knurl, .lb-tag")) walk(c); } };
  walk(root);
  return out;
}
export const RIG = { build: buildArm };
registerRig("arm", RIG); // card.js imports this module (the C15 hook)
