// Origami placement (component O): the lane beside the paragraphs, the origami switch, and the placer that carries each
// folded item from E's chute to its bracket beside the paragraph. The built placer is a swing-arm pick-and-place: a lead
// screw on the lane edge away from the gate carries a carriage; on it one swing link, with a claw hanging plumb from the
// tip pin (r2: a suction cup). Every pose is a pure function of the page clock tp (and ph for the fade and the lip hand-off); no timer,
// frame or clock is read here. Numbers live in cfg.js (origami). Design: design/O.md r2.3 (r2.2, r2.1 and r1.1 where they stand).
// Corrections:
// - 2026-11-26: instead of a rail/bucket elevator carrying items along -> origami placed beside each paragraph by a
//   swing-arm pick-and-place, with its own on/off switch (BRIEF-v4 15:09, D8).
// - 2026-11-26: instead of one origami shape per page in the corner (span.fold) -> 2–3 items per paragraph, resting on
//   brackets beside it (BRIEF-v4).
// - 2026-11-26 (r1.1): instead of smootherstep travel peaking near 780 px/s -> a capped cruise (vmax 450 px/s), with
//   spots kept within the cap's reach instead of `spread`.
// - 2026-11-26 (impl r1): instead of jaws opening item/2 + 1 on both sides -> folder side + 1, lane side + 3 (a visible
//   grip); instead of "disjoint" at the pick -> arm.clear px (design-O-r2); instead of reach from travel alone -> reach
//   also keeps the screw inside the stage, less origami.below at its foot (P8: at wide the carriage hangs below its spot); instead of the screw top at
//   the highest carriage stop -> also above every resting item, so the gearbox never covers one.
// - 2026-11-26 (impl r1): instead of vmax 450 -> 500 (cfg.js): with E4 r2's folder above the page at 796–1279, 450
//   left short 3-item pages there at step 6.
// - 2026-11-26 (r2/r2.1, BRIEF-O-r2): instead of a jawed claw waiting over the exit -> a suction cup waiting beside it
//   (φ_wait), level swings (the tip at a fixed height), headroom() for E4's "above" spot, the swing band from
//   exit.y − headroom kept free of brackets, a side-step before downward returns; instead of reach .08 / grip .10 ->
//   .12 / .08; instead of the wide cup item/2 -> item/2 − 2. Retired: jaws, open/grip/free/shut, the jaw-to-jaw bar, the
//   φ_park/lift/return caps under topPad (hover and lift stay as guards; P8 counts them).
// - 2026-11-26 (impl r2, design-O-r4 #2): instead of travelling back at φ_spot and swinging to φ_wait at the end -> swing
//   back first (the side slot) where there is no downward side-step, so the cup stays outside chuteBox in x.
// - 2026-11-26 (r2.2/r2.3, design/O.md): instead of r1.1's step-6 layout -> the exemption ladder 6a, 6c, 6d, 6b (6e
//   warns), with tight pages homed at φ_side (no back). Impl r2.3: instead of 6c at gate right only -> either gate where
//   the step keeps the clamp and side room (the 4 real 800 px H108 n3 pages); instead of the ladder bounded by the set
//   pose alone -> also by the side-step/last-park pose at φ_side (reachOf.hiSide; P8, 1024 H77).
// - 2026-11-28 (agent decision, v3 nits; critique impl-O-r2 nit): instead of an unlabelled lead screw -> rect.op-screw
//   carries data-label "placer screw" (it scrolls its thread), so the owner can name it; the scheduler reads PRINT_END.
import { origami as O, cycle as C, core } from "./cfg.js";
import { fx, smoother, clamp01, gearSVG, rivets, RAD } from "./svg.js";
import { shapeSVG, folderBox, dispensePlan, chuteBox } from "./origami.js";
import { PRINT_END } from "./page.js";

const A = O.arm, J = A.job;
const W = lane => lane.wide ? 1 : 0;
const lerp = (a, b, t) => (1 - t) * a + t * b; // exact at 0 and 1

// ---- lane (R.md §3.1): viewport px = rig px ----
export function laneOf(vw) {
  const wide = vw >= O.col + 2 * (O.gutter + O.lane[1] + O.inset);
  if (wide) {
    const x1 = (vw - O.col) / 2 - O.inset, x0 = x1 - O.lane[1];
    return { x0, x1, cx: (x0 + x1) / 2, item: O.item[1], pad: 0, off: O.lane[1] + O.inset, wide };
  }
  const mainW = Math.min(vw, O.col + 2 * O.gutter + O.pad), x0 = (vw - mainW) / 2, x1 = x0 + O.lane[0];
  return { x0, x1, cx: (x0 + x1) / 2, item: O.item[0], pad: O.pad, off: O.lane[0], wide };
}

// ---- the arm's fixed geometry for a page (§4.5; r2: the suction cup and level swings) ----
// gate left (folder right of the lane) -> column at lane.x0; gate right -> at lane.x1 − rail. dir: from column toward exit.
// Heights are the tip pin's y (rig px); the carriage is at ycOf(y, φ) = y + r·sin φ, so a swing at a fixed y is level.
// (r2) instead of a jawed claw -> a suction cup (cup px across) under a bellows on the plumb stem; hang = stem + bellows +
// item/2. (r2) instead of waiting over the exit -> φ_wait, the cup item/2 + cupR + clear from exit.x toward the column.
export function headroom(lane) { // (r2) E4's "above" spot keeps exit.y ≥ topPad + headroom (E4.md r6)
  const a = O.arm, w = lane.wide ? 1 : 0;
  return a.stem[w] + a.bellows[w] + lane.item / 2 + Math.max(a.hover, a.lift) + a.link[w] / 2 + a.clear;
}
export function armGeom(lane, exit, gate) {
  const w = W(lane), it = lane.item, rail = O.rail[w];
  const colX = gate === "left" ? lane.x0 + rail / 2 : lane.x1 - rail / 2, dir = Math.sign(exit[0] - colX) || 1;
  const d = Math.abs(exit[0] - colX), r = A.reach * d, cupR = A.cup[w] / 2, pinR = A.link[w] / 2;
  const hang = A.stem[w] + A.bellows[w] + it / 2, yPick = exit[1] - hang;
  // hover and lift: guards only (r2: E4's headroom keeps them free); capped marks a page where one binds (P8 counts them)
  const roomUp = Math.max(0, yPick - pinR - C.topPad), hover = Math.min(A.hover, roomUp), lift = Math.min(A.lift, roomUp);
  const phiPick = Math.acos(1 / A.reach), phiWait = Math.acos(Math.max(0, d - it / 2 - cupR - A.clear) / r);
  const phiAt = x => Math.acos(Math.min(1, Math.abs(x - colX) / r)), ycOf = (y, phi) => y + r * Math.sin(phi);
  // (r2) the side-step's angle for a spot at x: 90° (the cup over the column) or a little past it (impl r2), null where the
  // lane has no side room (30 px lanes)
  const sideAt = x => { const t = sideTip(lane, gate, x); return t === null ? null : Math.acos(Math.max(-1, Math.min(1, dir * (t - colX) / r))); };
  return { w, it, rail, colX, dir, r, hang, cupR, pinR, phiPick, phiWait, phiPark: A.parkDeg * RAD, phiAt, ycOf, sideAt,
           yPick, yHover: yPick - hover, yLift: yPick - lift, capped: hover < A.hover || lift < A.lift,
           carriage: A.carriage[w], stem: A.stem[w], bellows: A.bellows[w], cup: A.cup[w], link: A.link[w], clamp: O.clamp[w] };
}
// (impl r2) the side-step's tip x for a spot at x: the cup item/2 + clear + cupR past the item on the column's side, at
// least over the column (φ 90°), and inside the lane widened by inset at wide (the gutter before the page); null if not.
// At 1280 that is the column (x 319, the cup 311–327), as design r2 has it.
function sideTip(lane, gate, x) {
  const w = W(lane), colX = gate === "left" ? lane.x0 + O.rail[w] / 2 : lane.x1 - O.rail[w] / 2, s = gate === "left" ? -1 : 1, c = A.cup[w] / 2;
  const t = x + s * (lane.item / 2 + A.clear + c), tip = s < 0 ? Math.min(t, colX) : Math.max(t, colX), m = lane.wide ? O.inset : 0;
  return tip - c >= Math.max(0, lane.x0 - m) - 1e-9 && tip + c <= lane.x1 + m + 1e-9 ? tip : null;
}
// Longest travel the cap allows in one travel segment (cruise peak = d / (t·(1 − ramp))).
export const dTravel = () => A.vmax * J.travel * (1 - A.ramp);
// Spot centres y whose job travel (lift height -> set height) and return travel (rise height -> hover) are each ≤ dTravel;
// given the stage's y range, the carriage stays inside it at the set and the tip pin stays clear of topPad at the rise.
export function reachOf(g, x, stage = null) {
  const d = dTravel(), k = g.carriage / 2 + 5, job = g.yLift + g.hang + A.set, ret = g.yHover + g.hang + A.rise;
  let lo = Math.max(job - d, ret - d), hi = Math.min(job + d, ret + d), hiSide = null;
  if (stage) {
    hi = Math.min(hi, stage.bottom - k + g.hang - g.r * Math.sin(g.phiAt(x)));
    // (impl r2.3) a ladder page's side-step and last park sit at φ_side at the rise height, where the carriage hangs
    // deeper than at the set (P8: 0.23 px past the foot at 1024 H 77); the ladder keeps its spots within hiSide
    const sa = g.sideAt(x);
    if (sa !== null) hiSide = Math.min(hi, stage.bottom - k + g.hang + A.rise - g.r * Math.sin(sa));
    lo = Math.max(lo, stage.top + g.hang + A.rise + g.pinR + A.clear, stage.top + k + g.hang + A.rise - g.r * Math.sin(g.phiAt(x)));
  }
  return { lo, hi, hiSide: hiSide ?? hi };
}

// ---- spots (§4.2–4.3): centres in rig px, top to bottom ----
// x: lane.cx (r2: instead of stepping clear of the chute in x at wide; 6c below steps it). Steps: 1 band, 2 less the swing
// band (r2.1: the region [exit.y − headroom, exit.y + item/2], joined with the chute band, centres padded by item/2 +
// space) and outside reach, 3 (k+1)/(n+1), 4 ends inclusive, 5 overhang by `over`, 6 the exemption ladder (r2.3; 6e: warn,
// the caller). Where the lane has no side room (30 px lanes), at most one spot above the band (fillOrder fills it last).
// The array carries step, rung (6a/6c/6d/6b/6e or null), exempt (count), slack, band and room.
export function spotsOf(top, bottom, n, lane, chute, exitY, reach = null) {
  const it = lane.item, gate = chute && (chute.x0 + chute.x1) / 2 < lane.cx ? "right" : "left";
  let band = null, room = true, x = lane.cx;
  if (chute) {
    room = sideTip(lane, gate, x) !== null;
    band = [Math.min(chute.y0, exitY - headroom(lane)) - O.space - it / 2, Math.max(chute.y1, exitY + it / 2) + O.space + it / 2];
  }
  const lay = (pad, noUp) => {
    let iv = [[top + it / 2 + O.edge - pad, bottom - it / 2 - O.edge + pad]];
    if (band) iv = iv.flatMap(([p, q]) => [[p, Math.min(q, band[0])], [Math.max(p, band[1]), q]]);
    if (band && noUp) iv = iv.map(([p, q]) => [Math.max(p, band[1]), q]);
    const R = typeof reach === "function" ? reach(x) : reach; // (impl r2) a function of x: the fallback steps x
    if (R) iv = iv.map(([p, q]) => [Math.max(p, R.lo), Math.min(q, R.hi)]);
    return iv.filter(([p, q]) => q >= p);
  };
  const at = (iv, s) => { for (const [p, q] of iv) { if (s <= q - p + 1e-9) return p + Math.min(s, q - p); s -= q - p; } return iv.at(-1)[1]; };
  const place = (iv, ends) => {
    const L = iv.reduce((t, [p, q]) => t + q - p, 0);
    if (L === 0) return iv.length >= n ? iv.slice(0, n).map(([p]) => p) : Array(n).fill(iv[0][0]);
    return Array.from({ length: n }, (_, k) => at(iv, L * (ends ? (n === 1 ? .5 : k / (n - 1)) : (k + 1) / (n + 1))));
  };
  // (impl r2, P18) where both spots are above the exit, the lower one is filled after the upper, and its stem, bellows
  // and pin (plus the rise) reach that far above the item: the gap is at least that, not only space (r2.2: accepted;
  // relaxed to item + space only for exempt spots at rung 6b)
  const w = W(lane), climb = A.stem[w] + A.bellows[w] + A.link[w] / 2 + A.rise;
  const gapAt = (a, b, relax = false) => it + (chute && !relax && b < exitY ? Math.max(O.space, climb) : O.space);
  const roomy = (ys, ex = 0, relax = false) => ys.every((y, k) => k === 0 || y - ys[k - 1] >= gapAt(ys[k - 1], y, relax && isEx(ys, k, ex)) - 1e-9);
  const isEx = (ys, k, ex) => ex > 0 && [...ys.keys()].sort((a, b) => Math.abs(ys[a] - exitY) - Math.abs(ys[b] - exitY)).slice(0, ex).includes(k);
  const upOk = ys => room || !band || ys.filter(y => y < band[0] + 1e-9).length <= 1;
  let ys = null, step = 0, rung = null, exempt = 0;
  for (const [pad, ends, s] of [[0, false, 3], [0, true, 4], [O.over, false, 5], [O.over, true, 5]]) {
    for (const noUp of [false, true]) {
      const iv = lay(pad, noUp);
      if (!iv.length) continue;
      const cand = place(iv, ends);
      if (!ys) ys = cand;
      if (roomy(cand) && upOk(cand)) { ys = cand; step = s; break; }
    }
    if (step) break;
  }
  // ---- (r2.2/r2.3) step 6, the exemption ladder, in the order 6a, 6c, 6d, 6b (6e: warn): the m spots nearest the exit
  // (filled last) are exempt from the swing band, m = 1..n. 6a: they stay out of the chute band. 6c: at wide gate right x
  // steps clear of chuteBox (r1.1 §4.2), so they may sit beside the exit item. 6d: `over`. 6b: their above-exit gap is
  // item + space (P18 iii). Only where the lane has side room (the tight home pose is φ_side). Placement: the midpoint of
  // the packed-up and packed-down layouts between each spot's bounds (both feasible, so their mean is).
  if (!step) {
    step = 6; rung = "6e";
    const cb = chute && [chute.y0 - O.space - it / 2, chute.y1 + O.space + it / 2], side = O.rail[w] + O.clamp[w];
    const xClear = xx => !chute || xx + it / 2 + 1 <= chute.x0 || xx - it / 2 - 1 >= chute.x1;
    const sx = gate === "right" ? chute?.x1 + 1 + it / 2 : chute?.x0 - 1 - it / 2;
    // (impl r2.3) instead of 6c at gate right only -> at either gate where the step keeps the clamp and side room: the 4
    // real 800 px H108 n3 pages (gate left, under an "above" folder) otherwise reach 6e
    const canStep = !!chute && lane.wide && !xClear(lane.cx) && (gate === "right" ? sx + it / 2 <= lane.x1 - side : sx - it / 2 >= lane.x0 + side) && sideTip(lane, gate, sx) !== null;
    const ladder = (pad, xx, m, relax) => {
      const R = typeof reach === "function" ? reach(xx) : reach, P0 = Math.max(top + it / 2 + O.edge - pad, R?.lo ?? -Infinity), P1 = Math.min(bottom - it / 2 - O.edge + pad, R?.hiSide ?? R?.hi ?? Infinity);
      for (const up of [true, false]) { // up: the spots above the exit region (exempt: the lowest m); else below it (the highest m)
        const ex = k => up ? k >= n - m : k < m;
        const lb = Array.from({ length: n }, (_, k) => up ? P0 : Math.max(P0, ex(k) ? (xClear(xx) ? P0 : cb[1]) : band[1]));
        const ub = Array.from({ length: n }, (_, k) => up ? Math.min(P1, ex(k) ? (xClear(xx) ? P1 : cb[0]) : band[0]) : P1);
        const g = k => it + (relax && ex(k) || lb[k] >= exitY || !chute ? O.space : Math.max(O.space, climb)); // gap above spot k (conservative)
        const lo = [], hi = [];
        for (let k = 0; k < n; k++) lo[k] = Math.max(lb[k], k ? lo[k - 1] + g(k) : -Infinity);
        for (let k = n - 1; k >= 0; k--) hi[k] = Math.min(ub[k], k < n - 1 ? hi[k + 1] - g(k + 1) : Infinity);
        if (lo.some((v, k) => v > ub[k] + 1e-9 || hi[k] < lb[k] - 1e-9)) continue;
        const cand = lo.map((v, k) => (v + hi[k]) / 2);
        if (roomy(cand, m, relax)) return cand;
      }
      return null;
    };
    if (chute && room) for (const [name, pad, stepX, relax] of [["6a", 0, false, false], ["6c", 0, true, false], ["6d", O.over, true, false], ["6b", O.over, true, true]]) {
      if (name === "6c" && !canStep) continue;
      const xx = stepX && canStep ? sx : lane.cx;
      for (let m = 1; m <= n && rung === "6e"; m++) { const c = ladder(pad, xx, m, relax); if (c) { ys = c; rung = name; exempt = m; x = xx; } }
      if (rung !== "6e") break;
    }
    if (!ys) ys = place([[top + it / 2 + O.edge, bottom - it / 2 - O.edge]], true); // nothing left at all
  }
  const out = ys.map(y => ({ x, y }));
  return Object.assign(out, { step, rung, exempt, band, room, slack: Math.min(Infinity, ...ys.slice(1).map((y, k) => y - ys[k] - gapAt(ys[k], y, rung === "6b" && isEx(ys, k + 1, exempt)))) });
}

// Item k goes to spot fillOrder[k]: the farthest from the exit first, so the carriage never passes a loaded bracket; (r2)
// where the lane has no side room, spots above the exit go last (no return travels down past them).
export const fillOrder = (spots, exitY) => spots.map((s, j) => j).sort((a, b) =>
  (spots.room === false ? (spots[a].y < exitY) - (spots[b].y < exitY) : 0) || Math.abs(spots[b].y - exitY) - Math.abs(spots[a].y - exitY) || a - b);
// t1_k: when item k leaves the chute, on the page clock (E4's p1 over B's timer).
export const scheduleOf = plan => plan.map(q => q.p1 / PRINT_END * core.play.T);

// Cruise: smooth ramps over the first and last `ramp` share of the time, a constant speed between; position share at u.
// Over a ramp the position is vp·a·t·(x³ − x⁴/2); the peak speed is 1/(1 − ramp) × the average.
export function cruise(u, a = A.ramp) {
  u = clamp01(u);
  if (a <= 0) return u;
  const up = x => a * (x ** 3 - x ** 4 / 2) / (1 - a);
  return u <= a ? up(u / a) : u >= 1 - a ? 1 - up((1 - u) / a) : a / (2 * (1 - a)) + (u - a) / (1 - a);
}

// ---- pickRig: the arm's whole job on the page clock (§4.4, r2 job table) ----
// poseAt(tp) -> {y, phi, yc, puff, S, tip, held, carry, placed, seg}: tip height, link angle (up from horizontal toward
// dir), carriage height, the bellows' puff (0–1, at release), pivot, tip pin, the item held (-1 none) and its centre, the
// number of items on their brackets, the segment's name.
// parkAt: (impl r1, r2 level) the pose at tip height y nearest φ_park (1° steps, φ_pick + 5° to 90°) whose cup, bellows,
// stem and pin keep 1 px off every given spot's item, the chute and the rig top, and whose link keeps 1 px off every spot
// but `own` (P18's exception: the link may lie over the item just set). φ_park if nothing clears.
function parkAt(g, y, spots, chute, own = -1) {
  const it = g.it, bad = (b, o) => b.left < o.right + 1 && o.left < b.right + 1 && b.top < o.bottom + 1 && o.top < b.bottom + 1;
  const items = spots.map(q => ({ left: q.x - it / 2, top: q.y - it / 2, right: q.x + it / 2, bottom: q.y + it / 2 }));
  const ch = chute ? [{ left: chute.x0, top: chute.y0, right: chute.x1, bottom: chute.y1 }] : [];
  const clear = phi => {
    const tx = g.colX + g.dir * g.r * Math.cos(phi), yc = g.ycOf(y, phi);
    if (y - g.pinR < C.topPad + 1 || tx - g.cupR < 0) return false;
    const cup = { left: tx - Math.max(g.cupR, g.pinR), top: y - g.pinR, right: tx + Math.max(g.cupR, g.pinR), bottom: y + g.stem + g.bellows };
    if ([...items, ...ch].some(o => bad(cup, o))) return false;
    for (let i = 0; i <= 20; i++) {
      const x = lerp(g.colX, tx, i / 20), yy = lerp(yc, y, i / 20), b = { left: x - g.link / 2, top: yy - g.link / 2, right: x + g.link / 2, bottom: yy + g.link / 2 };
      if ([...items.filter((_, j) => j !== own), ...ch].some(o => bad(b, o))) return false;
    }
    return true;
  };
  const lo = g.phiPick + 5 * RAD;
  for (let d = 0; d <= 90; d++) for (const p of d ? [g.phiPark + d * RAD, g.phiPark - d * RAD] : [g.phiPark]) if (p >= lo && p <= Math.PI / 2 + 1e-9 && clear(p)) return p;
  return g.phiPark;
}
export function pickRig(G, lane, exit, gate, spots, order, t1, chute = null) {
  const g = armGeom(lane, exit, gate), n = order.length;
  const phiS = order.map(j => g.phiAt(spots[j].x)), yS = order.map(j => spots[j].y - g.hang);
  // (r2.2) a ladder page waits at φ_side (clear of every item in x) instead of φ_wait, with the tight reach and grip;
  // returns go side-step -> travel -> wait there (no back), and the park is φ_side too
  const homeSide = spots.rung && spots.rung !== "6e" ? g.sideAt(spots[0].x) : null, tight = homeSide !== null;
  const home = tight ? homeSide : g.phiWait, jr = tight ? A.tight.reach : J.reach, jg = tight ? A.tight.grip : J.grip;
  // the first park: no item rests yet, so only the chute and the rig top count; level at the hover height (r2)
  const S0 = { y: g.yHover, phi: tight ? home : parkAt(g, g.yHover, [], chute), puff: 0 };
  const segs = [], add = (t0, dur, to, o = {}) => { segs.push({ t0, dur, to, ...o }); return t0 + dur; };
  add(t1[0] - A.pre, A.pre, { phi: home }, { seg: "approach" });
  const ends = [], sides = [];
  for (let k = 0; k < n; k++) {
    let t = t1[k];
    t = add(t, jr, { phi: g.phiPick }, { seg: "reach", k });
    const gripEnd = t = add(t, jg, { y: g.yPick }, { seg: "grip", k });
    t = add(t, J.lift, { y: g.yLift }, { seg: "lift", k });
    t = add(t, J.swing, { phi: phiS[k] }, { seg: "swing", k });
    t = add(t, J.travel, { y: yS[k] - A.set }, { seg: "travel", k, cruise: true });
    const setEnd = t = add(t, J.set, { y: yS[k] }, { seg: "set", k });
    t = add(t, J.release, { puff: 0 }, { seg: "release", k, puff: true });
    t = add(t, J.rise, { y: yS[k] - A.rise }, { seg: "rise", k });
    if (k < n - 1) {
      // (r2) a downward return side-steps over the column first where the lane has room; (design-O-r4 #2) otherwise the
      // cup swings back to φ_wait at the rise height, so it travels outside chuteBox in x while item k+1 slides
      const down = yS[k] - A.rise < g.yHover, sa = g.sideAt(spots[order[k]].x), side = tight ? home : down && sa !== null ? sa : g.phiWait;
      sides.push(side);
      t = add(t, A.side, { phi: side }, { seg: "side", k });
      t = add(t, J.travel, { y: g.yHover }, { seg: "return", k, cruise: true });
      if (!tight) add(t, A.back, { phi: g.phiWait }, { seg: "back", k });
    } else {
      const own = order[k];
      add(t, A.park, { phi: tight ? home : parkAt(g, yS[k] - A.rise, spots, chute, own) }, { seg: "park", k });
    }
    ends.push({ gripEnd, setEnd });
  }
  const states = [];
  segs.reduce((s, q) => { const e = { ...s, ...q.to }; states.push(e); return e; }, S0);
  const all = [S0, ...states], ycs = all.map(s => g.ycOf(s.y, s.phi)), it = g.it;
  // level swings move the carriage between their ends' heights only (sin φ is monotone on [0, 90°])
  const col = { top: Math.min(Math.min(...ycs) - g.carriage / 2 - 3, ...spots.map(s => s.y - it / 2 - O.space)),
                bottom: Math.max(...ycs) + g.carriage / 2 + 3 };
  function poseAt(tp) {
    let s = S0, seg = "parked", puff = 0;
    for (let i = 0; i < segs.length; i++) {
      const q = segs[i], prev = i ? states[i - 1] : S0;
      if (tp >= q.t0 + q.dur) { s = states[i]; seg = "wait"; continue; }
      if (tp < q.t0) break;
      const u = (tp - q.t0) / q.dur, e = q.cruise ? cruise(u) : smoother(u);
      s = { y: lerp(prev.y, states[i].y, e), phi: lerp(prev.phi, states[i].phi, smoother(u)) };
      if (q.puff) puff = Math.sin(Math.PI * u);
      seg = q.seg;
      break;
    }
    const yc = g.ycOf(s.y, s.phi), S = [g.colX, yc], tip = [g.colX + g.dir * g.r * Math.cos(s.phi), s.y];
    let held = -1, carry = null, placed = 0;
    ends.forEach((E, k) => {
      if (tp >= E.setEnd) placed = k + 1;
      else if (tp >= t1[k] && held < 0) { held = k; carry = tp < E.gripEnd ? [...exit] : [tip[0], tip[1] + g.hang]; }
    });
    return { y: s.y, phi: s.phi, yc, puff, S, tip, held, carry, placed, seg };
  }
  return { g, colX: g.colX, dir: g.dir, r: g.r, col, segs, ends, sides, tight, home, t1, park: [S0.phi, states.at(-1).phi], poseAt, T: core.play.T };
}

// Boxes {left, top, right, bottom} of every drawn part at a pose (rig px), for the drawing and the checks: screw, head
// (gearbox), foot, carriage, link (a segment a→z with width w), pin, stem, bellows, cup, carried item.
export function partsOf(rig, P, lane) {
  const { g, col } = rig, b = (left, top, right, bottom) => ({ left, top, right, bottom });
  const R0 = A.head.teeth * A.head.mod[g.w] / 2 + A.head.mod[g.w], hb = 2 * R0 + 3;
  const out = g.dir > 0 ? lane.x0 : lane.x1, inn = out + g.dir * (g.rail + g.clamp);
  const hx = g.dir > 0 ? [lane.x0, lane.x0 + hb] : [lane.x1 - hb, lane.x1];
  const [tx, ty] = P.tip, by = ty + g.stem, cy = by + g.bellows, bw = bellowsW(g, P.puff) / 2;
  return {
    screw: b(g.colX - g.rail / 2, col.top, g.colX + g.rail / 2, col.bottom),
    head: b(hx[0], col.top - hb, hx[1], col.top), headC: [(hx[0] + hx[1]) / 2, col.top - hb / 2], headR: R0,
    foot: b(Math.min(out, inn), col.bottom, Math.max(out, inn), col.bottom + 2),
    carriage: b(Math.min(out, inn), P.yc - g.carriage / 2, Math.max(out, inn), P.yc + g.carriage / 2),
    link: { a: P.S, z: P.tip, w: g.link },
    pin: b(tx - g.pinR, ty - g.pinR, tx + g.pinR, ty + g.pinR),
    stem: b(tx - .75, ty, tx + .75, by),
    bellows: b(tx - bw, by, tx + bw, cy - CUP_H),
    cup: b(tx - g.cupR, cy - CUP_H, tx + g.cupR, cy),
    item: P.carry ? b(P.carry[0] - g.it / 2, P.carry[1] - g.it / 2, P.carry[0] + g.it / 2, P.carry[1] + g.it / 2) : null
  };
}
const CUP_H = 1.5; // the leather cup's height (px) at the bellows' foot
const bellowsW = (g, puff = 0) => g.cup * .6 * (1 + .15 * puff); // the bellows' width; the release puffs it 15 %

// ---- the holder: rail, brackets and resting items, HTML in .persp (§2, §6) ----
// Slot j's centre is at --f of the page box; the holder's top is the page top less rigUp (.persp starts at the stage top).
function createHolder(persp, G, lane, gate, spots, names) {
  const it = lane.item, rail = O.rail[W(lane)], top = G.bedY - G.L.H, H = G.L.H, n = spots.length;
  const left = gate !== "right", wl = lane.x1 - lane.x0, railX = left ? 0 : wl - rail;
  persp.querySelector(":scope > .op-pg")?.remove();
  const el = persp.ownerDocument.createElement("div");
  el.className = `op-pg op-${left ? "l" : "r"}`;
  el.setAttribute("aria-hidden", "true");
  el.style.cssText = `top:${fx(top - C.rigUp)}px;height:${fx(H)}px;left:${fx(lane.x0)}px;width:${fx(wl)}px;--op-item:${it}px`;
  // a bracket: brass shelf under the item's foot from the rail to its far edge, an iron gusset back to the rail, a rivet
  const shelf = x => {
    const r0 = left ? rail : wl - rail, far = left ? x + it / 2 : x - it / 2, s = left ? 1 : -1, gx = r0 + s * Math.min(8, Math.abs(far - r0) * .4);
    return `<svg class="op-bracket" viewBox="0 0 ${fx(wl)} 8" preserveAspectRatio="none" aria-hidden="true">` +
      `<path class="op-gusset" d="M${fx(r0)} .5L${fx(gx)} 2.5L${fx(r0)} 7.5Z"/>` +
      `<rect class="op-shelf" x="${fx(Math.min(r0, far))}" y="0" width="${fx(Math.abs(far - r0))}" height="2.5" rx=".8"/>${rivets([[r0 + s * 1.6, 1.3]], .9)}</svg>`;
  };
  el.innerHTML = `<div class="op-rail" style="left:${fx(railX)}px;width:${rail}px"></div>` + spots.map((s, j) =>
    `<div class="op-slot" data-label="bracket · ${j + 1}/${n} · ${names[j]}" style="--f:${((s.y - top) / H).toFixed(6)};--op-x:${fx(s.x - it / 2 - lane.x0)}px">` +
    `${shelf(s.x - lane.x0)}<span class="op-item">${shapeSVG(names[j])}</span></div>`).join("");
  persp.append(el);
  const items = [...el.querySelectorAll(".op-item")], shown = items.map(() => false);
  return { el, show(j, on) { if (shown[j] !== on) { shown[j] = on; items[j].classList.toggle("on", on); } } };
}

// ---- placers (§3.3): ctx -> {update(ph, tp)}; each calls holder.show at its own hand-off ----
let uid = 0;
function createArmPlacer(ctx) {
  const { front, G, lane, shapes, exit, gate, spots, order, t1, holder } = ctx, n = shapes.length;
  const rig = pickRig(G, lane, exit, gate, spots, order, t1, ctx.chute), { g } = rig, B = partsOf(rig, rig.poseAt(0), lane);
  const id = `op-th-${++uid}`, pitch = A.pitch[g.w], it = g.it, cx = (B.carriage.left + B.carriage.right) / 2;
  const carry = shapes.map((s, k) => `<g class="op-carry" data-label="placer · item ${k + 1}/${n} · ${s}" visibility="hidden">` +
    `<svg x="${fx(-it / 2)}" y="${fx(-it / 2)}" width="${it}" height="${it}" overflow="visible">${shapeSVG(s)}</svg></g>`).join("");
  // (r2) the suction cup: stem, a pleated brass bellows (3 pleats) and a leather cup at its foot, all about the tip pin
  const bw = bellowsW(g) / 2, y0 = g.stem, y1 = g.stem + g.bellows - CUP_H, pl = [0, 1, 2, 3, 4, 5, 6].map(i => [i % 2 ? .7 * bw : bw, y0 + (y1 - y0) * i / 6]);
  const bel = `M${pl.map(([x, y]) => `${fx(-x)} ${fx(y)}`).join("L")}L${pl.reverse().map(([x, y]) => `${fx(x)} ${fx(y)}`).join("L")}Z`;
  const cupD = `M${fx(-bw)} ${fx(y1)}H${fx(bw)}L${fx(g.cupR)} ${fx(y1 + CUP_H)}H${fx(-g.cupR)}Z`;
  front.insertAdjacentHTML("beforeend", `<g class="op-arm">` +
    `<defs><pattern id="${id}" patternUnits="userSpaceOnUse" x="${fx(B.screw.left)}" width="${fx(g.rail)}" height="${pitch}">` +
    `<rect class="op-rod" width="${fx(g.rail)}" height="${pitch}"/><path class="op-thread" d="M0 ${pitch}L${fx(g.rail)} 0"/></pattern></defs>` +
    `<rect class="op-screw" data-label="placer screw" x="${fx(B.screw.left)}" y="${fx(B.screw.top)}" width="${fx(g.rail)}" height="${fx(B.screw.bottom - B.screw.top)}" fill="url(#${id})"/>` +
    `<rect class="op-foot" x="${fx(B.foot.left)}" y="${fx(B.foot.top)}" width="${fx(B.foot.right - B.foot.left)}" height="2" rx=".6"/>` +
    `<rect class="op-box" x="${fx(B.head.left)}" y="${fx(B.head.top)}" width="${fx(B.head.right - B.head.left)}" height="${fx(B.head.bottom - B.head.top)}" rx="1"/>` +
    `<g transform="translate(${fx(B.headC[0])} ${fx(B.headC[1])})"><g class="op-head">${gearSVG(A.head.teeth, A.head.mod[g.w])}</g></g>` +
    `<g class="op-carriage" data-label="placer arm"><rect class="op-clamp" x="${fx(B.carriage.left)}" y="${fx(-g.carriage / 2)}" width="${fx(B.carriage.right - B.carriage.left)}" height="${g.carriage}" rx="1"/>` +
    `${rivets([[cx, -g.carriage / 2 + 1.6], [cx, g.carriage / 2 - 1.6]], .7)}</g>` +
    `<line class="op-link" stroke-width="${g.link}" x1="${fx(g.colX)}"/><circle class="op-boss" r="${fx(g.link * .8)}" cx="${fx(g.colX)}"/>` +
    `<g class="op-claw" data-label="placer cup"><path class="op-stem" d="M0 0V${g.stem}"/><path class="op-bellows" d="${bel}"/><path class="op-cup" d="${cupD}"/>` +
    `<circle class="op-pin" r="${fx(g.pinR)}"/></g>${carry}</g>`);
  const root = front.lastElementChild, q = s => root.querySelector(s);
  root.__setEnds = rig.ends.map(e => e.setEnd); // D3 C12: each job's set time (clock s), for the harness's RA2 (a JS property: no markup)
  const pat = q("pattern"), gear = q(".op-head"), car = q(".op-carriage"), link = q(".op-link"), boss = q(".op-boss");
  const claw = q(".op-claw"), bellows = q(".op-bellows"), items = [...root.querySelectorAll(".op-carry")];
  const last = new Map(), set = (el, a, v) => { const m = last.get(el) ?? last.set(el, {}).get(el); if (m[a] !== v) { m[a] = v; el.setAttribute(a, v); } };
  // D3 C12 pose seam (design/D3.md §6.7): the numbers update() computes, as pose; the SVG writer and the GL arm
  // (placer3d.js) both read it. op: the arm's opacity; P: pickRig's pose at the clamped tp (yc, tip, puff, held, carry,
  // placed, seg); fold: n·ph.fold; the gear turns 90° per pitch of carriage travel; the thread's phase is yc mod pitch.
  const poseOf = (ph, tp) => { const P = rig.poseAt(tp);
    return { tp, P, op: 1 - smoother(ph.drop / A.fade), fold: n * ph.fold, gear: 90 * P.yc / pitch, thread: ((P.yc % pitch) + pitch) % pitch }; };
  let key = "", pose = poseOf({ fold: 0, drop: 0 }, 0);
  function write({ P, op, fold, gear: deg, thread }) {
    set(root, "opacity", fx(op));
    set(pat, "patternTransform", `translate(0 ${fx(thread)})`);
    set(gear, "transform", `rotate(${fx(deg)})`);
    set(car, "transform", `translate(0 ${fx(P.yc)})`);
    set(link, "y1", fx(P.yc)); set(link, "x2", fx(P.tip[0])); set(link, "y2", fx(P.tip[1]));
    set(boss, "cy", fx(P.yc));
    set(claw, "transform", `translate(${fx(P.tip[0])} ${fx(P.tip[1])})`);
    set(bellows, "transform", P.puff ? `scale(${fx(1 + .15 * P.puff)} 1)` : "");
    items.forEach((el, i) => { // item i is O's once E4 hides it (n·fold ≥ i + 1) until it is on its bracket
      const on = P.held === i && fold >= i + 1;
      set(el, "visibility", on ? "visible" : "hidden");
      if (on) set(el, "transform", `translate(${fx(P.carry[0])} ${fx(P.carry[1])})`);
    });
    order.forEach((j, i) => holder.show(j, i < P.placed));
  }
  return {
    rig, lane, root,
    get pose() { return pose; },
    // D3 C12 (rig3d.js): the arm goes GL as one machine part; its carried items stay SVG and paint over it (§3); its box
    // over the whole play, for the slot's prefix
    glOrder() { return [{ name: "placer", role: "machine", box: playBox(rig, lane) }, { name: "placer:items", role: "carried", box: null }]; },
    update(ph, tp) {
      tp = Math.min(Math.max(tp || 0, 0), rig.T);
      const k = `${ph.fold},${ph.drop},${tp}`;
      if (k === key) return;
      key = k;
      write(pose = poseOf(ph, tp));
    }
  };
}
// D3 C12: the union of every drawn part's box (partsOf, carried item left out) over the play, sampled every 20 ms and at
// each segment's ends, cached per rig: [x0, y0, x1, y1] in rig px (rig3d.js glPrefix)
const PLAY = new WeakMap();
export function playBox(rig, lane) {
  if (PLAY.has(rig)) return PLAY.get(rig);
  const ts = [...Array(Math.ceil(rig.T / .02) + 1).keys()].map(i => Math.min(rig.T, i * .02)).concat(rig.segs.flatMap(s => [s.t0, s.t0 + s.dur]));
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const t of ts) {
    const B = partsOf(rig, rig.poseAt(t), lane), h = B.link.w / 2;
    for (const b of [B.screw, B.head, B.foot, B.carriage, B.pin, B.stem, B.bellows, B.cup]) { x0 = Math.min(x0, b.left); y0 = Math.min(y0, b.top); x1 = Math.max(x1, b.right); y1 = Math.max(y1, b.bottom); }
    for (const [x, y] of [B.link.a, B.link.z]) { x0 = Math.min(x0, x - h); y0 = Math.min(y0, y - h); x1 = Math.max(x1, x + h); y1 = Math.max(y1, y + h); }
  }
  const box = [x0, y0, x1, y1];
  PLAY.set(rig, box);
  return box;
}
// No folder (exit null): no arm and no screw; bracket j's item appears at its t1 (§4.6).
function createPopPlacer({ order, t1, holder }) {
  return { rig: null, glOrder: () => [], update(ph, tp) { order.forEach((j, k) => holder.show(j, (tp || 0) >= t1[k])); } }; // D3 C12: no arm, nothing in the front slot
}
export const PLACERS = { arm: createArmPlacer };

// ---- the switch and B's surface (§3.2, §6) ----
const SWITCH = crane => `<button class="op-switch" type="button" role="switch" aria-checked="true" aria-label="Origami folding" ` +
  `title="Origami folding: on" data-label="origami switch"><svg class="op-icon" viewBox="-12 -12 24 24" aria-hidden="true">` +
  `<circle class="op-ring" r="10.5"/><svg x="-7.5" y="-7.5" width="15" height="15">${crane}</svg></svg><span class="op-lamp" aria-hidden="true"></span></button>`;

export function createOrigami(mount, onChange) {
  const doc = mount.ownerDocument, win = doc.defaultView, root = doc.documentElement, holders = new Set();
  let v;
  try { v = win.localStorage.getItem(O.key); } catch { v = null; }
  let on = v !== "0", vw = NaN, lane = null;
  root.classList.toggle("no-origami", !on);
  mount.insertAdjacentHTML("afterbegin", SWITCH(shapeSVG("crane")));
  const btn = mount.firstElementChild;
  const show = () => {
    root.classList.toggle("no-origami", !on);
    btn.setAttribute("aria-checked", String(on));
    btn.setAttribute("title", `Origami folding: ${on ? "on" : "off"}`);
  };
  show();
  btn.addEventListener("click", () => {
    on = !on;
    show();
    try { win.localStorage.setItem(O.key, on ? "1" : "0"); } catch { /* the card works without storage */ }
    if (!on) { for (const h of holders) h.remove(); holders.clear(); }
    onChange();
  });
  return {
    on: () => on,
    lane: () => lane,
    // --rail-pad only when vw changes, on or off (the column never reflows on a toggle)
    write(w) {
      if (w === vw) return;
      vw = w;
      lane = laneOf(w);
      root.style.setProperty("--rail-pad", `${lane.pad}px`);
    },
    // layers {back, front, persp}; B calls it right after createFolder, with the same G, machine and lane.
    part(layers, G, spec) {
      if (!lane) return null;
      const shapes = spec.folds.slice(0, 3), n = shapes.length, kind = spec.machine;
      const box = folderBox(G, kind, lane), plan = dispensePlan(G, n, lane, kind), exit = plan[0].exit;
      const chute = box ? chuteBox(box, box.gate, lane) : null, top = G.bedY - G.L.H, bottom = G.bedY;
      const g = exit ? armGeom(lane, exit, box.gate) : null, reach = g ? x => reachOf(g, x, { top: C.topPad, bottom: G.stageH + O.below }) : null;
      const spots = spotsOf(top, bottom, n, lane, chute, exit ? exit[1] : top, reach);
      if (spots.rung === "6e") console.warn(`placer: a page has no room for ${n} items`);
      const order = fillOrder(spots, exit ? exit[1] : top), t1 = scheduleOf(plan), names = [];
      order.forEach((j, k) => { names[j] = shapes[k]; });
      const old = layers.persp.querySelector(":scope > .op-pg");
      if (old) holders.delete(old);
      const holder = createHolder(layers.persp, G, lane, box?.gate, spots, names);
      holders.add(holder.el);
      const ctx = { front: layers.front, back: layers.back, G, lane, item: lane.item, shapes, plan, exit, gate: box?.gate, chute, spots, order, t1, holder };
      return exit ? PLACERS[O.placer](ctx) : createPopPlacer(ctx);
    }
  };
}
