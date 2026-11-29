// T3: three.js twins of S's flat combined gear and crown drive (owner 20:41: Motion has 3 states, 3D / 2D / Off).
// The pure parts (motion states, the WebGL probe, loading, the crown's mesh phase, the eased drive) run without WebGL.
// Builders and mount take a THREE namespace, so checks pass the npm copy of the same release. Tooth outlines and spoke holes
// come from svg.js (gearPts, gearHoles, gearGeom), so 2D and 3D share one geometry. Knobs: cfg.js `three`, plant.crown.
// Angles follow the 2D twins: the flat gear turns clockwise on screen for +θ; the crown's floor angle grows from +x toward
// the viewer (+z), as plant.js's rotate(θ) inside flat(S) does.
// D3 C3 hooks (additive): lights and metal are exported for kit3d.js (the works use the same brass look, so 3D keeps r5's
// measured brightness); glinted() applies cfg three.glint to the crown's room (here and in the card's set pieces).
import { three as T3, plant as P, gear as A, core } from "./cfg.js";
import { gearPts, gearHoles, gearGeom, TAU, RAD, mod, polar } from "./svg.js";

export const THREE_URL = `https://cdn.jsdelivr.net/npm/three@${T3.version}/build/three.module.js`;

// ---- Motion: 3 states ----
export const STATES = T3.states;
export const nextState = st => STATES[(STATES.indexOf(st) + 1) % STATES.length];
// The device's reduced motion sets only where the switch starts (owner's rule, G4-S r3).
export const startState = ({ reduced }) => reduced ? "off" : "3d";
// What shows for a chosen state: 3D without WebGL (or after a failed load) shows 2D with a one-line note.
export const shown = (st, ok3d, why = "gl") => st === "3d" && !ok3d ? { state: "2d", note: T3.note[why] } : { state: st, note: "" };
export const animates = st => st !== "off";

export function hasWebGL(doc = globalThis.document) {
  try { const c = doc.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); } catch { return false; }
}
// three.js, or the reason it isn't there ("gl" or "load", keys of cfg three.note).
export async function open3D({ gl, load = () => import(THREE_URL) }) {
  if (!gl) return { THREE: null, why: "gl" };
  try { return { THREE: await load(), why: "" }; } catch { return { THREE: null, why: "load" }; }
}

// Eased, dt-clamped drive: run advances by w·dt, w eases toward target with time constant tau; a hidden tab's long frame
// counts as core.dtMax at most. st = { w, run }; reset (Off) with { w: 0, run: 0 }.
export function driveStep(st, target, dt, tau = T3.tau) {
  dt = Math.min(Math.max(0, dt || 0), core.dtMax);
  st.w = target + (st.w - target) * Math.exp(-dt / tau);
  st.run += st.w * dt;
  return st;
}

// ---- crown drive mesh ----
// Crown face tooth k at floor angle φc + 2πk/N on pitch radius rp; the upright pinion (pitch radius R) at floor angle alpha,
// its tooth j at φp + 2πj/Np from its +x, which is the crown's direction of travel at the contact. Same module, so the
// pitches match: rp = m·N/2. φp = ratio·φc + ph0 puts a pinion tooth over a crown gap at the contact.
export function crownMesh({ N, rp, alpha, pinion: { N: Np, m } } = P.crown) {
  const R = m * Np / 2, p = TAU * rp / N;
  if (Math.abs(p - Math.PI * m) > 1e-9) throw new Error(`three-gears: crown pitch ${p} ≠ pinion pitch ${Math.PI * m}`);
  return { R, p, ratio: rp / R, ph0: mod((p / 2 - rp * alpha * RAD) / R - Math.PI / 2, TAU / Np) };
}

// ---- builders (need THREE) ----
// css(name) -> a colour string (tokens.css); metal(THREE, colour) -> the brass look.
export const metal = (THREE, color, o = {}) => new THREE.MeshStandardMaterial({ color, ...T3.metal, ...o });

export function lights(THREE, scene, css) {
  const sun = new THREE.DirectionalLight(0xffffff, T3.sun.k);
  sun.position.set(...T3.sun.dir).multiplyScalar(500);
  scene.add(sun, sun.target, new THREE.HemisphereLight(css("--brass-hi"), css("--bg-deep"), T3.sky),
            new THREE.AmbientLight(0xffffff, T3.ground));
  return sun;
}

// Environment for the metal's reflections (MeshStandardMaterial reads scene.environment): a dark room in --bg with a
// warm key panel on the sun's own direction and a dim fill panel above the front. Fixed in the world like the sun.
export function room(THREE, css, e = T3.env) {
  const s = new THREE.Scene(), d = 40;
  s.add(new THREE.Mesh(new THREE.BoxGeometry(2 * d, 2 * d, 2 * d), new THREE.MeshBasicMaterial({ color: css("--bg"), side: THREE.BackSide })));
  for (const [{ c, k, size }, dir] of [[e.key, T3.sun.dir], [e.fill, e.fill.dir]]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.copy(new THREE.Vector3(...dir).normalize().multiplyScalar(d * .9)); m.lookAt(0, 0, 0); s.add(m);
  }
  return s;
}

// The crown's glint (owner question Q2; D3 C3): the room with its key panel × cfg three.glint (0..1; 1 = the r5-approved
// look, and then the very same env object). The key panel is what flashes near-white as the teeth pass; the sun stays.
export const glinted = (g = T3.glint, e = T3.env) => g === 1 ? e : { ...e, key: { ...e.key, k: e.key.k * g } };

// Gear outline with its spoke holes, in the xy plane (svg.js coordinates).
export function gearShape(THREE, N, m) {
  const s = new THREE.Shape(gearPts(N, m).map(([x, y]) => new THREE.Vector2(x, y)));
  for (const { ri, ro, a: [a0, a1, a2, a3] } of gearHoles(N, m)) {
    const h = new THREE.Path();
    h.moveTo(...polar(ri, a0)); h.lineTo(...polar(ro, a1)); h.absarc(0, 0, ro, a1, a2, false);
    h.lineTo(...polar(ri, a3)); h.absarc(0, 0, ri, a3, a0, true);
    s.holes.push(h);
  }
  return s;
}
const extruded = (THREE, shape, depth, bevel = 0) => new THREE.ExtrudeGeometry(shape, {
  depth, curveSegments: 12, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2 });
const ring = (THREE, r, w, mat, z) => { const o = new THREE.Mesh(new THREE.RingGeometry(r - w / 2, r + w / 2, 96), mat); o.position.z = z; return o; };
const hexBolt = (THREE, r, h, mat, [x, y], z) => {
  const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 6), mat);
  o.rotation.x = Math.PI / 2; o.position.set(x, y, z + h / 2); return o;
};

// S's engraving on the face at z (svg.js engraving(): groove and highlight rings, spoke ridges, hub bolts, cap).
// D3 C5 hook (additive): exported for works3d-trains.js; mat(token, overrides) lets the works pass their shared, recolourable
// materials (kit3d materials().get); the default is the old metal(THREE, css(token), overrides), so the sample is unchanged.
export function engraving(THREE, g, css, z, zh = z, w = T3.flat.engrave, mat = (t, o) => metal(THREE, css(t), o)) { // z: the face; zh: the hub boss top (bolts and cap)
  const grp = new THREE.Group(), re = (g.ro + g.rf) / 2, lo = mat("--brass-lo", { roughness: .6 }),
        hi = mat("--brass-hi", { transparent: true, opacity: .7 });
  grp.add(ring(THREE, re, w.groove, lo, z + .02), ring(THREE, re + .9, w.hi, hi, z + .03));
  if (g.holes) for (let k = 0; k < g.n; k++) {
    const a = TAU * k / g.n, L = g.ro - g.hub, o = new THREE.Mesh(new THREE.BoxGeometry(L, ...w.ridge), lo);
    o.position.set(...polar(g.hub + 1 + L / 2, a), z + w.ridge[1] / 2); o.rotation.z = a; grp.add(o);
  }
  if (g.hub > 8) for (let k = 0; k < 6; k++) grp.add(hexBolt(THREE, g.hub * .2, w.bolt, mat("--brass"), polar(g.hub * .62, k * TAU / 6), zh));
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(g.hub * .3, g.hub * .3, w.cap, 32), mat("--brass-hi"));
  cap.rotation.x = Math.PI / 2; cap.position.z = zh + w.cap / 2; grp.add(cap);
  return grp;
}

// Camera on dir from `from` (default: the root's box centre), looking at the box centre, at the distance where the box's
// projected corners take `fill` of the frame (one rescale from a first guess: a far object's image scales as 1/distance).
// Correction (r4 review): instead of the crown's camera on dir from the box centre (shaft and pinion lift it: 15–17° to the
// disc) -> on dir from the floor centre, so the disc is seen at asin(S) as in 2D.
export function fit(THREE, camera, root, dir, fill, from = null) {
  const box = new THREE.Box3().setFromObject(root), c = box.getCenter(new THREE.Vector3()), u = new THREE.Vector3(...dir).normalize();
  const o = from ?? c, place = d => { camera.position.copy(u).multiplyScalar(d).add(o); camera.near = d / 20; camera.far = d * 4;
    camera.lookAt(c); camera.updateMatrixWorld(); camera.updateProjectionMatrix(); };
  const d0 = 4 * box.getSize(new THREE.Vector3()).length(); place(d0);
  let e = 0;
  for (let i = 0; i < 8; i++) { const q = new THREE.Vector3(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).project(camera);
    e = Math.max(e, Math.abs(q.x), Math.abs(q.y)); }
  place(d0 * e / fill);
}

// Flat combined gear: extruded rim (real depth), engraving, fixed sunlight, no patina. pose(θ) as the 2D twin's rotate(θ).
export function buildFlat(THREE, css, o = T3.flat) {
  const scene = new THREE.Scene(), g = gearGeom(o.N, o.m), spin = new THREE.Group(), z = o.depth;
  const body = new THREE.Mesh(extruded(THREE, gearShape(THREE, o.N, o.m), o.depth, .6), metal(THREE, css("--brass")));
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(g.hub, g.hub, o.depth + 2 * o.hub, 48), metal(THREE, css("--iron-hi"), { roughness: .5 }));
  hub.rotation.x = Math.PI / 2; hub.position.z = o.depth / 2;
  spin.add(body, hub);
  if (g.ra >= A.finish.engraveMin) spin.add(engraving(THREE, g, css, z + .6, z + o.hub));
  scene.add(spin);
  const sun = lights(THREE, scene, css), camera = new THREE.PerspectiveCamera(o.fov, 1, 1, 1e4);
  return { scene, camera, sun, spin, g, fit: () => fit(THREE, camera, spin, o.view, o.fill), pose(th) { spin.rotation.z = -th; } };
}

// Crown drive, almost side on: eye height asin(plant.crown.S) over the floor, looking from the front (+z).
// The crown (disc, face teeth, boss, bolts) turns about y; the upright pinion on a radial shaft turns at ratio·φc + ph0.
// D3 C8: the meshes are crownParts() (no scene, no lights), so the card's set piece (BUILDERS.crown) builds the same crown with
// the works' shared, recolourable materials; mat(token, overrides) defaults to metal(THREE, css(token), overrides) as before.
const paint = (THREE, css) => (t, o) => metal(THREE, css(t), o);
function crownParts(THREE, o, t, mesh, mat) {
  const { N, rp, r1, r2, disc, alpha, pinion: { N: Np, m } } = o, al = alpha * RAD;
  const brass = mat("--brass"), steel = mat("--steel", { roughness: .3 });
  const crown = new THREE.Group(), base = new THREE.Mesh(new THREE.CylinderGeometry(disc, disc, t.disc, 96), mat("--brass", { roughness: .45 }));
  base.position.y = -t.disc / 2;
  // Face tooth: a rack tooth (pressure angle A.pressureDeg, thickness A.tooth of the pitch at pitch height 1.25m) in the
  // tangent/up plane, run radially r1 -> r2. Local x tangent, y up, z out along the radius.
  const hw = y => A.tooth * mesh.p / 2 - (y - 1.25 * m) * Math.tan(A.pressureDeg * RAD), H = 2.25 * m;
  const tooth = new THREE.Shape([[-hw(0), 0], [hw(0), 0], [hw(H), H], [-hw(H), H]].map(([x, y]) => new THREE.Vector2(x, y)));
  const tg = extruded(THREE, tooth, r2 - r1), teeth = [];
  for (let k = 0; k < N; k++) {
    const th = TAU * k / N, o3 = new THREE.Mesh(tg, brass);
    o3.position.set(r1 * Math.cos(th), 0, r1 * Math.sin(th)); o3.rotation.y = Math.atan2(Math.cos(th), Math.sin(th));
    o3.userData.k = k; teeth.push(o3); crown.add(o3);
  }
  const [br, bh] = t.boss, boss = new THREE.Mesh(new THREE.CylinderGeometry(br, br, bh, 48), brass); boss.position.y = bh / 2;
  const vshaft = new THREE.Mesh(new THREE.CylinderGeometry(t.vshaft, t.vshaft, o.shaft, 24), steel); vshaft.position.y = o.shaft / 2;
  crown.add(base, boss, vshaft);
  for (let k = 0; k < 6; k++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(t.bolt.size, t.bolt.size, 1.6, 6), brass);
    const [x, z] = polar(t.bolt.r, k * TAU / 6); b.position.set(x, bh + .8, z); crown.add(b); }
  // Pinion: its group's local z points in along the radius (so local x is the crown's direction of travel at alpha), its
  // outer face at rp + face/2, centre at pitch height 1.25m + R.
  const pin = new THREE.Group(), spin = new THREE.Group(), R = mesh.R, Rc = rp + t.face / 2;
  pin.position.set(Rc * Math.cos(al), 1.25 * m + R, Rc * Math.sin(al)); pin.rotation.y = Math.atan2(-Math.cos(al), -Math.sin(al));
  const pg = gearGeom(Np, m), pbody = new THREE.Mesh(extruded(THREE, gearShape(THREE, Np, m), t.face), brass);
  const phub = new THREE.Mesh(new THREE.CylinderGeometry(pg.hub, pg.hub, t.face + 2, 32), mat("--iron-hi", { roughness: .5 }));
  phub.rotation.x = Math.PI / 2; phub.position.z = t.face / 2;
  spin.add(pbody, phub);
  const [sr, sl] = t.rshaft, rshaft = new THREE.Mesh(new THREE.CylinderGeometry(sr, sr, sl, 16), steel);
  rshaft.rotation.x = Math.PI / 2; rshaft.position.z = t.face + sl / 2 - 5;
  pin.add(spin, rshaft);
  const root = new THREE.Group(); root.add(crown, pin);
  return { root, crown, pin, spin, teeth, mesh, pose(phc) { crown.rotation.y = -phc; spin.rotation.z = mesh.ratio * phc + mesh.ph0; } };
}
export function buildCrown(THREE, css, o = P.crown, t = T3.crown, mesh = crownMesh(o), mat = paint(THREE, css)) {
  const scene = new THREE.Scene(), c = crownParts(THREE, o, t, mesh, mat);
  scene.add(c.root);
  const sun = lights(THREE, scene, css), camera = new THREE.PerspectiveCamera(t.fov, 1, 1, 1e4), e = () => Math.asin(o.S);
  return { scene, camera, sun, crown: c.crown, pin: c.pin, spin: c.spin, teeth: c.teeth, mesh, root: c.root,
    fit: () => fit(THREE, camera, scene, [0, Math.sin(e()), Math.cos(e())], t.fill, new THREE.Vector3()), // o.S read live (squash slider)
    pose: c.pose };
}

// D3 C8: the deck engine, almost side on (D3.md §6.5). World: x as the 2D drawing's x, y up off the deck plate's top (y 0),
// z the floor's depth as plant.js draws it inside flat(S) (+z toward the viewer; the 2D bed is translate(0, gy) of the floor's
// −72..40), so the big gear's centre is (gx, ·, 0) and the stroke runs along z = 0 (sliderX with no offset). Gears extruded on
// the deck (raised plant.deck.lift); the crank pin rc out on the big gear; the con-rod, length L, from the pin to the crosshead,
// level at the rod height yr; the crosshead, piston rod and the cylinder (geo.bore, cfg three.deck.bore) lying on the deck along
// z = 0. pose(q) takes deckEngine's poseOf(s) (th, small, xc): the 2D twin's numbers, so 2D and 3D agree. geo: that part's
// geo (gx, x0, rod, gland, bore). Widths the 2D markup draws are kept here as drawn (DECK2D: con-rod 3.4 and piston rod 2.8
// thick, crosshead cover 12, end covers 6 long, gland 4 long by 8, guides 51 long from x −20, guide stand at x −14,
// cylinder stands at x 44 and 66, 6 wide; bed x −90..84 by floor −72..40; 9 rivets down its front from x −84, 20.5 apart).
const DECK2D = { conrod: 3.4, prod: 2.8, xhead: 12, cover: 6, gland: [4, 8], guide: [-20, 51], gstand: -14, stands: [44, 66, 6],
  bed: [-90, -72, 174, 112], rivets: [-84, 20.5, 9, 1.3] };
export function deckParts(THREE, geo, o = P.deck, t = T3.deck, mat) {
  const { big, small, rc, L, lift } = o, { gx, x0, rod, gland, bore } = geo, D = DECK2D, root = new THREE.Group();
  const iron = mat("--iron"), steel = mat("--steel", { roughness: .3 }), brass = mat("--brass"), cover = mat("--brass-lo", { roughness: .45 });
  const add = (parent, geom, m, x, y, z) => { const o3 = new THREE.Mesh(geom, m); o3.position.set(x, y, z); parent.add(o3); return o3; };
  const box = (parent, [x0_, y0, z0], [w, h, d], m) => add(parent, new THREE.BoxGeometry(w, h, d), m, x0_ + w / 2, y0 + h / 2, z0 + d / 2);
  const along = (parent, r, x0_, len, y, z, m, seg = 24) => { const o3 = add(parent, new THREE.CylinderGeometry(r, r, len, seg), m, x0_ + len / 2, y, z);
    o3.rotation.z = -Math.PI / 2; return o3; }; // a round bar along +x
  // Deck plate (the 2D bed and its side), rivets down its front face.
  const [bx, bz, bw, bd] = D.bed, plate = box(root, [bx, -t.plate, bz], [bw, t.plate, bd], iron);
  const [rx, rdx, rn, rr] = D.rivets;
  for (let k = 0; k < rn; k++) { const o3 = add(root, new THREE.CylinderGeometry(rr, rr, 1, 12), mat("--iron-hi"), rx + rdx * k, -3, bz + bd + .5); o3.rotation.x = Math.PI / 2; }
  // Gears on the deck: a pedestal from the plate, the gear plate raised lift, its hub boss and cap. Each turns about y;
  // group.rotation.y = −φ puts the 2D twin's floor angle φ (rotate(φ) inside flat(S)) on the floor (x, z).
  const yg = lift + t.gear, yr = Math.max(yg + D.conrod / 2 + .3, t.bore + t.stand), d = big.m * (big.N + small.N) / 2, dir = small.dir * RAD;
  const gear = ({ N, m }, x, z, name) => {
    const g = gearGeom(N, m), grp = new THREE.Group(); grp.position.set(x, 0, z); grp.name = name; root.add(grp);
    const body = add(grp, extruded(THREE, gearShape(THREE, N, m), t.gear, .3), brass, 0, yg, 0); body.rotation.x = Math.PI / 2; // shape y -> floor z, depth down
    add(grp, new THREE.CylinderGeometry(g.hub, g.hub, 2, 32), mat("--iron-hi", { roughness: .5 }), 0, yg + 1, 0);
    add(grp, new THREE.CylinderGeometry(g.hub * .38, g.hub * .38, 1, 24), mat("--brass-hi"), 0, yg + 2.5, 0);
    add(grp, new THREE.CylinderGeometry(g.hub * .6, g.hub * .6, lift, 24), mat("--iron-hi"), 0, lift / 2, 0);
    return grp;
  };
  const bigG = gear(big, gx, 0, "big"), smallG = gear(small, gx + d * Math.cos(dir), d * Math.sin(dir), "small");
  const crank = add(bigG, new THREE.CylinderGeometry(D.conrod / 2 + .4, D.conrod / 2 + .4, yr + D.conrod / 2 + .6 - yg, 16), steel, rc, (yg + yr + D.conrod / 2 + .6) / 2, 0);
  crank.name = "pin";
  // Con-rod: a steel bar, length L, from the pin (group origin) along the group's +x; re-aimed each frame.
  const conrod = new THREE.Group(); conrod.name = "rod"; root.add(conrod);
  along(conrod, D.conrod / 2, 0, L, 0, 0, steel, 16);
  // Crosshead: block, piston rod x0..x0 + rod; the group moves by xc − x0 along x, as the 2D writer's translate.
  const xhead = new THREE.Group(); xhead.name = "xhead"; root.add(xhead);
  const [xl, xh, xw] = t.xhead;
  box(xhead, [x0 - xl / 2, yr - xh / 2, -xw / 2], [xl, xh, xw], cover);
  along(xhead, D.prod / 2, x0, rod, yr, 0, steel, 16);
  // Guides either side of the crosshead, on a stand at x −14; the cylinder (iron), its end covers and gland (brass-lo), stands.
  const [gx0, gl] = D.guide, [gh, gw] = t.guide, gz = xw / 2 + gw / 2 + .2;
  for (const s of [-1, 1]) box(root, [gx0, yr - gh / 2, s * gz - gw / 2], [gl, gh, gw], mat("--steel"));
  box(root, [D.gstand, 0, -gz - gw / 2], [3, yr - gh / 2, 2 * gz + gw], mat("--iron-hi"));
  const [b0, b1] = bore, [s0, s1, sw] = D.stands;
  along(root, t.bore, b0, b1 - b0, yr, 0, iron, 48);
  for (const x of [b0 - D.cover + 2, b1 - 2]) along(root, t.cover, x, D.cover, yr, 0, cover, 48);
  along(root, D.gland[1] / 2, gland[0], gland[1] - gland[0], yr, 0, cover, 24);
  for (const x of [s0, s1]) box(root, [x, 0, -t.bore * .7], [sw, yr - t.bore + .6, 1.4 * t.bore], mat("--iron-hi"));
  const centre = new THREE.Vector3(bx + bw / 2, 0, bz + bd / 2); // the plate's top centre: the eye's ground point
  const pinAt = new THREE.Vector3();
  return { root, plate, big: bigG, small: smallG, crank, conrod, xhead, yr, centre,
    pose(q) {
      bigG.rotation.y = -q.th; smallG.rotation.y = -q.small; xhead.position.x = q.xc - x0;
      pinAt.set(gx + rc * Math.cos(q.th), yr, rc * Math.sin(q.th));
      conrod.position.copy(pinAt); conrod.rotation.y = -Math.atan2(-pinAt.z, q.xc - pinAt.x); // +x toward the crosshead (xc, yr, 0)
    } };
}
// The deck as a standalone view (checks, the sample): scene, lights, camera at eye asin(plant.deck.S) to the plate's centre.
export function buildDeck(THREE, css, geo, o = P.deck, t = T3.deck, mat = paint(THREE, css)) {
  const scene = new THREE.Scene(), v = deckParts(THREE, geo, o, t, mat);
  scene.add(v.root);
  const sun = lights(THREE, scene, css), camera = new THREE.PerspectiveCamera(t.fov, 1, 1, 1e4), e = () => Math.asin(o.S);
  return { ...v, scene, camera, sun, fit: () => fit(THREE, camera, v.root, [0, Math.sin(e()), Math.cos(e())], t.fill, v.centre) };
}

// D3 C8: the card's set pieces (works3d.js's builder table; its hook registers BUILDERS). entry.item is backdrop's set (its
// part: plant.js crownDrive / deckEngine, with poseOf). Each draws its own scene with its own perspective camera into the
// set's scissored box (works3d renderPass): pose(s) from the part's poseOf(s) (the SVG writers' numbers); render refits on a
// new box aspect or S, and relights and takes the environment when ctx.env changes (first draw, a recolour). The crown's
// environment is the glinted room (cfg three.glint); the deck's the plain one. Materials: the works' shared ctx.mat.
// C8 review (critique impl-D3-C5-C8 N2): instead of the crown drawn in the mid pass (× mid's o .75 × the works' dim ≤ .65,
// so no px reaches the glint's luma) -> own: true, works3d draws it on its own over the layers at cfg three.setO (1, as the
// samples page), under the near pass; the deck stays in the near pass.
function setPiece(parts, view, glint, label) {
  return { build(ctx, e) {
    const { THREE } = ctx, part = e.item.part, v = parts(THREE, part, ctx.mat), scene = new THREE.Scene(), o = view.o();
    const camera = new THREE.PerspectiveCamera(view.t().fov, 1, 1, 1e4);
    scene.add(v.root);
    v.root.userData = { label: part.label ?? label, twin: e.key };
    let env, rig = null, aspect = 0, S = NaN;
    return { root: v.root, scene, camera, view: v, own: view.own === true,
      pose(s) { view.pose(v, part.poseOf(s)); },
      render(renderer, { w, h }) {
        const g = T3.env.k > 0 ? ctx.env(glint()) : null;
        if (g !== env || !rig) {
          env = g; scene.environment = g; scene.environmentIntensity = T3.env.k;
          if (rig) scene.remove(rig);
          rig = new THREE.Group(); lights(THREE, rig, ctx.css); scene.add(rig);
        }
        if (w / h !== aspect || o.S !== S) { aspect = w / h; S = o.S; camera.aspect = aspect;
          const a = Math.asin(S); fit(THREE, camera, v.root, [0, Math.sin(a), Math.cos(a)], view.t().fill, view.from(THREE, v)); }
        renderer.render(scene, camera);
      },
      dispose() { v.root.traverse(m => m.geometry?.dispose()); }
    };
  } };
}
export const BUILDERS = {
  crown: setPiece((THREE, part, mat) => crownParts(THREE, P.crown, T3.crown, crownMesh(P.crown), mat),
    { o: () => P.crown, t: () => T3.crown, from: THREE => new THREE.Vector3(), pose: (v, q) => v.pose(q.th), own: true }, () => T3.glint, "works · crown drive"),
  deck: setPiece((THREE, part, mat) => deckParts(THREE, part.geo, P.deck, T3.deck, mat),
    { o: () => P.deck, t: () => T3.deck, from: (THREE, v) => v.centre, pose: (v, q) => v.pose(q) }, () => 1, "works · deck engine")
};

// ---- mount (browser) ----
// host: a sized element; kind "flat" | "crown". Colours come from host's computed tokens (tokens.css), read now.
export function mount(THREE, host, kind) {
  const canvas = host.querySelector("canvas") ?? host.appendChild(document.createElement("canvas")), cs = getComputedStyle(host);
  const css = k => cs.getPropertyValue(k).trim();
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(devicePixelRatio);
  const v = (kind === "crown" ? buildCrown : buildFlat)(THREE, css);
  if (T3.env.k > 0) { const pm = new THREE.PMREMGenerator(renderer);
    v.scene.environment = pm.fromScene(room(THREE, css, kind === "crown" ? glinted() : T3.env), .04).texture; v.scene.environmentIntensity = T3.env.k; pm.dispose(); }
  const size = () => { const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); v.camera.aspect = w / h; v.fit(); renderer.render(v.scene, v.camera); };
  const ro = new ResizeObserver(size); ro.observe(host); size();
  return { pose: th => v.pose(th), render: () => renderer.render(v.scene, v.camera), refit: size,
           dispose: () => { ro.disconnect(); renderer.dispose(); } };
}
