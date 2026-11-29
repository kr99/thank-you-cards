// D3 C7: the plant's vessels and fittings as three.js builders (design/D3.md §6.4): the receiver (vessel), the copper pipe
// run with its glass window (pipe), the boiler-house unit (boiler: receiver, pipe and the mill engine, which comes from the
// builder table, ctx.builder("mill"): this file never imports plant3d-engines.js), and the gantry's throttle and steam ram
// (for C9's builder, which passes { part, o }). Each builds plant.js's drawing from the factory's own numbers (part.geo, the
// D3 C7 hook) and reads the poses its SVG writers read (part.poseOf(s)); one posed group per transform writer
// (parts.groups), as plant3d-engines.js. Z: plant3d-kit.js stacker (2D draw order; critique design-D3-r4-PT note 2).
// - Receiver: a lathe tank (domed ends, squashed in z to three.pl.round), rivet rows on the shell, the pressure gauge (bezel,
//   a face drawn on a canvas as svg.js pressureDial draws it, a needle mesh at −135 + 270·P deg), the gauge glass (a
//   transparent tube; the water column's top follows pose.level tilted by pose.phi: its top vertices lie on the writer's
//   rotated line), and the dead-weight safety lever lifted asin(hv/arm). The puff stays SVG.
// - Gauge face: a CanvasTexture (three.pl.face px) in the tokens' colours, redrawn when a recolour changes them (the shared
//   materials' colours) and once the page's fonts are ready; with no 2D canvas (jsdom) a plain paper face. deferred: tunable.
// - Pipe: a squashed TubeGeometry along the run (rounded elbows as plant.js), cut at the glass window; flanges are short
//   cylinders across the run; the window holds a dark backing, the steam pulses (dash, gap, offset pose.off, clipped to
//   the window as the SVG clipPath does) and a glass tube.
// - Boiler: the receiver at (0, 0), the pipe [[40, 22], [123, 22], [123, 34]] and the mill at (223, 56) (backdrop.js
//   plantPart); poses are the unit's poseOf(s)[0..2]; each item's static stack ends below the next item's (entry.base).
// Corrections are logged in impl/D3-report.md (C7).
import { plant as P, works as W, three as T3 } from "./cfg.js";
import { vessel as vesselPart, pipeRun, throttle as throttlePart, ram as ramPart } from "./plant.js";
import { RAD } from "./svg.js";
import { K, PL, memo, stacker, group, place, mark, rect, disc, rivets, stroke, rod, lathe, cyl, coverBolts, glass, matte, label, partOf, keep, put, mesh } from "./plant3d-kit.js";

export const UNIT = { pipe: [[40, 22], [123, 22], [123, 34]], mill: [223, 56] }; // backdrop.js plantPart's boiler house
const EYE = 3;

// ---- the gauge face (svg.js pressureDial on a canvas) ----
const newCanvas = size => {
  const c = globalThis.OffscreenCanvas ? new OffscreenCanvas(size, size) : globalThis.document?.createElement("canvas");
  if (!c) return null;
  c.width = c.height = size;
  return c.getContext?.("2d") ? c : null;
};
// Draws pressureDial(r, gauge, red) for the face disc (radius .92r) onto a size×size canvas; col: CSS colours.
export function drawDial(c2, size, r, { lb, major, label: lab }, red, col, font) {
  const R = .92 * r, k = size / (2 * R), o = size / 2, at = v => (-135 + 270 * v / lb) * RAD, ang = a => a - Math.PI / 2; // up, clockwise -> canvas
  const P2 = (a, rr) => [o + k * rr * Math.sin(a), o - k * rr * Math.cos(a)];
  c2.fillStyle = col.paper; c2.fillRect(0, 0, size, size);
  c2.strokeStyle = col.lo; c2.lineWidth = k; c2.beginPath(); c2.arc(o, o, k * (R - .5), 0, 2 * Math.PI); c2.stroke();
  c2.strokeStyle = col.red; c2.lineWidth = .1 * r * k; c2.lineCap = "butt";
  c2.beginPath(); c2.arc(o, o, k * .84 * r, ang(at(red * lb)), ang(at(lb)), false); c2.stroke();
  const n = Math.round(lb / major), m = Math.round(lb / lab);
  c2.strokeStyle = col.ink;
  for (const [w, list] of [[1.4, Array.from({ length: n + 1 }, (_, i) => [at(i * major), .76])], [.8, Array.from({ length: n }, (_, i) => [at((i + .5) * major), .83])]]) {
    c2.lineWidth = w * k; c2.beginPath();
    for (const [a, r0] of list) { c2.moveTo(...P2(a, r0 * r)); c2.lineTo(...P2(a, .9 * r)); }
    c2.stroke();
  }
  c2.fillStyle = col.ink; c2.textAlign = "center"; c2.textBaseline = "middle";
  c2.font = `600 ${.22 * r * k}px ${font.display}`;
  for (let i = 0; i <= m; i++) c2.fillText(String(i * lab), ...P2(at(i * lab), .6 * r));
  c2.font = `italic ${.16 * r * k}px ${font.text}`; c2.fillText("lb", o, o + k * .42 * r);
}
function dialFace(ctx, r, red) {
  return memo(ctx, `dial|${r}|${red}`, () => {
    const { THREE } = ctx, make = ctx.canvas ?? newCanvas, cv = make(PL.face);
    if (!cv) return { mat: matte(ctx, "--paper", { roughness: .85 }), sync() {}, canvas: null };
    const hold = { paper: ctx.mat("--paper"), ink: ctx.mat("--ink"), red: ctx.mat("--wk-red"), lo: ctx.mat("--brass-lo") }; // recoloured in place
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.MeshStandardMaterial({ map: tex, metalness: 0, roughness: .85 });
    const face = { mat, canvas: cv, draws: 0, sig: "" };
    face.sync = () => {
      const sig = Object.values(hold).map(m => m.color.getHexString()).join();
      if (sig === face.sig) return;
      face.sig = sig; face.draws++;
      drawDial(cv.getContext("2d"), PL.face, r, W.gauge, red, Object.fromEntries(Object.entries(hold).map(([k, m]) => [k, m.color.getStyle()])),
        { display: ctx.css("--font-display") || "serif", text: ctx.css("--font-text") || "serif" });
      tex.needsUpdate = true;
    };
    globalThis.document?.fonts?.ready?.then(() => { face.sig = ""; }); // redrawn on the next pose once the web fonts are in
    face.sync();
    return face;
  });
}

// ---- receiver (plant.js vessel; origin: the tank's top left) ----
function vessel(ctx, e) {
  const { THREE } = ctx, o = { ...P.vessel, ...e.item?.o }, part = partOf(e), g = part.geo ?? vesselPart("gl", o).geo;
  const { w, h, gauge: gr, glass: gl, valve: v } = o, { d, gx, Q } = g, Rt = w / 2;
  const root = new THREE.Group(), st = stacker(ctx, e.base ?? 0), ref = {};
  // the tank: domes of depth d at both ends (plant.js tank path), turned about x = w/2
  const prof = [];
  for (let j = 0; j <= 8; j++) { const a = j / 8 * Math.PI / 2; prof.push([Rt * Math.sin(a), d - d * Math.cos(a)]); }
  for (let j = 8; j >= 0; j--) { const a = j / 8 * Math.PI / 2; prof.push([Rt * Math.sin(a), h - d + d * Math.cos(a)]); }
  const shell = (pts, r) => (front, back) => { // rivets on the squashed shell (rows of 9 round it, as the SVG foreshortens them)
    const half = Math.min(PL.round, (front - back) / 2), kz = Math.min(1, half / Rt), geo = memo(ctx, `prv|${r}`, () => new THREE.SphereGeometry(r, 10, 6).scale(1, 1, .5));
    for (const [x, y] of pts) { const m = mesh(THREE, geo, ctx.mat("--brass-hi")); m.position.set(x, -y, front - half + kz * Math.sqrt(Math.max(0, Rt * Rt - (x - Rt) ** 2))); root.add(m); }
  };
  const row = y => Array.from({ length: 9 }, (_, k) => { const t = (-75 + 18.75 * k) * RAD; return [Rt + (Rt - 1) * Math.sin(t), y + 2 * Math.cos(t)]; });
  st.stat(rect(ctx, root, [-2, h - 2, w + 4, 6, 1.5], "--iron"), lathe(ctx, root, `tank|${w}|${h}|${d}`, prof, { x: Rt, y: 0, vert: true }, "--iron"),
    shell([...row(d + 4), ...row(h - d - 4)], 1.1), disc(ctx, root, [12, h - 26, 6], "--copper-lo"), rect(ctx, root, [w / 2 - 3, -6, 6, 7], ""));
  // the gauge at (12, 30): bezel, face, needle, hub
  const dial = group(THREE, root, 12, 30), face = dialFace(ctx, gr, v.set), G = { needle: group(THREE, dial, 0, 0, "needle") };
  st.band()(disc(ctx, dial, [0, 0, gr], "--brass-lo", { thick: 1.2 }), front => { ref.face = put(dial, mesh(THREE, memo(ctx, `face|${gr}`, () => new THREE.CircleGeometry(.92 * gr, 40)), face.mat)); ref.face.position.z = front; });
  st.band()(rod(ctx, G.needle, [0, 2], [0, -gr * .78], 1.2, "--copper-lo"), disc(ctx, dial, [0, 0, 1.4], "--iron", { thick: 1 }));
  // the gauge glass: dark backing, water, glass tube in its brass frame
  const rg = gl.w / 2, H = gl.y1 - gl.y0, rw = rg - .3;
  G.water = group(THREE, root, 0, 0, "water"); // the writer's frame: translate(gx, level) rotate(phi)
  const wgeo = new THREE.CylinderGeometry(rw, rw, 1, 16, 1).translate(0, .5, 0), top = [], pos = wgeo.attributes.position;
  for (let j = 0; j < pos.count; j++) if (pos.getY(j) > .5) top.push(j);
  const water = mesh(THREE, wgeo, ctx.mat("--steel", { metalness: .15, roughness: .3 }));
  st.band()(rect(ctx, root, [gl.x, gl.y0, gl.w, H], "--steel-lo", { thick: 1 }),
    front => { water.position.set(gx, -gl.y1, front - rg); root.add(water); },
    front => { const t = put(root, mesh(THREE, memo(ctx, `gtube|${rg}|${H}`, () => new THREE.CylinderGeometry(rg, rg, H, 16, 1, true)), glass(ctx))); t.position.set(gx, -(gl.y0 + H / 2), front - rg); },
    stroke(ctx, root, [[gl.x, gl.y0], [gl.x + gl.w, gl.y0], [gl.x + gl.w, gl.y1], [gl.x, gl.y1], [gl.x, gl.y0]], 1, "--brass"));
  // the safety lever at Q, lifted asin(hv / arm)
  G.lever = group(THREE, group(THREE, root, ...Q), 0, 0, "lever");
  st.band()(rod(ctx, G.lever, [-2, 0], [v.weight, 0], 1.6), disc(ctx, G.lever, [v.weight, 3, 3], "--steel-lo", { thick: EYE }),
    rect(ctx, G.lever, [v.arm - 2, -2, 4, 3], ""), disc(ctx, G.lever, [0, 0, 1.6], "--iron", { thick: EYE }));
  const n = st.done();
  let wl = NaN, wp = NaN;
  const pose = s => {
    const q = part.poseOf(s);
    G.needle.rotation.z = -(-135 + 270 * q.P) * RAD;
    place(G.water, gx, q.level, q.phi * RAD);
    if (q.level !== wl || q.phi !== wp) { // the top ring on the tilted line: height above the glass bottom gl.y1
      wl = q.level; wp = q.phi;
      const t = Math.tan(q.phi * RAD);
      for (const j of top) pos.setY(j, gl.y1 - q.level - t * pos.getX(j));
      pos.needsUpdate = true; wgeo.computeBoundingSphere(); wgeo.computeBoundingBox();
    }
    place(G.lever, 0, 0, -Math.asin(q.hv / v.arm));
    face.sync();
  };
  pose({ still: true });
  return label(root, e, { groups: G, joints: [], bores: [], water, top, face, stat: n }, { pose, dispose() { wgeo.dispose(); } });
}

// ---- pipe run (plant.js pipeRun; local px along pts) ----
function pipe(ctx, e) {
  const { THREE } = ctx, o = { ...P.pipe, ...e.item?.o }, part = partOf(e);
  const pts = e.item?.pts ?? W.plant[e.item.i - W.trains.length - 1]?.pts, g = part.geo ?? pipeRun("gl", pts, o).geo;
  const { w, bend, flange, glass: gs } = o, { L, u, mid, per, gl } = g, R = w / 2, V3 = (x, y) => new THREE.Vector3(x, -y, 0);
  const root = new THREE.Group(), st = stacker(ctx, e.base ?? 0);
  // the run's curves as plant.js's path (corners cut by c, a quadratic through the vertex), split at the glass window
  const runs = [[]], w0 = [mid[0] - u[0] * gl / 2, mid[1] - u[1] * gl / 2], w1 = [mid[0] + u[0] * gl / 2, mid[1] + u[1] * gl / 2];
  let at = pts[0];
  const line = (p, q) => {
    const onL = Math.abs((q[0] - p[0]) * u[1] - (q[1] - p[1]) * u[0]) < 1e-9 && Math.abs((p[0] - L.a[0]) * u[1] - (p[1] - L.a[1]) * u[0]) < 1e-9;
    if (onL && runs.length === 1) { runs[0].push(new THREE.LineCurve3(V3(...p), V3(...w0))); runs.push([new THREE.LineCurve3(V3(...w1), V3(...q))]); }
    else runs.at(-1).push(new THREE.LineCurve3(V3(...p), V3(...q)));
  };
  for (let i = 1; i < pts.length; i++) {
    const [x, y] = pts[i];
    if (i === pts.length - 1) { line(at, pts[i]); break; }
    const [px, py] = pts[i - 1], [nx, ny] = pts[i + 1], l1 = Math.hypot(x - px, y - py), l2 = Math.hypot(nx - x, ny - y);
    const c = Math.min(bend, l1 / 2, l2 / 2), a = [x - (x - px) / l1 * c, y - (y - py) / l1 * c], b = [x + (nx - x) / l2 * c, y + (ny - y) / l2 * c];
    line(at, a); runs.at(-1).push(new THREE.QuadraticBezierCurve3(V3(...a), V3(x, y), V3(...b))); at = b;
  }
  const tube = (cp, key) => (front, back) => {
    const half = Math.min(PL.round, (front - back) / 2), kz = Math.min(1, half / R), len = cp.getLength();
    const geo = memo(ctx, `ptube|${key}|${RND4(kz)}`, () => new THREE.TubeGeometry(cp, Math.max(4, Math.ceil(len / 2)), R, 16, false).scale(1, 1, kz));
    const m = put(root, mesh(THREE, geo, ctx.mat("cu"))); m.position.z = front - R * kz; return m;
  };
  const ring = (parent, x, y, a, r, len, tone = "--copper-lo") => (front, back) => { // a short cylinder across the run at (x, y), axis along a
    const half = Math.min(PL.round, (front - back) / 2), kz = Math.min(1, half / r);
    const m = put(parent, mesh(THREE, memo(ctx, `pring|${r}|${len}`, () => new THREE.CylinderGeometry(r, r, len, 24)), ctx.mat(tone)));
    m.position.set(x, -y, front - r * kz); m.rotation.z = -a - Math.PI / 2; m.scale.z = kz; return m;
  };
  const key = `${pts.flat().join(",")}|${w}|${bend}|${gl}`;
  runs.forEach((list, j) => { const cp = new THREE.CurvePath(); list.forEach(c => cp.add(c)); st.stat(tube(cp, `${key}|${j}`)); });
  for (const s of g.segs) {
    if (s.len < 4 * flange) continue;
    const a = Math.atan2(s.b[1] - s.a[1], s.b[0] - s.a[0]), off = s === L ? -gl / 2 - flange : 0, m = [(s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2];
    st.stat(ring(root, m[0] + Math.cos(a) * off, m[1] + Math.sin(a) * off, a, R + 2, flange));
  }
  // the window: translate(mid) rotate(ang), the pulses in the flow frame, clipped to ±gl/2
  const ang = Math.atan2(u[1], u[0]), win = group(THREE, root, ...mid); win.rotation.z = -ang;
  const G = { flow: group(THREE, win, 0, 0, "flow") }, pulses = [], nP = Math.ceil((gl + per) / per) + 1, steam = ctx.mat("--wk-steam", { metalness: 0, roughness: 1, transparent: true, opacity: PL.steam, depthWrite: false });
  st.stat(rect(ctx, win, [-gl / 2, -R, gl, w], "--steel-lo", { thick: 1 }),
    front => { for (let j = 0; j < nP; j++) { const m = put(win, mesh(THREE, memo(ctx, "pulse", () => new THREE.CylinderGeometry(1.5, 1.5, 1, 10).rotateZ(-Math.PI / 2)), steam)); m.position.z = front - 1.5; pulses.push(m); } },
    (front, back) => { const kz = Math.min(1, Math.min(PL.round, (front - back) / 2) / R), t = put(win, mesh(THREE, memo(ctx, `ptglass|${R}|${gl}`, () => new THREE.CylinderGeometry(R, R, gl, 20, 1, true).rotateZ(-Math.PI / 2)), glass(ctx)));
      t.position.z = front - R * kz; t.scale.z = kz; },
    ring(win, gl / 2 + flange / 2, 0, 0, R + 2, flange), ring(win, -gl / 2 - flange / 2, 0, 0, R + 2, flange));
  const n = st.done();
  const pose = s => {
    const { off } = part.poseOf(s);
    G.flow.position.x = off;
    pulses.forEach((m, j) => { // dash j over [x0, x0 + dash] in the flow frame (the SVG path starts at −gl/2 − per)
      const x0 = -gl / 2 - per + j * per + off, a = Math.max(-gl / 2, x0), b = Math.min(gl / 2, x0 + gs.dash);
      m.visible = b > a; if (b > a) { m.position.x = (a + b) / 2; m.scale.x = b - a; }
    });
  };
  pose({ still: true });
  return label(root, e, { groups: G, joints: [], bores: [], pulses, window: win, stat: n }, { pose });
}
const RND4 = v => Math.round(v * 1e4) / 1e4;

// ---- the boiler-house unit: receiver, pipe, mill (injected) ----
function boiler(ctx, e) {
  const { THREE } = ctx, part = partOf(e), root = new THREE.Group(), sub = (kind, j, extra) => ({
    kind, at: "unit", key: `${e.key}.${j}`, copy: e.copy, ...extra, item: { part: { poseOf: s => part.poseOf(s)[j] }, ...extra?.item } });
  const m = ctx.builder("mill").build(ctx, sub("mill", 2)), nm = m.root.userData.parts.stat ?? 0;
  const p = pipe(ctx, sub("pipe", 1, { base: -(nm + 1) * K.eps, item: { pts: UNIT.pipe } })), vs = vessel(ctx, sub("vessel", 0));
  const at = group(THREE, root, ...UNIT.mill);
  root.add(vs.root, p.root); at.add(m.root);
  const items = [vs, p, m], parts = { groups: {}, joints: [], bores: [], items: items.map(i => i.root) };
  for (const i of items) { const q = i.root.userData; Object.assign(parts.groups, q.parts.groups); parts.joints.push(...q.parts.joints ?? []); parts.bores.push(...q.parts.bores ?? []); delete q.twin; }
  return label(root, e, parts, { pose: s => { for (const i of items) i.pose?.(s); }, dispose() { for (const i of items) i.dispose?.(); } });
}

// ---- throttle (plant.js throttle; origin: the bell crank's pivot) — for C9's gantry ----
function throttle(ctx, e) {
  const { THREE } = ctx, o = { ...P.throttle, ...e.item?.o }, part = partOf(e), g = part.geo ?? throttlePart("gl", o).geo, { a1, a2, lr, bl, V } = o;
  const root = new THREE.Group(), st = stacker(ctx, e.base ?? 0);
  st.stat(rect(ctx, root, [V[0] - 14, V[1] - 6, 28, 12, 2], "--copper-lo"), disc(ctx, root, [0, 0, 3], "--iron"));
  const G = { bell: group(THREE, root, 0, 0, "bell"), trod: group(THREE, root, 0, 0, "trod") }, fly = group(THREE, root, ...V);
  G["fly-valve"] = group(THREE, fly, 0, 0, "fly-valve");
  const plate = group(THREE, G["fly-valve"]); plate.rotation.z = -g.plate;
  st.band()(rod(ctx, G.bell, [a1 + 3, -2], [0, 0], 1.6), rod(ctx, G.bell, [0, 0], [0, a2], 1.6), rect(ctx, G.bell, [a1 - 3, -3, 6, 6], ""));
  st.band()(rod(ctx, G.trod, [0, 0], [lr, 0], 1.6), disc(ctx, G.trod, [0, 0, 2], "--iron-lo", { thick: EYE }));
  st.band()(rod(ctx, G["fly-valve"], [0, 0], [bl, 0], 1.6), rod(ctx, plate, [-5, 0], [5, 0], 2, "--brass"), disc(ctx, G["fly-valve"], [0, 0, 1.6], "--iron", { thick: EYE }));
  const n = st.done(), R2 = mark(THREE, G.bell, 0, a2), tA = mark(THREE, G.trod, 0, 0), tB = mark(THREE, G.trod, lr, 0), fB = mark(THREE, G["fly-valve"], bl, 0);
  const pose = s => {
    const q = part.poseOf(s);
    place(G.bell, 0, 0, -q.chi); place(G.trod, q.R[0], q.R[1], Math.atan2(q.S[1] - q.R[1], q.S[0] - q.R[0])); place(G["fly-valve"], 0, 0, q.sigma);
  };
  pose({ still: true });
  return label(root, e, { groups: G, joints: [[R2, tA, 0], [tB, fB, 0], [R2, fB, lr]], bores: [], stat: n }, { pose });
}

// ---- steam ram (plant.js ram; origin: the rod tip at zero extension) — for C9's gantry ----
function ram(ctx, e) {
  const { THREE } = ctx, part = partOf(e), g = part.geo ?? ramPart("gl", { ...P.ram, ...e.item?.o }).geo, { o, c0, c1, hb } = g, { bore, rod: rl } = o;
  const root = new THREE.Group(), st = stacker(ctx, e.base ?? 0), ref = {};
  const [body, ...bands] = cyl(ctx, root, [c0, -hb, c1 - c0, 2 * hb]);
  st.stat(keep(ref, "cyl", body), ...bands, rect(ctx, root, [c0 - 2, -hb - 1, 4, 2 * hb + 2], ""), rect(ctx, root, [c1 - 2, -hb - 1, 4, 2 * hb + 2], ""),
    rivets(ctx, root, [...coverBolts(c0, -hb - 1, 2 * hb + 2), ...coverBolts(c1, -hb - 1, 2 * hb + 2)], 1.1));
  const G = { head: group(THREE, root, 0, 0, "head") };
  st.band()(rod(ctx, G.head, [-rl, 0], [0, 0], 2.2), keep(ref, "piston", rect(ctx, G.head, [-rl - 3, -bore / 2 + 1, 6, bore - 2], "--steel-lo")), rect(ctx, G.head, [-2, -hb, 4, 2 * hb, 1], ""));
  const n = st.done(), pose = s => { G.head.position.x = part.poseOf(s).x; };
  pose({ still: true });
  return label(root, e, { groups: G, joints: [], bores: [{ piston: ref.piston, cyl: ref.cyl, axis: "x" }], stat: n }, { pose });
}

// The table entries (works3d.js registers them at load: its C7 hook). boiler needs the mill (C6's builder).
export const BUILDERS = { vessel: { build: vessel }, pipe: { build: pipe }, boiler: { build: boiler, needs: ["mill"] }, throttle: { build: throttle }, ram: { build: ram } };
