// D3 C17: the map in 3D (design/D3.md r4 §6.6): rig3d.js's map builder (registerMap), posed from map.js's last drawn scene
// (createMap's `scene`: { m, W, H, s = sceneAt(m, W) }), so the map's own clock runs in every Motion mode and GL only reads it.
// The GL scene, back to front (SVG paint order; each object in its own depth-cleared step, as the rigs): the sea plane
// (--iron-lo), the graticule (--iron-hi lines), each plate's shadow (its outline, --bg-deep at .55, at the 2D shadow matrix
// sh[id]), the four piston rods (steel cylinders from the 2D rod's base to its top, with the iron socket at the base), and
// the plates (each outline extruded, placed by its 2D matrix [a, e, f]: x' = a·x + e, y' = a·y + f, scale.z = a;
// depth n·d/ky map units, so the oblique camera shows the back face at (.7·d·n, d·n)·a, 2D's deepest wall), each with
// its engraving over the face (the outline at .92 about the centroid, as use.mp-eng). The face is 2D's own brass gradient
// (url(#mp-g): --brass-hi, --brass, --brass-lo along the bounding box's diagonal) and the walls 2D's three wall fills by
// depth (mp-w1..3), both unlit.
// Twins (data-gl, hidden in 3D): rect.mp-sea, g.mp-grat, use.mp-sh, the rod groups and every g.mp-pl. Routes, leaders,
// marks, dots, callouts, bezel, rule, rivets, compass and tag points stay SVG over the canvas. GL draws no marks and no pin.
// Instead of opaque metals -> every map material transparent (the metals cloned from the kit's, opacity 1, depth write on):
// three.js draws its opaque list before its transparent one, so the .55 shadows would otherwise paint over the plates;
// in one list renderOrder alone keeps the SVG order.
// Deferred (tunable): instead of an inset groove -> the engraving as a --brass-lo line loop at .6 drawn over the face
// (WebGL lines are 1 device px; the SVG's stroke is .6 px); rod radius ROD_R 1 px (the SVG stroke's 2 px), socket depth
// 2 px. Instead of the plates in the lit brass metal -> 2D's own fills, unlit (MP3, harness at 390: the lit plates read up
// to 11 points less brassy than 2D, a flat metal face mirroring one direction of the room and the walls, facing away from
// the sun, dark); the rods and sockets stay lit metal. The face's .9 px --brass-lo outline
// stroke is a ring mesh .9 screen px wide about the outline (MP3 at 390: small plates read 5.6 points less brassy without
// it), mitred, the miter capped at MITER half-widths.
import { registerMap } from "./rig3d.js";
import { map as C } from "./cfg.js";
// instead of named imports -> the module namespace, read when a map is built: a stand-in map.js without PL or GRAT
// (smoke-v4's seams spy, a check's snapshot) then still links, and card.js loads (coordinator, 2026-11-28)
import * as MAPJS from "./map.js";
import { prism } from "./heads3d-a.js";

export const ROD_R = 1, SOCKET = [6, 6, 2], STROKE = .9, MITER = 4; // deferred: tunable (STROKE: map.css .mp-face)
export const RODS = ["USA", "Europe", "Netherlands", "France"]; // map.js's rod order (sceneAt rods: usa, europe, nl, fr)
export const twinOf = svg => svg ? [...svg.querySelectorAll(":scope > rect.mp-sea, :scope > g.mp-grat, :scope > use.mp-sh"),
  ...RODS.map(s => svg.querySelector(`:scope > g[data-label="map · rod ${s}"]`)).filter(Boolean), ...svg.querySelectorAll(":scope > g.mp-pl")] : [];
// plate depth in map units: the back face's shear D·(kx, ky) equals the deepest wall's translate(.7·d·n, d·n) (kx/ky = .7)
export const depthOf = k => C.walls[0] * C.walls[1] / k[1];

export function buildMap(ctx, { map, svg } = {}) {
  const { PL, GRAT } = MAPJS;
  if (!PL || !GRAT) return { root: null }; // a stand-in map.js: nothing to draw (rig3d skips a null root)
  const { THREE, css } = ctx, root = new THREE.Group(), meshes = [], geos = new Set(), mats = new Set();
  root.name = "map";
  let order = 0;
  const add = (parent, obj, name) => { obj.name = name; obj.renderOrder = order++; obj.onBeforeRender = r => r.clearDepth();
    obj.frustumCulled = false; parent.add(obj); meshes.push(obj); geos.add(obj.geometry); return obj; };
  const own = m => (mats.add(m), m);
  const basic = (token, o = {}) => own(new THREE.MeshBasicMaterial({ color: new THREE.Color(css(token)), transparent: true, ...o }));
  const line = (token, o = {}) => own(new THREE.LineBasicMaterial({ color: new THREE.Color(css(token)), transparent: true, ...o }));
  const metal = tone => { const m = own(ctx.mat(tone).clone()); m.transparent = true; m.opacity = 1; m.depthWrite = true; return m; };
  // 2D's fills as strip textures (sRGB, as SVG): the face's url(#mp-g), 256 texels from --brass-hi via --brass to --brass-lo
  // (interpolated in sRGB), u = the vertex's place t on the bbox diagonal; the walls' mp-w1..3, 3 texels (nearest), u = the
  // depth −z/D (0 at the face): w1 (brass 60% in --bg-deep) nearest the face, then w2 (45%), w3 (30%), as 2D's clones paint
  const hexOf = t => new THREE.Color(css(t)).getHex(), ch = (h, i) => (h >> (16 - 8 * i)) & 255, texs = [];
  function strip(cols, linear) {
    const px = new Uint8Array(4 * cols.length);
    cols.forEach((c, j) => { for (let i = 0; i < 3; i++) px[4 * j + i] = c[i]; px[4 * j + 3] = 255; });
    const tex = new THREE.DataTexture(px, cols.length, 1); tex.colorSpace = THREE.SRGBColorSpace;
    tex.magFilter = tex.minFilter = linear ? THREE.LinearFilter : THREE.NearestFilter; tex.generateMipmaps = false; tex.needsUpdate = true;
    texs.push(tex);
    return own(new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
  }
  function faceMat(N = 256) {
    const st = ["--brass-hi", "--brass", "--brass-lo"].map(hexOf);
    return strip(Array.from({ length: N }, (_, j) => { const t = 2 * j / (N - 1), a = Math.min(1, Math.floor(t)), u = t - a;
      return [0, 1, 2].map(i => Math.round(ch(st[a], i) + (ch(st[a + 1], i) - ch(st[a], i)) * u)); }), true);
  }
  function wallMat() { // color-mix(in srgb, var(--brass) p%, var(--bg-deep)), map.css .mp-w1..3
    const b = hexOf("--brass"), k = hexOf("--bg-deep");
    return strip([.6, .45, .3].map(f => [0, 1, 2].map(i => Math.round(f * ch(b, i) + (1 - f) * ch(k, i)))), false);
  }
  function plateUV(geo, [x0, y0, x1, y1], D) { // ExtrudeGeometry is non-indexed: group 0 the lids, group 1 the walls
    const p = geo.attributes.position, uv = new Float32Array(2 * p.count), w = geo.groups.find(g => g.materialIndex === 1);
    for (let i = 0; i < p.count; i++) {
      const wall = w && i >= w.start && i < w.start + w.count, u = (p.getX(i) - x0) / (x1 - x0 || 1), v = (-p.getY(i) - y0) / (y1 - y0 || 1);
      uv[2 * i] = wall ? Math.min(1, Math.max(0, -p.getZ(i) / D)) : Math.min(1, Math.max(0, (u + v) / 2)); uv[2 * i + 1] = .5; }
    geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    return geo;
  }
  // .mp-face's stroke (--brass-lo, .9 px, non-scaling): a ring ±w/2 screen px about the outline, mitred (miter ≤ MITER),
  // its local half-width .45/a set on each pose
  function ringGeo(P) {
    const n = P.length, nrm = P.map((a, i) => { const b = P[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / L, -(b[0] - a[0]) / L]; });
    const mit = P.map((_, i) => { const a = nrm[(i + n - 1) % n], b = nrm[i], d = 1 + a[0] * b[0] + a[1] * b[1], m = [(a[0] + b[0]) / (d || 1), (a[1] + b[1]) / (d || 1)], L = Math.hypot(...m);
      return L > MITER ? [m[0] * MITER / L, m[1] * MITER / L] : m; });
    const geo = new THREE.BufferGeometry(), idx = [];
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; idx.push(2 * i, 2 * i + 1, 2 * j, 2 * i + 1, 2 * j + 1, 2 * j); }
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(6 * n), 3)); geo.setIndex(idx);
    geo.userData = { P, mit, h: NaN };
    return geo;
  }
  function widen(me, a) {
    const g = me.geometry, { P, mit } = g.userData, h = STROKE / 2 / a, pos = g.attributes.position;
    if (h === g.userData.h) return;
    g.userData.h = h;
    P.forEach(([x, y], i) => { const [mx, my] = mit[i]; pos.setXYZ(2 * i, x + mx * h, -(y + my * h), 0); pos.setXYZ(2 * i + 1, x - mx * h, -(y - my * h), 0); });
    pos.needsUpdate = true; g.computeBoundingSphere();
  }
  const flat = P => new THREE.ShapeGeometry(new THREE.Shape(P.map(([x, y]) => new THREE.Vector2(x, -y))));
  const place = (o, [a, e, f], z = 1) => { o.position.set(e, -f, 0); o.scale.set(a, a, z ? a : 1); };

  // sea: a unit quad scaled to the frame
  const sea = add(root, new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(.5, -.5, 0), basic("--iron-lo")), "sea");
  // graticule: map.js's segments, placed by s.grat
  const gpos = new Float32Array(GRAT.flatMap(([a, b]) => [a[0], -a[1], 0, b[0], -b[1], 0]));
  const gg = new THREE.BufferGeometry(); gg.setAttribute("position", new THREE.BufferAttribute(gpos, 3));
  const grat = add(root, new THREE.LineSegments(gg, line("--iron-hi")), "graticule");
  // shadows, then rods, then plates (2D order)
  const shM = basic("--bg-deep", { opacity: .55, depthWrite: false });
  const shadows = PL.map(p => add(root, new THREE.Mesh(flat(p.w), shM), `shadow ${p.id}`));
  const rodM = metal("st"), sockM = metal("fe"), rodG = new THREE.CylinderGeometry(ROD_R, ROD_R, 1, 12), [sw, sh, sd] = SOCKET;
  const sockG = new THREE.BoxGeometry(sw, sh, sd).translate(0, -sh / 2, -sd / 2);
  const rods = RODS.map(s => { const g = new THREE.Group(); g.name = `rod ${s}`; root.add(g);
    return { g, socket: add(g, new THREE.Mesh(sockG, sockM), `rod ${s} socket`), rod: add(g, new THREE.Mesh(rodG, rodM), `rod ${s}`) }; });
  const D = depthOf(ctx.k), groove = line("--brass-lo", { opacity: .6 }), face = faceMat(), walls = wallMat();
  const rim = basic("--brass-lo", { side: THREE.DoubleSide });
  const plates = PL.map(p => { const g = new THREE.Group(); g.name = `plate ${p.id}`; root.add(g);
    const body = add(g, new THREE.Mesh(plateUV(prism(THREE, p.w, [], D), p.bb, D), [face, walls]), `plate ${p.id}`); // groups: 0 lids, 1 walls
    const ring = add(g, new THREE.Mesh(ringGeo(p.w), rim), `plate ${p.id} outline`);
    const eng = p.w.map(([x, y]) => [.92 * x + .08 * p.c[0], .92 * y + .08 * p.c[1]]);
    const lg = new THREE.BufferGeometry(); lg.setAttribute("position", new THREE.BufferAttribute(new Float32Array(eng.flatMap(([x, y]) => [x, -y, 0])), 3));
    return { g, body, ring, eng: add(g, new THREE.LineLoop(lg, groove), `plate ${p.id} engraving`) }; });

  function pose(m = map) {
    const sc = m?.scene;
    root.visible = !!sc;
    if (!sc) return;
    const { W, H, s } = sc;
    sea.scale.set(W, H, 1);
    place(grat, s.grat, 0);
    PL.forEach((p, i) => { place(shadows[i], s.sh[p.id], 0); place(plates[i].g, s.M[p.id]); widen(plates[i].ring, s.M[p.id][0]); });
    s.rods.forEach((r, i) => { const { g, socket, rod } = rods[i];
      g.visible = !!r; if (!r) return;
      const [[x0, y0], [x1, y1]] = r, L = Math.hypot(x1 - x0, y1 - y0);
      socket.position.set(x0, -y0, 0);
      rod.visible = L > 1e-6;
      rod.position.set((x0 + x1) / 2, -(y0 + y1) / 2, -ROD_R); rod.scale.set(1, Math.max(L, 1e-6), 1);
      rod.rotation.set(0, 0, Math.atan2(-(y1 - y0), x1 - x0) - Math.PI / 2);
    });
    root.updateMatrixWorld(true);
  }
  pose();
  return {
    root, meshes, pose,
    twin: () => twinOf(svg),
    dispose() { for (const g of geos) g.dispose(); geos.clear(); for (const m of mats) m.dispose(); mats.clear(); for (const t of texs) t.dispose(); texs.length = 0; }
  };
}

export const MAP = { build: buildMap };
registerMap(MAP); // card.js imports this module (the C17 hook)
