// Shared SVG helpers (component A): small maths every component imports, number formatting, skeleton gears and wheels,
// Victorian ornament. Pure: markup strings in local coordinates, angles in radians unless named "deg". No DOM, no state.
// Imports only A's `gear` block of cfg.js. Involute maths ported unchanged from v2 mech.js.
// Other checks import this file (map, heads, origami, ornament, 3D checks).
import { gear } from "./cfg.js";
// Corrections (2026-11-26, S): instead of flat silhouette gears -> extruded rim walls + engraved face (no patina), and
//   fixed sunlight on at most one gear per screen width (finishGear); instead of patina -> none (owner 17:37);
//   instead of CSS-var wall offsets and light flips (S.md §2.3) -> baked into SVG attributes per instance (lx = ±1),
//   because Safari handles CSS transforms on SVG <use> unevenly (critique design-S-r1 shoulds 1, 2).

// ---- small maths (one copy for every component: overall review r1 #8) ----
export const TAU = Math.PI * 2, RAD = Math.PI / 180;
export const mod = (a, n) => ((a % n) + n) % n;
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const clamp01 = x => Math.min(1, Math.max(0, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const polar = (r, a) => [r * Math.cos(a), r * Math.sin(a)];
// Smootherstep: exactly 0 and 1 at the ends, flat there (C's cycle, D's cylinder wipe, E's folder, F's arm).
export const smoother = t => (t = clamp01(t), t * t * t * (t * (6 * t - 15) + 10));
// ∫₀ˣ smootherstep (x in [0, 1]; I(1) = .5): the distance covered over a smootherstep speed ramp (K's glide).
export const smootherInt = x => x ** 6 - 3 * x ** 5 + 2.5 * x ** 4;
// One frame of exponential approach from v toward target over dt seconds (time constant tau): frame-rate independent,
// monotone, no overshoot; dt ≤ 0 (or NaN) leaves v. B's scroll ease and lift catch-up, G's smoothed velocity.
// Correction (v3 nits, arch C1): instead of three copies (motion.js easeScroll/easeTo, backdrop.js smoothVel) -> this one.
export const approach = (v, target, dt, tau) => dt > 0 ? target + (v - target) * Math.exp(-dt / tau) : v;
// Screen box {left, top, right, bottom} of [x, y] points.
export function boxOf(pts) {
  const b = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
  for (const [x, y] of pts) Object.assign(b, { left: Math.min(b.left, x), right: Math.max(b.right, x), top: Math.min(b.top, y), bottom: Math.max(b.bottom, y) });
  return b;
}

const PA = gear.pressureDeg * Math.PI / 180; // pressure angle
const inv = a => Math.tan(a) - a;
const rot = ([x, y], a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
const withTone = (base, tone) => tone ? `${base} ${tone}` : base;

// ---- formatting ----
const fixed = (n, dp) => { const s = n.toFixed(dp); return Number(s) === 0 ? (0).toFixed(dp) : s; }; // never "-0.00"
export const fx = n => fixed(n, 2);
export const deg = rad => fixed(rad * 180 / Math.PI, 3);
export const pathOf = (pts, close = true) => "M" + pts.map(([x, y]) => `${fx(x)} ${fx(y)}`).join("L") + (close ? "Z" : "");
// Outer group moves, inner (classed) group rotates about the part's own origin.
export const placed = (x, y, inner, cls = "") =>
  `<g transform="translate(${fx(x)} ${fx(y)})"><g${cls ? ` class="${cls}"` : ""}>${inner}</g></g>`;

// ---- gears ----
const pitchR = (N, m) => m * N / 2;
const rootR = (N, m) => pitchR(N, m) - 1.25 * m;

// One involute tooth centred on angle 0, with a radial flank below the base circle.
function toothPts(N, m) {
  const r = pitchR(N, m), ra = r + m, rf = rootR(N, m), rb = r * Math.cos(PA), psiP = gear.tooth * Math.PI / N;
  const psi = rho => psiP + inv(PA) - inv(Math.acos(Math.min(1, rb / rho)));
  const r0 = Math.max(rf, rb), prof = rf < rb ? [[rf, psi(rb)]] : [];
  for (let i = 0; i <= 8; i++) { const rho = r0 + (ra - r0) * i / 8; prof.push([rho, psi(rho)]); }
  const side = s => ([rho, a]) => [rho * Math.cos(s * a), rho * Math.sin(s * a)];
  return prof.map(side(-1)).concat(prof.slice().reverse().map(side(1)));
}

// Whole outline: each tooth rotated into place, with a root point midway between teeth.
export function gearPts(N, m) {
  const tooth = toothPts(N, m), rf = rootR(N, m), pts = [];
  for (let j = 0; j < N; j++) {
    const a = TAU * j / N;
    for (const p of tooth) pts.push(rot(p, a));
    pts.push(polar(rf, a + Math.PI / N));
  }
  return pts;
}

// ---- skeleton web: hub boss, parallel-sided spokes, annular-sector holes between them ----
const spokesFor = N => (gear.spokesBy.find(([maxN]) => N <= maxN) ?? gear.spokesBy.at(-1))[1];

// Hole between spokes centred on a0 and a1 (half-width h), from radius ri to ro.
// a: corner angles [inner start, outer start, outer end, inner end]; each corner sits on a spoke side.
function sectorHole(ri, ro, a0, a1, h) {
  const s0 = rho => a0 + Math.asin(h / rho), s1 = rho => a1 - Math.asin(h / rho);
  const a = [s0(ri), s0(ro), s1(ro), s1(ri)], [p1, p2, p3, p4] = [ri, ro, ro, ri].map((r, i) => polar(r, a[i]));
  const big = span => span > Math.PI ? 1 : 0, pt = ([x, y]) => `${fx(x)} ${fx(y)}`;
  const d = `M${pt(p1)}L${pt(p2)}A${fx(ro)} ${fx(ro)} 0 ${big(a[2] - a[1])} 1 ${pt(p3)}` +
            `L${pt(p4)}A${fx(ri)} ${fx(ri)} 0 ${big(a[3] - a[0])} 0 ${pt(p1)}Z`;
  return { ri, ro, a, d };
}

// R sizes hub, rim and spokes (pitch radius for a gear); rimR is the rim's outer face (root circle for a gear).
function skeleton(R, rimR, n) {
  const hub = Math.max(gear.hubMin, gear.hubFrac * R), h = Math.max(gear.spokeMin, gear.spokeFrac * R) / 2;
  const ri = hub + 2, ro = rimR - Math.max(gear.rimMin, gear.rimFrac * R);
  const fits = ro - ri >= gear.holeMin && TAU / n > 2 * Math.asin(h / ri);
  return { hub, ri, ro, n, holes: fits ? Array.from({ length: n }, (_, k) => sectorHole(ri, ro, TAU * k / n, TAU * (k + 1) / n, h)) : [] };
}

const webOf = (N, m) => skeleton(pitchR(N, m), rootR(N, m), spokesFor(N));
export const gearHoles = (N, m) => webOf(N, m).holes;

const skeletonSVG = (outline, web, tone) =>
  `<path class="${withTone("gear", tone)}" fill-rule="evenodd" d="${outline}${web.holes.map(h => h.d).join("")}"/>` +
  `<circle class="hub" r="${fx(web.hub)}"/>`;
// A full circle as one path (two arcs), for even-odd holes and wheel blanks.
export const circleD = r => `M${fx(r)} 0A${fx(r)} ${fx(r)} 0 1 1 ${fx(-r)} 0A${fx(r)} ${fx(r)} 0 1 1 ${fx(r)} 0Z`;

// Skeleton gear; tone "" (brass), "cu", "st" or "fe".
export const gearSVG = (N, m, tone = "") => skeletonSVG(pathOf(gearPts(N, m)), webOf(N, m), tone);
// Toothless flywheel blank; a wheel takes the largest spoke count in gear.spokesBy.
export const wheelSVG = (r, tone = "") => skeletonSVG(circleD(r), skeleton(r, r, gear.spokesBy.at(-1)[1]), tone);
// D3 C5 hook (additive): a wheel blank's spoke holes ({ri, ro, a}), as gearHoles, for works3d-trains.js.
export const wheelHoles = r => skeleton(r, r, gear.spokesBy.at(-1)[1]).holes;

// Phase for gear B so a gap of B meets a tooth of gear A on the line of centres (direction dir, A to B).
export function meshPhase(pa, Na, Nb, dir) {
  return dir + Math.PI - (0.5 - mod((dir - pa) * Na / TAU, 1)) * TAU / Nb;
}

// spec = {m, N:[…], dirs:[deg…], drive}; first gear at the origin, each next gear placed along dirs[i-1].
export function layoutTrain({ m, N, dirs }) {
  const g = [{ N: N[0], r: pitchR(N[0], m), x: 0, y: 0, phase: 0, ratio: 1 }];
  for (let i = 1; i < N.length; i++) {
    const p = g[i - 1], a = dirs[i - 1] * Math.PI / 180, r = pitchR(N[i], m), d = p.r + r;
    g.push({ N: N[i], r, x: p.x + d * Math.cos(a), y: p.y + d * Math.sin(a),
             phase: meshPhase(p.phase, p.N, N[i], a), ratio: -p.ratio * p.N / N[i] });
  }
  return g;
}

// drive = angle of the train's first gear (radians).
export const gearAngle = (g, drive) => g.phase + g.ratio * drive;

// ---- Victorian ornament ----
export const rivets = (pts, r = 2.2) =>
  pts.map(([x, y]) => `<circle class="rivet" cx="${fx(x)}" cy="${fx(y)}" r="${fx(r)}"/>`).join("");

// Pressure-gauge face of radius r, 0..lb swept clockwise from −135° to +135° (0 = up), like the needle.
// Majors every `major` lb (r .76→.9), minors halfway between them (r .83→.9), Arabic numerals every `label` lb at .6r
// (font .22r, class dial-num), "lb" at (0, .42r) (font .16r, class dial-unit), and a red-line arc at .84r (width .1r,
// class dial-red) from the share `red` to 1. No cfg defaults: callers pass works.gauge and works.puff.v / works.gauge.max.
// Moved here from backdrop.js (A4, 2026-11-26): instead of a backdrop-only dial -> shared with plant.js vessels.
export function pressureDial(r, { lb, major, label }, red) {
  const at = v => (-135 + 270 * v / lb) * RAD, unit = a => [Math.sin(a), -Math.cos(a)];
  const pt = (a, rr) => { const [x, y] = unit(a); return `${fx(x * rr)} ${fx(y * rr)}`; };
  const tick = (a, r0, r1) => `M${pt(a, r0)}L${pt(a, r1)}`;
  const n = Math.round(lb / major), m = Math.round(lb / label);
  let majors = "", minors = "", nums = "";
  for (let i = 0; i <= n; i++) majors += tick(at(i * major), .76 * r, .9 * r);
  for (let i = 0; i < n; i++) minors += tick(at((i + .5) * major), .83 * r, .9 * r);
  for (let i = 0; i <= m; i++) {
    const [x, y] = unit(at(i * label));
    nums += `<text class="dial-num" x="${fx(.6 * r * x)}" y="${fx(.6 * r * y)}">${i * label}</text>`;
  }
  const a0 = at(red * lb), a1 = at(lb), R = .84 * r;
  return `<circle class="dial-bezel" r="${fx(r)}"/><circle class="dial-face" r="${fx(.92 * r)}"/>` +
         `<path class="dial-red" stroke-width="${fx(.1 * r)}" d="M${pt(a0, R)}A${fx(R)} ${fx(R)} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${pt(a1, R)}"/>` +
         `<path class="dial-tick" d="${majors}"/><path class="dial-tick minor" d="${minors}"/>` +
         `<g class="dial-nums" font-size="${fx(.22 * r)}">${nums}` +
         `<text class="dial-unit" x="0" y="${fx(.42 * r)}" font-size="${fx(.16 * r)}">lb</text></g>`;
}

// Cast-iron plate w×h from the origin, optionally riveted at the corners.
export function plate(w, h, { rivets: riveted = true, inset = 6, rx = 3, r } = {}) {
  const corners = [[inset, inset], [w - inset, inset], [w - inset, h - inset], [inset, h - inset]];
  return `<rect class="plate-fe" width="${fx(w)}" height="${fx(h)}" rx="${fx(rx)}"/>` + (riveted ? rivets(corners, r) : "");
}

// Spiral curl starting at point s (at angle a0 from its centre), radius r, sense +1 = clockwise on screen.
function curl([sx, sy], a0, r, sense, turns = 1.25, steps = 24) {
  const cx = sx - r * Math.cos(a0), cy = sy - r * Math.sin(a0);
  return pathOf(Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps, rr = r * (1 - .7 * t), a = a0 + sense * turns * TAU * t;
    return [cx + rr * Math.cos(a), cy + rr * Math.sin(a)];
  }), false);
}

// Shared pieces, drawn in the top-left corner of a w×h box (owners mirror or rotate with a transform).
const armCurls = (w, h, c) => curl([w - c, 0], -Math.PI / 2, .9 * c, 1) + curl([0, h - c], Math.PI, .9 * c, -1);
const rosette = (s, c) => `M${fx(c / 2)} ${fx(c / 2)}L${fx(.3 * s)} ${fx(.3 * s)}` + curl([.3 * s, .3 * s], -Math.PI / 4, .7 * c, 1);

const FILIGREE = {
  corner(w, h) {
    const s = Math.min(w, h), c = .18 * s;
    return `M${fx(w - c)} 0H${fx(c)}Q0 0 0 ${fx(c)}V${fx(h - c)}` + armCurls(w, h, c) + rosette(s, c);
  },
  bracket(w, h) {
    const s = Math.min(w, h), c = .18 * s;
    const brace = `M0 ${fx(.62 * h)}C${fx(.32 * w)} ${fx(.62 * h)} ${fx(.62 * w)} ${fx(.32 * h)} ${fx(.62 * w)} 0`;
    return `M${fx(w - c)} 0H0V${fx(h - c)}` + brace + armCurls(w, h, c) + rosette(s, c);
  },
  scroll(w, h) {
    const r = .19 * Math.min(h, w / 2), x0 = 1.2 * r, x1 = w - 1.2 * r, xm = w / 2;
    return `M${fx(x0)} ${fx(.6 * h)}C${fx(xm)} ${fx(.6 * h)} ${fx(xm)} ${fx(.4 * h)} ${fx(x1)} ${fx(.4 * h)}` +
           curl([x0, .6 * h], -Math.PI / 2, r, -1) + curl([x1, .4 * h], Math.PI / 2, r, -1);
  }
};

// Stroked ornament: "bracket", "scroll" or "corner".
export function filigree(kind, w, h) {
  const make = FILIGREE[kind];
  if (!make) throw new Error(`filigree: unknown kind "${kind}"`);
  return `<path class="filigree" d="${make(w, h)}"/>`;
}

// ---- finish (component S, design/S.md §2): walls, engraving, fixed sunlight ----
// Geometry a finish needs: tip ra, root rf, web band ri..ro, hub radius, spoke count n, and whether the web has holes.
export function gearGeom(N, m) {
  const w = webOf(N, m);
  return { ra: pitchR(N, m) + m, rf: rootR(N, m), ri: w.ri, ro: w.ro, hub: w.hub, n: w.n, holes: w.holes.length > 0, key: `${N}-${fx(m)}` };
}
export function wheelGeom(r) {
  const w = skeleton(r, r, gear.spokesBy.at(-1)[1]);
  return { ra: r, rf: r, ri: w.ri, ro: w.ro, hub: w.hub, n: w.n, holes: w.holes.length > 0, key: `w${fx(r)}` };
}
export const TONE = { "": "--brass", cu: "--copper", st: "--steel", fe: "--iron-hi" };
const hexD = r => "M" + Array.from({ length: 6 }, (_, k) => polar(r, (k * 60 + 30) * RAD).map(fx).join(" ")).join("L") + "Z";
// Engraving for one geometry, drawn once as a symbol (<g id> in defs) and placed with <use> (critique S r1 should 3).
function engraving(g) {
  const re = (g.ro + g.rf) / 2;
  const ridges = g.holes ? Array.from({ length: g.n }, (_, k) => { const a = TAU * k / g.n, [x0, y0] = polar(g.hub + 1, a), [x1, y1] = polar(g.ro + 1, a);
    return `M${fx(x0)} ${fx(y0)}L${fx(x1)} ${fx(y1)}`; }).join("") : "";
  const bolts = g.hub > 8 ? Array.from({ length: 6 }, (_, k) => { const [x, y] = polar(g.hub * .62, k * TAU / 6);
    return hexD(g.hub * .2).replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, a, b) => `${fx(+a + x)} ${fx(+b + y)}`); }).join("") : "";
  return `<circle class="eng" r="${fx(re)}"/><circle class="eng-hi" r="${fx(re + .9)}"/>` + (ridges ? `<path class="ridge" d="${ridges}"/>` : "") +
    (bolts ? `<path class="bolt" d="${bolts}"/>` : "") + `<circle class="cap" r="${fx(g.hub * .3)}"/>`;
}
// id: the id of the gear's rotating group (the caller puts it there). Markup in gear-local coordinates:
//   back: walls, finish.walls.n <use> clones of the rotating group (they turn with it at no write cost), offset to the
//     lower right on screen: lx −1 for an instance inside a scale(−1 1) mirror, so the offset is baked, not CSS;
//   face: the engraving (a <use> of a shared symbol; inline with sym false), appended inside the rotating group;
//   over: fixed sunlight, masked to the moving gear (only with sun), its light content flipped by lx;
//   defs: strings for <defs> (the engraving symbol, the sun mask); callers drop duplicates.
export function finishGear(id, g, tone = "", { walls = true, engrave = g.ra >= gear.finish.engraveMin, sun = false, lx = 1, sym = true } = {}) {
  const { n, dx, dy } = gear.finish.walls, wt = TONE[tone] ?? TONE[""], defs = [];
  const back = walls ? Array.from({ length: n }, (_, i) => n - i).map(k =>
    `<use href="#${id}" class="wall" transform="translate(${fx(lx * k * dx)} ${fx(k * dy)})" ` +
    `style="--gf:color-mix(in srgb,var(${wt}) ${70 - k * 10}%,var(--bg-deep));--gs:none"/>`).join("") : "";
  let face = "";
  if (engrave) {
    const sid = `wk-eng-${g.key}`;
    if (sym) { defs.push(`<g id="${sid}">${engraving(g)}</g>`); face = `<use href="#${sid}"/>`; } else face = engraving(g);
  }
  let over = "";
  if (sun) {
    const r = g.ra + 2, c = [-.42 * g.ra, -.45 * g.ra].map(fx);
    defs.push(`<mask id="${id}-m" maskUnits="userSpaceOnUse" x="${fx(-r)}" y="${fx(-r)}" width="${fx(2 * r)}" height="${fx(2 * r)}">` +
              `<use href="#${id}" style="--gf:#fff;--gs:#fff"/></mask>`);
    over = `<g class="sun" mask="url(#${id}-m)"><g class="lit"${lx < 0 ? ` transform="scale(-1 1)"` : ""}>` +
      `<rect x="${fx(-g.ra)}" y="${fx(-g.ra)}" width="${fx(2 * g.ra)}" height="${fx(2 * g.ra)}" fill="url(#wk-sun)"/>` +
      `<ellipse cx="${c[0]}" cy="${c[1]}" rx="${fx(.4 * g.ra)}" ry="${fx(.2 * g.ra)}" transform="rotate(-45 ${c[0]} ${c[1]})" fill="url(#wk-spec)"/></g></g>`;
  }
  return { defs, back, face, over };
}
// Mirrored <use> clones point asymmetric gradients at their mirrored copies (S.md §4); walls and light are baked instead.
export const MIRROR_VARS = "--vesG:url(#wk-vesGm);--cylV:url(#wk-cylVm);--rivG:url(#wk-rivGm)";
// Every gradient the finish and the shaded parts use, once per svg.works. Stops read tokens.css (no literal colours).
const st = (o, c, a = 1) => `<stop offset="${o}" style="stop-color:var(${c})${a < 1 ? `;stop-opacity:${a}` : ""}"/>`;
const lin = (id, attrs, stops) => `<linearGradient id="${id}" ${attrs}>${stops}</linearGradient>`;
const rad = (id, attrs, stops) => `<radialGradient id="${id}" ${attrs}>${stops}</radialGradient>`;
// A lathe-turned face for geometry g (userSpaceOnUse, centred): rings, so it is rotation-safe.
export function turnedGrad(id, g, R = g.ra) {
  const f = r => fx(clamp01(r / R));
  return rad(id, `gradientUnits="userSpaceOnUse" cx="0" cy="0" r="${fx(R)}"`, st(f(g.ri), "--brass-lo") + st(f((g.ri + g.ro) / 2), "--brass") +
    st(f(g.ro - 1.6), "--brass-lo", .9) + st(f(g.ro + .6), "--brass-hi") + st(f((g.ro + g.rf) / 2), "--brass") + st(f(g.rf), "--brass-lo") +
    st(f(g.rf + (g.ra - g.rf) * .6), "--brass") + st(1, "--brass-hi"));
}
export function finishDefs() {
  const vesStops = st(0, "--bg-deep") + st(.2, "--iron-hi") + st(.33, "--steel") + st(.48, "--iron") + st(1, "--bg-deep");
  const vesStopsM = st(0, "--bg-deep") + st(.52, "--iron") + st(.67, "--steel") + st(.8, "--iron-hi") + st(1, "--bg-deep");
  const cylH = st(0, "--iron-hi") + st(.2, "--steel") + st(.34, "--iron-hi") + st(.72, "--iron") + st(1, "--bg-deep");
  const cylHM = st(0, "--bg-deep") + st(.28, "--iron") + st(.66, "--iron-hi") + st(.8, "--steel") + st(1, "--iron-hi");
  return `<defs>` +
    lin("wk-sun", `x1="0" y1="0" x2="1" y2="1"`, st(0, "--brass-hi", .75) + st(.4, "--brass-hi", 0) + st(.58, "--bg-deep", 0) + st(1, "--bg-deep", .6)) +
    rad("wk-spec", "", st(0, "--paper-hi", .7) + st(1, "--paper-hi", 0)) +
    rad("wk-bolt", "", st(0, "--brass-hi") + st(.6, "--brass") + st(1, "--brass-lo")) +
    rad("wk-boss", "", st(0, "--brass-hi") + st(.55, "--brass") + st(1, "--brass-lo")) +
    rad("wk-soft", "", st(0, "--bg-deep", .65) + st(.72, "--bg-deep", .5) + st(1, "--bg-deep", 0)) +
    lin("wk-cylG", `x2="0" y2="1"`, cylH) + lin("wk-cylV", "", cylH) + lin("wk-cylVm", "", cylHM) +
    lin("wk-brassV", `x2="0" y2="1"`, st(0, "--brass-hi") + st(.3, "--brass") + st(.72, "--brass-lo") + st(1, "--iron-lo")) +
    lin("wk-shaftG", "", st(0, "--iron-hi") + st(.35, "--paper-lo") + st(.6, "--steel") + st(1, "--iron-lo")) +
    lin("wk-rodG", `x2="0" y2="1"`, st(0, "--steel-lo") + st(.3, "--paper-lo") + st(.6, "--steel") + st(1, "--iron-hi")) +
    lin("wk-vesG", "", vesStops) + lin("wk-vesGm", "", vesStopsM) +
    rad("wk-rivG", `fx=".35" fy=".32"`, st(0, "--paper-hi") + st(.5, "--brass") + st(1, "--brass-lo")) +
    rad("wk-rivGm", `fx=".65" fy=".32"`, st(0, "--paper-hi") + st(.5, "--brass") + st(1, "--brass-lo")) +
    lin("wk-glass", "", st(0, "--steel-lo", .9) + st(.3, "--paper-hi", .45) + st(.5, "--steel-lo", .5) + st(1, "--iron-lo", .9)) +
    turnedGrad("wk-turned", gearGeom(24, 4), 54) +
    `</defs>`;
}
