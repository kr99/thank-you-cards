// Component O checks (design/O.md r2.1 P1–P18; r1.1 §8 where it stands, with its impl r1/r2 notes). Run from /home/user:
//   JSDOM_DIR=/home/user node /mnt/project-files/xmas-card/checks/placer.check.mjs
// Without JSDOM_DIR, P11–P13 SKIP. P14 (the card) is smoke-v4's check 14o and 14 (run by the suite). Geometry: C's real
// rigGeom, D's headBox, F's armRig, E4's folder; the stage from checks/stage-model.mjs. Expectations are worked out here.
import fs from "node:fs";
import { createRequire } from "node:module";
import { rigGeom } from "../public/page.js";
import { HEADS, headBox } from "../public/heads.js";
import { armRig } from "../public/ornament.js";
import { layoutTrain } from "../public/svg.js";
import { folderBox, dispensePlan, chuteBox, itemPose, shapeSVG } from "../public/origami.js";
import { laneOf, armGeom, dTravel, reachOf, spotsOf, fillOrder, scheduleOf, pickRig, partsOf, createOrigami, headroom } from "../public/placer.js";
import { origami as O, cycle as C, core, fold as E } from "../public/cfg.js";
import { silhouetteParts } from "../public/placer3d.js"; // D3 C12: P18-3D
import { measure, pageM, PAGES, CWS } from "./stage-model.mjs";

const pub = new URL("../public/", import.meta.url), read = f => fs.readFileSync(new URL(f, pub), "utf8");
let failed = 0;
// critique impl-D3-C4-PT nit: instead of ONLY="" -> [""] (every check skipped, exit 0) -> an empty ONLY counts as unset,
// and a run where no check ran fails.
const ONLY = process.env.ONLY?.trim() ? process.env.ONLY.split(",") : null; // a local loop: ONLY=P5,P6 runs those checks alone
let ran = 0;
function check(name, fn) {
  if (ONLY && !ONLY.includes(name.split(" ")[0])) return;
  const t = Date.now(); ran++;
  try { const note = fn(); console.log(`PASS ${name}${note ? ` (${note})` : ""} [${((Date.now() - t) / 1000).toFixed(1)} s]`); }
  catch (e) { failed++; console.log(`FAIL ${name}: ${e.message}`); }
}
const skip = (name, why) => console.log(`SKIP ${name}: ${why}`);
const ok = (cond, msg) => { if (!cond) throw new Error(msg); };
const A = O.arm, J = A.job, T = core.play.T, P_END = C.phases.turn[0], [FA, FB] = C.phases.fold;
const Jsum = Object.values(J).reduce((a, b) => a + b, 0), RET = A.side + J.travel + A.back, JT = Jsum - J.reach - J.grip + A.tight.reach + A.tight.grip;
const tpOf = p => p / P_END * T, pOf = tp => tp / T * P_END;
const NAMES = ["crane", "boat", "heart"];

// ---- boxes ----
const bx = (left, top, right, bottom) => ({ left, top, right, bottom });
const gap = (a, b) => Math.max(b.left - a.right, a.left - b.right, b.top - a.bottom, a.top - b.bottom); // > 0: apart by that much
const meets = (a, b, m = 0) => gap(a, b) < m - 1e-9;
const grow = (b, m) => bx(b.left - m, b.top - m, b.right + m, b.bottom + m);
const cbox = c => bx(c.x0, c.y0, c.x1, c.y1);
const itemBox = (c, it, rot = 0) => { const h = it / 2 * (Math.abs(Math.cos(rot * Math.PI / 180)) + Math.abs(Math.sin(rot * Math.PI / 180))); return bx(c[0] - h, c[1] - h, c[0] + h, c[1] + h); };
// the link as boxes along its centre line, each w/2 + .5 about a sample (no gap > 1 px between samples)
function linkBoxes({ a, z, w }) {
  const L = Math.hypot(z[0] - a[0], z[1] - a[1]), n = Math.max(1, Math.ceil(L)), h = w / 2;
  return Array.from({ length: n + 1 }, (_, i) => { const x = a[0] + (z[0] - a[0]) * i / n, y = a[1] + (z[1] - a[1]) * i / n; return bx(x - h, y - h, x + h, y + h); });
}
const clawBoxes = B => [B.pin, B.stem, B.bellows, B.cup]; // (r2) the suction cup
const allBoxes = B => [B.screw, B.head, B.foot, B.carriage, ...linkBoxes(B.link), ...clawBoxes(B), ...(B.item ? [B.item] : [])];
// the separation of a rotated square {c, size, rot (deg)} and a box along the separating axes (x, y, the square's two)
function sqGap({ c, size, rot }, b) {
  const r = rot * Math.PI / 180, h = size / 2, cs = Math.cos(r), sn = Math.sin(r);
  const sq = [[-h, -h], [h, -h], [h, h], [-h, h]].map(([dx, dy]) => [c[0] + dx * cs - dy * sn, c[1] + dx * sn + dy * cs]);
  const bp = [[b.left, b.top], [b.right, b.top], [b.right, b.bottom], [b.left, b.bottom]];
  let best = -Infinity;
  for (const [ax, ay] of [[1, 0], [0, 1], [cs, sn], [-sn, cs]]) {
    const pr = ps => ps.map(([x, y]) => x * ax + y * ay), a = pr(sq), q = pr(bp);
    best = Math.max(best, Math.min(...q) - Math.max(...a), Math.min(...a) - Math.max(...q));
  }
  return best;
}
const union = list => bx(Math.min(...list.map(b => b.left)), Math.min(...list.map(b => b.top)), Math.max(...list.map(b => b.right)), Math.max(...list.map(b => b.bottom)));

// ---- one page as part() builds it (the same calls, so the checks test the placer's output) ----
const kindsFor = feed => Object.keys(HEADS).filter(k => !HEADS[k].feeds || HEADS[k].feeds.includes(feed));
const boxCache = new Map();
function pageCase(vw, M, feed, kind, folds, tag) {
  const lane = laneOf(vw), G = rigGeom(M, feed), n = folds.length, key = `${vw}|${M.H}|${M.stageH}|${feed}|${kind}`;
  if (!boxCache.has(key)) boxCache.set(key, folderBox(G, kind, lane));
  if (!boxCache.has(key + "|exit")) boxCache.set(key + "|exit", dispensePlan(G, 1, lane, kind)[0].exit);
  const box = boxCache.get(key), exit = boxCache.get(key + "|exit"); // windows as E4 O5 asserts them
  const plan = Array.from({ length: n }, (_, k) => ({ p0: FA + (FB - FA) * k / n, p1: FA + (FB - FA) * (k + 1) / n, exit }));
  const chute = box ? chuteBox(box, box.gate, lane) : null, top = G.bedY - G.L.H, bottom = G.bedY;
  const g = exit ? armGeom(lane, exit, box.gate) : null, reach = g ? x => reachOf(g, x, { top: C.topPad, bottom: G.stageH + O.below }) : null;
  const spots = spotsOf(top, bottom, n, lane, chute, exit ? exit[1] : top, reach);
  const order = fillOrder(spots, exit ? exit[1] : top), t1 = scheduleOf(plan);
  const rig = exit ? pickRig(G, lane, exit, box.gate, spots, order, t1, chute) : null;
  return { vw, M, G, lane, feed, kind, folds, n, box, plan, exit, chute, top, bottom, reach, spots, order, t1, rig, tag };
}
const SCREENS = [[360, 740], [390, 844], [768, 1024], [800, 900], [1024, 768], [1280, 900]];
const REAL = [];
for (const [vw, vh] of SCREENS) for (const cw of CWS) PAGES.forEach((pg, i) => {
  const M = pageM(pg, vw, vh, cw, 0, laneOf(vw));
  REAL.push(pageCase(vw, M, pg.feed, pg.machine, pg.folds.slice(0, 3), `${vw} cw${cw} page ${i + 1} (${pg.machine} ${pg.feed} H${M.H})`));
});
// synthetic: every feed and machine, n 1–3; P2 steps H by 10, the motion checks use six heights
const SYN_HS = [70, 120, 200, 320, 450, 520];
const synth = (vw, vh, H, n) => Object.keys(C.feeds).flatMap(feed => kindsFor(feed).map(kind =>
  pageCase(vw, measure(vw, vh, H, { lane: laneOf(vw) }), feed, kind, NAMES.slice(0, n), `${vw} H${H} ${kind} ${feed} n${n}`)));
const MOTION = [...REAL];
for (const [vw, vh] of SCREENS) for (const H of SYN_HS) for (const n of [1, 2, 3]) MOTION.push(...synth(vw, vh, H, n));
const ARM = MOTION.filter(c => c.rig);
// sample times: a grid plus every segment's ends (and just inside them)
function times(rig, step) {
  const ts = new Set();
  for (let t = 0; t <= T + 1e-9; t += step) ts.add(+t.toFixed(6));
  for (const s of rig.segs) for (const t of [s.t0, s.t0 + 1e-6, s.t0 + s.dur / 2, s.t0 + s.dur - 1e-6, s.t0 + s.dur]) if (t >= 0 && t <= T) ts.add(t);
  return [...ts].sort((a, b) => a - b);
}
const segAt = (rig, tp) => rig.poseAt(tp).seg;
const LIP_SEGS = new Set(["approach", "grip", "lift", "back"]);

// ---- P1 ----
check("P1 lane: R.md §3.1 at 360–1280; x1 = the page's left (narrow) or page left − inset (wide); col/gutter = tokens.css", () => {
  const want = { 360: [0, 30, 0], 390: [0, 30, 0], 768: [51, 81, 0], 795: [64.5, 94.5, 0], 796: [16, 80, 1], 800: [18, 82, 1], 1024: [130, 194, 1], 1280: [258, 322, 1] };
  for (const [vw, [x0, x1, wide]] of Object.entries(want)) {
    const L = laneOf(+vw);
    ok(L.x0 === x0 && L.x1 === x1 && !!L.wide === !!wide && L.item === O.item[wide] && L.pad === (wide ? 0 : O.pad) && L.cx === (x0 + x1) / 2, `${vw}: ${JSON.stringify(L)}`);
    const M = measure(+vw, 900, 200, { lane: L });
    ok(Math.abs((wide ? M.left - O.inset : M.left) - L.x1) < 1e-9, `${vw}: x1 ${L.x1} vs page left ${M.left}`);
  }
  const tok = read("tokens.css");
  ok(+tok.match(/--col:\s*([\d.]+)px/)[1] === O.col && +tok.match(/--gutter:\s*([\d.]+)px/)[1] === O.gutter, "col/gutter differ from tokens.css");
  ok(/laneOf as placerLane[^\n]*placer\.js/.test(fs.readFileSync(new URL("origami.check.mjs", import.meta.url), "utf8")), "origami.check does not import laneOf (E4 r2.8)");
});

// ---- P2 ----
function spotsOk(c) {
  const { lane, spots: s, chute, reach, top, bottom, n, tag, exit, box } = c, it = lane.item, pad = s.step >= 5 ? O.over : 0;
  ok(s.length === n && s.every((q, k) => k === 0 || (s.rung === "6e" ? q.y >= s[k - 1].y : q.y > s[k - 1].y)), `${tag}: order ${s.map(q => q.y.toFixed(1))} (${s.rung})`); // 6e (synthetic H < 2 items): may coincide, warned
  ok(s.every(q => q.x === s[0].x) && (s[0].x === lane.cx || ["6c", "6d", "6b"].includes(s.rung)), `${tag}: x ${s[0].x} (${s.rung})`);
  ok(s.every(q => q.x - it / 2 >= lane.x0 - 1e-9 && q.x + it / 2 <= lane.x1 + 1e-9), `${tag}: outside the lane`);
  if (exit) {
    const g = armGeom(lane, exit, box.gate), side = g.rail + g.clamp;
    ok(s.every(q => g.dir > 0 ? q.x - it / 2 >= lane.x0 + side - 1e-9 : q.x + it / 2 <= lane.x1 - side + 1e-9), `${tag}: over the clamp`);
  }
  if (s.rung === "6e") return;
  const near = !exit ? [] : [...s.keys()].sort((a, b) => Math.abs(s[a].y - exit[1]) - Math.abs(s[b].y - exit[1])).slice(0, s.exempt ?? 0); // (r2.2) the exempt spots
  ok(!s.exempt || near.every(j => c.order.slice(-s.exempt).includes(j)), `${tag}: exempt spots ${near} not filled last (${c.order})`);
  ok(s.every(q => q.y - it / 2 >= top + O.edge - pad - 1e-9 && q.y + it / 2 <= bottom - O.edge + pad + 1e-9), `${tag}: outside the page box (step ${s.step})`);
  const w = lane.wide ? 1 : 0, climb = A.stem[w] + A.bellows[w] + A.link[w] / 2 + A.rise; // (impl r2) stacked above the exit
  ok(s.every((q, k) => k === 0 || q.y - s[k - 1].y >= it + (exit && q.y < exit[1] && !(s.rung === "6b" && near.includes(k)) ? Math.max(O.space, climb) : O.space) - 1e-9), `${tag}: closer than item + space (+ the cup's climb above the exit; not for 6b's exempt spots)`);
  if (chute) for (const q of s) {
    const b = itemBox([q.x, q.y], it), cb = cbox(chute), xClear = b.right + 1 <= cb.left + 1e-9 || b.left - 1 >= cb.right - 1e-9;
    ok(xClear || b.bottom + O.space <= cb.top + 1e-9 || b.top - O.space >= cb.bottom - 1e-9, `${tag}: spot ${q.y} by the chute`);
  }
  if (chute) { // (r2.1) the swing band: every spot outside it but the exempt ones (r2.2 ladder)
    const e = exit[1], lo = e - headroom(lane) - O.space - it / 2, hi = e + it / 2 + O.space + it / 2;
    s.forEach((q, j) => { if (q.y > lo + 1e-9 && q.y < hi - 1e-9) { ok(near.includes(j), `${tag}: spot ${j} (${q.y.toFixed(1)}) in the swing band [${lo.toFixed(1)}, ${hi.toFixed(1)}], not exempt`); bandLast.add(tag); } });
    if (!s.room) ok(s.filter(q => q.y <= lo + 1e-9).length <= 1, `${tag}: no side room and ${s.filter(q => q.y <= lo + 1e-9).length} spots above the band`);
  }
  if (reach) { const R = reach(s[0].x); ok(s.every(q => q.y >= R.lo - 1e-9 && q.y <= R.hi + 1e-9), `${tag}: outside reach [${R.lo}, ${R.hi}]`); }
}
const bandLast = new Set();
check("P2 spots: ordered, in the lane, clear of the clamp (wide), in the page box ± edge/over, item + space apart (above the exit + the climb, but 6b's exempt), clear of the chute and the swing band (but the exempt spots, filled last), in reach; red at 6e (real, or synthetic H ≥ n(item + space) + item); prints per screen the real pages at each rung (r2.3, incl. 800 and 1024) and 6b's pages by name", () => {
  const steps = {}, bad = [], byVw = {}, phone = {}, b6 = [];
  let slack = Infinity, n = 0;
  for (const [vw] of SCREENS) byVw[vw] = {};
  for (const c of REAL) {
    spotsOk(c); steps[c.spots.step] = (steps[c.spots.step] ?? 0) + 1;
    const r = c.spots.rung ?? `step ${c.spots.step}`;
    byVw[c.vw][r] = (byVw[c.vw][r] ?? 0) + 1;
    if (c.spots.rung === "6e") bad.push(c.tag);
    if (c.spots.rung === "6b") b6.push(c.tag);
    if (c.n > 1 && !c.spots.rung) { slack = Math.min(slack, c.spots.slack); if (c.vw <= 390) phone[c.vw] = Math.min(phone[c.vw] ?? Infinity, c.spots.slack); }
  }
  const rungs = Object.entries(byVw).map(([v, m]) => `${v}: ${["6a", "6c", "6d", "6b", "6e"].map(r => `${r} ${m[r] ?? 0}`).join(" ")}`).join("; ");
  const used = new Set(REAL.map(c => c.spots.rung).filter(Boolean));
  ok(!bad.length, `${bad.length} real pages at 6e: ${bad.slice(0, 4).join("; ")}; rungs by screen ${rungs}`);
  ok(["6a", "6c", "6d", "6b"].every(r => used.has(r)), `a rung no real page uses (r2.3: remove it): used ${[...used]}`);
  for (const [vw, vh] of process.env.QUICK ? [] : SCREENS) { // QUICK=1 skips the H sweep (a local loop; the suite runs it)
    const it = laneOf(vw).item;
    for (let H = 40; H <= 520; H += 10) for (const nn of [1, 2, 3]) for (const c of synth(vw, vh, H, nn)) {
      n++; spotsOk(c);
      if (c.spots.rung === "6e" && H >= nn * (it + O.space) + it) bad.push(c.tag);
    }
  }
  ok(!bad.length, `synthetic step 6: ${bad.slice(0, 4).join("; ")} (${bad.length})`);
  return `real pages by step ${JSON.stringify(steps)}; rungs by screen (real) ${rungs}; 6b pages: ${b6.join("; ") || "none"}; least slack off the ladder ${slack.toFixed(1)} px (phones ${JSON.stringify(Object.fromEntries(Object.entries(phone).map(([k, v]) => [k, +v.toFixed(1)])))}); a spot in the band on ${bandLast.size} pages; ${n} synthetic`;
});

// ---- P3 ----
check("P3 schedule and speed: t1 = p1/.72·T; J + side + travel + back ≤ Δ, and (r2.2) the tight J + side + travel; last job (both) by p .69, park by T − .05; carriage ≤ vmax (+1%) at 1 ms, no step > 5% of vmax", () => {
  for (const n of [1, 2, 3]) {
    const plan = dispensePlan(rigGeom(measure(390, 844, 300, { lane: laneOf(390) }), "left"), n, laneOf(390), "crank"), t1 = scheduleOf(plan);
    ok(t1.every((t, k) => Math.abs(t - plan[k].p1 / P_END * T) < 1e-12), `n${n}: t1`);
    const D = (FB - FA) / n / P_END * T;
    ok(n === 1 || Jsum + RET <= D + 1e-9, `n${n}: ${Jsum + RET} > Δ ${D}`);
    ok(n === 1 || JT + A.side + J.travel <= D + 1e-9, `n${n}: tight ${JT + A.side + J.travel} > Δ ${D}`); // (r2.2) ladder pages: no back
    ok(pOf(t1.at(-1) + Jsum) <= .69 + 1e-9 && t1.at(-1) + Jsum + A.park <= T - .05 + 1e-9, `n${n}: last job ends p ${pOf(t1.at(-1) + Jsum)}`);
    ok(pOf(t1.at(-1) + JT) <= .69 + 1e-9 && t1.at(-1) + JT + A.park <= T - .05 + 1e-9, `n${n}: tight last job ends p ${pOf(t1.at(-1) + JT)}`);
  }
  let vmax = 0, dv = 0;
  for (const { rig, tag } of ARM) {
    let y0 = rig.poseAt(0).yc, v0 = 0;
    for (let i = 1; i <= Math.round(T * 1000); i++) {
      const y = rig.poseAt(i / 1000).yc, v = (y - y0) * 1000;
      vmax = Math.max(vmax, Math.abs(v)); dv = Math.max(dv, Math.abs(v - v0));
      ok(Math.abs(v) <= A.vmax * 1.01, `${tag}: ${v.toFixed(0)} px/s at ${i} ms`);
      ok(Math.abs(v - v0) <= .05 * A.vmax, `${tag}: speed steps ${Math.abs(v - v0).toFixed(1)} px/s at ${i} ms`);
      y0 = y; v0 = v;
    }
  }
  return `${ARM.length} arm cases; peak ${vmax.toFixed(0)} px/s, largest step ${dv.toFixed(1)} px/s per ms; dTravel ${dTravel()} px`;
});

// ---- P4 ----
check("P4 kinematics: |tip − S| = r, cup plumb, φ within its keys (r2: φ_wait and the side-steps too), cos φ_spot ≤ 1, carriage on the screw, held item at tip + (0, hang)", () => {
  for (const { rig, spots, order, tag } of ARM) {
    const g = rig.g, phis = [g.phiPick, g.phiWait, ...rig.park, ...rig.sides, ...order.map(j => g.phiAt(spots[j].x))], lo = Math.min(...phis), hi = Math.max(...phis);
    ok(spots.every(q => Math.abs(q.x - g.colX) <= g.r + 1e-9), `${tag}: a spot out of reach`);
    for (let i = 0; i <= 2000; i++) {
      const tp = T * i / 2000, P = rig.poseAt(tp);
      ok(Math.abs(Math.hypot(P.tip[0] - P.S[0], P.tip[1] - P.S[1]) - g.r) < 1e-9 && P.S[0] === g.colX, `${tag}: link at ${tp}`);
      ok(P.phi >= lo - 1e-9 && P.phi <= hi + 1e-9, `${tag}: φ ${P.phi} at ${tp}`);
      ok(P.yc - g.carriage / 2 >= rig.col.top - 1e-9 && P.yc + g.carriage / 2 <= rig.col.bottom + 1e-9, `${tag}: carriage off the screw at ${tp}`);
      if (P.held >= 0 && tp >= rig.ends[P.held].gripEnd) ok(Math.abs(P.carry[0] - P.tip[0]) < 1e-9 && Math.abs(P.carry[1] - P.tip[1] - g.hang) < 1e-9, `${tag}: held item off the claw at ${tp}`);
    }
  }
  return `${ARM.length} cases × 2001 samples`;
});

// ---- P5 ----
const lipHits = new Set();
let lipWorst = 0;
check("P5 hand-offs: at the lip O's item = E4's at p1 (.5 px, size, rot 0) and exactly one shows; the cup, stem and link off the sliding item before t1 (its reach starts at t1); at the bracket the carried centre = the spot", () => {
  let worst = 0;
  for (const c of ARM) {
    const { rig, box, lane, plan, folds, n, spots, order, tag } = c;
    for (let k = 0; k < n; k++) {
      const e = itemPose(box, box.gate, lane, folds[k], 1 - 1e-9), P = rig.poseAt(rig.t1[k]);
      ok(P.held === k && Math.hypot(P.carry[0] - e.c[0], P.carry[1] - e.c[1]) <= .5 && Math.abs(e.size - lane.item) <= .5 && Math.abs(e.rot) <= .5, `${tag}: lip hand-off ${k}`);
      const { p0, p1 } = plan[k];
      for (let i = 1; i <= 4000; i++) { // ph.fold over k's window and on to its bracket
        const f = (p0 + (p1 - p0) * i / 4000 * 1.5) / FB, p = f * FB, tp = tpOf(p), u = (p - p0) / (p1 - p0);
        const eOn = u < 1 && itemPose(box, box.gate, lane, folds[k], u).op > 0, Q = rig.poseAt(tp), oOn = Q.held === k && n * Math.min(1, f) >= k + 1;
        if (tp < rig.ends[k].setEnd) ok(eOn !== oOn, `${tag}: item ${k} at f ${f.toFixed(5)}: E4 ${eOn}, O ${oOn}`);
      }
      for (let i = 0; i < 400; i++) { // before t1_k: the claw is off item k as it slides
        const p = p0 + (p1 - p0) * i / 400, tp = tpOf(p), Q = rig.poseAt(tp);
        if (tp >= rig.t1[k]) continue;
        const it = itemPose(box, box.gate, lane, folds[k], (p - p0) / (p1 - p0));
        if (it.op <= 0) continue;
        const B = partsOf(rig, Q, lane), ib = itemBox(it.c, it.size, it.rot); // (r2) the link too; boxes clear of the item's bounding box skip sqGap
        const cl = [...clawBoxes(B), ...linkBoxes(B.link)].filter(b => gap(b, ib) <= 0), d = cl.length ? Math.min(...cl.map(b => sqGap(it, b))) : 1;
        if (d <= 0) { lipHits.add(tag); lipWorst = Math.min(lipWorst, d); }
      }
      const S = rig.poseAt(rig.ends[k].setEnd - 1e-9), q = spots[order[k]];
      worst = Math.max(worst, Math.hypot(S.carry[0] - q.x, S.carry[1] - q.y));
      ok(Math.hypot(S.carry[0] - q.x, S.carry[1] - q.y) <= .5 && rig.poseAt(rig.ends[k].setEnd).placed === k + 1, `${tag}: bracket hand-off ${k}: ${S.carry} vs ${q.x},${q.y}`);
    }
  }
  const real = [...lipHits].filter(t => REAL.some(c => c.tag === t));
  ok(!lipHits.size, `the waiting or arriving cup meets item k on its way out of the mouth in ${lipHits.size} of ${ARM.length} cases (${real.length} real), up to ${(-lipWorst).toFixed(2)} px; e.g. ${[...lipHits].slice(0, 2).join("; ")}`);
  return `bracket worst ${worst.toExponential(1)} px`;
});

// ---- P6 / P6b ----
// The folder's drawn parts (origami.js createFolder, 100-unit square, right-gate frame) as boxes, less the lip and the
// table's top strip (2 units) that the item rests on. A left gate mirrors x.
const TRAIN_AT = [16, 76];
// the hopper (M30 1H100L92 16H40Z) as 1-unit slices, each as wide as its top
const HOPPER = Array.from({ length: 15 }, (_, i) => [30 + 10 * i / 15, 1 + i, 100 - 8 * i / 15, 2 + i]);
const ART_NAME = ["plate", "table", "post", "sleeve", ...Array(15).fill("hopper"), ...layoutTrain(E.train).map((g, i) => `gear ${i}`), "face"];
const ART_U = [[0, 86, 100, 100], [30, 78, 100, 86], [30, 6, 35, 76], [27, 66, 38, 72], ...HOPPER,
  ...layoutTrain(E.train).map(g => [TRAIN_AT[0] + g.x - g.r - E.train.m, TRAIN_AT[1] + g.y - g.r - E.train.m, TRAIN_AT[0] + g.x + g.r + E.train.m, TRAIN_AT[1] + g.y + g.r + E.train.m])];
function artBoxes(box) {
  const k = box.size / 100, R = box.gate === "right";
  return ART_U.map(([a, b, c, d]) => { const xa = R ? a : 100 - c, xc = R ? c : 100 - a; return bx(box.x + k * xa, box.y + k * b, box.x + k * xc, box.y + k * d); });
}
check("P6 chute: screw, carriage and the parked arm off chuteBox; link and cup in it only while moving (impl r1: P5 holds the cup off the sliding item in time); the last park off every spot (the first: no item rests yet; r2.1: the link may lie over the item just set); a moving carriage never over a loaded item", () => {
  const where = {}, fbPark = new Set();
  for (const c of ARM) {
    const { rig, chute, lane, spots, order, tag } = c, cb = cbox(chute), it = lane.item;
    for (const tp of times(rig, .01)) {
      const P = rig.poseAt(tp), B = partsOf(rig, P, lane), seg = P.seg;
      ok(!meets(B.screw, cb) && !meets(B.carriage, cb) && !meets(B.head, cb), `${tag}: screw/carriage/head in the chute at ${tp.toFixed(3)} (${seg})`);
      const inC = [...linkBoxes(B.link), ...clawBoxes(B)].some(b => meets(b, cb));
      if (inC) {
        where[seg] = (where[seg] ?? 0) + 1;
        ok(seg !== "parked" && !(seg === "wait" && tp >= rig.ends.at(-1).setEnd), `${tag}: link/claw in the chute at ${tp.toFixed(3)} (${seg})`);
      }
      if (seg === "parked" || (seg === "wait" && tp >= rig.ends.at(-1).setEnd)) {
        ok(!inC, `${tag}: parked arm in the chute`);
        const own = order.at(-1), mine = j => j === own ? [B.screw, B.head, B.foot, ...clawBoxes(B)] : allBoxes({ ...B, item: null });
        if (P.placed && !spots.every((q, j) => mine(j).every(b => !meets(b, itemBox([q.x, q.y], it))))) {
          ok(c.spots.rung === "6e", `${tag}: parked arm over a spot at ${tp.toFixed(3)}`); // 6e pages: P2 and P18 report them
          fbPark.add(tag);
        }
      }
      // loaded before this job (the job's own item is beside the clamp from its set to the end of its rise: the hand-off)
      const own = ["set", "release", "rise"].includes(seg) ? rig.segs.find(q => q.t0 <= tp && tp < q.t0 + q.dur && q.seg === seg)?.k : -1;
      for (let k = 0; k < P.placed; k++) if (k !== own) {
        const q = spots[order[k]], ib = itemBox([q.x, q.y], it);
        ok(!meets(B.carriage, ib), `${tag}: carriage over loaded item ${k} at ${tp.toFixed(3)} (${seg})`);
      }
    }
  }
  return `link/cup samples in chuteBox by segment ${JSON.stringify(where)}; parked over a spot only on ${fbPark.size} 6e cases (${[...fbPark].filter(t => REAL.some(c => c.tag === t)).length} real)`;
});
check("P6b folder art: over approach, reach, grip and lift, the cup and link stay ≥ arm.clear from the folder's parts (less lip and table-top), its face (r2.1) and item k+1's sheet; at 360, 390, 768, 800, 1024, 1280", () => {
  let worst = Infinity, at = "";
  const bad = [], byPart = {};
  for (const c of ARM.filter(c => [360, 390, 768, 800, 1024, 1280].includes(c.vw))) {
    const { rig, box, lane, plan, folds, n, tag } = c, mx = box.gate === "right" ? box.x + box.size : box.x;
    const art = [...artBoxes(box), bx(mx, box.y, mx, box.y + box.size)]; // the face: the mouth's plane over the box's height
    for (const tp of times(rig, .005)) {
      const P = rig.poseAt(tp);
      if (!["approach", "reach", "grip", "lift"].includes(P.seg)) continue; // §8 P6b's scope (r2: and the reach)
      const B = partsOf(rig, P, lane), mine = [...linkBoxes(B.link), ...clawBoxes(B)], p = pOf(tp);
      const next = []; // item k+1 (the next sheet), where shown
      for (let k = 0; k < n; k++) { const u = (p - plan[k].p0) / (plan[k].p1 - plan[k].p0); if (u > 0 && u < 1 && tp < rig.t1[k] - 1e-9) { const e = itemPose(box, box.gate, lane, folds[k], u); if (e.op > 0 && u < E.eject) next.push(itemBox(e.c, e.size, e.rot)); } }
      [...art, ...next].forEach((o, oi) => { for (const b of mine) { const d = gap(b, o); if (d < worst) { worst = d; at = `${tag} ${P.seg} ${tp.toFixed(3)} vs ${oi < art.length ? ART_NAME[oi] : "next sheet"}`; } if (d < A.clear - 1e-9) { const nm = oi < art.length ? ART_NAME[oi] : "next sheet"; byPart[nm] = byPart[nm] ?? new Set(); byPart[nm].add(tag); if (bad.at(-1) !== tag) bad.push(tag); } } });
    }
  }
  ok(worst >= A.clear - 1e-9, `${worst.toFixed(2)} px < arm.clear ${A.clear} at ${at}${bad.length ? `; ${bad.length} cases under (${bad.filter(t => REAL.some(c => c.tag === t)).length} real): ${Object.entries(byPart).map(([k, v]) => `${k} ${v.size}`).join(", ")}; e.g. ${bad.slice(0, 3).join("; ")}` : ""}`);
  return `least ${worst.toFixed(2)} px at ${at}`;
});

// ---- P7 ----
check("P7 path: in the lane from each swing's end to the next swing's start (r2: at wide the side-step's cup may use the inset before the page); never in the page's text box; off D's headBox after the swing", () => {
  const hb = new Map();
  for (const c of ARM) {
    const { rig, lane, M, G, kind, tag } = c, text = bx(M.left + M.pLeft, M.top + M.pTop, M.left + M.W - M.pLeft, M.top + M.H - M.pTop);
    const k = `${c.vw}|${M.H}|${c.feed}|${kind}`;
    if (!hb.has(k)) { const h = headBox(kind, G); hb.set(k, bx(h.left, h.top, h.right, h.bottom)); }
    const head = hb.get(k), swing0 = rig.segs.find(s => s.seg === "swing");
    for (const tp of times(rig, .01)) {
      const P = rig.poseAt(tp), B = partsOf(rig, P, lane), all = allBoxes(B);
      ok(all.every(b => !meets(b, text)), `${tag}: O in the text box at ${tp.toFixed(3)} (${P.seg})`);
      if (["travel", "set", "release", "rise", "side", "return"].includes(P.seg)) {
        const m = lane.wide ? O.inset : 0;
        ok(all.every(b => b.left >= lane.x0 - m - 1e-9 && b.right <= lane.x1 + m + 1e-9) && [B.screw, B.carriage, ...(B.item ? [B.item] : [])].every(b => b.left >= lane.x0 - 1e-9 && b.right <= lane.x1 + 1e-9), `${tag}: out of the lane at ${tp.toFixed(3)} (${P.seg}): ${union(all).left.toFixed(1)}–${union(all).right.toFixed(1)} vs ${lane.x0}–${lane.x1}`);
        if (tp >= swing0.t0 + swing0.dur) ok(all.every(b => !meets(b, head)), `${tag}: O meets D's head at ${tp.toFixed(3)}`);
      }
    }
  }
});

// ---- P8 ----
check("P8 stage: every part at y ≥ topPad, x in [0, stageW], y ≤ stageH + below; at rigUp and rigUp + 32; no hover/lift guard binds on a real page (r2); svg.rig overflow visible and the light slot ≥ below (r2.1's question); no literal 56 in placer.js", () => {
  const cases = [...ARM, ...REAL.map(c => pageCase(c.vw, { ...c.M, stageH: c.M.stageH + 32, top: c.M.top + 32 }, c.feed, c.kind, c.folds, c.tag + " +32")).filter(c => c.rig)];
  let low = -Infinity, over = 0;
  const bad = new Map(), capped = cases.filter(c => c.rig.g.capped), capReal = capped.filter(c => REAL.some(r => r.tag === c.tag || r.tag + " +32" === c.tag));
  ok(!capReal.length, `a hover/lift guard binds on ${capReal.length} real pages: ${capReal.slice(0, 3).map(c => c.tag).join("; ")}`);
  const base = read("base.css");
  ok(/svg\.rig\s*\{[^}]*overflow:\s*visible/.test(base) && +base.match(/--card-lights-h:\s*(\d+)px/)[1] >= O.below, "svg.rig clips, or the light slot is under origami.below");
  for (const { rig, lane, G, tag } of cases) for (const tp of times(rig, .02)) {
    const P = rig.poseAt(tp), u = union(allBoxes(partsOf(rig, P, lane)));
    low = Math.max(low, u.bottom - G.stageH);
    if (!(u.top >= C.topPad - 1e-9 && u.left >= -1e-9 && u.right <= G.stageW + 1e-9 && u.bottom <= G.stageH + O.below + 1e-9)) {
      over = Math.max(over, C.topPad - u.top);
      if (!bad.has(tag)) bad.set(tag, `${tag}: top ${u.top.toFixed(2)}, left ${u.left.toFixed(2)}, bottom ${(u.bottom - G.stageH).toFixed(2)} below the stage at ${tp.toFixed(3)} (${P.seg})`);
    }
  }
  const real = [...bad.keys()].filter(t => REAL.some(c => c.tag === t || c.tag + " +32" === t));
  ok(!bad.size, `${bad.size} cases (${real.length} real) out of the stage, up to ${over.toFixed(2)} px over topPad; e.g. ${[...bad.values()].slice(0, 2).join("; ")}`);
  ok(!/\b56\b/.test(read("placer.js").replace(/\/\/.*$/gm, "")), "placer.js has a literal 56");
  return `${cases.length} cases; lowest part ${low.toFixed(1)} px below the stage (below ${O.below}); guards bind on ${capped.length} synthetic cases`;
});

// ---- P9 ----
check("P9 vs F: O's parts off F's arm (S–E–T–P, ±3 px) at every p in [.55, .72]", () => {
  for (const c of ARM) {
    const { rig, lane, G, tag } = c, arm = armRig(G), pts = [];
    for (let i = 0; i <= 40; i++) { const a = arm.at({ feed: 1, print: 1, stamp: i / 40, turn: 0, fold: 1, drop: 0 }); pts.push([arm.S, a.E], [a.E, a.T], [a.T, a.P]); }
    const fb = pts.flatMap(([a, z]) => linkBoxes({ a, z, w: 6 }));
    for (let p = FB; p <= P_END + 1e-9; p += .005) {
      const all = allBoxes(partsOf(rig, rig.poseAt(tpOf(p)), lane)), u = union(all);
      for (const f of fb) if (meets(u, f)) ok(all.every(b => !meets(b, f)), `${tag}: O meets F's arm at p ${p.toFixed(3)}`);
    }
  }
});

// ---- P10 ----
check("P10 purity: no rAF, timers or clocks in placer.js; poseAt is a pure function of tp", () => {
  const src = read("placer.js").replace(/\/\/.*$/gm, "");
  ok(!/requestAnimationFrame|setTimeout|setInterval|Date\.now|performance\.now/.test(src), "a clock or timer in placer.js");
  const { rig } = ARM[0], a = JSON.stringify(rig.poseAt(2.345));
  rig.poseAt(5); rig.poseAt(0);
  ok(JSON.stringify(rig.poseAt(2.345)) === a, "poseAt depends on its history");
});

// ---- P18 (r2.1): no crossing ----
// D3 C12: P18's body takes the parts function, so P18-3D runs it on the GL arm's silhouettes (placer3d.js silhouetteParts)
const P18_NAME = "P18 no crossing (r2.4): at every sample the cup, bellows, stem, pin, link and carried item are off every resting item, except (i) the link over the item just set until the next reach (and at rest after the last job); (ii) an exempt fold passed in front by a moving job (reach to travel, side, return, back), ≤ n − 1 (fold, job) passes a page, ≤ n on 6b pages; (iii) 6b pages only, the stem, bellows, cup and pin (with the link) of a later, lower fold's set, release, rise, side-step or moving last park in front of the upper fold, ≤ .27 s and ≤ 10 + pinR px; (iv) the link ≤ 1 px over the fold below during (the end of travel,) set, release and rise; the final parked pose clear of every fold but (i); red on real pages, synthetic printed as warnings; g.op-arm paints over the holder";
function p18(parts) {
  const bad = new Map(), over = [], e6 = new Set(), durBad = [], below = { pages: new Set(), max: 0 }, rest = { least: Infinity, at: "" }, DT = .01, ii = { pages: 0, passes: 0, most: 0 }, iii = new Map(); // iii: page -> {dur by pair, over}
  let worst = 0, iiiOver = 0, iiiDur = 0, iiiPin = 0;
  for (const c of ARM) {
    const { rig, lane, spots, order, n, tag } = c, it = lane.item, rung = spots.rung, w = lane.wide ? 1 : 0, pinR = A.link[w] / 2;
    const ex = !c.exit ? [] : [...spots.keys()].sort((a, b) => Math.abs(spots[a].y - c.exit[1]) - Math.abs(spots[b].y - c.exit[1])).slice(0, spots.exempt ?? 0);
    const passes = new Set(), dur = new Map();
    for (const tp of times(rig, DT)) {
      const P = rig.poseAt(tp);
      if (!P.placed) continue;
      const sg = rig.segs.find(q => tp >= q.t0 && tp < q.t0 + q.dur), job = sg?.k;
      const B = parts(rig, P, lane), link = linkBoxes(B.link);
      const named = [["pin", B.pin], ["stem", B.stem], ["bellows", B.bellows], ["cup", B.cup], ...(B.item ? [["item", B.item]] : [])];
      for (let k = 0; k < P.placed; k++) {
        const j = order[k], q = spots[j], ib = itemBox([q.x, q.y], it), just = k === P.placed - 1 && (k === n - 1 || tp < rig.t1[k + 1]);
        for (const [nm, b] of [...named, ...(just ? [] : link.map(l => ["link", l]))]) {
          const d = gap(b, ib);
          if (d >= -1e-9) continue;
          // (iii) first, then (ii). impl r2.3: (iii) also takes the cup (the bellows' foot), the link at the pin, and the last
          // job's park (its side-step to φ_side); (ii) takes the whole moving job (grip, lift, travel, side, return too: all
          // spots share x, so the level reach and swing at the exit height continue down the travel), one pass per (fold, job)
          if (rung === "6b" && ["pin", "stem", "bellows", "cup", "link"].includes(nm) && ["set", "release", "rise", "side", "park"].includes(P.seg) && job > k && spots[order[job]].y > q.y) { // (iii)
            const key = `${k}/${job}`, sp = dur.get(key); dur.set(key, sp ? [sp[0], tp] : [tp, tp]);
            iiiOver = Math.max(iiiOver, -d); iiiPin = pinR;
            if (-d > 10 + pinR + 1e-9) { worst = Math.min(worst, d); if (!bad.has(tag)) bad.set(tag, `${tag} at ${tp.toFixed(3)} (${P.seg}, ${nm}) item ${k}: (iii) ${(-d).toFixed(2)} px > 10 + pinR`); }
            continue;
          }
          if (rung && rung !== "6e" && ex.includes(j) && ["reach", "grip", "lift", "swing", "travel", "side", "return", "back"].includes(P.seg)) { passes.add(`${k}/${job}`); continue; } // (ii)
          // (iv, r2.4) the link of a fold set right above may lie ≤ 1 px over this lower one's corner while it sets; impl r2.4:
          // instead of set, release, rise -> also the end of travel (0.1 px on the 4 real 800 6d pages, 3 px above the set)
          if (nm === "link" && ["travel", "set", "release", "rise"].includes(P.seg) && job > k && q.y > spots[order[job]].y && -d <= 1 + 1e-9) { below.pages.add(tag); below.max = Math.max(below.max, -d); continue; }
          if (rung === "6e") { e6.add(tag); continue; } // 6e: no exception applies; P2 is red on it (real) or warns (synthetic)
          worst = Math.min(worst, d);
          if (!bad.has(tag)) bad.set(tag, `${tag} at ${tp.toFixed(3)} (${P.seg}, ${nm}) item ${k}${rung ? ` [${rung}]` : ""}`);
        }
      }
    }
    if (passes.size) { ii.pages++; ii.passes += passes.size; ii.most = Math.max(ii.most, passes.size); if (passes.size > (rung === "6b" ? n : n - 1)) over.push(`${tag} ${passes.size} [${[...passes]}]`); }
    for (const [key, [a0, a1]] of dur) { const t = a1 - a0; iiiDur = Math.max(iiiDur, t); if (t > .27 + DT + 1e-9) durBad.push(`${tag}: (iii) ${key} ${t.toFixed(2)} s`); }
    if (dur.size) iii.set(tag, dur.size);
    // (r2.4) the final parked pose, held to T: clear of every fold, but (i)'s link and carriage over the last one set
    if (REAL.includes(c) && rung !== "6e") {
      const P = rig.poseAt(T), B = parts(rig, P, lane), solid = [B.pin, B.stem, B.bellows, B.cup, B.screw, B.head, B.foot];
      order.forEach((j, k) => {
        const q = spots[j], ib = itemBox([q.x, q.y], it), last = k === n - 1;
        const d = Math.min(...[...solid, ...(last ? [] : [B.carriage, ...linkBoxes(B.link)])].map(b => gap(b, ib)));
        if (d < rest.least) rest.least = d, rest.at = `${tag} item ${k}`;
      });
    }
  }
  const css = read("page.css"), z = sel => +(css.match(new RegExp(`${sel.replace(/\./g, "\\.")}\\s*\\{[^}]*z-index:\\s*(\\d+)`)) ?? [])[1];
  ok(z("svg.rig.front") > z(".persp"), "svg.rig.front does not paint over .persp");
  const isReal = t => REAL.some(c => t === c.tag || t.startsWith(c.tag + " ") || t.startsWith(c.tag + ":"));
  const real = [...bad.keys()].filter(isReal), synth = [...bad.keys()].filter(t => !isReal(t)), durReal = durBad.filter(isReal);
  const byVw = {}; for (const t of bad.keys()) { const v = t.split(" ")[0]; byVw[v] = (byVw[v] ?? 0) + 1; }
  const sum = `final parked pose least clearance ${rest.least.toFixed(2)} px (${rest.at}); (iv) link over the fold below on ${[...below.pages].filter(isReal).length} real pages, max ${below.max.toFixed(2)} px; synthetic warnings: ${synth.length} cases outside (i)–(iv) up to ${(-worst).toFixed(2)} px, ${over.filter(t => !isReal(t)).length} over the pass count, ${durBad.length - durReal.length} over .27 s; (ii) ${ii.passes} passes on ${ii.pages} pages, at most ${ii.most} a page; (iii) on ${iii.size} 6b cases, max overlap ${iiiOver.toFixed(2)} px (10 + pinR = ${(10 + iiiPin).toFixed(2)}), longest ${iiiDur.toFixed(2)} s`;
  const realOver = over.filter(isReal);
  ok(!realOver.length && !real.length && !durReal.length && rest.least >= -1e-9, `real pages: ${realOver.length} over the pass count (${realOver.join("; ")}); ${real.length} outside (i)–(iv) (${real.map(t => bad.get(t)).join("; ")}); ${durReal.join("; ")}; ${e6.size} 6e cases not counted; ${sum}`);
  return `${ARM.length} cases (${e6.size} at 6e cross, none real: P2); ${sum}`;
}
let p18sum = null;
check(P18_NAME, () => (p18sum = p18(partsOf)));
// P18-3D (design/D3.md r4 §8.2): the same, each arm part as its 3D silhouette; it can't be worse than P18 (SC1), so it
// passes and its clearances are P18's or larger
check("P18-3D no crossing with the GL arm's silhouettes (placer3d.js silhouetteParts in place of partsOf)", () => {
  const s3 = p18(silhouetteParts), num = t => [...t.matchAll(/-?\d+(?:\.\d+)?/g)].map(m => +m[0]);
  if (p18sum) { const a = num(p18sum), b = num(s3), dif = a.flatMap((v, i) => v !== b[i] ? [`#${i} ${v} -> ${b[i]}`] : []);
    return `${dif.length ? `differs from P18 at ${dif.join(", ")}` : "same numbers as P18"}; ${s3}`; }
  return s3;
});

// ---- jsdom: P11–P13 ----
const JSDOM_DIR = process.env.JSDOM_DIR;
const JSDOM = JSDOM_DIR && createRequire(`${JSDOM_DIR}/`)("jsdom").JSDOM;
function env({ url = "https://card.test/", store } = {}) {
  const dom = new JSDOM(`<!doctype html><body><nav class="controls"><button class="motion-toggle"></button></nav><svg><g class="back"></g><g class="front"></g></svg><div class="persp"></div></body>`, { url });
  const d = dom.window.document;
  if (store) for (const [k, v] of Object.entries(store)) dom.window.localStorage.setItem(k, v);
  return { dom, w: dom.window, d, mount: d.querySelector(".controls"), back: d.querySelector(".back"), front: d.querySelector(".front"), persp: d.querySelector(".persp") };
}
const phAt = tp => { const p = pOf(tp); return { feed: 1, print: 1, stamp: 1, turn: 0, fold: Math.min(1, Math.max(0, p / FB)), drop: 0 }; };
function built(vw = 390, kind = "crank", feed = "left", folds = NAMES, H = 300) {
  const E0 = env(), O0 = createOrigami(E0.mount, () => {});
  O0.write(vw);
  const G = rigGeom(measure(vw, 900, H, { lane: laneOf(vw) }), feed);
  const placer = O0.part({ back: E0.back, front: E0.front, persp: E0.persp }, G, { machine: kind, folds });
  return { ...E0, O: O0, G, placer };
}
if (!JSDOM) for (const n of ["P11", "P12", "P13"]) skip(n, "no JSDOM_DIR");
else {
  check("P11 build: one g.op-arm in front, nothing in back; one div.op-pg (replaced on a second call) with n slots of shapeSVG at lane.item; labels; aria-hidden; no pointer events", () => {
    for (const vw of [390, 1280]) for (const n of [2, 3]) {
      const B = built(vw, "crank", "left", NAMES.slice(0, n)), L = laneOf(vw);
      ok(B.front.querySelectorAll(":scope > g.op-arm").length === 1 && !B.back.children.length, `${vw}: arm count`);
      const pg = B.persp.querySelectorAll(":scope > .op-pg");
      ok(pg.length === 1 && pg[0].getAttribute("aria-hidden") === "true" && pg[0].style.getPropertyValue("--op-item") === `${L.item}px`, `${vw}: holder`);
      const slots = [...pg[0].querySelectorAll(".op-slot")];
      const norm = h => { const t = B.d.createElement("span"); t.innerHTML = h; return t.innerHTML; };
      ok(slots.length === n && slots.every(s => { const nm = s.getAttribute("data-label").split(" · ")[2]; return s.querySelector(".op-item").innerHTML === norm(shapeSVG(nm)) && /^bracket · \d\/\d · /.test(s.getAttribute("data-label")); }), `${vw}: slots`);
      const labels = [...B.d.querySelectorAll("[data-label]")].map(e => e.getAttribute("data-label"));
      ok(labels.includes("placer arm") && labels.filter(l => l.startsWith("placer · item")).length === n && labels.every(l => !l.startsWith("P")), `${vw}: labels ${labels}`);
      ok(B.front.querySelector(".op-arm").closest("svg") && [...B.front.querySelectorAll(".op-carry > svg")].every(s => s.getAttribute("overflow") === "visible"), "carried items");
      B.O.part({ back: B.back, front: B.front, persp: B.persp }, B.G, { machine: "crank", folds: NAMES.slice(0, n) });
      ok(B.persp.querySelectorAll(":scope > .op-pg").length === 1, `${vw}: a second call added a holder`);
    }
    ok(/\.op-pg\s*\{[^}]*pointer-events:\s*none/.test(read("placer.css")), "holder takes pointer events");
  });
  check("P12 update: parked with no .on at 0; all .on and parked at T; .on at each hand-off in fillOrder; same (ph, tp) writes nothing; update(T) after a sweep = fresh; opacity follows drop", () => {
    for (const vw of [390, 1280]) {
      const B = built(vw), { rig } = B.placer, on = () => [...B.persp.querySelectorAll(".op-slot")].map(s => s.querySelector(".op-item").classList.contains("on"));
      const carried = () => [...B.front.querySelectorAll(".op-carry")].filter(e => e.getAttribute("visibility") === "visible").length;
      B.placer.update(phAt(0), 0);
      ok(on().every(v => !v) && rig.poseAt(0).seg === "parked", `${vw}: tp 0`);
      const seen = [];
      for (let i = 0; i <= 3000; i++) {
        const tp = T * i / 3000, before = on();
        B.placer.update(phAt(tp), tp);
        const after = on();
        ok(carried() <= 1, `${vw}: ${carried()} carried items at ${tp}`);
        after.forEach((v, j) => { if (v && !before[j]) seen.push([j, tp]); ok(!before[j] || v, `${vw}: slot ${j} went off`); });
      }
      ok(on().every(v => v) && !carried(), `${vw}: at T`);
      const ends = rig.ends.map(e => e.setEnd);
      ok(seen.length === 3 && seen.every(([j, tp], k) => Math.abs(tp - ends[k]) <= T / 3000 + 1e-9), `${vw}: hand-offs ${JSON.stringify(seen)} vs ${ends}`);
      const mo = new B.w.MutationObserver(() => {});
      mo.observe(B.d.body, { attributes: true, subtree: true });
      B.placer.update(phAt(T), T);
      ok(mo.takeRecords().length === 0, `${vw}: a repeat update wrote`);
      const F = built(vw), seen2 = E0 => { const c = E0.front.cloneNode(true); c.querySelectorAll('.op-carry[visibility="hidden"]').forEach(e => e.removeAttribute("transform")); return c.innerHTML.replace(/op-th-\d+/g, "") + E0.persp.innerHTML; };
      F.placer.update(phAt(T), T);
      ok(seen2(F) === seen2(B), `${vw}: update(T) after a sweep differs from a fresh one`);
      const arm = B.front.querySelector(".op-arm");
      for (const [dr, want] of [[.1, 1 - (t => t * t * t * (t * (t * 6 - 15) + 10))(Math.min(1, .1 / A.fade))], [1, 0], [0, 1]]) {
        B.placer.update({ ...phAt(T), drop: dr }, T);
        ok(Math.abs(+arm.getAttribute("opacity") - want) < .006, `${vw}: opacity ${arm.getAttribute("opacity")} at drop ${dr}`);
      }
      mo.disconnect();
    }
  });
  check("P13 switch: first in .controls, role switch, aria-label, data-label; a click flips class, aria, title, storage and calls onChange once (off clears holders); stored 0 starts off; storage throwing; write(vw) --rail-pad", () => {
    const E1 = env();
    let calls = 0;
    const O1 = createOrigami(E1.mount, () => calls++), b = E1.mount.firstElementChild, html = E1.d.documentElement;
    ok(b.matches("button.op-switch[type=button][role=switch]") && b.getAttribute("aria-label") === "Origami folding" && b.getAttribute("data-label") && b.getAttribute("aria-checked") === "true", "switch markup");
    O1.write(390);
    O1.part({ back: E1.back, front: E1.front, persp: E1.persp }, rigGeom(measure(390, 900, 300, { lane: laneOf(390) }), "left"), { machine: "crank", folds: NAMES });
    b.click();
    ok(html.classList.contains("no-origami") && b.getAttribute("aria-checked") === "false" && /off/.test(b.title) && E1.w.localStorage.getItem(O.key) === "0" && calls === 1 && !E1.d.querySelector(".op-pg") && !O1.on(), "off");
    b.click();
    ok(!html.classList.contains("no-origami") && b.getAttribute("aria-checked") === "true" && /on/.test(b.title) && E1.w.localStorage.getItem(O.key) === "1" && calls === 2 && O1.on(), "on");
    const E2 = env({ store: { [O.key]: "0" } }), O2 = createOrigami(E2.mount, () => {});
    ok(E2.d.documentElement.classList.contains("no-origami") && !O2.on(), "stored 0 does not start off");
    const E3 = env();
    Object.defineProperty(E3.w, "localStorage", { get() { return { getItem() { throw new Error("denied"); }, setItem() { throw new Error("denied"); } }; } });
    const O3 = createOrigami(E3.mount, () => {});
    ok(O3.on(), "a throwing getItem does not start on");
    E3.mount.firstElementChild.click();
    ok(!O3.on() && E3.d.documentElement.classList.contains("no-origami"), "a throwing setItem stops the toggle");
    for (const [Ox, Ex] of [[O1, E1], [O3, E3]]) {
      Ox.write(1280); ok(Ex.d.documentElement.style.getPropertyValue("--rail-pad") === "0px", "1280 pad");
      Ox.write(390); ok(Ex.d.documentElement.style.getPropertyValue("--rail-pad") === "14px", "390 pad");
      const mo = new Ex.w.MutationObserver(() => {}); mo.observe(Ex.d.documentElement, { attributes: true });
      Ox.write(390); ok(!mo.takeRecords().length, "write(same vw) wrote"); mo.disconnect();
    }
  });
}

// ---- P15 ----
check("P15 static CSS: switch order 0, 44×44, :focus-visible; .op-item hidden unless .on, html.still or print; the print block; no transition/animation/will-change; page.css print uses --op-print-pad", () => {
  const css = read("placer.css").replace(/\/\*[\s\S]*?\*\//g, ""), rule = sel => (css.match(new RegExp(`(^|\\})\\s*${sel.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\{([^}]*)\\}`)) ?? [])[2] ?? "";
  const sw = rule(".op-switch");
  ok(/order:\s*0/.test(sw) && /width:\s*44px/.test(sw) && /height:\s*44px/.test(sw) && /\.op-switch:focus-visible\s*\{/.test(css), `switch: ${sw}`);
  ok(/visibility:\s*hidden/.test(rule(".op-item")) && /\.op-item\.on,\s*html\.still \.op-item\s*\{\s*visibility:\s*visible/.test(css), ".op-item rules");
  const pr = css.slice(css.indexOf("@media print"));
  ok(/--op-print-pad:\s*30px/.test(pr) && /\.op-pg\s*\{[^}]*left:\s*0\s*!important/.test(pr) && /\.op-item\s*\{\s*visibility:\s*visible\s*!important/.test(pr) && /print-color-adjust:\s*exact/.test(pr), "print block");
  ok(!/transition|animation|will-change/.test(css), "motion in placer.css");
  ok(/@media print\s*\{[^@]*\.page\s*\{[^}]*margin-left:\s*var\(--op-print-pad,\s*0px\)/.test(read("page.css")), "page.css print .page");
  ok(/placer\.css/.test(read("index.html")), "index.html does not link placer.css");
});

// ---- P16 ----
check("P16 row fit: K's D14 budget 12 + L ≤ vw − 12 − (O + 8 + K + 8 + 120) − 8 at 360–1280, O from placer.css", () => {
  const Ow = +read("placer.css").match(/\.op-switch\s*\{[^}]*width:\s*(\d+)px/)[1];
  const cont = read("continue.css"), lab = read("labels.css");
  const Kw = +(cont.match(/\.cont-lever\s*\{[^}]*?\bwidth:\s*(\d+)px/) ?? cont.match(/width:\s*(\d+)px/))[1];
  const Lw = vw => { const narrow = vw < 480; const m = narrow ? lab.match(/max-width:\s*479\.98px\)\s*\{[^@]*?\.lb-switch\s*\{[^}]*?width:\s*(\d+)px/) : lab.match(/\.lb-switch\s*\{[^}]*?\bwidth:\s*(\d+)px/); return m ? +m[1] : 44; };
  const rows = [];
  for (const vw of [360, 390, 479, 480, 599, 600, 1280]) {
    const L = Lw(vw), lhs = 12 + L, rhs = vw - 12 - (Ow + 8 + Kw + 8 + 120) - 8;
    rows.push(`${vw}: ${lhs} ≤ ${rhs}`);
    ok(lhs <= rhs, `${vw}: ${lhs} > ${rhs}`);
  }
  return `O ${Ow}, K ${Kw}, Motion 120 (D14's assumption); ${rows.join(", ")}`;
});

// ---- P17 ----
check("P17 E4 at the real lane: origami.check (O4, O5) runs with placer.js's laneOf; P6's post constraint on the same screens", () => {
  const src = fs.readFileSync(new URL("origami.check.mjs", import.meta.url), "utf8");
  ok(/import \{ laneOf as placerLane \} from "\.\.\/public\/placer\.js"/.test(src) && /placerLane\(vw\) \?\? laneFix\(vw\)/.test(src), "origami.check does not use laneOf");
  const sc = [...src.matchAll(/\[(\d+), \d+\]/g)].map(m => +m[1]);
  ok([360, 390, 768, 800, 1280].every(v => sc.includes(v)), "origami.check's screens");
  ok(ARM.some(c => c.vw === 1024), "P6 covers 1024");
});

if (!ran) { failed++; console.log(`FAIL no O check ran (ONLY=${process.env.ONLY})`); }
console.log(failed ? `\n${failed} O check(s) FAILED` : "\nall O checks passed");
process.exit(failed ? 1 : 0);
