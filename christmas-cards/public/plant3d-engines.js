// D3 C6: the plant's engines as three.js builders (design/D3.md §6.4): the mill engine (slider-crank with slide valve), the
// beam engine (crank-rocker, walking beam, crosshead in guides over a vertical cylinder) and the rocker pump (the same beam
// with Watt's straight-line linkage and a plunger). Each builds plant.js's drawing from the factory's own numbers (geo,
// the D3 C6 hook) and reads the poses its SVG writers read (part.poseOf(s)), so the GL groups move exactly as the SVG
// groups: one posed group per writer key (parts.groups), same translate and rotate.
// - Z: plant3d-kit.js stacker, the 2D draw order front to back: the static drawing at −depth..0 (eps steps), the moving
//   groups in bands up to three.stack (critique design-D3-r4-PT note 2: no coplanar faces).
// - Rods (piston, connecting, valve, eccentric): round steel; links (beam link, Watt coupler, lever 2) and the walking beam:
//   slabs three.stack thick in their 2D tone (steel; the beam iron); pins and eyes: short cylinders; cylinders: lathes.
// - Steam (the mill's chuff) stays SVG (§1): backdrop.css shows .pl-steam over the GL twin.
// - entry.item.part: the placed P part (poses); entry.item.o: options it was made with (default cfg plant[kind]);
//   entry.base: the static stack's front (a unit's earlier items sit below its later ones; plant3d-vessels.js boiler).
// Corrections are logged in impl/D3-report.md (C6).
import { plant as P } from "./cfg.js";
import { millEngine, beam as beamPart } from "./plant.js";
import { stacker, group, place, mark, rect, disc, rivets, stroke, rod, link, shape, cyl, coverBolts, wheel, label, partOf, keep } from "./plant3d-kit.js";

const EYE = 3; // eye and pin thickness (px)

// ---- mill engine (plant.js millEngine; origin: the crank centre) ----
function mill(ctx, e) {
  const { THREE } = ctx, o = { ...P.mill, ...e.item?.o }, g = millEngine("gl", o).geo, part = partOf(e);
  const { r, L, u, bore, rod: rl, cyl: cl, wheel: wr, valve: { e: ex, Le, h: hv } } = o, ch = g.ch, ref = {};
  const root = new THREE.Group(), st = stacker(ctx, e.base ?? 0);
  st.stat(rect(ctx, root, [g.xMin, g.foot, g.xMax - g.xMin, 6, 1.5], "--iron"),
    rivets(ctx, root, [[g.xMin + 4, g.foot + 3], [g.xMax - 4, g.foot + 3]], 1.6),
    stroke(ctx, root, [[-12, g.foot], [0, 0], [12, g.foot]], 3),
    stroke(ctx, root, [[g.cx0 + 6, g.foot], [g.cx0 + 6, ch], [g.cx1 - 6, ch], [g.cx1 - 6, g.foot]], 3),
    rod(ctx, root, g.stack, [g.stack[0], hv - 5], 1, "--copper"),
    stroke(ctx, root, [[g.front, -7], [g.guideEnd, -7]], 2), stroke(ctx, root, [[g.front, 7], [g.guideEnd, 7]], 2));
  const [body, ...bands] = cyl(ctx, root, [g.cx0, -ch, cl, 2 * ch]);
  st.stat(keep(ref, "cyl", body), ...bands,
    rect(ctx, root, [g.cx0 - 2, -ch - 1, 4, 2 * ch + 2], ""), rect(ctx, root, [g.cx1 - 2, -ch - 1, 4, 2 * ch + 2], ""),
    rivets(ctx, root, [...coverBolts(g.cx0, -ch - 1, 2 * ch + 2), ...coverBolts(g.cx1, -ch - 1, 2 * ch + 2)], 1.1),
    rect(ctx, root, [g.cx0 + 4, hv - 5, cl - 8, 10, 1.5], "--iron"),
    rivets(ctx, root, [[g.cx0 + 8, -ch + 3], [g.cx1 - 8, -ch + 3], [g.cx0 + 8, ch - 3], [g.cx1 - 8, ch - 3]], 1.3));
  const G = Object.fromEntries(["valve", "xhead", "crank", "rod", "erod"].map(k => [k, group(THREE, root, 0, 0, k)]));
  const sx = ex * Math.cos(g.lead), sy = ex * Math.sin(g.lead);
  st.band()(rod(ctx, G.valve, [g.Vx0, hv], [g.chest, hv], 1.6), rect(ctx, G.valve, [g.chest - 5, hv - 3, 10, 6, 1], "--brass-lo"));
  st.band()(rod(ctx, G.xhead, [g.Cx0, 0], [g.Cx0 + u * rl, 0], 2.2),
    keep(ref, "piston", rect(ctx, G.xhead, [g.Cx0 + u * rl - 3, -bore / 2 + 1, 6, bore - 2], "--steel-lo")), rect(ctx, G.xhead, [g.Cx0 - 6, -5, 12, 10, 1.5], ""));
  st.band()(...wheel(ctx, G.crank, wr), disc(ctx, G.crank, [0, 0, r + 5], "--iron-lo", { thick: EYE }), disc(ctx, G.crank, [sx, sy, ex + 4], "--iron-lo", { thick: EYE }),
    disc(ctx, G.crank, [r, 0, 2.6], "--steel-lo", { thick: EYE }), disc(ctx, G.crank, [0, 0, 3], "--iron", { thick: EYE }));
  st.band()(rod(ctx, G.rod, [0, 0], [L, 0], 3), disc(ctx, G.rod, [0, 0, 3], "--iron-lo", { thick: EYE }), disc(ctx, G.rod, [L, 0, 3.5], "--iron-lo", { thick: EYE }));
  st.band()(rod(ctx, G.erod, [0, 0], [Le, 0], 1.6), disc(ctx, G.erod, [0, 0, 2], "--iron-lo", { thick: EYE }));
  const stat = st.done();
  const m = {
    pin: mark(THREE, G.crank, r, 0), sheave: mark(THREE, G.crank, sx, sy), xh: mark(THREE, G.xhead, g.Cx0, 0), rA: mark(THREE, G.rod, 0, 0), rB: mark(THREE, G.rod, L, 0),
    eA: mark(THREE, G.erod, 0, 0), eB: mark(THREE, G.erod, Le, 0), vE: mark(THREE, G.valve, g.Vx0, hv)
  };
  const joints = [[m.pin, m.rB, 0], [m.xh, m.rA, 0], [m.pin, m.xh, L], [m.sheave, m.eB, 0], [m.eA, m.vE, 0], [m.sheave, m.vE, Le]];
  const pose = s => {
    const q = part.poseOf(s);
    G.crank.rotation.z = -q.a; place(G.rod, q.Cx, 0, q.beta); G.xhead.position.x = q.Cx - g.Cx0;
    place(G.erod, q.Vx, hv, q.gam); G.valve.position.x = q.Vx - g.Vx0;
  };
  pose({ still: true, y: 0, run: 0 });
  return label(root, e, { groups: G, joints, bores: [{ piston: ref.piston, cyl: ref.cyl, axis: "x" }], stat }, { pose });
}

// ---- beam engine and rocker pump (plant.js beam; origin: the beam pivot O1) ----
function beamEngine(ctx, e) {
  const { THREE } = ctx, o = { ...(e.kind === "pump" ? P.pump : P.beam), ...e.item?.o }, g = beamPart("gl", o).geo, part = partOf(e);
  const { b, a, r, l, bore } = o, { watt, w, O2, wr, ref: R, tipY, half, cyl0, cyl1, base } = g, ref = {};
  const root = new THREE.Group(), st = stacker(ctx, e.base ?? 0);
  const [body, ...bands] = cyl(ctx, root, [a - half, cyl0, 2 * half, cyl1 - cyl0], true);
  st.stat(rect(ctx, root, [-b - wr - 4, base, b + wr + a + (watt ? o.a2 : 0) + 18, 6, 1.5], "--iron"),
    stroke(ctx, root, [[-14, base], [0, 0], [14, base]], 3), disc(ctx, root, [0, 0, 3.5], "--iron"),
    stroke(ctx, root, [[O2[0] - 9, base], O2, [O2[0] + 9, base]], 3),
    keep(ref, "cyl", body), ...bands, rect(ctx, root, [a - half - 1, cyl0 - 2, 2 * half + 2, 4], ""),
    stroke(ctx, root, [[a, cyl1], [a, base]], 3));
  if (watt) st.stat(stroke(ctx, root, [w.O3, [w.O3[0] + 8, base], [w.O3[0] - 8, base], w.O3], 3), disc(ctx, root, [...w.O3, 3], "--iron"));
  else st.stat(stroke(ctx, root, [[a - 7, 0], [a - 7, cyl0 - 3]], 2), stroke(ctx, root, [[a + 7, 0], [a + 7, cyl0 - 3]], 2));
  const G = { crank: group(THREE, group(THREE, root, ...O2), 0, 0, "crank"), coupler: group(THREE, root, 0, 0, "coupler"), beam: group(THREE, root, 0, 0, "beam") };
  st.band()(...wheel(ctx, G.crank, wr), disc(ctx, G.crank, [r, 0, 2.4], "--steel-lo", { thick: EYE }), disc(ctx, G.crank, [0, 0, 3], "--iron", { thick: EYE }));
  st.band()(rod(ctx, G.coupler, [0, 0], [l, 0], 3), disc(ctx, G.coupler, [l, 0, 2.5], "--iron-lo", { thick: EYE }));
  st.band()(shape(ctx, G.beam, `beam|${b}|${a}`, T => { // M(−b−3) −3 Q0 −9 (a+3) −3 V3 Q0 9 (−b−3) 3Z, y up
    const s = new T.Shape(); s.moveTo(-b - 3, 3); s.quadraticCurveTo(0, 9, a + 3, 3); s.lineTo(a + 3, -3); s.quadraticCurveTo(0, -9, -b - 3, -3); s.lineTo(-b - 3, 3);
    return s; }, "--iron", { thin: true }), disc(ctx, G.beam, [-b, 0, 3], "--iron-lo", { thick: EYE }), disc(ctx, G.beam, [a, 0, 3], "--iron-lo", { thick: EYE }));
  const m = { pin: mark(THREE, G.crank, r, 0), kA: mark(THREE, G.coupler, 0, 0), kB: mark(THREE, G.coupler, l, 0), bD: mark(THREE, G.beam, -b, 0), bE: mark(THREE, G.beam, a, 0) };
  const joints = [[m.pin, m.kA, 0], [m.kB, m.bD, 0], [m.pin, m.bD, l]];
  let end;
  if (watt) {
    G.lever2 = group(THREE, group(THREE, root, ...w.O3), 0, 0, "lever2"); G.plunger = group(THREE, root, 0, 0, "plunger"); G.wcoupler = group(THREE, root, 0, 0, "wcoupler");
    st.band()(link(ctx, G.lever2, [0, 0], [o.a2, 0], 3));
    st.band()(rod(ctx, G.plunger, R, [R[0], tipY], 2.2), keep(ref, "piston", rect(ctx, G.plunger, [R[0] - bore / 2 + 1, tipY - 14, bore - 2, 14], "--steel-lo")),
      disc(ctx, G.plunger, [...R, 2], "--steel-lo", { thick: EYE }));
    st.band()(link(ctx, G.wcoupler, [0, 0], [o.c, 0], 3), disc(ctx, G.wcoupler, [o.c, 0, 2.5], "--iron-lo", { thick: EYE }));
    const O3 = mark(THREE, root, ...w.O3), lB = mark(THREE, G.lever2, o.a2, 0), wA = mark(THREE, G.wcoupler, 0, 0), wB = mark(THREE, G.wcoupler, o.c, 0),
      wM = mark(THREE, G.wcoupler, o.c / 2, 0), pM = mark(THREE, G.plunger, ...R);
    joints.push([m.bE, wA, 0], [wB, lB, 0], [wM, pM, 0], [m.bE, wB, o.c], [O3, lB, o.a2]);
    end = q => {
      G.lever2.rotation.z = -Math.atan2(q.B2[1] - w.O3[1], q.B2[0] - w.O3[0]);
      place(G.plunger, q.M[0] - R[0], q.M[1] - R[1]); place(G.wcoupler, q.E[0], q.E[1], Math.atan2(q.B2[1] - q.E[1], q.B2[0] - q.E[0]));
    };
  } else {
    G.xhead = group(THREE, root, 0, 0, "xhead"); G.link = group(THREE, root, 0, 0, "link");
    st.band()(rod(ctx, G.xhead, R, [R[0], tipY], 2.2), keep(ref, "piston", rect(ctx, G.xhead, [R[0] - bore / 2 + 1, tipY - 3, bore - 2, 6], "--steel-lo")),
      rect(ctx, G.xhead, [R[0] - 6, R[1] - 4, 12, 8, 1.5], ""));
    st.band()(link(ctx, G.link, [0, 0], [o.m, 0], 2.2), disc(ctx, G.link, [o.m, 0, 2.5], "--iron-lo", { thick: EYE }));
    const nA = mark(THREE, G.link, 0, 0), nB = mark(THREE, G.link, o.m, 0), xK = mark(THREE, G.xhead, ...R);
    joints.push([m.bE, nA, 0], [nB, xK, 0], [m.bE, xK, o.m]);
    end = q => { place(G.link, q.E[0], q.E[1], Math.atan2(q.K[1] - q.E[1], q.K[0] - q.E[0])); place(G.xhead, 0, q.K[1] - R[1]); };
  }
  const stat = st.done();
  const pose = s => {
    const q = part.poseOf(s);
    G.crank.rotation.z = -q.al; place(G.coupler, q.A[0], q.A[1], Math.atan2(q.D[1] - q.A[1], q.D[0] - q.A[0])); G.beam.rotation.z = -q.psi;
    end(q);
  };
  pose({ still: true, y: 0, run: 0 });
  return label(root, e, { groups: G, joints, bores: [{ piston: ref.piston, cyl: ref.cyl, axis: "y" }], stat }, { pose });
}

// The table entries (works3d.js registers them at load: its C6 hook).
export const BUILDERS = { mill: { build: mill }, beam: { build: beamEngine }, pump: { build: beamEngine } };
