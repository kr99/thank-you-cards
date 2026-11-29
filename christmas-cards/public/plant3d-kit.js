// D3 C6/C7: the plant builders' shared solids and z stacking (design/D3.md §6.4), for plant3d-engines.js and
// plant3d-vessels.js (neither imports the other). Builders work as works3d-trains.js: part-local CSS px with y up
// (x, −y_svg), front face at z = 0, depth to −z, riders ≤ three.stack in front; every maker here takes the SVG's own numbers
// (y down) and converts.
// - Z order follows the 2D draw order (§6.4). stacker(): the static drawing is one list, each item's front eps behind the
//   next (critique design-D3-r4-PT note 2: coplanar faces z-fight), the last at `base` (0, or below it for a unit's earlier
//   items); the moving groups are bands in front, band g of G at stack·(g + 1)/G, its items eps apart below that.
//   A maker is (front, back) => adds its meshes; back = −depth.
// - Plates, covers, chests, crossheads, pistons: rounded slabs (rect); pivots, pins, discs, eyes: z cylinders (disc); rivets
//   domes; stands and guides: flat bars with round joints (stroke); rods: round steel bars, the 2D stroke width as diameter
//   (rod); links and the walking beam: slabs three.stack thick (link, shape); cylinders and tanks: LatheGeometry squashed
//   in z to fit between −depth and their front (cyl, lathe; three.pl.round).
// Corrections are logged in impl/D3-report.md (C6, C7).
import { three as T3 } from "./cfg.js";
import { wheelGeom } from "./svg.js";
import { kit as WK } from "./works3d-trains.js";

export const K = T3.wk, PL = T3.pl;
export const { memo, label, mesh } = WK;
export const put = (parent, m) => (parent.add(m), m);
// keep(refs, name, maker): the maker, also storing what it made as refs[name] (bores, checks).
export const keep = (refs, k, f) => (...a) => (refs[k] = f(...a));
export const RND = v => Math.round(v * 1e4) / 1e4; // memo keys

// ---- z stacking ----
export function stacker(ctx, base = 0) {
  const stat = [], bands = [];
  return {
    stat(...f) { stat.push(...f); },
    band() { const b = []; bands.push(b); return (...f) => { b.push(...f); }; },
    done() {
      const back = -ctx.depth;
      stat.forEach((f, i) => f(base - (stat.length - 1 - i) * K.eps, back));
      bands.forEach((b, g) => { const F = ctx.stack * (g + 1) / bands.length; b.forEach((f, k) => f(F - (b.length - 1 - k) * K.eps, back)); });
      return stat.length; // the static stack's size (a unit puts its earlier items that many eps lower)
    }
  };
}

// ---- groups and poses ----
export const group = (THREE, parent, x = 0, y = 0, name = "") => { const g = new THREE.Group(); g.position.set(x, -y, 0); g.name = name; parent?.add(g); return g; };
// A posed group as the SVG writer's transform: translate(x y) rotate(a rad), screen-clockwise in y-down = −a here.
export const place = (g, x, y, a = 0) => { g.position.x = x; g.position.y = -y; g.rotation.z = -a; };
// A joint marker (PL1): an empty object at an SVG point of its group.
export const mark = (THREE, parent, x, y) => { const m = new THREE.Object3D(); m.position.set(x, -y, 0); parent.add(m); return m; };

// ---- makers ----
// rect x, y, w, h (SVG, y down), corner rx: a slab from back (or front − thick) to front, bevel inset.
export const rect = (ctx, parent, [x, y, w, h, rx = 0], tone, { thick } = {}) => (front, back) => {
  const { THREE } = ctx, D = thick ?? front - back, b = Math.min(PL.bevel, w / 4, h / 4, D / 3);
  const geo = memo(ctx, `pr|${[x, y, w, h, rx, D, front].map(RND)}`, () => {
    const s = rx > 0 ? WK.roundRect(THREE, x, -y - h, w, h, Math.min(rx, w / 2, h / 2))
      : new THREE.Shape([[x, -y - h], [x + w, -y - h], [x + w, -y], [x, -y]].map(([a, c]) => new THREE.Vector2(a, c)));
    return WK.slab(THREE, s, D, b, front, 4);
  });
  return put(parent, mesh(THREE, geo, ctx.mat(tone)));
};
// circle x, y, r: a z cylinder.
export const disc = (ctx, parent, [x, y, r], tone, { thick } = {}) => (front, back) => {
  const { THREE } = ctx, z0 = thick ? front - thick : back, m = mesh(THREE, memo(ctx, `pd|${[r, z0, front].map(RND)}`, () => WK.zbar(THREE, r, z0, front, 24)), ctx.mat(tone));
  m.position.set(x, -y, 0); return put(parent, m);
};
// rivets: domes of radius r, apex at the front.
export const rivets = (ctx, parent, pts, r, tone = "--brass-hi") => front => {
  const { THREE } = ctx, geo = memo(ctx, `prv|${RND(r)}`, () => new THREE.SphereGeometry(r, 10, 6).scale(1, 1, .5));
  for (const [x, y] of pts) { const m = mesh(THREE, geo, ctx.mat(tone)); m.position.set(x, -y, front - r * .5); parent.add(m); }
};
// A stroked polyline (stands, guides): flat bars w wide with round joints and caps.
export const stroke = (ctx, parent, pts, w, tone = "--iron-hi") => (front, back) => {
  const { THREE } = ctx, D = front - back, mat = ctx.mat(tone);
  pts.slice(1).forEach(([x1, y1], i) => {
    const [x0, y0] = pts[i], len = Math.hypot(x1 - x0, y1 - y0);
    const m = mesh(THREE, memo(ctx, `pb|${[len, w, D].map(RND)}`, () => new THREE.BoxGeometry(len, w, D)), mat);
    m.position.set((x0 + x1) / 2, -(y0 + y1) / 2, front - D / 2); m.rotation.z = Math.atan2(-(y1 - y0), x1 - x0); parent.add(m);
  });
  for (const p of pts) disc(ctx, parent, [...p, w / 2], tone)(front, back);
};
// A round rod from P0 to P1 (SVG), diameter d, round ends (stroke-linecap round), its front at `front`.
export const rod = (ctx, parent, [x0, y0], [x1, y1], d, tone = "--steel") => front => {
  const { THREE } = ctx, len = Math.hypot(x1 - x0, y1 - y0), mat = ctx.mat(tone), h = new THREE.Group(), R = d / 2;
  h.position.set(x0, -y0, front - R); h.rotation.z = Math.atan2(-(y1 - y0), x1 - x0);
  h.add(mesh(THREE, memo(ctx, `prod|${[len, R].map(RND)}`, () => new THREE.CylinderGeometry(R, R, len, 12).rotateZ(-Math.PI / 2).translate(len / 2, 0, 0)), mat));
  for (const x of [0, len]) { const c = mesh(THREE, memo(ctx, `pcap|${RND(R)}`, () => new THREE.SphereGeometry(R, 12, 8)), mat); c.position.x = x; h.add(c); }
  return put(parent, h);
};
// A flat link from P0 to P1 (SVG): a bar w wide with round ends, three.stack thick (D3 §6.4).
export const link = (ctx, parent, P0, P1, w, tone = "--steel") => front => {
  const { THREE } = ctx, [x0, y0] = P0, [x1, y1] = P1, len = Math.hypot(x1 - x0, y1 - y0), a = Math.atan2(-(y1 - y0), x1 - x0), D = ctx.stack;
  const s = new THREE.Shape(), r = w / 2;
  s.absarc(0, 0, r, Math.PI / 2, 3 * Math.PI / 2, false); s.lineTo(len, -r); s.absarc(len, 0, r, -Math.PI / 2, Math.PI / 2, false); s.lineTo(0, r);
  const m = mesh(THREE, memo(ctx, `plk|${[len, w, front].map(RND)}`, () => WK.slab(THREE, s, D, Math.min(PL.bevel, w / 4), front, 8)), ctx.mat(tone));
  m.position.set(x0, -y0, 0); m.rotation.z = a; return put(parent, m);
};
// Any shape (made y up) as a slab: from back, or three.stack thick when thin.
export const shape = (ctx, parent, key, make, tone, { thin } = {}) => (front, back) => {
  const { THREE } = ctx, D = thin ? ctx.stack : front - back;
  return put(parent, mesh(THREE, memo(ctx, `psh|${key}|${RND(D)}|${RND(front)}`, () => WK.slab(THREE, make(THREE), D, PL.bevel, front, 12)), ctx.mat(tone)));
};
// A turned solid: profile [[radius, along]...] about an axis, horizontal (along +x from x) or vertical (down the screen
// from y), centred on the other coordinate; squashed in z so it fits between back and front (round: three.pl.round).
export const lathe = (ctx, parent, key, prof, { x, y, vert }, tone) => (front, back) => {
  const { THREE } = ctx, R = Math.max(...prof.map(p => p[0])), half = Math.min(PL.round, (front - back) / 2), kz = Math.min(1, half / R);
  const geo = memo(ctx, `plt|${key}|${vert}|${RND(kz)}`, () => {
    const pts = prof.map(([r, t]) => new THREE.Vector2(r, vert ? -t : t)), g = new THREE.LatheGeometry(vert ? pts.reverse() : pts, 32); // y rising: outward faces
    if (!vert) g.rotateZ(-Math.PI / 2);
    return g.scale(1, 1, kz);
  });
  const m = mesh(THREE, geo, ctx.mat(tone)); m.position.set(x, -y, front - R * kz); return put(parent, m);
};
// plant.js shadedCyl: a cylinder x, y, w, h (SVG), chamfered ends, two brass lagging bands when ≥ 40 px long.
export function cyl(ctx, parent, [x, y, w, h], vert = false) {
  const R = (vert ? w : h) / 2, len = vert ? h : w, c = Math.min(.8, R / 4), at = vert ? { x: x + R, y, vert } : { x, y: y + R, vert };
  const out = [lathe(ctx, parent, `cyl|${RND(R)}|${RND(len)}`, [[0, 0], [R - c, 0], [R, c], [R, len - c], [R - c, len], [0, len]], at, "--iron-lo")];
  if (len >= 40) for (const f of [.33, .66]) {
    const t = f * len - 2, band = [[R + .5, t], [R + .5, t + 4]];
    out.push(lathe(ctx, parent, `band|${RND(R)}`, [[R - .5, 0], ...band.map(([r, u]) => [r, u - t]), [R - .5, 4]],
      vert ? { x: x + R, y: y + t, vert } : { x: x + t, y: y + R, vert }, ""));
  }
  return out;
}
// plant.js coverBolts: three bolts down a cover at x when it is at least 20 px tall.
export const coverBolts = (x, y, h) => h >= 20 ? [.2, .5, .8].map(f => [x, y + f * h]) : [];
// svg.js wheelSVG(r, tone): the wheel blank with its spoke holes, and the hub.
export function wheel(ctx, parent, r, tone = "fe") {
  const geo = wheelGeom(r);
  return [(front, back) => parent.add(WK.wheel(ctx, { key: `w${r}|${tone}`, shape: () => WK.wheelShape(ctx.THREE, r), geo, tone, D: front - back, front, b: K.bevel, ridden: true, seg: 48 })),
          disc(ctx, parent, [0, 0, geo.hub], "--iron")];
}
// Glass (gauge and pipe windows) and other non-metals, shared per (token, look).
export const glass = ctx => ctx.mat("--steel-lo", { metalness: 0, roughness: .1, transparent: true, opacity: PL.glass, depthWrite: false });
export const matte = (ctx, token, o = {}) => ctx.mat(token, { metalness: 0, roughness: .8, ...o });

// The plant part of an entry (its poses); the root's userData as works3d-trains.js label() (twin: data-label, #wk-p<i>),
// with parts.groups (the posed groups by writer key), parts.joints ([a, b, length], PL1) and parts.bores (PL1).
export const partOf = e => e.item?.part;
