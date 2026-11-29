// Pure motion math for the clockwork card: no DOM, no state.
// Every size, ratio and timing lives in CFG. checks/verify.py tests this file.

export const TAU = Math.PI * 2;
const PA = 20 * Math.PI / 180; // pressure angle

export const CFG = {
  tooth: 0.46, // tooth thickness at the pitch line, as a share of circular pitch (the rest is backlash)
  train: { m: 4, N: [40, 18, 30, 20, 26], dirs: [62, 118, 58, 122], tones: ["", "cu", "", "st", "cu"], k: 0.0035 }, // margin gears; k = radians per scrolled px
  st: {
    m: 2.5, Np: 18, Nd: 24, dirD: 40, // pinion, driver gear, driver direction (degrees)
    rackBody: 8, Hr: 108, Hp: 108,     // rack bar height, drive zone and press zone heights (px)
    crank: { cy: 26, R: 14, L: 44, disc: 17, hb: 24, top: 8, headW: 88 },
    press: { pistonW: 28, dieH: 6, railW: 6, railGap: 18, railInset: 10, pinR: 3.5, hubR: 5, crankPinR: 4 },
    bracketKick: 40,                   // drive bracket: second leg's sideways reach (px)
    slideMax: 140, slideFrac: 0.35,    // how far a plate is fed in from
    split: 0.6,                        // share of a plate's progress spent feeding; the rest is the stamp
    start: 0.95, span: 0.5             // motion starts when a plate's top is at 95% of the viewport, ends 50% later
  }
};

export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const smoother = t => { t = clamp(t, 0, 1); return t * t * t * (t * (t * 6 - 15) + 10); };
const mod = (a, n) => ((a % n) + n) % n;
const inv = a => Math.tan(a) - a;
const rot = ([x, y], a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];

// One involute tooth centred on angle 0, with a radial flank below the base circle.
export function toothPts(N, m) {
  const r = m * N / 2, ra = r + m, rf = r - 1.25 * m, rb = r * Math.cos(PA), psiP = CFG.tooth * Math.PI / N;
  const psi = rho => psiP + inv(PA) - inv(Math.acos(Math.min(1, rb / rho)));
  const r0 = Math.max(rf, rb), prof = rf < rb ? [[rf, psi(rb)]] : [];
  for (let i = 0; i <= 8; i++) { const rho = r0 + (ra - r0) * i / 8; prof.push([rho, psi(rho)]); }
  const side = s => ([rho, a]) => [rho * Math.cos(s * a), rho * Math.sin(s * a)];
  return prof.map(side(-1)).concat(prof.slice().reverse().map(side(1)));
}

// Whole outline: each tooth rotated into place, with a root point midway between teeth.
export function gearPts(N, m) {
  const tooth = toothPts(N, m), rf = m * N / 2 - 1.25 * m, pts = [];
  for (let j = 0; j < N; j++) {
    const a = TAU * j / N;
    for (const p of tooth) pts.push(rot(p, a));
    pts.push([rf * Math.cos(a + Math.PI / N), rf * Math.sin(a + Math.PI / N)]);
  }
  return pts;
}

// Phase for gear B so a gap of B meets a tooth of gear A on the line of centres (direction a, A to B).
export function meshPhase(pa, Na, Nb, a) {
  return a + Math.PI - (0.5 - mod((a - pa) * Na / TAU, 1)) * TAU / Nb;
}

export function layoutTrain() {
  const { m, N, dirs } = CFG.train, g = [{ N: N[0], r: m * N[0] / 2, x: 0, y: 0, phase: 0, ratio: 1 }];
  for (let i = 1; i < N.length; i++) {
    const p = g[i - 1], a = dirs[i - 1] * Math.PI / 180, r = m * N[i] / 2, d = p.r + r;
    g.push({ N: N[i], r, x: p.x + d * Math.cos(a), y: p.y + d * Math.sin(a),
             phase: meshPhase(p.phase, p.N, N[i], a), ratio: -p.ratio * p.N / N[i] });
  }
  return g;
}

export const trainAngle = (g, scrollY) => g.phase + g.ratio * CFG.train.k * scrollY;

// Fixed geometry of one station (press above a plate, rack and gears below) for plate width W.
export function stationGeom(W) {
  const s = CFG.st, m = s.m, rp = m * s.Np / 2, rd = m * s.Nd / 2, P = Math.PI * m;
  const pitchY = s.rackBody + 1.25 * m, px = W / 2, py = pitchY + rp, a = s.dirD * Math.PI / 180;
  const phaseP = -Math.PI / 2; // a pinion tooth points up into a rack gap at rest
  const wp = CFG.tooth * P / 2, t = Math.tan(PA);
  return { W, m, rp, rd, P, pitchY, px, py, dx: px + (rp + rd) * Math.cos(a), dy: py + (rp + rd) * Math.sin(a),
           phaseP, phaseD: meshPhase(phaseP, s.Np, s.Nd, a), ratioD: -s.Np / s.Nd,
           rack: { c0: px + P / 2 - P * Math.ceil((px + P / 2) / P), wt: wp - m * t, wr: wp + 1.25 * m * t, tip: s.rackBody + 2.25 * m },
           slide: Math.min(s.slideMax, s.slideFrac * W) };
}

// Rack tooth centres in rack-local x, kept inside the plate width.
export function rackTeeth(G) {
  const xs = [];
  for (let x = G.rack.c0; x <= G.W; x += G.P) if (x - G.rack.wr >= 0 && x + G.rack.wr <= G.W) xs.push(x);
  return xs;
}

// 0 before a plate's motion, 1 once it rests. Monotone in scrollY.
// maxScroll: if the page ends before a plate's motion would finish, the motion is compressed to finish there.
export function progress(top, scrollY, vh, maxScroll = Infinity) {
  const s0 = top - CFG.st.start * vh, s1 = Math.min(s0 + CFG.st.span * vh, maxScroll);
  return s1 <= s0 ? 1 : clamp((scrollY - s0) / (s1 - s0), 0, 1);
}

// Crank-slider: crank pin offset and piston pin height for crank angle phi (0 = top dead centre).
export const crankPin = phi => ({ x: CFG.st.crank.R * Math.sin(phi), y: CFG.st.crank.cy - CFG.st.crank.R * Math.cos(phi) });
export function pistonPin(phi) {
  const { x, y } = crankPin(phi);
  return y + Math.sqrt(CFG.st.crank.L ** 2 - x * x);
}

// Everything that moves in a station, for progress p.
export function stationState(p, G) {
  const s = CFG.st, X = -G.slide * (1 - smoother(p / s.split));
  const phi = TAU * clamp((p - s.split) / (1 - s.split), 0, 1);
  const thetaP = X / G.rp, y = pistonPin(phi); // rack travel X turns the pinion X / r
  return { X, phi, thetaP, thetaD: G.ratioD * thetaP, y,
           ink: smoother((phi - 0.8 * Math.PI) / (0.2 * Math.PI)) }; // ink is full exactly at the strike
}
