// The gantry System (docs/adr/0004): job logic, pose and markup, split out of backdrop.js. It has no Progress: it is fed
// each frame by the page plays list ([{i, kind, p, t0, bed, top}] in viewport px) plus host geometry, outside the Director.
import { CFG, labels as LB } from "./cfg.js";
import { fx, rivets, clamp, clamp01, smoother, gearSVG } from "./svg.js";
import { ram as ramPart } from "./plant.js";
import { HEADS } from "./heads.js";
import { PRINT_END } from "./page.js";

const W = CFG.works, GN = W.gantry, PH = GN.phases;
export const KINDS = Object.keys(HEADS); // the magazine's order

// ---- the gantry (design/G4.md §4): pure geometry, job logic and pose ----
// Band geometry in px (× gs). x_s: the pick station; q: the magazine pitch, shrunk on phones so the rack stays left of the
// engine unit; c_pick/c_park: cable paid out with the hook in a machine's eye / just above it; band: the lowest hanging
// machine's bottom; floor: on narrow screens the set-down stays above the controls row (labels.band).
export function gantryGeo(vw, vh, lane, narrow) {
  const gs = narrow || vh < GN.vhFull ? GN.small : 1, u = v => v * gs, S = u(GN.icon), pad = W.lanePad;
  const x_s = narrow ? lane.x1 + pad + S / 2 : lane.x0 - pad - S / 2;
  const size = narrow ? W.engine.sizeNarrow : W.engine.size, engine = { x: vw - W.engine.inset - size, y: (GN.y + GN.beam) * gs + W.engine.inset, size };
  const q = Math.min(u(GN.pitch), (engine.x - 4 - S / 2 - x_s) / 5);
  const y_c = u(GN.yc), hook = u(GN.hook), peg = u(GN.peg), lift = u(GN.lift), eye = 5 * S / 64, c_pick = peg - hook - y_c;
  const r_d = u(GN.drum), r_p = u(GN.pinion.m * GN.pinion.N / 2), p = Math.PI * GN.pinion.m, px = -13; // pinion at trolley x −13 (unit)
  return { vw, vh, narrow, gs, S, q, x_s, y_c, hook, peg, lift, eye, c_pick, c_park: c_pick - lift, band: peg - eye + S, track: u(GN.track),
           r_d, r_p, engine, floor: narrow ? vh - LB.band - 12 * gs : Infinity,
           serveT: GN.serve * CFG.core.play.T / PRINT_END,
           // the pinion's tooth sits in a rack space at the top contact: θp = φ0 − X/r_p (rolling without slip)
           phi0: -Math.PI / 2 + (.75 * p - (px - GN.drum)) / (GN.pinion.m * GN.pinion.N / 2), rackP: p, pinX: px };
}
const kIdx = kind => Math.max(0, KINDS.indexOf(kind));
const playOf = (run, plays) => plays.find(p => p.i === run.i && p.t0 === run.t0);
export const gantryRest = (geo, k = 0) => ({ run: null, ret: null, ghost: null, lastI: -1, m: geo.x_s - k * geo.q });
const progress = (run, plays, t) => run.type === "stage" ? Math.min(PH.carry, Math.max(0, (t - run.t0) / run.T))
  : (p => p ? clamp01(p.p / GN.serve) : run.v)(playOf(run, plays));
const topOf = p => p.top ?? p.bed[1];
function targetOf(run, plays, geo) {
  if (run.type === "stage") return { x: run.xt, base: GN.stage.wait * geo.vh };
  const p = playOf(run, plays) ?? run.last;
  return { x: p.bed[0], base: Math.min(clamp(topOf(p) + GN.sit * geo.S, geo.band + geo.S, geo.vh - .25 * geo.S), geo.floor) };
}
// The cable that puts a hanging machine's base (its 64-unit box bottom) at y.
export const cableFor = (base, geo) => base - geo.y_c - geo.hook + geo.eye - geo.S;
// A carry from (X0, c0) toward (Xt, ct): a smootherstep of the whole path, its length capped so the peak speed
// (1.875 × length / dur) stays ≤ vmax; recomputed each frame from the current target, so the pose stays continuous.
function carry(X0, c0, Xt, ct, a, dur) {
  const dX = Xt - X0, dc = ct - c0, L = Math.hypot(dX, dc), cap = GN.vmax * dur / 1.875, f = L > cap ? cap / L : 1, k = f * smoother(a);
  return [X0 + dX * k, c0 + dc * k];
}
function runPose(run, v, tg, geo) {
  const { x_s, c_park, c_pick, q } = geo, mk = x_s - run.k * q, T = run.type === "stage" ? run.T : geo.serveT;
  const sm = (a, b, u) => a + (b - a) * smoother(u), seg = (a, b) => clamp01((v - a) / (b - a)), ct = cableFor(tg.base, geo);
  const fade = run.type === "job" ? 1 - smoother(seg(PH.carry, 1)) : 1;
  if (run.pre) { const [X, c] = carry(run.X0, run.c0, tg.x, ct, seg(0, PH.carry), PH.carry * T); return { X, c, m: run.m0, o: fade }; }
  if (v < PH.shuttle) { const a = seg(0, PH.shuttle); return { X: sm(run.X0, x_s, a), c: sm(run.c0, c_park, a), m: sm(run.m0, mk, a), o: null }; }
  if (v < PH.pick) return { X: x_s, c: sm(c_park, c_pick, seg(PH.shuttle, PH.pick)), m: mk, o: null };
  if (v < PH.lift) return { X: x_s, c: sm(c_pick, c_park, seg(PH.pick, PH.lift)), m: mk, o: 1 };
  const [X, c] = carry(x_s, c_park, tg.x, ct, seg(PH.lift, PH.carry), (PH.carry - PH.lift) * T);
  return { X, c, m: mk, o: fade };
}
// The pose at time t: trolley X, cable c, magazine x m, ram extension e, the carried machine {k, o} and the ghost
// {k, X, c, o} (or null), each slot's opacity, the pinion and drum angles. Pure in its arguments.
export function gantryPose(st, plays, t, geo) {
  const { x_s, c_park, q } = geo, slots = KINDS.map(() => 1);
  let X = x_s, c = c_park, m = st.m, carried = null;
  if (st.run) {
    const r = runPose(st.run, progress(st.run, plays, t), targetOf(st.run, plays, geo), geo);
    ({ X, c, m } = r);
    if (r.o !== null) { carried = { k: st.run.k, o: r.o }; slots[st.run.k] = 0; }
  } else if (st.ret) {
    const a = smoother((t - st.ret.tEnd) / GN.ret);
    X = st.ret.X1 + (x_s - st.ret.X1) * a; c = st.ret.c1 + (c_park - st.ret.c1) * a; m = st.ret.m;
    if (st.ret.out) slots[st.ret.k] = smoother((t - st.ret.tEnd - (GN.ret - GN.refill)) / GN.refill);
  }
  const go = st.ghost ? 1 - smoother((t - st.ghost.tStart) / GN.ghost) : 0;
  return { X, c, m, e: clamp01((m - (x_s - 5 * q)) / (5 * q)), carried, slots,
           ghost: go > 0 ? { k: st.ghost.k, X: st.ghost.X, c: st.ghost.c, o: go } : null,
           thP: geo.phi0 - X / geo.r_p, thD: c / geo.r_d };
}
// One step of the job logic (§4.3, §4.3a): newest play wins; a play first seen past gantry.start gets no delivery; an
// interrupted carry becomes a ghost; a delivered or abandoned job returns to the pick station; then the next page's
// machine is staged at mid-height. ctx: kinds (each page's machine) and xs (each page's centre x). Pure: returns a new state.
export function gantryStep(st, plays, t, geo, { kinds = [], xs = [], motion = true, stage = true } = {}) {
  if (!motion) return gantryRest(geo, 0);
  const cur = gantryPose(st, plays, t, geo), n = { ...st };
  if (n.ghost && t - n.ghost.tStart >= GN.ghost) n.ghost = null;
  if (n.ret && t - n.ret.tEnd >= GN.ret) { n.m = n.ret.m; n.ret = null; }
  const ghostOf = () => { if (cur.carried && cur.carried.o > 0) n.ghost = { k: cur.carried.k, X: cur.X, c: cur.c, tStart: t }; };
  const end = ghost => { if (ghost) ghostOf(); n.ret = { tEnd: t, X1: cur.X, c1: cur.c, m: cur.m, k: n.run.k, out: !!cur.carried }; n.run = null; };
  const start = p => {
    const k = kIdx(p.kind), pre = !!(n.run && n.run.type === "stage" && n.run.k === k && cur.carried);
    if (!pre) ghostOf();
    n.run = { type: "job", i: p.i, k, t0: p.t0, X0: cur.X, c0: cur.c, m0: cur.m, pre, v: clamp01(p.p / GN.serve), last: p };
    n.ret = null;
  };
  const cand = plays.reduce((a, p) => !a || p.t0 > a.t0 ? p : a, null);
  if (n.run?.type === "job") {
    const p = playOf(n.run, plays);
    if (!p) { n.lastI = Math.max(n.lastI, n.run.i); end(true); }
    else if (cand.t0 > n.run.t0 && cand.p <= GN.start) start(cand);
    else if (p.p / GN.serve >= 1) { n.lastI = Math.max(n.lastI, n.run.i); end(false); }
    else n.run = { ...n.run, v: p.p / GN.serve, last: p };
  } else if (cand && cand.p <= GN.start) start(cand);
  if (n.run?.type === "stage") { // a later page played without a delivery: this stage is stale
    const mx = plays.reduce((a, p) => Math.max(a, p.i), -1);
    if (mx >= n.run.i) { n.lastI = mx; end(true); }
  }
  if (stage && !n.run && !n.ret && n.lastI + 1 < kinds.length) {
    // the stage lasts long enough for its capped carry to reach .55·vh (≥ stage.T): no machine waits short of the spot
    const i = n.lastI + 1, xt = xs[i] ?? geo.vw / 2, L = Math.hypot(xt - geo.x_s, cableFor(GN.stage.wait * geo.vh, geo) - geo.c_park);
    n.run = { type: "stage", i, k: kIdx(kinds[i]), t0: t, X0: cur.X, c0: cur.c, m0: n.m, xt, pre: false,
              T: Math.max(GN.stage.T, 1.875 * L / (GN.vmax * (PH.carry - PH.lift))) };
  }
  return n;
}

// Gantry markup, in unit space (gs = 1) inside a scale(gs) group: magazine (rear), ram, runway with its rack, trolley
// (pinion, drum, cable, hook block), the carried machine and the ghost. Machines are <use>s of one symbol per kind.
export function gantrySVG(geo) {
  const g = geo.gs, U = v => v / g, S = GN.icon, q = U(geo.q), xs = U(geo.x_s), Wd = U(geo.vw) + 40, pk = GN.peg, eye = 5 * S / 64;
  const slot = j => `translate(${fx(j * q - S / 2)} ${fx(pk - eye)}) scale(${fx(S / 64)})`;
  const ram = ramPart("gn-ram", { ...CFG.plant.ram, stroke: 5 * q, name: "ram" });
  const mag = `<g class="gn-mag" data-label="gantry · rack"><path class="gn-track" d="M-2000 ${GN.track}H${fx(xs + q / 2 + 4)}"/>` +
    `<g data-wk="gn-mag" transform="translate(${fx(U(geo.x_s))} 0)"><rect class="gn-carriage" x="${fx(-q / 2)}" y="${GN.track}" width="${fx(6 * q)}" height="3" rx="1"/>` +
    KINDS.map((k, j) => `<path class="gn-peg" d="M${fx(j * q)} ${GN.track + 3}V${pk - 1}"/>` +
      `<g data-label="gantry · rack · ${k}"><use href="#gn-i-${k}" data-wk="gn-slot${j}" transform="${slot(j)}"/></g>`).join("") + `</g></g>`;
  const ramG = `<g data-label="gantry · ram" transform="translate(${fx(xs - 5 * q - q / 2)} ${GN.track + 1.5})">${ram.svg}</g>`;
  const rivs = Array.from({ length: Math.ceil(Wd / 48) }, (_, i) => [24 + 48 * i, GN.y + GN.beam / 2]);
  const runway = `<rect class="gn-beam" x="0" y="${GN.y}" width="${fx(Wd)}" height="${GN.beam}"/>${rivets(rivs, 1.1)}` +
    `<path class="gn-rack" d="M0 ${fx(GN.y + GN.beam + .8)}H${fx(Wd)}" stroke-dasharray="${fx(geo.rackP / 2)} ${fx(geo.rackP / 2)}" data-label="gantry · runway"/>`;
  const pin = GN.pinion, rp = pin.m * pin.N / 2, py = GN.y + GN.beam + .8 + rp;
  const trolley = `<g data-wk="gn-trolley" data-label="gantry · trolley"><rect class="gn-body" x="-24" y="${GN.y + GN.beam + 1}" width="34" height="15" rx="2"/>` +
    `<circle class="gn-wheel" cx="-19" cy="${GN.y + GN.beam - 2}" r="2.4"/><circle class="gn-wheel" cx="6" cy="${GN.y + GN.beam - 2}" r="2.4"/>` +
    `<g transform="translate(${geo.pinX} ${fx(py)})"><g data-wk="gn-pinion">${gearSVG(pin.N, pin.m, "st")}</g></g>` +
    `<g transform="translate(0 ${GN.yc})"><g data-wk="gn-drum"><circle class="gn-drum" r="${GN.drum}"/><path class="gn-spoke" d="M-4 0H4M0 -4V4"/></g></g>` +
    `<path class="gn-cable" d="M0 0V1" vector-effect="non-scaling-stroke" data-wk="gn-cable"/>` +
    `<g data-wk="gn-hook"><rect class="gn-hook" x="-3" y="0" width="6" height="${GN.hook}" rx="1"/></g></g>`;
  const mach = (key, label) => `<g${label ? ` data-label="${label}"` : ""}><use data-wk="${key}" href="#gn-i-${KINDS[0]}" opacity="0"/></g>`;
  return { ram, svg: mag + ramG + runway + trolley + mach("gn-carry", "gantry · carry") + mach("gn-ghost", "") };
}

