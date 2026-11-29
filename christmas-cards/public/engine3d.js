// D3 C9: the engine unit and the gantry as three.js builders (design/D3.md §6.4, §9). works3d.js places them (the gantry
// at scale gs from the page's top left, the engine at its corner box, size/100) and calls pose(s); both build as
// plant3d-kit.js does (part-local CSS px, y up (x, −y_svg), front face at z = 0, depth to −z, riders ≤ three.stack in front)
// in the SVG's own frame: the gantry in unit space (backdrop.js gantrySVG, inside scale(gs)), the engine in its 100 box
// (engineSVG). Poses are the SVG writers' numbers: s.gn (gantryPose: X, c, thP, thD, m, slots, carried, ghost), s.job (the
// ram), s.fly, s.gov.phi, s.sleeve, s.gov.needle. One posed group per transform/opacity writer (parts.groups, by data-wk).
// - Gantry: runway beam (iron, rivets) and rack (steel dashes as drawn: rackP/2 on, rackP/2 off); trolley (body, wheels,
//   pinion: three-gears.js gearShape, drum with its spokes, cable a steel bar scaled to c, hook block); the magazine (track,
//   carriage, pegs, one machine icon per slot); the ram is plant3d-vessels.js's ram builder (ctx.builder("ram"), so the
//   gantry needs ram) on the gantry's own plant.js ram part (stroke 5q); the carried machine and the ghost are icons of
//   their kind at mt(X, c).
// - Icons (§6.4): heads.js iconParts(kind) extruded in the 64 box: bodies (rects, discs, polygons) 3 px, lines (paths and
//   ring circles) as thin boxes with round joints 1.2 px, the eye a steel ring; each primitive K.eps in front of the one
//   painted before it. One merged geometry per (kind, tone); --hd-iron and --steel as heads.css .hi. deferred: tunable.
// - Engine: plate, rivets, A-frame stand (eps behind the wheel), the flywheel (wheelGeom 22 blank, boss, engraving as the
//   finished 2D wheel), brass spindle, sleeve, the two governor arms with their balls (spheres squashed in z), hub, the
//   gauge (bezel, a canvas face drawn as plant3d-vessels.js drawDial draws pressureDial, needle, hub), the copper pipe and
//   flange. The steam stays SVG (works3d.js marks skip g.wk-steam).
// - Z: the fronts in Z below (2D draw order where parts overlap; all within −depth..+stack). deferred: tunable.
// Corrections are logged in impl/D3-report.md (C9).
import { works as W, plant as P, gear as A } from "./cfg.js";
import { iconParts } from "./heads.js";
import { KINDS } from "./backdrop.js";
import { ram as ramPart } from "./plant.js";
import { wheelGeom, gearGeom, fx, TAU, RAD } from "./svg.js";
import { gearShape } from "./three-gears.js";
import { drawDial } from "./plant3d-vessels.js";
import { kit as WK } from "./works3d-trains.js";
import { K, PL, memo, label, mesh, put, group, rect, disc, rivets, rod, matte } from "./plant3d-kit.js";

const GN = W.gantry, L = W.governor.L;
// Fronts (px); bodies run back to −depth unless a thickness is given. deferred: tunable.
export const Z = {
  track: -1, carriage: 0, peg: 1, slot: 1, beam: 0, beamRivet: .5, rack: .3, body: .5, wheel: 1.2, pinion: 1.5, drum: 1.5,
  spoke: 1.8, cable: 2.2, hook: 2.2, carry: 2.3,
  plate: 0, plateRivet: .8, stand: -K.eps, fly: 0, spindle: 1.5, sleeve: 2.5, arm: 2.6, ball: 3.2, hub: 3.6, bezel: .6, face: .62,
  needle: 1.6, dialHub: 2, pipe: 2.5, flange: 3
};
export const ICON = { body: 3, line: 1.2, w: { "hi-line": 2.4, "hi-eye": 1.6 }, tone: { "hi-body": "--hd-iron", "hi-line": "--hd-iron", "hi-eye": "--steel" } };

// ---- small solids ----
// A bar without caps from P0 to P1 (SVG), diameter d, its front at `front` (stroke-linecap butt: the copper pipe, the cable).
const barGeo = (THREE, len, R) => new THREE.CylinderGeometry(R, R, len, 12, 1).translate(0, -len / 2, 0); // along −y from 0
function bar(ctx, parent, [x0, y0], [x1, y1], d, tone, front) {
  const { THREE } = ctx, len = Math.hypot(x1 - x0, y1 - y0), R = d / 2;
  const m = put(parent, mesh(THREE, memo(ctx, `ebar|${len}|${R}`, () => barGeo(THREE, len, R)), ctx.mat(tone)));
  m.position.set(x0, -y0, front - R); m.rotation.z = Math.atan2(x1 - x0, y1 - y0); return m; // −y turned to (x1 − x0, −(y1 − y0))
}
// Several geometries as one (non-indexed position + normal), so an icon is one mesh per tone.
function merge(THREE, list) {
  const parts = list.map(g => { const h = g.index ? g.toNonIndexed() : g; if (!h.attributes.normal) h.computeVertexNormals(); return h; });
  const n = parts.reduce((a, g) => a + g.attributes.position.count, 0), pos = new Float32Array(3 * n), nor = new Float32Array(3 * n);
  let o = 0;
  for (const g of parts) { pos.set(g.attributes.position.array, 3 * o); nor.set(g.attributes.normal.array, 3 * o); o += g.attributes.position.count; }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.BufferAttribute(pos, 3)); out.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  out.computeBoundingBox(); out.computeBoundingSphere();
  return out;
}

// ---- icons: heads.js iconParts extruded (64 box, y up), primitive i at front F + i·eps ----
// One primitive's solids (64 box, y up), its front at f: a list of geometries.
export function primSolids(THREE, p, f) {
  const out = [], w = ICON.w[p.cls], zcyl = (r, z0, z1, x, y, seg = 24) => WK.zbar(THREE, r, z0, z1, seg).translate(x, -y, 0);
  if (p.t === "rect") {
    const s = p.rx > 0 ? WK.roundRect(THREE, p.x, -p.y - p.h, p.w, p.h, Math.min(p.rx, p.w / 2, p.h / 2)) : WK.polyShape(THREE, [[p.x, -p.y - p.h], [p.x + p.w, -p.y - p.h], [p.x + p.w, -p.y], [p.x, -p.y]]);
    out.push(WK.slab(THREE, s, ICON.body, Math.min(PL.bevel, p.w / 4, p.h / 4), f, 4));
  } else if (p.t === "poly") out.push(WK.slab(THREE, WK.polyShape(THREE, p.pts.map(([x, y]) => [x, -y])), ICON.body, PL.bevel, f, 4));
  else if (p.t === "circle" && !w) out.push(zcyl(p.r, f - ICON.body, f, p.x, p.y));
  else if (p.t === "circle") { // a stroked ring (fill none): r ± w/2
    const ro = p.r + w / 2, ri = p.r - w / 2;
    if (ri <= .05) out.push(zcyl(ro, f - ICON.line, f, p.x, p.y));
    else { const s = new THREE.Shape(); s.absarc(0, 0, ro, 0, TAU, false); const h = new THREE.Path(); h.absarc(0, 0, ri, 0, TAU, true); s.holes.push(h);
      out.push(WK.slab(THREE, s, ICON.line, 0, f, 24).translate(p.x, -p.y, 0)); }
  } else for (const pts of p.segs) { // round-capped, round-joined polyline w wide
    pts.slice(1).forEach(([x1, y1], j) => { const [x0, y0] = pts[j], len = Math.hypot(x1 - x0, y1 - y0);
      out.push(new THREE.BoxGeometry(len, w, ICON.line).rotateZ(Math.atan2(-(y1 - y0), x1 - x0)).translate((x0 + x1) / 2, -(y0 + y1) / 2, f - ICON.line / 2)); });
    for (const [x, y] of pts) out.push(zcyl(w / 2, f - ICON.line, f, x, y, 12));
  }
  return out;
}
// The icon's solids merged per tone; primitive i's front at F + i·eps (the paint order).
export function iconSolids(THREE, kind, F) {
  const by = {};
  iconParts(kind).forEach((p, i) => (by[ICON.tone[p.cls]] ??= []).push(...primSolids(THREE, p, F + i * K.eps)));
  return Object.fromEntries(Object.entries(by).map(([t, l]) => [t, merge(THREE, l)]));
}
// One icon instance: its own copies of the tone materials, so a fade (slot refill, carry, ghost) acts on it alone.
// C11 (C9 review nit): instead of per-material opacity alone (overlapping primitives show through each other while fading)
//   -> a depth-only copy of each solid (colorWrite off, renderOrder 1: after the opaque parts, before the transparent ones),
//   shown only while fading, so the faded icon shows its nearest surface only, as SVG group opacity does.
// C13 (C11 review nit): instead of the depth copies in the opaque list (a nearer fading icon's copy would hide a farther
//   fading one wholly) -> each icon's depth copy and colour pair in the transparent list by renderOrder, in the SVG's paint
//   order (ord: slots 0, carry 1, ghost 2): copy 10 + 2·ord, colour 11 + 2·ord, so a later icon blends over an earlier one.
export const ICON_ORD = { slot: 0, carry: 1, ghost: 2 };
function icon(ctx, kind, F, ord = 0) {
  const { THREE } = ctx, g = new THREE.Group(), mats = [], pre = [], zmat = new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true });
  g.name = `icon-${kind}`;
  for (const [tone, geo] of Object.entries(memo(ctx, `eicon|${kind}|${F}`, () => iconSolids(THREE, kind, F)))) {
    const base = ctx.mat(tone), m = base.clone(); m.userData.base = base; mats.push(m); const me = mesh(THREE, geo, m); me.renderOrder = 11 + 2 * ord; g.add(me);
    const z = new THREE.Mesh(geo, zmat); z.name = "icon-depth"; z.renderOrder = 10 + 2 * ord; z.visible = false; pre.push(z); g.add(z);
  }
  return { group: g, mats, pre, zmat, kind, o: 1 };
}
function fade(ic, o) {
  ic.group.visible = o > 0; ic.o = o;
  const t = o < 1;
  for (const z of ic.pre) z.visible = t;
  for (const m of ic.mats) {
    if (m.transparent !== t) { m.transparent = t; m.needsUpdate = true; }
    m.opacity = o;
    if (!m.color.equals(m.userData.base.color)) m.color.copy(m.userData.base.color); // a recolour reaches the copies
  }
}

// ---- the gantry (backdrop.js gantrySVG, unit space; entry.item.geo: backdrop's gantryGeo) ----
function gantry(ctx, e) {
  const { THREE } = ctx, geo = e.item?.geo;
  if (!geo) throw new Error("gantry: no geometry (entry.item.geo)");
  const U = v => v / geo.gs, S = GN.icon, q = U(geo.q), xs = U(geo.x_s), Wd = U(geo.vw) + 40, pk = GN.peg, eye = 5 * S / 64, back = -ctx.depth, SC = +fx(S / 64); // SC: the icons' scale as the SVG writes it (scale(fx(S/64)))
  const root = new THREE.Group(), G = {}, labels = {}, slots = [], icons = [];
  // the magazine: track, then (moving with m) carriage, pegs and the slot icons
  const rack = group(THREE, root, 0, 0, "rack"); labels["gantry · rack"] = rack;
  rect(ctx, rack, [-2000, GN.track - 1, xs + q / 2 + 4 + 2000, 2], "--iron-hi", { thick: 1 })(Z.track, back);
  const mag = G["gn-mag"] = group(THREE, rack, xs, 0, "gn-mag");
  rect(ctx, mag, [-q / 2, GN.track, 6 * q, 3, 1], "--iron-lo", { thick: 3 })(Z.carriage, back);
  KINDS.forEach((k, j) => {
    rod(ctx, mag, [j * q, GN.track + 3], [j * q, pk - 1], 1.4)(Z.peg);
    const at = G[`gn-slot${j}`] = group(THREE, mag, j * q - S / 2, pk - eye, `gn-slot${j}`); at.scale.set(SC, SC, 1);
    const ic = icon(ctx, k, Z.slot, ICON_ORD.slot); at.add(ic.group); slots.push(ic); icons.push(ic); labels[`gantry · rack · ${k}`] = at;
  });
  // the ram (plant3d-vessels.js's builder on the gantry's own part)
  const ramAt = group(THREE, root, +fx(xs - 5 * q - q / 2), GN.track + 1.5, "ram"); labels["gantry · ram"] = ramAt; // x as the SVG writes it
  const ram = ctx.builder("ram").build(ctx, { kind: "ram", at: "unit", key: `${e.key}.ram`, copy: e.copy,
    item: { part: ramPart("gn-ram", { ...P.ram, stroke: 5 * q, name: "ram" }) } });
  delete ram.root.userData.twin; ramAt.add(ram.root); G["gn-ram.head"] = ram.root.userData.parts.groups.head;
  // the runway: beam, rivets, rack teeth (the dashes as drawn)
  const run = group(THREE, root, 0, 0, "runway"); labels["gantry · runway"] = run;
  rect(ctx, run, [0, GN.y, Wd, GN.beam], "--iron")(Z.beam, back);
  rivets(ctx, run, Array.from({ length: Math.ceil(Wd / 48) }, (_, i) => [24 + 48 * i, GN.y + GN.beam / 2]), 1.1)(Z.beamRivet);
  const p = geo.rackP, ry = GN.y + GN.beam + .8, nT = Math.ceil(Wd / p), teeth = new THREE.InstancedMesh(memo(ctx, `etooth|${p}`, () => new THREE.BoxGeometry(1, 1.6, .6)), ctx.mat("--steel"), nT);
  const M = new THREE.Matrix4();
  for (let j = 0; j < nT; j++) { const a = j * p, b = Math.min(Wd, a + p / 2); M.makeScale(b - a, 1, 1).setPosition((a + b) / 2, -ry, Z.rack - .3); teeth.setMatrixAt(j, M); }
  teeth.frustumCulled = false; run.add(teeth);
  // the trolley: body, wheels, pinion, drum, cable, hook
  const tr = G["gn-trolley"] = group(THREE, root, xs - GN.drum, 0, "gn-trolley"); labels["gantry · trolley"] = tr;
  rect(ctx, tr, [-24, GN.y + GN.beam + 1, 34, 15, 2], "--iron-lo")(Z.body, back);
  for (const x of [-19, 6]) disc(ctx, tr, [x, GN.y + GN.beam - 2, 2.4], "--steel-lo", { thick: 2 })(Z.wheel, back);
  const pin = GN.pinion, rp = pin.m * pin.N / 2, pinAt = group(THREE, tr, geo.pinX, ry + rp);
  G["gn-pinion"] = group(THREE, pinAt, 0, 0, "gn-pinion");
  G["gn-pinion"].add(WK.wheel(ctx, { key: `g${pin.N}-${pin.m}|st|gn`, shape: () => gearShape(THREE, pin.N, pin.m), geo: gearGeom(pin.N, pin.m), tone: "st",
    D: 2, front: Z.pinion, b: Math.min(K.bevel, K.bevelM * pin.m), boss: Z.pinion + .4, seg: 8 }));
  const drumAt = group(THREE, tr, 0, GN.yc), drum = G["gn-drum"] = group(THREE, drumAt, 0, 0, "gn-drum");
  disc(ctx, drum, [0, 0, GN.drum], "--brass-lo", { thick: 2 })(Z.drum, back);
  for (const a of [0, Math.PI / 2]) { const s = put(drum, mesh(THREE, memo(ctx, "espoke", () => new THREE.BoxGeometry(8, .8, .4)), ctx.mat("--brass-hi"))); s.rotation.z = a; s.position.z = Z.spoke - .2; }
  const cable = G["gn-cable"] = group(THREE, tr, GN.drum, GN.yc, "gn-cable");
  bar(ctx, cable, [0, 0], [0, 1], 1.2, "--steel", Z.cable);
  const hook = G["gn-hook"] = group(THREE, tr, GN.drum, GN.yc, "gn-hook");
  rect(ctx, hook, [-3, 0, 6, GN.hook, 1], "--steel-lo", { thick: 2 })(Z.hook, back);
  // the carried machine and the ghost: one icon per kind, the one of the pose's kind shown
  const holder = (key, lab, ord) => { const g = G[key] = group(THREE, root, 0, 0, key); g.scale.set(SC, SC, 1); if (lab) labels[lab] = g; return { g, by: {}, ord }; };
  const carry = holder("gn-carry", "gantry · carry", ICON_ORD.carry), ghost = holder("gn-ghost", "", ICON_ORD.ghost);
  const show = (h, what) => {
    for (const ic of Object.values(h.by)) if (ic.kind !== KINDS[what?.k]) fade(ic, 0);
    h.g.visible = !!what;
    if (!what) return;
    const k = KINDS[what.k], ic = h.by[k] ??= (() => { const n = icon(ctx, k, Z.carry, h.ord); h.g.add(n.group); icons.push(n); return n; })();
    h.g.position.set(U(what.X) - S / 2, -(GN.yc + U(what.c) + GN.hook - eye), 0);
    fade(ic, what.o);
  };
  const pose = s => {
    const gn = s.gn;
    if (gn) {
      mag.position.x = U(gn.m);
      tr.position.x = U(gn.X) - GN.drum;
      G["gn-pinion"].rotation.z = -gn.thP; drum.rotation.z = -gn.thD;
      cable.scale.y = Math.max(U(gn.c), 1e-6); cable.visible = gn.c > 0;
      hook.position.y = -(GN.yc + U(gn.c));
      slots.forEach((ic, j) => fade(ic, gn.slots[j]));
      show(carry, gn.carried && { k: gn.carried.k, X: gn.X, c: gn.c, o: gn.carried.o });
      show(ghost, gn.ghost);
    }
    ram.pose?.({ job: s.job }); // as the SVG writer: the ram follows the magazine, also when still
  };
  pose({});
  return label(root, { ...e, item: {} }, { groups: G, labels, icons, slots, carry: carry.by, ghost: ghost.by, ram: ram.root }, {
    pose, dispose() { ram.dispose?.(); for (const ic of icons) { for (const m of ic.mats) m.dispose(); ic.zmat.dispose(); } teeth.dispose(); } });
}

// ---- the engine unit (backdrop.js engineSVG, its 100 box) ----
const newCanvas = size => {
  const c = globalThis.OffscreenCanvas ? new OffscreenCanvas(size, size) : globalThis.document?.createElement("canvas");
  if (!c) return null;
  c.width = c.height = size;
  return c.getContext?.("2d") ? c : null;
};
// The gauge face: pressureDial(r, gauge, red) on a canvas (plant3d-vessels.js drawDial), redrawn when the tokens change;
// with no 2D canvas (jsdom) a plain paper face. deferred: tunable.
function dialFace(ctx, r, red) {
  return memo(ctx, `edial|${r}|${red}`, () => {
    const { THREE } = ctx, cv = (ctx.canvas ?? newCanvas)(PL.face);
    if (!cv) return { mat: matte(ctx, "--paper", { roughness: .85 }), sync() {}, canvas: null };
    const hold = { paper: ctx.mat("--paper"), ink: ctx.mat("--ink"), red: ctx.mat("--wk-red"), lo: ctx.mat("--brass-lo") };
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const face = { mat: new THREE.MeshStandardMaterial({ map: tex, metalness: 0, roughness: .85 }), canvas: cv, draws: 0, sig: "" };
    face.sync = () => {
      const sig = Object.values(hold).map(m => m.color.getHexString()).join();
      if (sig === face.sig) return;
      face.sig = sig; face.draws++;
      drawDial(cv.getContext("2d"), PL.face, r, W.gauge, red, Object.fromEntries(Object.entries(hold).map(([k, m]) => [k, m.color.getStyle()])),
        { display: ctx.css("--font-display") || "serif", text: ctx.css("--font-text") || "serif" });
      tex.needsUpdate = true;
    };
    globalThis.document?.fonts?.ready?.then(() => { face.sig = ""; });
    face.sync();
    return face;
  });
}
function engine(ctx, e) {
  const { THREE } = ctx, root = new THREE.Group(), G = {}, back = -ctx.depth;
  rect(ctx, root, [2, 90, 96, 8, 2], "--iron")(Z.plate, back);
  rivets(ctx, root, [[8, 94], [92, 94]], 1.6)(Z.plateRivet);
  put(root, mesh(THREE, memo(ctx, "estand", () => WK.slab(THREE, WK.polyShape(THREE, [[14, -90], [26, -70], [34, -70], [46, -90]]), ctx.depth + Z.stand, PL.bevel, Z.stand, 4)), ctx.mat("--iron")));
  // the flywheel (finished as 2D: engraved when its tip radius reaches gear.finish.engraveMin)
  const fg = wheelGeom(22), flyAt = group(THREE, root, 30, 66);
  G.efly = group(THREE, flyAt, 0, 0, "efly");
  G.efly.add(WK.wheel(ctx, { key: "w22|fe", shape: () => WK.wheelShape(THREE, 22), geo: fg, tone: "fe", b: K.bevel, engrave: fg.ra >= A.finish.engraveMin, boss: K.hub, seg: 48, front: Z.fly }));
  // the governor: spindle, sleeve, arms and balls, hub
  rod(ctx, root, [70, 24], [70, 90], 3, "--brass")(Z.spindle);
  G.sleeve = group(THREE, root, 0, 0, "sleeve");
  rect(ctx, G.sleeve, [66, 58, 8, 6, 1], "--steel-lo", { thick: 2 })(Z.sleeve, back);
  const kz = .55, ball = memo(ctx, "eball", () => new THREE.SphereGeometry(5, 20, 12).scale(1, 1, kz));
  for (const side of ["L", "R"]) {
    const at = group(THREE, root, 70, 30), a = G[`arm${side}`] = group(THREE, at, 0, 0, `arm${side}`);
    rod(ctx, a, [0, 0], [0, L], 2.4)(Z.arm);
    const b = put(a, mesh(THREE, ball, ctx.mat("--brass"))); b.position.set(0, -L, Z.ball - 5 * kz);
  }
  disc(ctx, root, [70, 30, 3], "--iron", { thick: 1.5 })(Z.hub, back);
  // the gauge
  const red = W.puff.v / W.gauge.max, dial = group(THREE, root, 24, 24, "dial"), face = dialFace(ctx, 19, red);
  disc(ctx, dial, [0, 0, 19], "--brass-lo", { thick: 1.2 })(Z.bezel, back);
  const fm = put(dial, mesh(THREE, memo(ctx, "eface|19", () => new THREE.CircleGeometry(.92 * 19, 48)), face.mat)); fm.position.z = Z.face;
  G.needle = group(THREE, dial, 0, 0, "needle");
  rod(ctx, G.needle, [0, 3], [0, -15], 1.6, "--copper-lo")(Z.needle);
  disc(ctx, dial, [0, 0, 2], "--iron", { thick: 1 })(Z.dialHub, back);
  // the steam pipe and its flange (the puff stays SVG)
  bar(ctx, root, [88, 90], [88, 14], 5, "--copper", Z.pipe);
  rect(ctx, root, [83, 11, 10, 4], "--copper-lo", { thick: 2 })(Z.flange, back);
  const pose = s => {
    if (s.fly != null) G.efly.rotation.z = -s.fly;
    if (s.gov) { G.armL.rotation.z = -s.gov.phi; G.armR.rotation.z = s.gov.phi; G.needle.rotation.z = -(-135 + 270 * s.gov.needle) * RAD; }
    if (s.sleeve != null) G.sleeve.position.y = s.sleeve;
    face.sync();
  };
  pose({});
  return label(root, { ...e, item: { label: "works · engine" } }, { groups: G, face, faceMesh: fm }, { pose });
}

// The table entries (works3d.js registers them at load: its C9 hook). The gantry's ram is the C7 ram builder.
export const BUILDERS = { gantry: { build: gantry, needs: ["ram"] }, engine: { build: engine } };
