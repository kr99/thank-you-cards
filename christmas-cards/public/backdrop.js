// Background machinery and governor (component G, design/G.md r2; G4a design/G4a.md). Replaces B's stand-in; same API.
// A fixed svg.works behind main: three parallax layers of skeleton machinery (far: gear trains and copper pipes;
// mid: chain sprockets, cam and follower, flywheel on its stand; near: a gear trio and a small reduction pair),
// plus a fixed engine unit in the top-right corner, under the gantry runway (flywheel, ball governor, pressure gauge, steam valve).
// Drives: every train is "ys" and turns with the eased scroll Frame.y (θ0 = k·y, so meshing stays exact at any scroll);
// the flywheels and the governor run on the smoothed scroll velocity. P's idled engines and the set pieces tick over on
// their own (S.md §5), and the gantry runs on its own timer: both advance by frame steps clamped to core.dtMax.
// Motion off (Frame.still): one deterministic draw; after a moving frame it freezes that frame (D3 C2), else the rest pose
// at the current scroll (governor down, needle at 0, no puff).
// Numbers live in cfg.js (works). checks/backdrop.check.mjs tests this file.
// Corrections (2026-11-25): instead of gears turned by raw scrollY (jumped with notched wheels)
//   -> everything here reads B's eased Frame.y and a smoothed velocity, so it moves smoothly however the scroll arrives.
// Correction (2026-11-26, one line on purpose: backdrop.check 5a skips it): instead of clockwork clocks (wall-clock escapement, Roman-numeral dial) -> real steampunk machinery; the dial is a pressure gauge. "Clockwork" was an analogy.
// Corrections (2026-11-26, G4, design/G4.md r1.1):
//   instead of a gantry run by the scroll gap between pinned pages (§8's transit g) -> a gantry that serves each page's
//   play on the page's own timer: a ram indexes the machine rack, the crane picks the machine and lowers it onto the
//   incoming page, where the real print head takes over (§12.6);
//   instead of parts tucked at the screen edge on phones -> only short parts, placed across the width and seen in the
//   gaps between paragraphs, never in O's lane (critique P r1);
//   instead of the engine unit under B's tray strip -> under the gantry runway;
//   instead of a full-height hook drop inside the feed (peak ≈ 1,000 px/s) -> the next machine waits at mid-height (a
//   stage) and every carry is capped at gantry.vmax;
//   instead of restarting the engine puff with a layout read -> a class swap between two identical keyframes.
// Corrections (2026-11-26, S, design/S.md r1): instead of flat silhouette gears -> walls + engraving on every finished gear
//   and fixed sunlight on one gear per width; instead of mirrored clones flipping the fake light -> each instance's walls
//   and light are baked (lx ±1) and the mirror <use> sets MIRROR_VARS; instead of the tilted deck as a general style ->
//   exactly one crown drive (hero) and one deck engine (end), set pieces drawn once.
// Corrections (2026-11-26, G4-S impl r2, critique impl-G4-S-r1): instead of the stage, return and ghost on raw frame.t ->
//   a gantry clock of frame steps clamped to core.dtMax (no leap after a hidden tab); instead of a fixed 4 s stage that
//   waits short of .55·vh at wide widths -> the stage lasts as long as its capped carry needs.
// Correction (2026-11-26, G4-S r3, owner 11-25): instead of reading prefers-reduced-motion here (no stage, no idle) -> the
//   Motion switch alone: off = still frames (all static), on = stage, deliveries and idle all run, whatever the device says.
// Corrections (2026-11-26, G4-S impl): instead of capping X and c separately (G4 §4.3a) -> one cap on the combined hook
//   path (so √(Ẋ² + ċ²) ≤ vmax, check 31); instead of a full-pitch magazine on every phone -> the pitch shrinks so the
//   rack stays clear of the engine unit at 360 px (check 23); instead of reset() zeroing run (G4 §3.4) -> still frames
//   zero it, so a late-restore reseed doesn't jump the flywheel (check 4b).
// Corrections (2026-11-26, D3 C2, design/D3.md §2, critique design-D3-r2): instead of a still frame snapping the works to
//   rest (reset(); run = 0) -> after a moving frame, Off freezes in place: the still frame redraws the last moving frame's
//   s whole (y, run, idle phases, gantry, dim, governor), only the speeds drop to 0 (vs, acc, the parts' halt()), and the
//   drawn governor speed is held (hold) and eases down from there on the next start, so the press changes no pixel (X12);
//   a still frame with no moving frame since build/reset (Off as the start state) is today's rest pose;
//   instead of the placement living only in markup -> built.placed / built.pipes and state.s expose it for the 3D view.
// Correction (2026-11-27, D3 C3, critique impl-D3-C1C2 nit): instead of a rebuild in Off redrawing the old frozen frame (a
//   gantry posed for the old geometry) -> build() drops it, so that still frame is the rest pose for the new size.
import { CFG, labels as LB } from "./cfg.js";
import { layoutTrain, gearAngle, gearSVG, wheelSVG, deg, fx, rivets, TAU, RAD, mod, clamp, clamp01, polar, smoother, approach, pressureDial,
         gearGeom, wheelGeom, finishGear, finishDefs, MIRROR_VARS } from "./svg.js";
import { MAKE, unit, vessel, pipeRun, ram as ramPart, puffClass } from "./plant.js";
import { HEADS, headIcon } from "./heads.js";
import { laneOf } from "./placer.js";
import { KINDS, gantryGeo, gantryRest, gantryPose, gantryStep, gantrySVG } from "./gantry.js";

const W = CFG.works, GN = W.gantry, PH = GN.phases;
const LAYERS = Object.keys(W.layers);
export { KINDS, gantryGeo, gantryRest, gantryPose, gantryStep, cableFor } from "./gantry.js"; // the gantry System lives in gantry.js (docs/adr/0004)

// ---- pure motion ----

// One frame of exponential smoothing toward raw over dt seconds (time constant tau); frame-rate independent.
// (v3 nits, arch C1: svg.js's approach, the one copy; the name stays for the checks and callers.)
export const smoothVel = approach;

// Parallax offset of a layer's tile pair: in (−tile, 0], wrapping every tile/rate px of scroll.
export const parallax = (ys, rate, tile) => -mod(ys * rate, tile);

// Ball governor at flywheel speed w (rad/s): conical pendulum cos φ = (w0/w)², clamped to phi (deg);
// needle = share of the gauge (0..1, full scale at gauge.max px/s of smoothed scroll).
export function governor(w, { phi: [lo, hi], w0 } = W.governor) {
  const s = Math.abs(w), c = s > 0 ? Math.min(1, (w0 / s) ** 2) : 1;
  return { phi: clamp(Math.acos(c), lo * RAD, hi * RAD), needle: clamp(s / (W.flywheel.k * W.gauge.max), 0, 1) };
}

// Steam puff gate: fires when speed rises through v, but not within cooldown s of the last puff. Mutates st.
export const puffState = () => ({ prev: 0, last: -Infinity });
export function puffGate(st, speed, t, { v, cooldown } = W.puff) {
  const fire = st.prev < v && speed >= v && t - st.last >= cooldown;
  st.prev = speed;
  if (fire) st.last = t;
  return fire;
}

// Open chain loop round two sprockets of pitch radius r1 (at the origin) and r2 (about `span` px away in direction
// a), both turning the same way. The centre distance D is solved so the loop is a whole number n of pitches p (no
// dash seam). The path runs clockwise on screen from sprocket 1's outer tangent point. Link centres sit at
// s0 + j·p − off along it; off(θ1) = off0 − r1·θ1 keeps them on sprocket 1's teeth (tooth 0 at angle θ1), and
// sprocket 2 at ph2 + θ1·r1/r2 keeps its teeth on them too (r1θ1 = r2θ2).
export function chainLoop(r1, r2, span, p, a, s0) {
  const len = D => { const b = Math.asin((r1 - r2) / D); return r1 * (Math.PI + 2 * b) + r2 * (Math.PI - 2 * b) + 2 * Math.sqrt(D * D - (r1 - r2) ** 2); };
  const n = Math.max(3, Math.round(len(span) / p));
  let lo = Math.abs(r1 - r2) + 1e-9, hi = span + n * p;
  for (let i = 0; i < 80; i++) { const m = (lo + hi) / 2; if (len(m) < n * p) lo = m; else hi = m; }
  const D = (lo + hi) / 2, b = Math.asin((r1 - r2) / D), T = Math.sqrt(D * D - (r1 - r2) ** 2);
  const C2 = polar(D, a), P1 = t => polar(r1, t), P2 = t => { const [x, y] = polar(r2, t); return [C2[0] + x, C2[1] + y]; };
  const a1s = a + Math.PI / 2 - b, a1e = a + 3 * Math.PI / 2 + b, a2s = a - Math.PI / 2 + b, a2e = a + Math.PI / 2 - b;
  const arc1 = r1 * (a1e - a1s), arc2 = r2 * (a2e - a2s), sA2 = arc1 + T, L = n * p;
  const pt = ([x, y]) => `${fx(x)} ${fx(y)}`;
  const d = `M${pt(P1(a1s))}A${fx(r1)} ${fx(r1)} 0 1 1 ${pt(P1(a1e))}L${pt(P2(a2s))}A${fx(r2)} ${fx(r2)} 0 0 1 ${pt(P2(a2e))}Z`;
  const lerp = (A, B, u) => [A[0] + (B[0] - A[0]) * u, A[1] + (B[1] - A[1]) * u];
  const pointAt = s => { // geometry only (for checks): the loop point at arc length s; on = sprocket 1, 2 or 0 (a strand)
    s = mod(s, L);
    if (s < arc1) return { on: 1, xy: P1(a1s + s / r1) };
    if (s < sA2) return { on: 0, xy: lerp(P1(a1e), P2(a2s), (s - arc1) / T) };
    if (s < sA2 + arc2) return { on: 2, xy: P2(a2s + (s - sA2) / r2) };
    return { on: 0, xy: lerp(P2(a2e), P1(a1s), (s - sA2 - arc2) / T) };
  };
  return { D, C2, L, n, d, pointAt, off0: s0 + r1 * a1s, ph2: a2s - (r1 * a1s + sA2) / r2 };
}

// A part with local box [x0, y0, x1, y1] at share yFrac of a tile T px tall: scale s (shrunk if it can't fit), its
// y, and dy for its mirrored clone half a tile away. Both stay inside [pad, T − pad], so the tile pair wraps seamlessly.
export function placePart([, y0, , y1], yFrac, T, scale, pad = W.pad) {
  const s = Math.min(scale, (T - 2 * pad) / (y1 - y0)), fit = y => clamp(y, pad - s * y0, T - pad - s * y1);
  const y = fit(yFrac * T);
  return { s, y, dy: fit(y + T / 2 - (y > T / 2 ? T : 0)) - y };
}

// ---- markup pieces (local coordinates) ----

// A rotating group (id wk-<key>, data-wk <key>) at (x, y), with optional walls before it and light after it.
const spin = (x, y, inner, key, back = "", over = "") =>
  `<g transform="translate(${fx(x)} ${fx(y)})">${back}<g class="spin" id="wk-${key}" data-wk="${key}">${inner}</g>${over}</g>`;
const at = (x, y, inner) => inner ? `<g transform="translate(${fx(x)} ${fx(y)})">${inner}</g>` : "";

const bboxOf = boxes => boxes.reduce((b, [x0, y0, x1, y1]) => [Math.min(b[0], x0), Math.min(b[1], y0), Math.max(b[2], x1), Math.max(b[3], y1)],
                                     [Infinity, Infinity, -Infinity, -Infinity]);
const WALL = 4 * CFG.gear.finish.walls.dx + 1; // box padding for the walls (px)

// One CFG train with whatever rides on its shafts (chain sprocket, cam), finished (S). face: the train's markup (cloned by
// the mirror); back(lx) and over(lx): its walls and light for an instance (lx −1 inside the mirror); writers.
function trainPart(spec, ti, sun) {
  const gears = layoutTrain(spec), tones = spec.tones ?? [], boxes = [], writers = [], over = [], defs = [], fin = [];
  const at_ = ([t, g]) => t === ti ? gears[g] : null;
  const angle = (g, s) => gearAngle(g, spec.k * s.y);
  const { chain: ch, cam } = W;
  let body = "";
  const finish = (key, geo, tone, x, y, opt = {}) => {
    const f = lx => finishGear(`wk-${key}`, geo, tone, { ...opt, lx });
    defs.push(...f(1).defs); fin.push({ x, y, f });
    return f(1).face;
  };
  gears.forEach((g, i) => {
    const key = `t${ti}g${i}`, sunny = sun.some(([t, j]) => t === ti && j === i);
    let inner = gearSVG(g.N, spec.m, tones[i] ?? "") + finish(key, gearGeom(g.N, spec.m), tones[i] ?? "", g.x, g.y, { sun: sunny });
    if (at_(ch.on) === g) inner += gearSVG(ch.teeth[0], ch.m, "st");
    if (at_(cam.on) === g) inner += `<g transform="translate(${fx(cam.e)} 0)">${wheelSVG(cam.R, "fe")}</g>`;
    body += spin(g.x, g.y, inner, key);
    writers.push([key, "transform", s => `rotate(${deg(angle(g, s))})`]);
    boxes.push([g.x - g.r - spec.m, g.y - g.r - spec.m, g.x + g.r + spec.m + WALL, g.y + g.r + spec.m + WALL]);
  });
  const host = at_(ch.on);
  if (host) { // chain from sprocket 1 (on the host shaft) to sprocket 2
    const p = Math.PI * ch.m, r1 = ch.m * ch.teeth[0] / 2, r2 = ch.m * ch.teeth[1] / 2, link = .58 * p;
    const loop = chainLoop(r1, r2, ch.span, p, ch.dir * RAD, link / 2), cx = host.x + loop.C2[0], cy = host.y + loop.C2[1];
    body += spin(cx, cy, gearSVG(ch.teeth[1], ch.m, "st") + finish(`t${ti}s2`, gearGeom(ch.teeth[1], ch.m), "st", cx, cy, { engrave: false }), `t${ti}s2`);
    writers.push([`t${ti}s2`, "transform", s => `rotate(${deg(loop.ph2 + angle(host, s) * r1 / r2)})`]);
    over.push(`<g transform="translate(${fx(host.x)} ${fx(host.y)})"><path class="wk-chain-band" d="${loop.d}"/>` +
      `<path class="wk-chain" d="${loop.d}" pathLength="${fx(loop.L)}" stroke-dasharray="${fx(link)} ${fx(p - link)}" data-wk="t${ti}chain"/></g>`);
    writers.push([`t${ti}chain`, "stroke-dashoffset", s => fx(mod(loop.off0 - r1 * angle(host, s), p))]);
    boxes.push([cx - r2 - ch.m - 3, cy - r2 - ch.m - 3, cx + r2 + ch.m + 3 + WALL, cy + r2 + ch.m + 3 + WALL]);
  }
  const shaft = at_(cam.on);
  if (shaft) { // flat-faced follower on the eccentric disc's top point: it sits at e·sin θ − R
    const top = shaft.y - cam.R - cam.e, gx = shaft.x;
    over.push(`<path class="wk-guide" d="M${fx(gx - 9)} ${fx(top - cam.rod * .55)}h18M${fx(gx - 9)} ${fx(top - cam.rod * .85)}h18"/>` +
      `<g transform="translate(${fx(gx)} ${fx(shaft.y - cam.R)})"><g data-wk="t${ti}rod">` +
      `<path class="wk-rod" d="M0 ${fx(-cam.rod)}V0"/><rect class="wk-foot" x="-9" y="-3" width="18" height="3"/></g></g>`);
    writers.push([`t${ti}rod`, "transform", s => `translate(0 ${fx(cam.e * Math.sin(angle(shaft, s)))})`]);
    boxes.push([gx - 10, top - cam.rod - 4, gx + 10, top]);
  }
  return { layer: spec.layer, x: spec.x, y: spec.y, narrow: spec.narrow ?? null, box: bboxOf(boxes), shapes: boxes, face: body + over.join(""), defs, writers,
           back: lx => fin.map(({ x, y, f }) => at(x, y, f(lx).back)).join(""), over: lx => fin.map(({ x, y, f }) => at(x, y, f(lx).over)).join(""),
           label: `works · gear train ${ti + 1}` };
}

// The scroll-speed flywheel on its A-frame stand (mid layer), finished.
function flywheelPart() {
  const f = W.flywheel, r = f.r, h = r + 18, geo = wheelGeom(r), fin = lx => finishGear("wk-fly", geo, "fe", { lx });
  const stand = `<path class="wk-stand" d="M${fx(-r * .7)} ${fx(h)}L-5 0H5L${fx(r * .7)} ${fx(h)}Z"/>` +
                `<rect class="plate-fe" x="${fx(-r * .9)}" y="${fx(h)}" width="${fx(r * 1.8)}" height="8" rx="2"/>` +
                rivets([[-r * .7, h + 4], [r * .7, h + 4]], 1.8);
  return { layer: f.layer, x: f.x, y: f.y, narrow: f.narrow ?? null, box: [-r - 2, -r - 2, r + 2 + WALL, h + 8], label: "works · flywheel",
           face: stand + spin(0, 0, wheelSVG(r, "fe") + fin(1).face, "fly"), defs: fin(1).defs, back: lx => fin(lx).back, over: () => "",
           writers: [["fly", "transform", s => `rotate(${deg(s.fly)})`]] };
}

// Every placed G part of the three layers: the CFG trains (with their riders) and the flywheel. sun: [train, gear] refs.
export const sceneParts = (sun = []) => [...W.trains.map((t, i) => trainPart(t, i, sun)), flywheelPart()];

// P's parts from works.plant (design/G4.md §3.1), as G parts. boiler: P's unit of receiver, pipe and mill engine.
function plantPart(item, i) {
  const id = `pl${i}`, o = { idle: !!item.idle };
  const part = item.make === "boiler"
    ? unit(id, "works · boiler house", [{ part: vessel(`${id}v`), x: 0, y: 0 }, { part: pipeRun(`${id}p`, [[40, 22], [123, 22], [123, 34]]), x: 0, y: 0 },
                                        { part: MAKE.mill(`${id}m`, o), x: 223, y: 56 }])
    : item.make === "pipe" ? MAKE.pipe(id, item.pts) : MAKE[item.make](id, o);
  return { ...part, layer: item.layer, x: item.x, y: item.y, narrow: item.narrow ?? null, face: part.svg, defs: [], back: () => "", over: () => "" };
}
export const plantParts = () => W.plant.map(plantPart);

// A copper pipe the full tile height (so the wrap is seamless), with flanges and a branch to a valve wheel (wide only).
function pipeSVG(x, T, s, inward) {
  const w = 12 * s, flange = y => `<rect class="wk-flange" x="${fx(x - w)}" y="${fx(y - 3 * s)}" width="${fx(2 * w)}" height="${fx(6 * s)}"/>` +
    rivets([[x - .65 * w, y], [x + .65 * w, y]], 1.4 * s);
  const by = .52 * T, bx = x + inward * 46 * s;
  return `<path class="wk-pipe" stroke-width="${fx(w)}" d="M${fx(x)} 0V${fx(T)}M${fx(x)} ${fx(by)}H${fx(bx)}"/>` +
         `<path class="wk-pipe-hi" stroke-width="${fx(w * .25)}" d="M${fx(x - w * .2)} 0V${fx(T)}"/>` +
         [.18, .52, .86].map(f => flange(f * T)).join("") +
         `<g transform="translate(${fx(bx)} ${fx(by)}) scale(${fx(s)})">${wheelSVG(9, "cu")}</g>`;
}

// The engine unit in a 100×100 box: flywheel (finished), ball governor, gauge, steam valve and its puff.
function engineSVG() {
  const L = W.governor.L, arm = side => `<g transform="translate(70 30)"><g data-wk="arm${side}">` +
    `<path class="wk-rod" d="M0 0V${fx(L)}"/><circle class="wk-ball" cy="${fx(L)}" r="5"/></g></g>`;
  const fin = finishGear("wk-efly", wheelGeom(22), "fe");
  return { defs: fin.defs, svg: `<rect class="plate-fe" x="2" y="90" width="96" height="8" rx="2"/>${rivets([[8, 94], [92, 94]], 1.6)}` +
    `<path class="wk-stand" d="M14 90L26 70H34L46 90Z"/>` +
    spin(30, 66, wheelSVG(22, "fe") + fin.face, "efly", fin.back) +
    `<path class="wk-spindle" d="M70 24V90"/>` +
    `<g data-wk="sleeve"><rect class="wk-sleeve" x="66" y="58" width="8" height="6" rx="1"/></g>` + arm("L") + arm("R") +
    `<circle class="hub" cx="70" cy="30" r="3"/>` +
    `<g transform="translate(24 24)">${pressureDial(19, W.gauge, W.puff.v / W.gauge.max)}<g data-wk="needle"><path class="wk-needle" d="M0 3V-15"/></g><circle class="hub" r="2"/></g>` +
    `<path class="wk-pipe" stroke-width="5" d="M88 90V14"/><rect class="wk-flange" x="83" y="11" width="10" height="4"/>` +
    `<g class="wk-steam" data-wk="steam" transform="translate(88 10)"><circle r="4"/><circle r="5"/><circle r="3.5"/></g>` };
}

// ---- the backdrop ----
export function createBackdrop(svg) {
  const doc = svg.ownerDocument;
  let els = [], built = null, vs = 0, acc = 0, run = 0, puff = puffState(), pn = 0, parts = [], sets = [], geo = null, gst = null;
  let kinds = [], xs = [], anchors = null, warned = false, gt = 0;
  let live = null, hold = 0; // live: the last moving frame's s (Off redraws it); hold: governor speed held from Off (rad/s)
  let stale = false; // D3 C4 fix: anchors that came while frozen (Off); the sets move to them on the next moving frame

  // Set pieces (S.md §3.3): placed at their anchor scroll yA, clear of the layer's tile boxes there, O's lane, the gantry
  // band and the engine unit. screen y = A − rate·y, clamped off screen so the dirty check stops writing.
  function placeSets() {
    const { vw, vh, T, narrow, lane, margin, boxes } = built, pad = W.lanePad, lo = lane.x1 + pad, hi = vw - lane.x1 - pad;
    const page1 = anchors?.boxes?.[0]?.top ?? vh, lastB = anchors?.boxes?.length ? anchors.boxes.at(-1).top + anchors.boxes.at(-1).h : null;
    const maxY = anchors?.maxY ?? 0, floor = vh - LB.band - 12, eng = [geo.engine.x - 4, 0, vw, geo.engine.y + geo.engine.size + 4];
    for (const p of sets) {
      const { spec } = p, [b0, b1, b2, b3] = p.part.box, w = b2 - b0, h = b3 - b1, rate = W.layers[spec.layer].rate;
      const yA = spec.anchor === "end" ? maxY : 0, off = -mod(yA * rate, T);
      const others = boxes[spec.layer].flatMap(([x0, y0, x1, y1]) => [0, T, -T].map(d => [x0, y0 + off + d, x1, y1 + off + d]));
      const free = ([x0, y0, x1, y1]) => y0 >= geo.band + 4 && y1 <= vh - 4 && x0 >= 2 && x1 <= vw - 2 &&
        !(x1 > eng[0] && x0 < eng[2] && y0 < eng[3]) &&
        !others.some(o => x0 < o[2] + 4 && x1 > o[0] - 4 && y0 < o[3] + 4 && y1 > o[1] - 4) &&
        !(x0 < lane.x1 + pad && x1 > lane.x0 - pad) && !(x0 < vw - lane.x0 + pad && x1 > vw - lane.x1 - pad);
      const boxAt = (cx, cy, sc) => [cx - sc * w / 2, cy - sc * h / 2, cx + sc * w / 2, cy + sc * h / 2];
      let pick = null, sc;
      if (!narrow) {
        sc = Math.min(1, (lane.x0 - pad - 8) / w);
        const sides = spec.wide.side === "left" ? [1, -1] : [-1, 1], cy0 = spec.target * vh;
        const cxOf = sd => { const room = lane.x0 - pad, c = clamp(spec.wide.x * margin, sc * w / 2 + 4, room - sc * w / 2); return sd > 0 ? c : vw - c; };
        for (const dy of [0, .05, -.05, .1, -.1, .15, -.15, .2, -.2, .25, -.25, .3, -.3]) {
          for (const sd of sides) { const b = boxAt(cxOf(sd), cy0 + dy * vh, sc); if (free(b)) { pick = b; break; } }
          if (pick) break;
        }
        pick ??= boxAt(cxOf(sides[0]), cy0, sc);
      } else {
        const cx = (lo + hi) / 2, top0 = geo.band + 12;
        if (spec.narrow.above) {
          const bot = Math.min(page1 - yA * 1 - spec.narrow.gap, floor);
          sc = Math.min(W.narrowScale, (bot - top0) / h, (hi - lo) / w);
          for (let yb = bot; yb - sc * h >= top0; yb -= 8) { const b = boxAt(cx, yb - sc * h / 2, sc); if (free(b)) { pick = b; break; } }
          pick ??= boxAt(cx, bot - sc * h / 2, sc);
        } else {
          const top = lastB === null ? vh : lastB - maxY + spec.narrow.gap;
          sc = Math.min(W.narrowScale, (floor - top) / h, (hi - lo) / w);
          if (sc > 0) for (let yt = top; yt + sc * h <= floor; yt += 8) { const b = boxAt(cx, yt + sc * h / 2, sc); if (free(b)) { pick = b; break; } }
          pick ??= boxAt(cx, top + Math.max(0, sc) * h / 2, Math.max(0, sc));
        }
      }
      const minSc = spec.narrow.min ?? .45;
      p.sc = sc; p.hidden = !(sc >= minSc);
      p.x = pick[0] - sc * b0; p.A = pick[1] - sc * b1 + rate * yA; p.rate = rate; p.yA = yA;
      p.lo = -sc * b3 - 20; p.hi = vh - sc * b1 + 20; p.box = pick;
    }
    for (const w of els) if (w.set) w.last = null; // rewrite the set pieces on the next draw
    stale = false;
  }

  function build(vw, vh) {
    live = null; // D3 C3 (critique impl-D3-C1C2 nit): a rebuild while Off draws the rest pose for the new geometry, not the old frozen gantry
    const win = doc.defaultView, col = parseFloat(win?.getComputedStyle?.(doc.documentElement).getPropertyValue("--col")) || 620; // tokens.css --col
    const narrow = vw < col + W.wide, colW = doc.querySelector("main")?.offsetWidth || Math.min(vw, col + 32);
    const margin = Math.max(0, (vw - colW) / 2), T = W.tile * vh, scale = narrow ? W.narrowScale : 1;
    const lane = laneOf(vw) ?? { x0: margin, x1: margin }, pad = W.lanePad, lo = lane.x1 + pad, hi = vw - lane.x1 - pad;
    geo = gantryGeo(vw, vh, lane, narrow);
    if (!kinds.length) kinds = [...doc.querySelectorAll("main [data-machine]")].map(el => HEADS[el.dataset.machine] ? el.dataset.machine : KINDS[0]);
    const sun = CFG.gear.finish.sun[narrow ? "narrow" : "wide"];
    parts = [...sceneParts(sun), ...plantParts()];
    const tiles = Object.fromEntries(LAYERS.map(k => [k, ""])), boxes = Object.fromEntries(LAYERS.map(k => [k, []])), defs = new Set(), shown = [];
    const shapes = Object.fromEntries(LAYERS.map(k => [k, []])); // per item: its gears' boxes (a train's bbox is mostly air)
    const placed = [], pipes = []; // for the 3D view: each shown part's translate (ox, y), scale s, mirror (x' = vw − x, + dy)
    parts.forEach((part, i) => { // each shown part plus a mirrored clone on the other side, half a tile away: no extra writes
      const pl = narrow ? part.narrow : part.x == null ? null : { x: part.x, y: part.y };
      if (!pl) return;
      shown.push(part);
      const [b0, b1, b2, b3] = part.box, { s, y, dy } = placePart(part.box, pl.y, T, scale), hw = s * (b2 - b0) / 2, bc = s * (b0 + b2) / 2;
      let cx;
      if (narrow) cx = lo + hw + pl.x * (hi - lo - 2 * hw);
      else if (pl.x >= 0) cx = Math.min(pl.x * margin, lane.x0 - pad - hw);
      else cx = Math.max(vw + pl.x * margin, vw - lane.x0 + pad + hw);
      const ox = cx - bc, pt = `translate(${fx(ox)} ${fx(y)}) scale(${fx(s)})`;
      placed.push({ i, part, label: part.label, layer: part.layer, ox, y, s, dy });
      part.defs.forEach(d => defs.add(d));
      tiles[part.layer] += `<g data-label="${part.label}"><g id="wk-p${i}" transform="${pt}">${part.back(1)}<g id="wk-p${i}f">${part.face}</g>${part.over(1)}</g>` +
        `<g transform="translate(${fx(vw)} ${fx(dy)}) scale(-1 1)"><g transform="${pt}">${part.back(-1)}<use href="#wk-p${i}f" style="${MIRROR_VARS}"/>${part.over(-1)}</g></g></g>`;
      const box = [ox + s * b0, y + s * b1, ox + s * b2, y + s * b3];
      boxes[part.layer].push(box, [vw - box[2], box[1] + dy, vw - box[0], box[3] + dy]);
      const sub = (part.shapes ?? [part.box]).map(([a, b, c, d]) => [ox + s * a, y + s * b, ox + s * c, y + s * d]);
      shapes[part.layer].push({ label: part.label, rects: sub }, { label: `${part.label} (mirror)`, rects: sub.map(([a, b, c, d]) => [vw - c, b + dy, vw - a, d + dy]) });
    });
    if (!narrow) for (const p of W.pipes) {
      const x = p.x < 0 ? vw - Math.abs(p.x) * margin : p.x * margin, inward = p.x < 0 ? -1 : 1;
      tiles[p.layer] += pipeSVG(x, T, scale, inward);
      pipes.push({ layer: p.layer, x, T, s: scale, inward });
    }
    sets = W.sets.map((spec, j) => ({ spec, part: MAKE[spec.make](`set${j}`), key: `set-${spec.make}` }));
    const setSVG = k => sets.filter(p => p.spec.layer === k).map(p =>
      `<g data-label="${p.part.label}" data-wk="${p.key}-vis"><g data-wk="${p.key}">${p.part.svg}</g></g>`).join("");
    const layers = LAYERS.map(k => `<g class="wk-layer ${k}" opacity="${W.layers[k].o}"><g data-wk="slide-${k}">` +
      `<g id="wk-${k}">${tiles[k]}</g><use href="#wk-${k}" y="${fx(T)}"/></g>${setSVG(k)}</g>`).join("");
    const eng = engineSVG(), gn = gantrySVG(geo);
    eng.defs.forEach(d => defs.add(d));
    const icons = KINDS.map(k => `<g id="gn-i-${k}" class="hi">${headIcon(k)}</g>`).join("");
    svg.removeAttribute("viewBox"); // user units are CSS px, so a taller window doesn't rescale the drawing
    svg.classList.toggle("narrow", narrow);
    svg.innerHTML = finishDefs() + `<defs>${[...defs].join("")}${icons}</defs>` + `<g data-wk="layers">${layers}</g>` +
      `<g class="wk-gantry" data-wk="gantry"><g transform="scale(${fx(geo.gs)})">${gn.svg}</g></g>` +
      `<g class="wk-engine" data-wk="engine" data-label="works · engine">${eng.svg}</g>`;
    const g = geo.gs, U = v => v / g, S = GN.icon, eye = 5 * S / 64;
    const mt = (X, c) => `translate(${fx(U(X) - S / 2)} ${fx(GN.yc + U(c) + GN.hook - eye)}) scale(${fx(S / 64)})`;
    const href = k => `#gn-i-${KINDS[k]}`, gate = p => () => p.vis && !p.hidden;
    const writers = [...shown.flatMap(p => p.writers),
      ...LAYERS.map(k => [`slide-${k}`, "transform", s => `translate(0 ${fx(parallax(s.y, W.layers[k].rate, T))})`]),
      ["layers", "opacity", s => fx(s.dim * (narrow ? W.opacity.narrow : 1))],
      ...sets.flatMap(p => [
        [p.key, "transform", s => { const y = p.A - p.rate * s.y; p.vis = y > p.lo && y < p.hi; return `translate(${fx(p.x)} ${fx(clamp(y, p.lo, p.hi))}) scale(${fx(p.sc)})`; }, { set: true }],
        [`${p.key}-vis`, "visibility", () => p.hidden ? "hidden" : "visible", { set: true }],
        ...p.part.writers.map(w => [...w, { gate: gate(p) }])]),
      ["gantry", "opacity", s => fx(s.gdim * (narrow ? W.opacity.narrow : 1))],
      ["gn-trolley", "transform", s => `translate(${fx(U(s.gn.X) - GN.drum)} 0)`],
      ["gn-pinion", "transform", s => `rotate(${deg(s.gn.thP)})`],
      ["gn-drum", "transform", s => `rotate(${deg(s.gn.thD)})`],
      ["gn-cable", "transform", s => `translate(${GN.drum} ${GN.yc}) scale(1 ${fx(U(s.gn.c))})`],
      ["gn-hook", "transform", s => `translate(${GN.drum} ${fx(GN.yc + U(s.gn.c))})`],
      ["gn-mag", "transform", s => `translate(${fx(U(s.gn.m))} 0)`],
      ...KINDS.map((_, j) => [`gn-slot${j}`, "opacity", s => fx(s.gn.slots[j])]),
      ["gn-carry", "href", s => s.gn.carried ? href(s.gn.carried.k) : undefined],
      ["gn-carry", "transform", s => s.gn.carried ? mt(s.gn.X, s.gn.c) : undefined],
      ["gn-carry", "opacity", s => fx(s.gn.carried?.o ?? 0)],
      ["gn-ghost", "href", s => s.gn.ghost ? href(s.gn.ghost.k) : undefined],
      ["gn-ghost", "transform", s => s.gn.ghost ? mt(s.gn.ghost.X, s.gn.ghost.c) : undefined],
      ["gn-ghost", "opacity", s => fx(s.gn.ghost?.o ?? 0)],
      ...gn.ram.writers.map(([k, a, f]) => [k, a, s => f({ job: s.job })]), // the ram follows the magazine, also when still
      // top-right, under the gantry runway: clear of the bed's front face, E's folder (left) and F's arm at every size
      ["engine", "transform", () => `translate(${fx(geo.engine.x)} ${fx(geo.engine.y)}) scale(${fx(geo.engine.size / 100)})`],
      ["efly", "transform", s => `rotate(${deg(s.fly)})`],
      ["armL", "transform", s => `rotate(${deg(s.gov.phi)})`],
      ["armR", "transform", s => `rotate(${deg(-s.gov.phi)})`],
      ["sleeve", "transform", s => `translate(0 ${fx(-s.sleeve)})`],
      ["needle", "transform", s => `rotate(${fx(-135 + 270 * s.gov.needle)})`],
      ["steam", "class", () => puffClass("wk-steam", pn)]];
    els = writers.map(([key, attr, value, o = {}]) => ({ el: svg.querySelector(`[data-wk="${key}"]`), attr, value, last: null, ...o }));
    const missing = els.filter(w => !w.el);
    if (missing.length) throw new Error(`backdrop: no element for ${missing.map(w => w.attr).join(", ")}`);
    built = { vw, vh, T, narrow, lane, margin, boxes, shapes, lo, hi, placed, pipes };
    gst = gantryRest(geo, 0);
    placeSets();
  }

  // B's measure() hands over the pages' document boxes ({top, h, cx}), the last scroll stop and each page's machine.
  // frozen (Off or print): a frozen frame keeps its set pieces where they were drawn (Off is static); they re-place on leaving it.
  // (critique impl-D3-C4-PT nit: instead of a parameter named hold, shadowing the governor's hold -> frozen)
  function anchor(boxes, maxY, ks, frozen = false) {
    anchors = { boxes, maxY };
    if (ks?.length) kinds = ks;
    xs = boxes.map(b => b.cx);
    if (built) { if (frozen && live) stale = true; else placeSets(); }
  }

  function reset() {
    vs = acc = hold = 0; live = null;
    puff = puffState(); pn = 0;
    if (geo) gst = gantryRest(geo, 0);
    for (const p of [...parts, ...sets.map(q => q.part)]) p.reset?.();
  }

  // frame: B's Frame; scene = {focus, plays}: focus = max(ph.turn·(1 − s)) over the pages (1 while one is read at rest,
  // 0 in the gaps); plays = [{i, kind, p, t0, bed, top}] in viewport px, one per page now playing (the gantry serves them).
  function draw(frame, scene = {}) {
    const focus = clamp(typeof scene === "number" ? scene : scene?.focus ?? 0, 0, 1); // a bare number is the focus (G4a shim)
    if (!built) build(frame.vw, frame.vh);
    else if (frame.vh > W.grow * built.vh) build(built.vw, frame.vh); // a taller window would outgrow the tile pair
    let plays = scene?.plays ?? [];
    if (plays.some(p => p.top == null)) { // B-1 not landed: the page's bottom stands in for its top
      if (!warned) { warned = true; console.warn("backdrop: plays[i].top missing; using bed[1]"); }
      plays = plays.map(p => p.top == null ? { ...p, top: p.bed[1] } : p);
    }
    let s;
    if (frame.still && live) { // Off after a moving frame: freeze in place; the speeds drop to 0, the drawing doesn't
      hold = Math.max(hold, Math.abs(W.flywheel.k * vs));
      vs = acc = 0; puff.prev = 0;
      for (const p of [...parts, ...sets.map(q => q.part)]) p.halt?.();
      s = live;
    } else {
      if (frame.still) reset(); // no moving frame since build/reset (Off as the start state): the rest pose
      else {
        const prev = vs;
        vs = smoothVel(vs, frame.vel, frame.dt, W.velTau);
        if (Math.abs(vs) < W.velSnap) vs = 0;
        if (frame.dt > 0) acc = smoothVel(acc, (vs - prev) / frame.dt, frame.dt, W.accTau);
        run += W.flywheel.k * vs * frame.dt;
        if (puffGate(puff, Math.abs(vs), frame.t)) pn++; // restart the CSS keyframe by class swap (no layout read)
        gt += Math.min(Math.max(0, frame.dt || 0), CFG.core.dtMax); // the gantry's own time: a hidden tab resumes where it left off
        gst = gantryStep(gst, plays, gt, geo, { kinds, xs }); // still frames (Motion off) never step
        hold = smoothVel(hold, 0, frame.dt, W.velTau); // the governor eases down from where Off held it
        if (hold < W.flywheel.k * W.velSnap) hold = 0;
      }
      const gov = governor(Math.max(Math.abs(W.flywheel.k * vs), hold)), gn = gantryPose(gst, plays, gt, geo);
      s = { y: frame.y, run, fly: mod(run, TAU), vs, acc, t: frame.t, dt: frame.dt, still: !!frame.still, job: { ram: gn.e }, gov, gn,
            sleeve: .6 * W.governor.L * (Math.cos(W.governor.phi[0] * RAD) - Math.cos(gov.phi)),
            dim: W.opacity.gap + (W.opacity.read - W.opacity.gap) * focus, gdim: GN.o.gap + (GN.o.read - GN.o.gap) * focus };
      for (const p of parts) p.step?.(s);
      for (const p of sets) p.part.step?.(s);
      if (!frame.still) live = s;
    }
    if (stale && !(frame.still && live)) placeSets();
    for (const w of els) { // dirty-checked: only changed strings are written; a gated writer waits while its set piece is off screen
      if (w.gate && !w.gate()) continue;
      const v = w.value(s);
      if (v !== undefined && v !== w.last) { w.el.setAttribute(w.attr, v); w.last = v; }
    }
  }

  // state.s: the s last drawn (frozen in Off); vs, hold: the speeds (0 in Off, hold eases down after it)
  return { build, reset, draw, anchor, get state() { return { built, geo, gst, sets, parts, kinds, xs, s: live, vs, hold, run }; } };
}
