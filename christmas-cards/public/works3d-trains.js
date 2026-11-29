// D3 C5: the works' gear trains (with the chain and the cam that ride on them), the flywheel on its stand and the copper
// pipes as three.js builders (design/D3.md §6.3). works3d.js places every instance (tile pair, mirror) and calls pose(s);
// these build in part-local CSS px with y up (x, −y_svg), front face at z = 0, depth to −z, riders ≤ three.stack in front,
// and read the same pure numbers the SVG writers do (layoutTrain/gearAngle, chainLoop, e·sin θ, s.fly), so 2D and 3D agree.
// - Gears: svg.js's outline and spoke holes (three-gears.js gearShape) extruded three.depth with the sample's bevel, inset
//   (bevelOffset) so the silhouette is the 2D outline; hub boss; three-gears.js engraving() where 2D engraves (ra ≥
//   gear.finish.engraveMin). The outline and holes are symmetric about the x axis, so the svg-coordinate shape is its own
//   y-up mirror; a screen-clockwise rotate(θ) is rotation.z = −θ.
// - Riders (chain sprocket 1, cam disc) sit on the host gear's face, eps in front, wk.rider thick; the host gear then has no
//   proud boss and its engraving's bolts and cap sink into the body (the rider covers them, as in 2D).
// - Chain: an iron band (backdrop.css .wk-chain-band width 5) and steel links (.wk-chain 3.2 wide, the dash length long),
//   one link per dash: link j's centre at arc link/2 + j·p − offset, offset = the writer's stroke-dashoffset.
// - Cam follower: guides and rod (round, the stroke width as diameter), foot; the rod group at e·sin θ.
// - Flywheel: wheelGeom/wheelHoles blank, boss, engraving; the A-frame stand and plate extruded eps behind the wheel's
//   face (coplanar faces would z-fight; critique design-D3-r4-PT note 2).
// - Pipes: copper cylinders (the stroke width as diameter, front at z = 0) with flange rings (squashed in z so they stand
//   at most stack − 1 proud), rivets and the valve wheel. Open-ended, so the tile pair joins without a seam.
// Each root carries userData { label, twin } (the SVG twin: data-label, the part group's id, mirror, tile) and
// userData.parts (the posed objects, for checks). Geometry and engraving templates are shared per GL view (ctx).
// Knobs: cfg three.wk (deferred: tunable). Corrections are logged in impl/D3-report.md (C5).
import { works as W, three as T3, gear as A } from "./cfg.js";
import { layoutTrain, gearAngle, gearGeom, wheelGeom, wheelHoles, polar, mod, TAU, RAD } from "./svg.js";
import { chainLoop } from "./backdrop.js";
import { gearShape, engraving } from "./three-gears.js";

const K = T3.wk, BAND = 5, LINK_W = 3.2, ROD = 2.4, GUIDE = 3; // px, the 2D stroke widths (backdrop.css)
const shared = new WeakMap(); // ctx -> Map(key -> geometry or engraving template)
const memo = (ctx, key, make) => {
  let m = shared.get(ctx);
  if (!m) shared.set(ctx, m = new Map());
  if (!m.has(key)) m.set(key, make());
  return m.get(key);
};

// ---- shapes and solids ----
function holes(THREE, shape, list) { // svg.js sector holes, as three-gears.js gearShape draws them
  for (const { ri, ro, a: [a0, a1, a2, a3] } of list) {
    const h = new THREE.Path();
    h.moveTo(...polar(ri, a0)); h.lineTo(...polar(ro, a1)); h.absarc(0, 0, ro, a1, a2, false);
    h.lineTo(...polar(ri, a3)); h.absarc(0, 0, ri, a3, a0, true);
    shape.holes.push(h);
  }
  return shape;
}
const wheelShape = (THREE, r) => { const s = new THREE.Shape(); s.absarc(0, 0, r, 0, TAU, false); return holes(THREE, s, wheelHoles(r)); };
const polyShape = (THREE, pts) => new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
function roundRect(THREE, x, y, w, h, r) { // y up, (x, y) the lower left corner
  const s = new THREE.Shape();
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}
// shape extruded D px: front face at z1, back at z1 − D; a bevel b inset by bevelOffset, so the silhouette is the shape.
function slab(THREE, shape, D, b, z1 = 0, seg = 12) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: Math.max(D - 2 * b, .01), curveSegments: seg, bevelEnabled: b > 0,
    bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 2 });
  return g.translate(0, 0, z1 - (D - b));
}
// A round bar along z from z0 to z1 (hub boss, pin, rivet).
const zbar = (THREE, r, z0, z1, seg = 32) => new THREE.CylinderGeometry(r, r, z1 - z0, seg).rotateX(Math.PI / 2).translate(0, 0, (z0 + z1) / 2);
const mesh = (THREE, geo, mat) => new THREE.Mesh(geo, mat);

// A turning wheel (gear, sprocket, flywheel, cam disc, valve wheel): body, boss unless ridden, engraving where 2D has it.
// o: { key, shape(), geo (gearGeom/wheelGeom), tone, D, front, b, engrave, ridden, boss: top of the boss, seg }
function wheel(ctx, o) {
  const { THREE } = ctx, spin = new THREE.Group(), { key, geo, tone, D = ctx.depth, front = 0, b = 0, seg = 12 } = o;
  spin.add(mesh(THREE, memo(ctx, `body|${key}|${D}|${front}|${b}`, () => slab(THREE, o.shape(), D, b, front, seg)), ctx.mat(tone)));
  if (!o.ridden) spin.add(mesh(THREE, memo(ctx, `boss|${geo.hub}|${front - D}|${o.boss}`, () => zbar(THREE, geo.hub, front - D, o.boss)), ctx.mat("fe", { roughness: .5 })));
  if (o.engrave) spin.add(memo(ctx, `eng|${key}|${front}|${!!o.ridden}`, () =>
    engraving(THREE, geo, ctx.css, front, o.ridden ? front - 2 : o.boss, T3.flat.engrave, (t, x) => ctx.mat(t, x))).clone());
  return spin;
}
const gearBevel = m => Math.min(K.bevel, K.bevelM * m);
const engraves = geo => geo.ra >= A.finish.engraveMin; // as svg.js finishGear (scale-1 tip radius)

// ---- train: gears, chain sprockets and chain, cam and follower ----
// entry.item: backdrop's placed part (i = the cfg train's index). Gear i turns rotation.z = −gearAngle(g, k·y).
function train(ctx, e) {
  const { THREE } = ctx, ti = e.item.i, spec = W.trains[ti], gears = layoutTrain(spec), tones = spec.tones ?? [];
  const root = new THREE.Group(), ch = W.chain, cam = W.cam, on = ([t, g]) => t === ti ? gears[g] : null;
  const host = on(ch.on), shaft = on(cam.on), riderFront = K.eps + K.rider, rb = m => Math.min(gearBevel(m), K.rider / 4);
  const spins = [];
  gears.forEach((g, i) => {
    const geo = gearGeom(g.N, spec.m), ridden = g === host || g === shaft, at = new THREE.Group();
    at.position.set(g.x, -g.y, 0);
    const spin = wheel(ctx, { key: `g${g.N}-${spec.m}|${tones[i] ?? ""}`, shape: () => gearShape(THREE, g.N, spec.m), geo, tone: tones[i] ?? "",
                              b: gearBevel(spec.m), engrave: engraves(geo), ridden, boss: K.hub });
    if (g === host) { // chain sprocket 1, on the host's shaft (2D: gearSVG(teeth[0], m, "st") inside the host's spin)
      const sg = gearGeom(ch.teeth[0], ch.m);
      spin.add(wheel(ctx, { key: `g${ch.teeth[0]}-${ch.m}|st`, shape: () => gearShape(THREE, ch.teeth[0], ch.m), geo: sg, tone: "st",
                            D: K.rider, front: riderFront, b: rb(ch.m), boss: riderFront + 1 }));
    }
    if (g === shaft) { // the eccentric disc at (e, 0) in the host's spin (2D: wheelSVG(R, "fe"))
      const d = wheel(ctx, { key: `w${cam.R}|fe`, shape: () => wheelShape(THREE, cam.R), geo: wheelGeom(cam.R), tone: "fe",
                             D: K.rider, front: riderFront, b: K.rider / 4, boss: riderFront + 1, seg: 24 });
      d.position.x = cam.e; spin.add(d);
    }
    at.add(spin); root.add(at); spins.push({ g, spin });
  });
  const parts = { spins };
  if (host) { // sprocket 2 (a full gear, unengraved, as finishGear(..., { engrave: false })), the band and the links
    const p = Math.PI * ch.m, r1 = ch.m * ch.teeth[0] / 2, r2 = ch.m * ch.teeth[1] / 2, link = .58 * p;
    const loop = chainLoop(r1, r2, ch.span, p, ch.dir * RAD, link / 2), sg = gearGeom(ch.teeth[1], ch.m), at = new THREE.Group();
    at.position.set(host.x + loop.C2[0], -(host.y + loop.C2[1]), 0);
    const s2 = wheel(ctx, { key: `g${ch.teeth[1]}-${ch.m}|st`, shape: () => gearShape(THREE, ch.teeth[1], ch.m), geo: sg, tone: "st",
                            b: gearBevel(ch.m), engrave: false, boss: K.hub });
    at.add(s2); root.add(at);
    const cg = new THREE.Group(), z0 = riderFront + K.eps, z1 = z0 + K.band + K.eps; // band, then links, in front of sprocket 1
    cg.position.set(host.x, -host.y, 0);
    cg.add(mesh(THREE, memo(ctx, `band|${ti}`, () => slab(THREE, bandShape(THREE, loop, BAND / 2), K.band, 0, z0 + K.band)), ctx.mat("--iron-lo")));
    const links = new THREE.InstancedMesh(memo(ctx, `link|${link}`, () => new THREE.BoxGeometry(link, LINK_W, K.link)), ctx.mat("st"), loop.n);
    links.position.z = z1 + K.link / 2; links.frustumCulled = false; // instances move round the loop; the bounds are computed once
    cg.add(links); root.add(cg);
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), Z = new THREE.Vector3(0, 0, 1);
    parts.chain = { loop, p, r1, r2, link, s2, links, offset: 0 };
    parts.placeLinks = off => { // off: the writer's stroke-dashoffset; dash j's centre at link/2 + j·p − off along the path
      for (let j = 0; j < loop.n; j++) {
        const u = link / 2 + j * p - off, [x, y] = loop.pointAt(u).xy, a = loop.pointAt(u - .25).xy, b = loop.pointAt(u + .25).xy;
        Q.setFromAxisAngle(Z, Math.atan2(-(b[1] - a[1]), b[0] - a[0]));
        links.setMatrixAt(j, M.compose(V.set(x, -y, 0), Q, one));
      }
      links.instanceMatrix.needsUpdate = true; parts.chain.offset = off;
    };
  }
  if (shaft) { // follower: guides (fixed), rod and foot at e·sin θ − R under the disc's top
    const top = shaft.y - cam.R - cam.e, gx = shaft.x, iron = ctx.mat("fe"), steel = ctx.mat("st");
    for (const f of [.55, .85]) {
      const gd = mesh(THREE, memo(ctx, "guide", () => new THREE.CapsuleGeometry(GUIDE / 2, 18, 4, 12).rotateZ(Math.PI / 2)), iron);
      gd.position.set(gx, -(top - cam.rod * f), K.eps + GUIDE / 2); root.add(gd);
    }
    const rodG = new THREE.Group(), base = -(shaft.y - cam.R);
    rodG.position.set(gx, base, 0);
    const rod = mesh(THREE, memo(ctx, `rod|${cam.rod}`, () => new THREE.CapsuleGeometry(ROD / 2, cam.rod, 4, 12)), steel);
    rod.position.set(0, cam.rod / 2, T3.stack - K.eps - ROD / 2);
    const foot = mesh(THREE, memo(ctx, "foot", () => new THREE.BoxGeometry(18, 3, ROD)), ctx.mat("--steel-lo"));
    foot.position.set(0, 1.5, T3.stack - ROD / 2);
    rodG.add(rod, foot); root.add(rodG);
    parts.cam = { rodG, base };
  }
  let last = null;
  return label(root, e, parts, {
    pose(s) {
      if (s.y === last) return;
      last = s.y;
      const drive = spec.k * s.y;
      for (const { g, spin } of spins) spin.rotation.z = -gearAngle(g, drive);
      if (host) { const th = gearAngle(host, drive), c = parts.chain; c.s2.rotation.z = -(c.loop.ph2 + th * c.r1 / c.r2); parts.placeLinks(mod(c.loop.off0 - c.r1 * th, c.p)); }
      if (shaft) parts.cam.rodG.position.y = parts.cam.base - cam.e * Math.sin(gearAngle(shaft, drive));
    }
  });
}

// The band: the loop offset ±w along its normal (y up), sampled finely; the outer offset is the shape, the inner its hole.
function bandShape(THREE, loop, w, n = 360) {
  const P = j => { const [x, y] = loop.pointAt(loop.L * j / n).xy; return [x, -y]; }, out = [[], []];
  for (let j = 0; j < n; j++) {
    const [x, y] = P(j), [ax, ay] = P(j - 1), [bx, by] = P(j + 1), tx = bx - ax, ty = by - ay, l = Math.hypot(tx, ty) || 1;
    for (const [k, sg] of [[0, 1], [1, -1]]) out[k].push(new THREE.Vector2(x + sg * w * ty / l, y - sg * w * tx / l));
  }
  const area = pts => pts.reduce((a, p, j) => { const q = pts[(j + 1) % pts.length]; return a + p.x * q.y - q.x * p.y; }, 0) / 2;
  const [o, i] = Math.abs(area(out[0])) > Math.abs(area(out[1])) ? out : [out[1], out[0]];
  const s = new THREE.Shape(o); s.holes.push(new THREE.Path(i));
  return s;
}

// ---- flywheel on its A-frame stand (backdrop.js flywheelPart): the wheel turns rotation.z = −s.fly ----
function flywheel(ctx, e) {
  const { THREE } = ctx, f = W.flywheel, r = f.r, h = r + 18, root = new THREE.Group(), back = -K.eps, iron = ctx.mat("--iron"); // stand and plate: −depth..−eps
  root.add(mesh(THREE, memo(ctx, `stand|${r}`, () => slab(THREE, polyShape(THREE, [[-r * .7, -h], [-5, 0], [5, 0], [r * .7, -h]]), ctx.depth - K.eps, K.bevel / 2, back)), iron));
  root.add(mesh(THREE, memo(ctx, `plate|${r}`, () => slab(THREE, roundRect(THREE, -r * .9, -h - 8, r * 1.8, 8, 2), ctx.depth - K.eps, K.bevel / 2, back)), iron));
  for (const x of [-r * .7, r * .7]) { const rv = mesh(THREE, memo(ctx, "rivet1.8", () => zbar(THREE, 1.8, back - 1, 1, 16)), ctx.mat("")); rv.position.set(x, -h - 4, 0); root.add(rv); }
  const geo = wheelGeom(r), spin = wheel(ctx, { key: `w${r}|fe`, shape: () => wheelShape(THREE, r), geo, tone: "fe", b: K.bevel, engrave: engraves(geo), boss: K.hub, seg: 48 });
  root.add(spin);
  let last = null;
  return label(root, e, { spin }, { pose(s) { if (s.fly !== last) { last = s.fly; spin.rotation.z = -s.fly; } } });
}

// ---- a copper pipe the tile height (backdrop.js pipeSVG), in tile px: x, scale s, branch inward to a valve wheel ----
function pipes(ctx, e) {
  const { THREE } = ctx, { x, T, s, inward } = e.item, w = 12 * s, R = w / 2, by = .52 * T, bx = x + inward * 46 * s;
  const root = new THREE.Group(), cu = ctx.mat("cu"), fz = (R + T3.stack - 1) / w;
  const run = mesh(THREE, new THREE.CylinderGeometry(R, R, T, 24, 1, true), cu);
  run.position.set(x, -T / 2, -R);
  const br = mesh(THREE, new THREE.CylinderGeometry(R, R, Math.abs(bx - x), 24, 1, true).rotateZ(Math.PI / 2), cu);
  br.position.set((x + bx) / 2, -by, -R);
  root.add(run, br);
  for (const f of [.18, .52, .86]) {
    const fl = mesh(THREE, memo(ctx, `flange|${s}`, () => new THREE.CylinderGeometry(w, w, 6 * s, 32)), ctx.mat("--copper-lo"));
    fl.position.set(x, -f * T, -R); fl.scale.z = fz; root.add(fl);
    for (const sg of [-1, 1]) { // on the flange's front surface at x ± .65w
      const rv = mesh(THREE, memo(ctx, `rivet|${s}`, () => new THREE.SphereGeometry(1.4 * s, 12, 8)), ctx.mat(""));
      rv.position.set(x + sg * .65 * w, -f * T, -R + fz * w * Math.sqrt(1 - .65 ** 2) + .5 * 1.4 * s); root.add(rv);
    }
  }
  const vw = new THREE.Group(), vg = wheelGeom(9);
  vw.position.set(bx, -by, 0); vw.scale.setScalar(s);
  vw.add(wheel(ctx, { key: "w9|cu", shape: () => wheelShape(THREE, 9), geo: vg, tone: "cu", D: 3, front: 2, b: .5, boss: 3, seg: 24 }));
  root.add(vw);
  return label(root, e, { run, branch: br, valve: vw }, { dispose() { run.geometry.dispose(); br.geometry.dispose(); } });
}

// The link to the SVG twin (W1, and C4's X2/X3): data-label and the part group (#wk-p<i>; pipes have no label).
function label(root, e, parts, inst) {
  const it = e.item ?? {}, copy = e.copy ?? "";
  root.name = it.label ?? e.key;
  root.userData = { label: it.label ?? null, twin: { id: e.at === "part" ? `wk-p${it.i}` : null, key: e.key, mirror: copy.endsWith("m"), tile: +copy[1] || 0 }, parts };
  const own = inst.dispose;
  return { root, ...inst, dispose() { own?.(); root.removeFromParent(); root.traverse(o => o.isInstancedMesh && o.dispose()); } };
}

// The table entries (works3d.js registers them at load: its C5 hook).
export const BUILDERS = { train: { build: train }, flywheel: { build: flywheel }, pipes: { build: pipes } };
// D3 C6 hook (additive): the shared solids and the twin label, for plant3d-kit.js (C6, C7). Same per-ctx geometry cache.
export const kit = { memo, slab, zbar, mesh, wheel, wheelShape, roundRect, polyShape, label };
