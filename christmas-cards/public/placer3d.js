// D3 C12: the placer arm in 3D (design/D3.md r4 §6.7; rig3d.js hosts it in the front slot, first in the GL prefix).
// The arm reads placer.js's pose seam (part.pose: P = pickRig's pose, op, gear, thread) and is drawn from the same rig and
// lane as the SVG (partsOf), so it follows the pure rig P1–P18 test. Look: §6.2 brass and iron, the fixed sun; front
// faces at z = 0 in rig px (the canvas's px), depth three.rig.armDepth behind them.
// Rim inset (§6.7): a point d behind its front face shows s = d·k px down-right, so each primitive's front face F is cut so
// that F and F + s both lie inside its convex 2D outline O; the silhouette (F swept by s) is then inside O (O convex).
// - rect / rounded rect (screw, foot, gearbox, clamp): right and bottom edges pulled in by s: the silhouette is O exactly.
// - circle (boss, pin): radius r − |s|/2, centre moved by −s/2.
// - rod (link): centreline moved by −s/2, half-width w/2 − |s|/2, no end caps (inside 2D's round-capped stroke).
// - stem: the rect of 2D's round-capped stroke (inside it); bellows and cup: the rects inside their pleat valleys and the
//   cup's narrow edge (inside the pleated and tapered outlines).
// Each primitive renders with the depth cleared before it, in the SVG's paint order (screw, thread, foot, gearbox, gear,
// clamp, link, boss, stem, bellows, cup, pin), so overlaps resolve as 2D does. The carried items stay SVG (rig3d: carried).
// Corrections / deferred (tunable): instead of the gearbox gear at armDepth -> a flat gear (.1 px deep: |s|/2 = .035 px
// outside its toothed outline at most; a toothed polygon is not eroded here); instead of the carriage's rivets -> none in
// GL (decor, 1.4 px); instead of the thread's pattern -> its diagonals as flat brass-lo bands (stroke 1 px) at z = 0,
// clipped to the screw's front face; instead of the SVG's outline strokes (.5–.8 px) -> none (fills only); instead of the
// hub circle over the gear -> the gear's own solid hub. checks/placer3d.check.mjs: RP1, PA0, SC1, PA1, SP1.
import { three as T3, origami as O } from "./cfg.js";
import { gearPts, gearHoles } from "./svg.js";
import * as PL from "./placer.js"; // a namespace: smoke-v4's seams stub of placer.js has no partsOf (instead of a named import -> a load error there)
import { obliqueK } from "./kit3d.js";
import { registerRig } from "./rig3d.js";

const partsOf = (...a) => PL.partsOf(...a);
const A = O.arm, CUP_H = 1.5; // CUP_H as placer.js (the leather cup's height)
const bellowsW = (g, puff = 0) => g.cup * .6 * (1 + .15 * puff); // as placer.js
export const GEAR_D = .1; // the flat gearbox gear's depth (px)

// s for a depth d: [sx, sy] (down-right, rig px)
export const shear = (d = T3.rig.armDepth, k = obliqueK()) => [d * k[0], d * k[1]];

// A primitive narrower than |s| (§6.7): instead of depth w/|k| (a zero front face) -> w/(2|k|) (deferred: tunable; none
// at cfg's sizes: the narrowest, the 2.5 px link and its 1.25 px pin, keep 1.5 px). fitR: a circle or rod of radius r;
// fitRect: a w×h rect (its face keeps half of each side).
export const fitR = (r, d, k) => Math.min(d, r / Math.hypot(...k));
export const fitRect = (w, h, d, k) => Math.min(d, w / (2 * k[0]), h / (2 * k[1]));

// The 3D silhouettes' boxes in partsOf's shape (rig px), for P18-3D. Rects as 2D; the link as 2D's (its rod lies inside
// the capsule, SC1); circles, stem, bellows and cup by the rules above.
export function silhouetteParts(rig, P, lane, d = T3.rig.armDepth, k = obliqueK()) {
  const B = partsOf(rig, P, lane), { g } = rig, b = (left, top, right, bottom) => ({ left, top, right, bottom });
  const disc = (c, r) => { const [sx, sy] = shear(fitR(r, d, k), k), r2 = r - Math.hypot(sx, sy) / 2; return b(c[0] - sx / 2 - r2, c[1] - sy / 2 - r2, c[0] + sx / 2 + r2, c[1] + sy / 2 + r2); };
  const [tx, ty] = P.tip, by = ty + g.stem, cy = by + g.bellows, f = 1 + .15 * (P.puff ?? 0), bw0 = bellowsW(g) / 2, cw = Math.min(bw0, g.cupR);
  return { ...B, pin: disc(P.tip, g.pinR), stem: b(tx - .75, ty, tx + .75, by), bellows: b(tx - .7 * bw0 * f, by, tx + .7 * bw0 * f, cy - CUP_H),
           cup: b(tx - cw, cy - CUP_H, tx + cw, cy) };
}

// ---- the builder (rig3d.js registerRig("placer", ...)) ----
function rrShape(THREE, x0, y0, x1, y1, r = 0) { // rig px (y down) -> a shape in world (y up)
  const s = new THREE.Shape(), X0 = x0, X1 = x1, Y0 = -y1, Y1 = -y0, R = Math.max(0, Math.min(r, (X1 - X0) / 2, (Y1 - Y0) / 2));
  if (!R) { s.moveTo(X0, Y0); s.lineTo(X1, Y0); s.lineTo(X1, Y1); s.lineTo(X0, Y1); s.closePath(); return s; }
  s.moveTo(X0 + R, Y0); s.lineTo(X1 - R, Y0); s.absarc(X1 - R, Y0 + R, R, -Math.PI / 2, 0, false); s.lineTo(X1, Y1 - R);
  s.absarc(X1 - R, Y1 - R, R, 0, Math.PI / 2, false); s.lineTo(X0 + R, Y1); s.absarc(X0 + R, Y1 - R, R, Math.PI / 2, Math.PI, false);
  s.lineTo(X0, Y0 + R); s.absarc(X0 + R, Y0 + R, R, Math.PI, 1.5 * Math.PI, false);
  return s;
}
const extrude = (THREE, shape, d) => new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false, curveSegments: 10 }).translate(0, 0, -d);
// rect (rig px) eroded by s: front face [x0, y0, x1 − sx, y1 − sy], same corner radius (a rounded rect's silhouette is the
// 2D rounded rect: each corner arc swept by s stays inside the 2D corner, as for the rect's edges)
const rectF = (THREE, [x0, y0, x1, y1], d, k, r = 0) => {
  // a rounded rect keeps its corner radius r whole on the face (a tighter face corner would poke out of 2D's): instead of
  // armDepth -> at most (side − 2r)/k (the 2 px foot at r .6: 1.40 px; deferred: tunable)
  const dd = Math.min(fitRect(x1 - x0, y1 - y0, d, k), ...(r ? [(x1 - x0 - 2 * r) / k[0], (y1 - y0 - 2 * r) / k[1]] : [])), [sx, sy] = shear(dd, k);
  return extrude(THREE, rrShape(THREE, x0, y0, x1 - sx, y1 - sy, r), dd);
};
// a disc of 2D radius r: radius r − |s|/2 and its centre moved by −s/2 (world: +y is up)
const discF = (THREE, r, d, k) => {
  const dd = fitR(r, d, k), [sx, sy] = shear(dd, k), r2 = r - Math.hypot(sx, sy) / 2;
  return new THREE.CylinderGeometry(r2, r2, dd, 24).rotateX(Math.PI / 2).translate(-sx / 2, sy / 2, -dd / 2);
};
export const THREAD_W = 1; // placer.css .op-thread stroke-width

export function buildPlacer(ctx, { part }) {
  if (!part?.rig) return { root: null };
  const { THREE } = ctx, { rig, lane } = part, { g } = rig, d = T3.rig.armDepth, k = ctx.k ?? obliqueK();
  const root = new THREE.Group(), meshes = [];
  const add = (parent, geo, mat, name) => {
    const me = new THREE.Mesh(geo, mat);
    me.name = name; me.renderOrder = meshes.length; me.userData.prim = name;
    me.onBeforeRender = r => r.clearDepth(); // SVG paint order: each primitive over the ones before it
    parent.add(me); meshes.push(me); return me;
  };
  const B0 = partsOf(rig, rig.poseAt(0), lane), R = b => [b.left, b.top, b.right, b.bottom];
  const iron = ctx.mat("--iron"), brass = ctx.mat(""), brassHi = ctx.mat("--brass-hi"), brassLo = ctx.mat("--brass-lo"), ironHi = ctx.mat("--iron-hi"), cupM = ctx.mat("--copper-lo");
  // fixed: screw, thread, foot, gearbox, gear
  add(root, rectF(THREE, R(B0.screw), d, k), brass, "screw");
  // the thread: the 2D pattern's diagonals (one per pitch, phase pose.thread), 1 px bands clipped to the screw's front face
  const pitch = A.pitch[g.w], sc = B0.screw, nT = Math.ceil((sc.bottom - sc.top) / pitch) + 2, [ssx, ssy] = shear(fitRect(sc.right - sc.left, sc.bottom - sc.top, d, k), k);
  const tpos = new Float32Array(nT * 12), tidx = [];
  for (let i = 0; i < nT; i++) tidx.push(4 * i, 4 * i + 1, 4 * i + 2, 4 * i, 4 * i + 2, 4 * i + 3);
  const tgeo = new THREE.BufferGeometry();
  tgeo.setAttribute("position", new THREE.BufferAttribute(tpos, 3));
  tgeo.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(nT * 12).map((_, j) => j % 3 === 2 ? 1 : 0), 3));
  tgeo.setIndex(tidx);
  const thread = add(root, tgeo, brassLo, "thread");
  function threadAt(ph) { // tile i's diagonal from (left, top + pitch) to (left + rail, top), top = ph + j·pitch (user space)
    const h = THREAD_W / 2, L = sc.left, rail = sc.right - sc.left, len = Math.hypot(rail, pitch), n = [pitch / len * h, rail / len * h];
    const j0 = Math.floor((sc.top - ph) / pitch) - 1;
    for (let i = 0; i < nT; i++) {
      const top = ph + (j0 + i) * pitch;
      let u0 = Math.max(h / rail, (top + pitch - (sc.bottom - ssy - h)) / pitch), u1 = Math.min((rail - ssx - h) / rail, (top + pitch - sc.top - h) / pitch);
      if (!(u1 > u0)) u1 = u0 = 0;
      const P = u => [L + u * rail, top + pitch - u * pitch], [a, b] = [P(u0), P(u1)];
      const q = [[a[0] - n[0], a[1] - n[1]], [b[0] - n[0], b[1] - n[1]], [b[0] + n[0], b[1] + n[1]], [a[0] + n[0], a[1] + n[1]]];
      q.forEach(([x, y], v) => tpos.set(u1 > u0 ? [x, -y, 0] : [L, -sc.top, 0], 12 * i + 3 * v));
    }
    tgeo.attributes.position.needsUpdate = true; tgeo.computeBoundingSphere();
  }
  add(root, rectF(THREE, R(B0.foot), d, k, .6), iron, "foot");
  add(root, rectF(THREE, R(B0.head), d, k, 1), iron, "gearbox");
  const gs = new THREE.Shape(gearPts(A.head.teeth, A.head.mod[g.w]).map(([x, y]) => new THREE.Vector2(x, -y)));
  for (const { ri, ro, a: [a0, a1, a2, a3] } of gearHoles(A.head.teeth, A.head.mod[g.w])) { // svg.js sector holes (y flipped)
    const p = new THREE.Path(), pol = (r, a) => [r * Math.cos(a), -r * Math.sin(a)];
    p.moveTo(...pol(ri, a0)); p.lineTo(...pol(ro, a1)); p.absarc(0, 0, ro, -a1, -a2, true); p.lineTo(...pol(ri, a3)); p.absarc(0, 0, ri, -a3, -a0, false);
    gs.holes.push(p);
  }
  const gear = new THREE.Group(); gear.position.set(B0.headC[0] - GEAR_D * k[0] / 2, -(B0.headC[1] - GEAR_D * k[1] / 2), 0); root.add(gear);
  add(gear, extrude(THREE, gs, GEAR_D), brass, "gear");
  // the carriage (clamp), moved by yc
  const car = new THREE.Group(); root.add(car);
  add(car, rectF(THREE, [B0.carriage.left, -g.carriage / 2, B0.carriage.right, g.carriage / 2], d, k, 1), iron, "clamp");
  // link: a box rod from S − s/2 toward the tip − s/2; unit length along +x, scaled to |tip − S| each pose
  const dl = fitR(g.link / 2, d, k), sl = shear(dl, k), hw = g.link / 2 - Math.hypot(...sl) / 2;
  const link = add(root, new THREE.BoxGeometry(1, 2 * hw, dl).translate(.5, 0, -dl / 2), brass, "link");
  const boss = add(root, discF(THREE, g.link * .8, d, k), brassHi, "boss");
  // the claw at the tip: stem, bellows (scaled in x by the puff, about the tip as 2D), cup, pin
  const claw = new THREE.Group(); root.add(claw);
  const bw0 = bellowsW(g) / 2, y0 = g.stem, y1 = g.stem + g.bellows - CUP_H, cw = Math.min(bw0, g.cupR);
  add(claw, rectF(THREE, [-.75, 0, .75, g.stem], d, k), ironHi, "stem");
  const bel = add(claw, rectF(THREE, [-.7 * bw0, y0, .7 * bw0, y1], d, k), brass, "bellows");
  add(claw, rectF(THREE, [-cw, y1, cw, y1 + CUP_H], d, k), cupM, "cup");
  add(claw, discF(THREE, g.pinR, d, k), brassHi, "pin");
  function pose(pt = part) {
    const ps = pt?.pose; if (!ps) return;
    const { P } = ps, a = [g.colX, P.yc], z = P.tip, L = Math.hypot(z[0] - a[0], z[1] - a[1]);
    car.position.y = -P.yc;
    threadAt(ps.thread);
    gear.rotation.z = -ps.gear * Math.PI / 180; // SVG rotate(deg) is clockwise on screen
    link.position.set(a[0] - sl[0] / 2, -(a[1] - sl[1] / 2), 0); link.rotation.z = -Math.atan2(z[1] - a[1], z[0] - a[0]); link.scale.x = Math.max(L, 1e-3);
    boss.position.set(a[0], -a[1], 0);
    claw.position.set(z[0], -z[1], 0);
    bel.scale.x = 1 + .15 * (P.puff ?? 0);
    root.updateMatrixWorld(true);
  }
  pose();
  return {
    root, meshes, pose,
    opacity: () => part.pose?.op ?? 1, // rig3d reads it before pose()
    twin: () => part.root ? [part.root] : [], // g.op-arm (its carried items stay shown: placer.css)
    dispose() { for (const me of meshes) me.geometry.dispose(); }
  };
}
export const RIG = { build: buildPlacer };
registerRig("placer", RIG); // card.js imports this module (the C12 hook)
