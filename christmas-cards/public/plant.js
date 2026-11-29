// Plant (component P, design/P.md r1.1): steampunk machinery parts for G4 to place in the backdrop. Pure kinematics,
// small frame-rate-independent state helpers and part factories. A part is G's part shape
// {svg, box, writers, step?, reset?, label}: svg in local px, box [x0, y0, x1, y1] covering every pose, writers
// [data-wk key, attribute, s => string] run by G's dirty-checked loop, step(s) once per frame before the writers.
// Inputs come only from G's state s = {y, run, vs, acc, t, dt, still, job, sleeve}: no scroll, DOM, layout or clock
// reads here. Every linkage closes exactly (checks/plant.check.mjs). Numbers live in cfg.js (plant).
// Corrections (2026-11-26):
//   instead of clockwork clocks (wall clock, escapement) -> pistons on crank and con-rod, slide and safety valves with
//   steam puffs, pressure vessels, pipes, four-bar and Watt's straight-line linkages ("clockwork" was an analogy);
//   instead of the engines on ys (θ = k·y) -> on the flywheel shaft (run), so they read the smoothed velocity;
//   instead of restarting a puff keyframe with a layout read -> a class swap between two identical keyframes;
//   (S, design/S.md) instead of idle on the absolute clock (idle · s.t) -> an accumulated, dt-clamped idle phase that eases in
//   and resets on Motion off; instead of "no idle motion at all" -> idled parts tick over at rest; instead of flat iron
//   cylinders and vessels -> shaded (finishDefs gradients, static); instead of the tilted deck as a general style -> exactly
//   one two-plane gear set (crownDrive) and one tilted machine (deckEngine).
// Corrections (2026-11-26, D3 C2, design/D3.md §6.1): instead of writers computing their numbers inline -> each part's
//   poseOf(s) gives the plain numbers its writers draw (angles, x, lifts, levels...), and the writers read it, so a 3D view
//   reads the same numbers (P1 checks the strings are unchanged); instead of Motion off snapping parts to rest -> halt()
//   zeroes a part's speeds only (idle rate, slosh velocity), so G can freeze the drawn pose and ease in from it.
// D3 C6/C7 hooks (additive): each factory's result carries geo, the numbers its drawing is made of, so plant3d-*.js builds
//   the same shapes without repeating the layout.
import { plant as P, works as W, core, gear as A } from "./cfg.js";
import { fx, deg, TAU, RAD, mod, clamp01, rivets, wheelSVG, gearSVG, pressureDial, polar, meshPhase, gearGeom, finishGear, turnedGrad } from "./svg.js";

// ---- drives ----
// θ (rad) of a part's input shaft. ys: k rad/px of eased Frame.y; fly: k × the flywheel's unwrapped angle run;
// job: k × s.job[drive.job]. st (optional): the part's idle state; its accumulated phase st.ph is added, so a part G4
// idles keeps ticking over while the page is still (it advances nothing on the page). Still: fly and job sit at ph0 and
// the idle phase is 0, so Motion off is one deterministic pose.
// Correction (2026-11-26, adherence r1 row 22): instead of nothing turning on time alone -> an optional idle per part;
// the owner asked (11-25) for some machinery to keep moving "like clockwork" without advancing the page.
export function shaft(d, s, st = null) {
  const base = d.ph0 * RAD, ph = s.still ? 0 : st?.ph ?? 0;
  if (d.src === "ys") return base + d.k * s.y + ph;
  if (d.src !== "fly" && d.src !== "job") throw new Error(`plant: unknown drive "${d.src}"`);
  if (s.still) return base;
  return base + d.k * (d.src === "fly" ? s.run : s.job?.[d.job] ?? 0) + ph;
}
// Idle tick-over (S.md §5): the rate eases in from 0 over ≈ 3·idleTau and the phase accumulates frame steps clamped to
// core.dtMax, so a hidden tab or Motion back on never leaps. Still (Motion off) resets it; the Motion switch alone decides.
// Correction (2026-11-26, G4-S r3): instead of s.calm (the device's reduced motion) holding the rate at 0 -> no calm input.
export const idleState = () => ({ ph: 0, w: 0 });
export function idleStep(st, rate, s) {
  if (s.still) { st.ph = 0; st.w = 0; return st; }
  const dt = Math.min(Math.max(0, s.dt || 0), core.dtMax);
  st.w = lag(st.w, rate, dt, P.idleTau, P.snap.w);
  st.ph += st.w * dt;
  return st;
}

// ---- kinematics (exact) ----
// Slider-crank: crank radius r at the origin, rod L, crank angle a, stroke line y = h, slider on side u (±1).
export const sliderX = (r, L, a, u = 1, h = 0) => r * Math.cos(a) + u * Math.sqrt(L * L - (r * Math.sin(a) - h) ** 2);

// Circle–circle intersection; side ±1 picks the branch (left of P→Q for −1 in y-down screen terms). null if apart.
export function circles(Pt, rp, Q, rq, side) {
  const dx = Q[0] - Pt[0], dy = Q[1] - Pt[1], d = Math.hypot(dx, dy), m = (rp * rp - rq * rq + d * d) / (2 * d), h2 = rp * rp - m * m;
  if (!(d > 0) || h2 < -1e-9) return null;
  const h = Math.sqrt(Math.max(0, h2)), ux = dx / d, uy = dy / d;
  return [Pt[0] + m * ux - side * h * uy, Pt[1] + m * uy + side * h * ux];
}

// Crank-rocker under a walking beam: beam pivot O1 at the origin, crank centre O2 = (−b, l), crank r, rod l, beam crank
// arm b. Returns the pin A, the beam's crank end D and the beam angle psi (D = −b·(cos psi, sin psi)).
export function crankRocker({ b, l, r, side }, a) {
  const A = [-b + r * Math.cos(a), l + r * Math.sin(a)], D = circles(A, l, [0, 0], b, side);
  return { A, D, psi: Math.atan2(-D[1], -D[0]) };
}

// Watt's straight-line linkage: lever 1 ends at E, lever 2 (a2) pivots at O3, coupler c; M is the coupler's midpoint.
export function wattLink(E, { c, a2, O3 }) {
  const B2 = circles(E, c, O3, a2, 1);
  return { B2, M: [(E[0] + B2[0]) / 2, (E[1] + B2[1]) / 2] };
}

// Throttle: the sleeve pin rises h at a1 from the bell crank's pivot (pin in slot: χ = atan2(h, a1), the crank turns
// −χ); arm 2 (a2, square, pointing down) ends at R; rod lr to the butterfly lever (bl) on the spindle V; sigma = lever angle.
export function bellCrank(h, { a1, a2, lr, bl, V }) {
  const chi = Math.atan2(h, a1), R = [a2 * Math.sin(chi), a2 * Math.cos(chi)], S = circles(R, lr, V, bl, -1);
  return { chi, R, S, sigma: Math.atan2(S[1] - V[1], S[0] - V[0]) };
}

// ---- state helpers ----
// First-order lag, exact exponential (n steps of dt ≡ one step of n·dt); lands exactly on target within snap.
export const lag = (x, target, dt, tau, snap) => {
  const y = target + (x - target) * Math.exp(-dt / tau);
  return Math.abs(target - y) < snap ? target : y;
};

// Sight-glass slosh: φ'' = −ω²φ − 2ζωφ' − ω²(k/1000)·acc (φ in deg), semi-implicit Euler in substeps ≤ 1/240 s,
// clamped to ±max; snaps to rest once |acc| < snap.acc and the water is nearly still.
// Correction (2026-11-26): instead of snapping on acc === 0 (P.md §5.2) -> |acc| < snap.acc: G4's acc is an exponential
// smoother that only tends to 0, so an exact-zero test would never let the glass rest. Mutates st = {phi, v}.
export function slosh(st, acc, dt, { w, zeta, k, max }, snap = P.snap) {
  const n = Math.ceil(dt * 240), h = n ? dt / n : 0, quiet = Math.abs(acc) < snap.acc, drive = quiet ? 0 : w * w * k / 1000 * acc;
  for (let i = 0; i < n; i++) {
    st.v += h * (-w * w * st.phi - 2 * zeta * w * st.v - drive);
    st.phi += h * st.v;
    if (Math.abs(st.phi) > max) { st.phi = Math.sign(st.phi) * max; st.v = 0; }
  }
  const { ang, vel } = snap;
  if (quiet && Math.abs(st.phi) < ang && Math.abs(st.v) < vel) st.phi = st.v = 0;
  return st;
}

// Exhaust chuff at each dead centre (θ crossing a multiple of π) while the crank turns faster than w rad/s, at most
// every gap s. Mutates st = {k, th, t, last, n}; returns true when it fires.
export const chuffState = () => ({ k: NaN, th: 0, t: 0, last: -Infinity, n: 0 });
export function chuffGate(st, th, t, { gap, w }) {
  const k = Math.floor(th / Math.PI), dt = t - st.t, fire = Number.isFinite(st.k) && k !== st.k && dt > 0 &&
    Math.abs(th - st.th) / dt > w && t - st.last >= gap;
  if (fire) { st.n++; st.last = t; }
  Object.assign(st, { k, th, t });
  return fire;
}

// Dead-weight safety valve: lift hv (px) follows the pressure share P above `set`; a puff on the rising edge from
// exactly 0, not within cooldown. Mutates st = {hv, last, n}; returns true when it puffs.
export const liftState = () => ({ hv: 0, last: -Infinity, n: 0 });
export function lift(st, Pr, dt, t, { set, lift: max, tau, cooldown }) {
  const was = st.hv;
  st.hv = lag(st.hv, clamp01((Pr - set) / (1 - set)) * max, dt, tau, .01);
  const fire = was === 0 && st.hv > 0 && t - st.last >= cooldown;
  if (fire) { st.n++; st.last = t; }
  return fire;
}

// Puff class: switching between two identical keyframes restarts the animation without a layout read.
export const puffClass = (base, n) => n === 0 ? base : `${base} puff-${n % 2 ? "a" : "b"}`;

// ---- markup helpers ----
const wk = (id, key) => `data-wk="${id}.${key}"`;
const line = (cls, pts) => `<path class="${cls}" d="M${pts.map(([x, y]) => `${fx(x)} ${fx(y)}`).join("L")}"/>`;
const rect = (cls, x, y, w, h, rx = 0) => `<rect class="${cls}" x="${fx(x)}" y="${fx(y)}" width="${fx(w)}" height="${fx(h)}"${rx ? ` rx="${fx(rx)}"` : ""}/>`;
const circ = (cls, x, y, r) => `<circle class="${cls}" cx="${fx(x)}" cy="${fx(y)}" r="${fx(r)}"/>`;
// A shaded cylinder (S.md §2.5): the bore's gradient comes from plant.css (.pl-cyl horizontal, .pl-cyl.v vertical), with two
// brass lagging bands when it is at least 40 px long. Static: painted once.
function shadedCyl(x, y, w, h, vert = false) {
  const len = vert ? h : w, bands = len >= 40 ? [.33, .66].map(f => vert ? rect("pl-band", x, y + f * h - 2, w, 4) : rect("pl-band", x + f * w - 2, y, 4, h)).join("") : "";
  return rect(vert ? "pl-cyl v" : "pl-cyl", x, y, w, h, 2) + bands;
}
// Three bolts down a cover at x when it is at least 20 px tall.
const coverBolts = (x, y, h) => h >= 20 ? rivets([.2, .5, .8].map(f => [x, y + f * h]), 1.1) : "";
const puffSVG = (id, key, x, y, short) => `<g class="pl-steam${short ? " short" : ""}" ${wk(id, key)} transform="translate(${fx(x)} ${fx(y)})">` +
  `<circle r="4"/><circle r="5"/><circle r="3.5"/></g>`;
const at = (x, y, inner) => `<g transform="translate(${fx(x)} ${fx(y)})">${inner}</g>`;
const tr = (x, y) => `translate(${fx(x)} ${fx(y)})`;
// Box of points plus padding.
const boxOf = (pts, pad = 0) => pts.reduce((b, [x, y]) => [Math.min(b[0], x - pad), Math.min(b[1], y - pad), Math.max(b[2], x + pad), Math.max(b[3], y + pad)],
                                           [Infinity, Infinity, -Infinity, -Infinity]);
const union = (...bs) => bs.reduce((a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]);
const samples = (n = 72) => Array.from({ length: n }, (_, i) => TAU * i / n);
// One pose per distinct input: keyed on the value the pose depends on (an angle or a lift), not on the identity of s,
// so a caller that reuses one s object and mutates it still gets fresh poses.
// Correction (2026-11-26, impl review r1): instead of caching on s === last s -> on the input value.
const memo = f => { let k = NaN, v; return x => Object.is(x, k) ? v : (k = x, v = f(x)); };

// ---- factories ----

// Horizontal mill engine (origin: crank centre). Cylinder on side u, piston rod through a gland to a crosshead in
// guides, rod to a crank disc on the flywheel shaft; an eccentric (lead λ) works the slide valve on the line y = valve.h.
export function millEngine(id, o = P.mill) {
  const { r, L, u, bore, rod, cyl, wheel, valve: vg } = o, { e, Le, h: hv } = vg, lead = vg.lead * RAD;
  const pose = a => {
    const Cx = sliderX(r, L, a, u), ph = a + lead, Vx = sliderX(e, Le, ph, u, hv);
    return { a, Cx, beta: Math.atan2(r * Math.sin(a), r * Math.cos(a) - Cx), ph, Vx,
             gam: Math.atan2(e * Math.sin(ph) - hv, e * Math.cos(ph) - Vx) };
  };
  const p0 = pose(0), Cx0 = p0.Cx, Vx0 = p0.Vx, ch = bore / 2 + 2;
  // Cylinder centred on the piston's stroke (piston = crosshead + u·rod); its front cover clears the crosshead (cfg check 15).
  const cMid = u * (L + rod), cx0 = cMid - cyl / 2, cx1 = cMid + cyl / 2, front = u < 0 ? cx1 : cx0;
  const guideEnd = u * (L - r - 8), chest = cMid, vRod = Vx0 - chest;                  // the spool sits mid-chest at rest
  const xMin = Math.min(cx0, -wheel) - 4, xMax = Math.max(cx1, wheel) + 4, foot = wheel + 2, stack = [cMid - u * cyl / 4, hv - 9];
  const stat = rect("pl-plate", xMin, foot, xMax - xMin, 6, 1.5) + rivets([[xMin + 4, foot + 3], [xMax - 4, foot + 3]], 1.6) +
    line("pl-stand", [[-12, foot], [0, 0], [12, foot]]) +
    line("pl-stand", [[cx0 + 6, foot], [cx0 + 6, ch], [cx1 - 6, ch], [cx1 - 6, foot]]) +
    line("pl-pipe", [stack, [stack[0], hv - 5]]) +
    line("pl-guide", [[front, -7], [guideEnd, -7]]) + line("pl-guide", [[front, 7], [guideEnd, 7]]) +
    shadedCyl(cx0, -ch, cyl, 2 * ch) + rect("pl-cover", cx0 - 2, -ch - 1, 4, 2 * ch + 2) + rect("pl-cover", cx1 - 2, -ch - 1, 4, 2 * ch + 2) +
    coverBolts(cx0, -ch - 1, 2 * ch + 2) + coverBolts(cx1, -ch - 1, 2 * ch + 2) +
    rect("pl-chest", cx0 + 4, hv - 5, cyl - 8, 10, 1.5) +
    rivets([[cx0 + 8, -ch + 3], [cx1 - 8, -ch + 3], [cx0 + 8, ch - 3], [cx1 - 8, ch - 3]], 1.3);
  const crank = `<g ${wk(id, "crank")}>${wheelSVG(wheel, "fe")}${circ("pl-disc", 0, 0, r + 5)}` +
    circ("pl-sheave", e * Math.cos(lead), e * Math.sin(lead), e + 4) + circ("pl-pin", r, 0, 2.6) + circ("hub", 0, 0, 3) + `</g>`;
  const xhead = `<g ${wk(id, "xhead")}>${line("pl-rod", [[Cx0, 0], [Cx0 + u * rod, 0]])}` +
    rect("pl-piston", Cx0 + u * rod - 3, -bore / 2 + 1, 6, bore - 2) + rect("pl-xhead", Cx0 - 6, -5, 12, 10, 1.5) + `</g>`;
  const rodG = `<g ${wk(id, "rod")} transform="${tr(Cx0, 0)} rotate(${deg(p0.beta)})">${line("pl-conrod", [[0, 0], [L, 0]])}` +
    `${circ("pl-eye", 0, 0, 3)}${circ("pl-eye", L, 0, 3.5)}</g>`;
  const erod = `<g ${wk(id, "erod")} transform="${tr(Vx0, hv)} rotate(${deg(p0.gam)})">${line("pl-rod thin", [[0, 0], [Le, 0]])}${circ("pl-eye", 0, 0, 2)}</g>`;
  const valveG = `<g ${wk(id, "valve")}>${line("pl-rod thin", [[Vx0, hv], [chest, hv]])}${rect("pl-spool", chest - 5, hv - 3, 10, 6, 1)}</g>`;
  const svg = stat + valveG + xhead + crank + rodG + erod + puffSVG(id, "chuff", stack[0], stack[1], true);
  const sweep = samples().flatMap(a => { const q = pose(a);
    return [[q.Cx + u * rod - 3, -bore / 2], [q.Cx + u * rod + 3, bore / 2], [q.Cx - 6, -5], [q.Cx + 6, 5], [q.Vx, hv], [q.Vx - vRod - 5, hv - 3], [q.Vx - vRod + 5, hv + 3]]; });
  const box = union(boxOf(sweep, 4), [xMin, stack[1] - 6, xMax, foot + 6], [-wheel - 2, -wheel - 2, wheel + 2, wheel + 2]);
  const idl = o.idle ? idleState() : null, poseAt = memo(pose), at_ = s => poseAt(shaft(o.drive, s, idl)), ch_ = chuffState();
  const reset = () => { Object.assign(ch_, chuffState()); if (idl) Object.assign(idl, idleState()); };
  const poseOf = s => ({ ...at_(s), chuffs: ch_.n }); // a, Cx, beta, ph, Vx, gam; chuffs: puffs so far
  return {
    svg, box, label: `works · ${o.name ?? "mill engine"}`,
    pose, poseOf, geo: { Cx0, Vx0, ch, cMid, cx0, cx1, front, guideEnd, chest, xMin, xMax, foot, stack, lead }, // D3 C6 hook: the drawing's numbers
    step(s) { if (s.still) return reset(); if (idl) idleStep(idl, o.idle, s); chuffGate(ch_, shaft(o.drive, s, idl), s.t, o.chuff); },
    reset, halt() { if (idl) idl.w = 0; },
    writers: [
      [`${id}.crank`, "transform", s => `rotate(${deg(mod(poseOf(s).a, TAU))})`],
      [`${id}.rod`, "transform", s => { const q = poseOf(s); return `${tr(q.Cx, 0)} rotate(${deg(q.beta)})`; }],
      [`${id}.xhead`, "transform", s => tr(poseOf(s).Cx - Cx0, 0)],
      [`${id}.erod`, "transform", s => { const q = poseOf(s); return `${tr(q.Vx, hv)} rotate(${deg(q.gam)})`; }],
      [`${id}.valve`, "transform", s => tr(poseOf(s).Vx - Vx0, 0)],
      [`${id}.chuff`, "class", s => puffClass("pl-steam short", poseOf(s).chuffs)]
    ]
  };
}

// Walking beam (origin: beam pivot O1) on a crank-rocker. end "slide": a link m to a crosshead in vertical guides and a
// steam cylinder below (beam engine); end "watt": Watt's straight-line linkage, the plunger hanging from the coupler's
// midpoint into a pump barrel (rocker pump).
export function beam(id, o = P.beam) {
  const { b, a, r, l, side, end, rod, bore } = o, watt = end === "watt", w = { c: o.c, a2: o.a2, O3: [a + o.a2, o.c] };
  const pose = al => {
    const q = crankRocker(o, al), E = [a * Math.cos(q.psi), a * Math.sin(q.psi)];
    if (watt) return { ...q, E, ...wattLink(E, w) };
    return { ...q, E, K: [a, E[1] + Math.sqrt(o.m ** 2 - (a - E[0]) ** 2)] };
  };
  const sw = samples().map(pose), O2 = [-b, l];
  // Cylinder or barrel under the hanging end, placed clear of everything that swings above it (cfg check 15):
  // slide: the crosshead (K ± 4); watt: lever 2, the coupler's eye at B2 and the plunger pin M. Its top cover is 2 px
  // below the lowest of them; the piston or plunger head must still sit inside it at the top of its stroke.
  // Correction (2026-11-26, impl review r1): instead of placing the cylinder from the piston's stroke alone -> from these
  // clearances (the crosshead hit the cover; lever 2 and M ran inside the barrel).
  const ref = watt ? [a, o.c / 2] : [a, o.m], ys = sw.map(q => watt ? q.M[1] : q.K[1]), lo = Math.min(...ys) - ref[1], hi = Math.max(...ys) - ref[1];
  const half = bore / 2 + 2, wr = r + 8, tipY = ref[1] + rod, inSpan = ([x]) => x >= a - half - 1 && x <= a + half + 1;
  const along = (P0, P1) => Array.from({ length: 21 }, (_, i) => [P0[0] + (P1[0] - P0[0]) * i / 20, P0[1] + (P1[1] - P0[1]) * i / 20]);
  const reach = watt ? Math.max(...sw.flatMap(q => [q.B2[1] + 2.5, q.M[1] + 2, ...[...along(q.B2, w.O3), ...along(q.E, q.B2)].filter(inSpan).map(p => p[1] + 2)]))
                     : Math.max(...sw.map(q => q.K[1] + 4));
  const cyl0 = reach + 4, cyl1 = tipY + hi + 4;
  const base = Math.max(o.pivotH, l + wr + 2, cyl1 + 2);
  let stat = rect("pl-plate", -b - wr - 4, base, b + wr + a + (watt ? o.a2 : 0) + 18, 6, 1.5) +
    line("pl-stand", [[-14, base], [0, 0], [14, base]]) + circ("hub", 0, 0, 3.5) +
    line("pl-stand", [[O2[0] - 9, base], [O2[0], O2[1]], [O2[0] + 9, base]]) +
    shadedCyl(a - half, cyl0, 2 * half, cyl1 - cyl0, true) + rect("pl-cover", a - half - 1, cyl0 - 2, 2 * half + 2, 4) +
    line("pl-stand", [[a, cyl1], [a, base]]);
  if (watt) stat += line("pl-stand", [[w.O3[0], w.O3[1]], [w.O3[0] + 8, base], [w.O3[0] - 8, base], [w.O3[0], w.O3[1]]]) + circ("hub", w.O3[0], w.O3[1], 3);
  else stat += line("pl-guide", [[a - 7, 0], [a - 7, cyl0 - 3]]) + line("pl-guide", [[a + 7, 0], [a + 7, cyl0 - 3]]);
  const beamBar = `<path class="pl-beam" d="M${fx(-b - 3)} -3Q0 -9 ${fx(a + 3)} -3V3Q0 9 ${fx(-b - 3)} 3Z"/>` + circ("pl-eye", -b, 0, 3) + circ("pl-eye", a, 0, 3);
  const crank = at(O2[0], O2[1], `<g ${wk(id, "crank")}>${wheelSVG(wr, "fe")}${circ("pl-pin", r, 0, 2.4)}${circ("hub", 0, 0, 3)}</g>`);
  const q0 = pose(0), bar = (key, len, x, y, ang, cls = "pl-conrod") =>
    `<g ${wk(id, key)} transform="${tr(x, y)} rotate(${deg(ang)})">${line(cls, [[0, 0], [len, 0]])}${circ("pl-eye", len, 0, 2.5)}</g>`;
  let svg = stat + crank + bar("coupler", l, q0.A[0], q0.A[1], Math.atan2(q0.D[1] - q0.A[1], q0.D[0] - q0.A[0])) +
    `<g ${wk(id, "beam")} transform="rotate(${deg(q0.psi)})">${beamBar}</g>`;
  let writers = [
    [`${id}.crank`, "transform", s => `rotate(${deg(mod(poseOf(s).al, TAU))})`],
    [`${id}.coupler`, "transform", s => { const q = poseOf(s); return `${tr(q.A[0], q.A[1])} rotate(${deg(Math.atan2(q.D[1] - q.A[1], q.D[0] - q.A[0]))})`; }],
    [`${id}.beam`, "transform", s => `rotate(${deg(poseOf(s).psi)})`]
  ];
  if (watt) {
    svg += at(w.O3[0], w.O3[1], `<g ${wk(id, "lever2")} transform="rotate(${deg(Math.atan2(q0.B2[1] - w.O3[1], q0.B2[0] - w.O3[0]))})">` +
             `${line("pl-conrod", [[0, 0], [o.a2, 0]])}</g>`) +
      `<g ${wk(id, "plunger")} transform="${tr(q0.M[0] - ref[0], q0.M[1] - ref[1])}">${line("pl-rod", [ref, [ref[0], tipY]])}` +
      `${rect("pl-piston", ref[0] - bore / 2 + 1, tipY - 14, bore - 2, 14)}${circ("pl-pin", ref[0], ref[1], 2)}</g>` +
      bar("wcoupler", o.c, q0.E[0], q0.E[1], Math.atan2(q0.B2[1] - q0.E[1], q0.B2[0] - q0.E[0]));
    writers.push(
      [`${id}.wcoupler`, "transform", s => { const q = poseOf(s); return `${tr(q.E[0], q.E[1])} rotate(${deg(Math.atan2(q.B2[1] - q.E[1], q.B2[0] - q.E[0]))})`; }],
      [`${id}.lever2`, "transform", s => { const q = poseOf(s); return `rotate(${deg(Math.atan2(q.B2[1] - w.O3[1], q.B2[0] - w.O3[0]))})`; }],
      [`${id}.plunger`, "transform", s => { const q = poseOf(s); return tr(q.M[0] - ref[0], q.M[1] - ref[1]); }]);
  } else {
    svg += `<g ${wk(id, "xhead")} transform="${tr(0, q0.K[1] - ref[1])}">${line("pl-rod", [ref, [ref[0], tipY]])}` +
      `${rect("pl-piston", ref[0] - bore / 2 + 1, tipY - 3, bore - 2, 6)}${rect("pl-xhead", ref[0] - 6, ref[1] - 4, 12, 8, 1.5)}</g>` +
      bar("link", o.m, q0.E[0], q0.E[1], Math.atan2(q0.K[1] - q0.E[1], q0.K[0] - q0.E[0]), "pl-rod");
    writers.push(
      [`${id}.link`, "transform", s => { const q = poseOf(s); return `${tr(q.E[0], q.E[1])} rotate(${deg(Math.atan2(q.K[1] - q.E[1], q.K[0] - q.E[0]))})`; }],
      [`${id}.xhead`, "transform", s => tr(0, poseOf(s).K[1] - ref[1])]);
  }
  const idl = o.idle ? idleState() : null, poseAt = memo(al => ({ al, ...pose(al) })), poseOf = s => poseAt(shaft(o.drive, s, idl));
  const pts = sw.flatMap(q => [q.A, q.D, q.E, ...(watt ? [q.B2, q.M] : [q.K])]);
  const box = union(boxOf(pts, 6), [-b - wr - 4, -wr - 6, a + half + (watt ? o.a2 + 4 : 4), base + 6], [O2[0] - wr - 2, O2[1] - wr - 2, O2[0] + wr + 2, O2[1] + wr + 2]);
  const reset = () => { if (idl) Object.assign(idl, idleState()); };
  return { svg, box, writers, label: `works · ${o.name ?? (watt ? "rocker pump" : "beam engine")}`, poseOf, // al, A, D, psi, E, K | B2, M
           geo: { watt, w, O2, wr, ref, tipY, half, cyl0, cyl1, base }, // D3 C6 hook: the drawing's numbers
           step(s) { if (s.still) return reset(); if (idl) idleStep(idl, o.idle, s); }, reset, halt() { if (idl) idl.w = 0; } };
}

// Upright riveted receiver (origin: the tank's top-left; domes inside the box). Gauge, sight glass whose water tilts on
// smoothed acceleration, dead-weight safety valve on the dome that lifts and blows at overspeed.
export function vessel(id, o = P.vessel) {
  const { w, h, gauge: gr, glass: g, valve: v } = o, d = 10, gx = g.x + g.w / 2, yw = g.y0 + g.level * (g.y1 - g.y0);
  const Q = [w / 2 - v.arm, -6], tank = `M0 ${d}A${fx(w / 2)} ${d} 0 0 1 ${fx(w)} ${d}V${fx(h - d)}A${fx(w / 2)} ${d} 0 0 1 0 ${fx(h - d)}Z`;
  // Shaded (S.md §2.5): rivet rows foreshortened round the shell, a seam arc under each, a centred dome glint (symmetric,
  // so a mirrored clone keeps it), a contact shadow; the shell's sheen is the vesG gradient (plant.css, mirror-aware).
  const rows = y => Array.from({ length: 9 }, (_, k) => { const t = (-75 + 18.75 * k) * RAD;
    return `<ellipse class="rivet" cx="${fx(w / 2 + (w / 2 - 1) * Math.sin(t))}" cy="${fx(y + 2 * Math.cos(t))}" rx="${fx(1.1 * Math.cos(t) + .2)}" ry="1.1"/>`; }).join("") +
    `<path class="pl-seam" d="M0 ${fx(y + 2.5)}A${fx(w / 2)} 2.5 0 0 0 ${fx(w)} ${fx(y + 2.5)}"/>`;
  const svg = `<ellipse cx="${fx(w / 2)}" cy="${fx(h + 4)}" rx="${fx(w * .8)}" ry="4" fill="url(#wk-soft)"/>` +
    rect("pl-plate", -2, h - 2, w + 4, 6, 1.5) + `<path class="pl-tank" d="${tank}"/>` + rows(d + 4) + rows(h - d - 4) +
    `<ellipse class="pl-glint" cx="${fx(w / 2)}" cy="${fx(d * .45)}" rx="${fx(w * .3)}" ry="2.6" fill="url(#wk-spec)"/>` +
    circ("pl-flange", 12, h - 26, 6) + rect("pl-cover", w / 2 - 3, -6, 6, 7) +
    at(12, 30, `${pressureDial(gr, W.gauge, v.set)}<g ${wk(id, "needle")}><path class="pl-needle" d="M0 2V${fx(-gr * .78)}"/></g>${circ("hub", 0, 0, 1.4)}`) +
    `<clipPath id="${id}-glass">${rect("", g.x, g.y0, g.w, g.y1 - g.y0)}</clipPath>` +
    `<g clip-path="url(#${id}-glass)">${rect("pl-glassbg", g.x, g.y0, g.w, g.y1 - g.y0)}` +
    `<g ${wk(id, "water")} transform="${tr(gx, yw)}">${rect("pl-water", -12, 0, 24, g.y1 - g.y0)}</g></g>` +
    rect("pl-glass", g.x, g.y0, g.w, g.y1 - g.y0, 1) + rect("pl-sheen", g.x, g.y0, g.w, g.y1 - g.y0) +
    at(Q[0], Q[1], `<g ${wk(id, "lever")}>${line("pl-lever", [[-2, 0], [v.weight, 0]])}${circ("pl-weight", v.weight, 3, 3)}` +
       `${rect("pl-cover", v.arm - 2, -2, 4, 3)}${circ("hub", 0, 0, 1.6)}</g>`) +
    puffSVG(id, "steam", w / 2 + 3, -10);
  const box = [-3, Q[1] - v.weight * Math.sin(Math.asin(Math.min(1, v.lift / v.arm))) - 4, Math.max(w + 3, Q[0] + v.weight + 4), h + 5];
  let Pr = 0;
  const sl = { phi: 0, v: 0 }, lv = liftState(), reset = () => { Pr = 0; sl.phi = sl.v = 0; Object.assign(lv, liftState()); };
  const poseOf = () => ({ P: Pr, level: yw, phi: sl.phi, hv: lv.hv, puffs: lv.n });
  return {
    svg, box, label: `works · ${o.name ?? "receiver"}`, geo: { d, gx, yw, Q }, // D3 C7 hook: the drawing's numbers
    get state() { return { P: Pr, phi: sl.phi, hv: lv.hv, n: lv.n }; },
    step(s) {
      if (s.still) return reset();
      Pr = lag(Pr, clamp01(Math.abs(s.vs) / o.pressure.max), s.dt, o.pressure.tau, P.snap.p);
      slosh(sl, s.acc, s.dt, o.slosh);
      lift(lv, Pr, s.dt, s.t, v);
    },
    reset, halt() { sl.v = 0; },
    poseOf, // P: pressure share (needle), level: the water line (local y), phi: slosh (deg), hv: valve lift (px), puffs
    writers: [
      [`${id}.needle`, "transform", s => `rotate(${fx(-135 + 270 * poseOf(s).P)})`],
      [`${id}.water`, "transform", s => { const q = poseOf(s); return `${tr(gx, q.level)} rotate(${fx(q.phi)})`; }],
      [`${id}.lever`, "transform", s => `rotate(${deg(-Math.asin(poseOf(s).hv / v.arm))})`],
      [`${id}.steam`, "class", s => puffClass("pl-steam", poseOf(s).puffs)]
    ]
  };
}

// A copper pipe along pts (local px) with rounded elbows, flanges mid-run, and a glass section on the longest run in
// which steam pulses travel o.glass.k px per rad of the flywheel's turning (∫|Δrun|, so they never run backwards).
export function pipeRun(id, pts, o = P.pipe) {
  const { w, bend, flange, glass: g } = o;
  let d = `M${fx(pts[0][0])} ${fx(pts[0][1])}`;
  for (let i = 1; i < pts.length; i++) {
    const [x, y] = pts[i];
    if (i === pts.length - 1) { d += `L${fx(x)} ${fx(y)}`; break; }
    const [px, py] = pts[i - 1], [nx, ny] = pts[i + 1], l1 = Math.hypot(x - px, y - py), l2 = Math.hypot(nx - x, ny - y);
    const c = Math.min(bend, l1 / 2, l2 / 2), a = [x - (x - px) / l1 * c, y - (y - py) / l1 * c], b = [x + (nx - x) / l2 * c, y + (ny - y) / l2 * c];
    d += `L${fx(a[0])} ${fx(a[1])}Q${fx(x)} ${fx(y)} ${fx(b[0])} ${fx(b[1])}`;
  }
  const segs = pts.slice(1).map((p, i) => ({ a: pts[i], b: p, len: Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]) }));
  const L = segs.reduce((m, s) => s.len > m.len ? s : m), u = [(L.b[0] - L.a[0]) / L.len, (L.b[1] - L.a[1]) / L.len];
  const mid = [(L.a[0] + L.b[0]) / 2, (L.a[1] + L.b[1]) / 2], ang = deg(Math.atan2(u[1], u[0])), per = g.dash + g.gap, gl = Math.min(g.len, L.len - 2 * flange - 8);
  const fl = segs.map(s => { const m = [(s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2], at2 = s === L ? -gl / 2 - flange : 0,
    a2 = deg(Math.atan2(s.b[1] - s.a[1], s.b[0] - s.a[0])); return s.len < 4 * flange ? "" :
    `<g transform="${tr(m[0], m[1])} rotate(${a2})">${rect("pl-flange", at2 - flange / 2, -w / 2 - 2, flange, w + 4)}</g>`; }).join("");
  const svg = `<path class="pl-pipe" stroke-width="${fx(w)}" d="${d}"/><path class="pl-pipe-hi" stroke-width="${fx(w * .25)}" d="${d}"/>` + fl +
    `<g transform="${tr(mid[0], mid[1])} rotate(${ang})"><clipPath id="${id}-flow">${rect("", -gl / 2, -w / 2, gl, w)}</clipPath>` +
    rect("pl-glassbg", -gl / 2, -w / 2, gl, w) +
    `<g clip-path="url(#${id}-flow)"><g ${wk(id, "flow")}><path class="pl-steamline" stroke-dasharray="${fx(g.dash)} ${fx(g.gap)}" ` +
    `d="M${fx(-gl / 2 - per)} 0H${fx(gl / 2)}"/></g></g>${rect("pl-glass", -gl / 2, -w / 2, gl, w, 1)}` +
    rect("pl-flange", gl / 2, -w / 2 - 2, flange, w + 4) + rect("pl-flange", -gl / 2 - flange, -w / 2 - 2, flange, w + 4) + `</g>`;
  let q = 0, prev = null;
  const reset = () => { q = 0; prev = null; }, poseOf = () => ({ q, off: mod(g.k * q, per) }); // off: the pulses' offset (px)
  return {
    svg, box: boxOf(pts, w / 2 + 3), label: `works · ${o.name ?? "pipe"}`, geo: { pts, segs, L, u, mid, per, gl }, // D3 C7 hook
    step(s) { if (s.still) return reset(); if (prev !== null) q += Math.abs(s.run - prev); prev = s.run; },
    reset, poseOf,
    writers: [[`${id}.flow`, "transform", s => tr(poseOf(s).off, 0)]]
  };
}

// Throttle (origin: the bell crank's pivot): pin-in-slot from the governor sleeve (s.sleeve px), rod to a butterfly
// lever on the valve spindle V; the plate turns with the lever on one spindle (at rest it stands at `open` deg).
// Correction (2026-11-26): instead of plate = open − (σ − σ0) (P.md §4.6) -> open + (σ − σ0): lever and plate share the
// spindle, so the plate turns the way the lever does; the lever end must sit at S for the rod to close (check 12).
export function throttle(id, o = P.throttle) {
  const { a1, a2, lr, bl, V } = o, q0 = bellCrank(0, o), plate = o.open * RAD - q0.sigma;
  const lifted = memo(h => bellCrank(h, o)), pose = s => lifted(s.still ? 0 : Math.max(0, s.sleeve ?? 0)); // chi, R, S, sigma
  const svg = rect("pl-pipe-sec", V[0] - 14, V[1] - 6, 28, 12, 2) + circ("hub", 0, 0, 3) +
    `<g ${wk(id, "bell")}>${line("pl-lever", [[a1 + 3, -2], [0, 0], [0, a2]])}${rect("pl-cover", a1 - 3, -3, 6, 6)}</g>` +
    `<g ${wk(id, "trod")} transform="${tr(q0.R[0], q0.R[1])} rotate(${deg(Math.atan2(q0.S[1] - q0.R[1], q0.S[0] - q0.R[0]))})">` +
    `${line("pl-rod thin", [[0, 0], [lr, 0]])}${circ("pl-eye", 0, 0, 2)}</g>` +
    at(V[0], V[1], `<g ${wk(id, "fly-valve")} transform="rotate(${deg(q0.sigma)})">${line("pl-lever", [[0, 0], [bl, 0]])}` +
      `<g transform="rotate(${deg(plate)})">${line("pl-plate-v", [[-5, 0], [5, 0]])}</g>${circ("hub", 0, 0, 1.6)}</g>`);
  const sw = Array.from({ length: 25 }, (_, i) => bellCrank(i * 7 / 24, o)).flatMap(q => [q.R, q.S]);
  return {
    svg, box: union(boxOf([...sw, [0, 0], [a1 + 3, -2], V], 5), [V[0] - 15, V[1] - 7, V[0] + 15, V[1] + 7]), label: `works · ${o.name ?? "throttle"}`, poseOf: pose, geo: { q0, plate }, // D3 C7 hook
    writers: [
      [`${id}.bell`, "transform", s => `rotate(${deg(-pose(s).chi)})`],
      [`${id}.trod`, "transform", s => { const q = pose(s); return `${tr(q.R[0], q.R[1])} rotate(${deg(Math.atan2(q.S[1] - q.R[1], q.S[0] - q.R[0]))})`; }],
      [`${id}.fly-valve`, "transform", s => `rotate(${deg(pose(s).sigma)})`]
    ]
  };
}

// Steam ram (origin: the rod tip at zero extension; axis +x): x = clamp01(s.job[job]) · stroke. G4 shapes the value.
export function ram(id, o = P.ram) {
  const { bore, stroke, rod } = o, job = o.job ?? "ram", c0 = -rod - 6, c1 = -rod + stroke + 6, hb = bore / 2 + 2;
  const poseOf = s => ({ x: s.still ? 0 : clamp01(s.job?.[job] ?? 0) * stroke });
  const svg = shadedCyl(c0, -hb, c1 - c0, 2 * hb) + rect("pl-cover", c0 - 2, -hb - 1, 4, 2 * hb + 2) + rect("pl-cover", c1 - 2, -hb - 1, 4, 2 * hb + 2) +
    coverBolts(c0, -hb - 1, 2 * hb + 2) + coverBolts(c1, -hb - 1, 2 * hb + 2) +
    `<g ${wk(id, "head")}>${line("pl-rod", [[-rod, 0], [0, 0]])}${rect("pl-piston", -rod - 3, -bore / 2 + 1, 6, bore - 2)}${rect("pl-xhead", -2, -hb, 4, 2 * hb, 1)}</g>`;
  return {
    svg, box: [c0 - 3, -hb - 2, Math.max(c1, stroke) + 3, hb + 2], label: `works · ${o.name ?? "ram"}`, poseOf, // x: the rod's stroke (px)
    geo: { o, c0, c1, hb }, // D3 C7 hook: the drawing's numbers and options (the gantry's ram has its own stroke)
    writers: [[`${id}.head`, "transform", s => tr(poseOf(s).x, 0)]]
  };
}

// Several parts in fixed relative positions, as one part with one label (the items' labels are dropped).
export function unit(id, label, items) {
  return {
    svg: items.map(({ part, x, y }) => at(x, y, part.svg)).join(""), label,
    box: union(...items.map(({ part: { box: [a, b, c, d] }, x, y }) => [a + x, b + y, c + x, d + y])),
    writers: items.flatMap(({ part }) => part.writers),
    step(s) { for (const { part } of items) part.step?.(s); },
    reset() { for (const { part } of items) part.reset?.(); },
    halt() { for (const { part } of items) part.halt?.(); },
    poseOf: s => items.map(({ part }) => part.poseOf?.(s)) // the items' poses, in order
  };
}

// ---- S: the two tilted set pieces (design/S.md §3). The floor plane is drawn scale(1 S); heights go up the screen × V. ----
const flat = (S, inner) => `<g transform="scale(1 ${S})">${inner}</g>`;
const hexAt = (x, y, r) => "M" + Array.from({ length: 6 }, (_, k) => polar(r, (k * 60 + 30) * RAD)).map(([a, b]) => `${fx(x + a)} ${fx(y + b)}`).join("L") + "Z";
// Wall / tooth-stack shade k of n (0 darkest): tokens only.
const shade = (tok, k, n, top = 70) => `--gf:color-mix(in srgb,var(${tok}) ${Math.round(30 + (top - 30) * k / Math.max(1, n - 1))}%,var(--bg-deep));--gs:none`;

// Two planes of gears that interact (origin: the crown's axis on its base plane). A crown wheel lies flat on a short
// vertical shaft; an upright pinion on a radial shaft meshes with its face teeth at floor angle alpha. The turned disc is
// static (rotationally even); the face teeth and hub bolts turn (1 write); the pinion turns at 2× in the same sense
// (θp = π/N_p + 2θc: a gap under a tooth at θc = 0). Front crown teeth are drawn again over the pinion through a static clip,
// so the teeth read as interleaved.
export function crownDrive(id, o = P.crown) {
  const { S, V, N, rp, r1, r2, disc, alpha, pinion: pn, front } = o, al = alpha * RAD, nT = o.teeth.n, step = o.teeth.step, top = nT * step;
  const hw = A.tooth * Math.PI / N;
  const wedges = Array.from({ length: N }, (_, j) => { const a = TAU * j / N;
    return "M" + [[r1, a - hw], [r2, a - hw], [r2, a + hw], [r1, a + hw]].map(([r, t]) => polar(r, t).map(fx).join(" ")).join("L") + "Z"; }).join("");
  const bolts = Array.from({ length: 6 }, (_, k) => hexAt(...polar(8, k * TAU / 6), 2.4)).join("");
  const cid = `${id}-crown`, pid = `${id}-pin`, ratio = rp * 2 / (pn.m * pn.N), ph0 = Math.PI / pn.N;
  const discWall = [6, 5, 4, 3, 2, 1].map(k => `<g transform="translate(0 ${k})">${flat(S, `<circle class="pl-cdisc" r="${disc}" style="${shade("--brass-lo", 6 - k, 6, 90)}"/>`)}</g>`).join("");
  const discTop = flat(S, `<circle class="pl-turned" r="${disc}" fill="url(#wk-turned)"/><circle class="pl-boss" r="13" fill="url(#wk-boss)"/>`);
  const stack = Array.from({ length: nT }, (_, k) => `<g transform="translate(0 ${fx(-k * step)})">${flat(S, `<use href="#${cid}" style="${shade("--brass", k, nT)}"/>`)}</g>`).join("") +
    `<g transform="translate(0 ${fx(-top)})">${flat(S, `<g id="${cid}" ${wk(id, "crown")}><path class="gear" d="${wedges}"/><path class="bolt" d="${bolts}"/></g>`)}</g>`;
  const shaftV = `<rect x="-3.5" y="${fx(-top - o.shaft)}" width="7" height="${o.shaft}" fill="url(#wk-shaftG)"/><ellipse class="pl-cap" cy="${fx(-top - o.shaft)}" rx="3.5" ry="1.5"/>`;
  // The pinion's plane: x along the crown's tangent at alpha, y up the screen; its tips reach down to the crown's tooth base
  // (the disc's top face) and its root clears the crown's tips (critique S r1 should 2; samples r2 should 2: no dip below).
  // back: the radial shaft's direction projected (−cos α, −sin α · S), so the walls follow any squash S.
  const pR = pn.m * pn.N / 2, [mx, my] = polar(rp, al), px = mx, py = my * S - (pR + pn.m) * V;
  const M = `matrix(${fx(Math.sin(al))} ${fx(-Math.cos(al) * S)} 0 ${V} ${fx(px)} ${fx(py)})`, back = [-Math.cos(al), -Math.sin(al) * S];
  const pg = gearGeom(pn.N, pn.m), pf = finishGear(pid, pg, "", { walls: false, sym: false });
  const pshaft = `<path class="pl-pshaft" d="M${fx(px)} ${fx(py)}l${fx(34 * back[0])} ${fx(34 * back[1])}"/>`;
  const pwalls = Array.from({ length: pn.walls }, (_, i) => pn.walls - i).map(k =>
    `<g transform="translate(${fx(back[0] * k * 1.2)} ${fx(back[1] * k * 1.2)}) ${M}"><use href="#${pid}" style="${shade("--brass", pn.walls - k, pn.walls, 60)}"/></g>`).join("");
  const pinion = `<g transform="${M}"><g id="${pid}" ${wk(id, "pinion")} transform="rotate(${deg(ph0)})">${gearSVG(pn.N, pn.m)}${pf.face}</g></g>`;
  // Interleave: the crown's front teeth (floor sector r front.r, alpha ± half) again over the pinion, every step of the
  // stack: outside the pitch circle they stand in front of the pinion's plane (samples r2 should 1). Static, no writes.
  const [fr0, fr1] = front.r, h0 = al - front.half * RAD, h1 = al + front.half * RAD, P2 = (r, a) => polar(r, a).map(fx).join(" ");
  const clip = `<clipPath id="${id}-front"><path d="M${P2(fr0, h0)}L${P2(fr1, h0)}A${fr1} ${fr1} 0 0 1 ${P2(fr1, h1)}L${P2(fr0, h1)}A${fr0} ${fr0} 0 0 0 ${P2(fr0, h0)}Z"/></clipPath>`;
  const inter = Array.from({ length: nT + 1 }, (_, k) => `<g transform="translate(0 ${fx(-k * step)})">${flat(S, `<use href="#${cid}" clip-path="url(#${id}-front)"${k < nT ? ` style="${shade("--brass", k, nT)}"` : ""}/>`)}</g>`).join("");
  const shY = 8, shR = fx(disc * S + 6); // soft floor shadow, squashed with the floor
  const svg = `<defs>${clip}</defs><ellipse cx="4" cy="${shY}" rx="62" ry="${shR}" fill="url(#wk-soft)"/>` + discWall + discTop + stack + shaftV + pshaft + pwalls + pinion + inter;
  const box = [-disc - 6, Math.min(-top - o.shaft - 2, py - (pR + pn.m) * V - 2), disc + 14, Math.max(disc * S + 8, shY + +shR)];
  const idl = idleState(), poseOf = s => { const th = shaft(o.drive, s, idl); return { th, pin: ph0 + ratio * th }; }; // crown φc, pinion angle
  const reset = () => Object.assign(idl, idleState());
  return {
    svg, box, label: `works · ${o.name ?? "crown drive"}`, geo: { px, py, pR, top, ratio, ph0, S, V, m: pn.m }, poseOf,
    step(s) { if (s.still) return reset(); idleStep(idl, P.idle.crown, s); }, reset, halt() { idl.w = 0; },
    writers: [
      [`${id}.crown`, "transform", s => `rotate(${deg(mod(poseOf(s).th, TAU))})`],
      [`${id}.pinion`, "transform", s => `rotate(${deg(mod(poseOf(s).pin, TAU))})`]
    ]
  };
}

// One tilted machine (origin: the bed's centre line): a riveted iron bed seen from above; on it a laid-flat gear pair, the
// big gear's crank pin driving a con-rod and crosshead into a shaded cylinder. Exact slider-crank on the floor plane
// (sliderX); the con-rod is drawn 0→50 and scaled along its length only. 4 writes; one square root per frame.
// Correction (2026-11-26, S impl): instead of the sample's cylinder 38–66 -> 38–76: with the 50 px piston rod (S.md §3.2)
// the piston reaches x 74 at the far dead centre and would leave a 28 px bore.
export function deckEngine(id, o = P.deck) {
  const { S, big, small, rc, L, rod, lift } = o, gx = -50, gy = 22, ay = 10, x0 = 24, dir = small.dir * RAD;
  const gb = gearGeom(big.N, big.m), gs = gearGeom(small.N, small.m), d = big.m * (big.N + small.N) / 2;
  const sx = gx + d * Math.cos(dir), sy = gy + d * Math.sin(dir) * S, sph = meshPhase(0, big.N, small.N, dir), kq = -big.N / small.N;
  const face = (g, gid, N, m, extra = "") => `<path class="gear" fill-rule="evenodd" style="--gd:url(#${gid})" d="${gearSVG(N, m).match(/ d="([^"]+)"/)[1]}"/>` +
    `<circle class="hub" style="--hd:url(#wk-boss)" r="${fx(g.hub)}"/><circle class="cap" r="${fx(g.hub * .38)}"/>${extra}`;
  const gearAt = (key, gid, g, N, m, ph, x, y, extra) => `<g transform="translate(${fx(x)} ${fx(y)})">` +
    [3, 2, 1].map(j => `<g transform="translate(0 ${fx(-lift + j)})">${flat(S, `<use href="#${id}-${key}" style="${shade("--brass-lo", 3 - j, 3, 90)}"/>`)}</g>`).join("") +
    `<g transform="translate(0 ${-lift})">${flat(S, `<g id="${id}-${key}" ${wk(id, key)} transform="rotate(${deg(ph)})">${face(g, gid, N, m, extra)}</g>`)}</g></g>`;
  const pose = th => {
    const xs = sliderX(rc, L, th), px = gx + rc * Math.cos(th), py = gy - lift + S * rc * Math.sin(th), xc = gx + xs, dx = xc - px, dy = ay - py;
    return { th, px, py, xc, ang: Math.atan2(dy, dx), len: Math.hypot(dx, dy) };
  };
  const p0 = pose(0), cov = (x, y, w, h) => rect("pl-cover", x, y, w, h, 1);
  const bed = `<g transform="translate(0 ${gy})"><rect class="pl-bedside" x="-90" y="${fx(40 * S)}" width="174" height="6"/>` +
    flat(S, `<rect class="pl-bed" x="-90" y="-72" width="174" height="112" rx="3"/>`) +
    Array.from({ length: 9 }, (_, k) => `<circle class="rivet" cx="${fx(-84 + 20.5 * k)}" cy="${fx(40 * S + 3)}" r="1.3"/>`).join("") + `</g>`;
  const cylP = `<ellipse cx="57" cy="${gy}" rx="30" ry="3" fill="url(#wk-soft)"/>` +
    rect("pl-standr", 44, ay + 8, 6, gy - ay - 7) + rect("pl-standr", 66, ay + 8, 6, gy - ay - 7) +
    shadedCyl(38, ay - 8, 38, 16) + cov(30, ay - 4, 4, 8) + cov(34, ay - 10, 6, 20) + cov(74, ay - 10, 6, 20) +
    rivets([37, 77].flatMap(x => [-6.5, 0, 6.5].map(b => [x, ay + b])), 1.2);
  const svg = `<defs>${turnedGrad(`${id}-tb`, gb)}${turnedGrad(`${id}-ts`, gs)}</defs>` + bed +
    gearAt("small", `${id}-ts`, gs, small.N, small.m, sph, sx, sy, "") +
    gearAt("big", `${id}-tb`, gb, big.N, big.m, 0, gx, gy, `<circle class="pl-pin" cx="${rc}" r="3.4"/>`) +
    `<g ${wk(id, "rod")} transform="${tr(p0.px, p0.py)} rotate(${deg(p0.ang)}) scale(${(p0.len / 50).toFixed(4)} 1)"><rect class="pl-conrod-s" y="-1.7" width="50" height="3.4" rx="1.7"/></g>` +
    rect("pl-standr", -14, ay - 6, 3, gy - ay + 6) + rect("pl-guide-s", -20, ay - 7.5, 51, 1.5) + rect("pl-guide-s", -20, ay + 6, 51, 1.5) +
    `<g ${wk(id, "xhead")} transform="${tr(p0.xc - x0, 0)}"><rect class="pl-rod-s" x="${x0}" y="${ay - 1.4}" width="${rod}" height="2.8"/>` +
    `<path class="pl-rod-hi" d="M${x0} ${ay}h${rod}"/>${cov(x0 - 6, ay - 6, 12, 12)}</g>` + cylP;
  const box = [-92, Math.min(sy - lift - (gs.ra + 2) * S - 4, gy - 72 * S - 2, ay - 12), 86, gy + 40 * S + 8];
  const idl = idleState(), poseAt = memo(th => ({ ...pose(th), small: sph + kq * th })), reset = () => Object.assign(idl, idleState());
  const poseOf = s => poseAt(shaft(o.drive, s, idl)); // th (big gear), small, crank pin px/py, crosshead xc, rod ang/len
  return {
    svg, box, label: `works · ${o.name ?? "deck engine"}`, pose, poseOf, geo: { gx, gy, ay, x0, rod, gland: [30, 34], bore: [38, 76] },
    step(s) { if (s.still) return reset(); idleStep(idl, P.idle.deck, s); }, reset, halt() { idl.w = 0; },
    writers: [
      [`${id}.big`, "transform", s => `rotate(${deg(mod(poseOf(s).th, TAU))})`],
      [`${id}.small`, "transform", s => `rotate(${deg(mod(poseOf(s).small, TAU))})`],
      [`${id}.rod`, "transform", s => { const q = poseOf(s); return `${tr(q.px, q.py)} rotate(${deg(q.ang)}) scale(${(q.len / 50).toFixed(4)} 1)`; }],
      [`${id}.xhead`, "transform", s => tr(poseOf(s).xc - x0, 0)]
    ]
  };
}

// P's presets by name, for G4's placement list.
// opt.idle true turns on that part's cfg idle rate (plant.idle); G4 chooses per part. Default off.
const idled = (o, name, opt) => opt?.idle ? { ...o, idle: P.idle[name] } : o;
export const MAKE = {
  mill: (id, opt) => millEngine(id, idled(P.mill, "mill", opt)), beam: (id, opt) => beam(id, idled(P.beam, "beam", opt)),
  pump: (id, opt) => beam(id, idled(P.pump, "pump", opt)), vessel: id => vessel(id),
  pipe: (id, pts) => pipeRun(id, pts), throttle: id => throttle(id), ram: (id, o) => ram(id, { ...P.ram, ...o }),
  crown: id => crownDrive(id), deck: id => deckEngine(id)
};
