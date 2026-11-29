// Component E checks: E4 r4 (design/E4.md §9 O1–O12 and r2.8 E-r2a–f). Run from /home/user:
//   JSDOM_DIR=/home/user node /mnt/project-files/xmas-card/checks/origami.check.mjs
// Without JSDOM_DIR, O9 and E-r2d SKIP. (O landing: O10/O10b, the interim span.fold hand-over, are gone with it.) Geometry is C's real rigGeom with cfg's rigUp/topPad (the stage model of
// C5 §3), D's headBox and F's armRig; the lane is placer.js's laneOf when it returns one, else the fixture below
// (= R.md §3.1). Expectations are worked out here, not read back from origami.js.
import fs from "node:fs";
import { createRequire } from "node:module";
import { rigGeom } from "../public/page.js";
import { HEADS } from "../public/heads.js";
import { armRig } from "../public/ornament.js";
import { layoutTrain, gearAngle, TAU } from "../public/svg.js";
import { laneOf as placerLane } from "../public/placer.js";
import { SHAPES, foldFlap, shapeAt, shapeStep, shapeSVG, cropOf, folderAvoid, folderBox, dispensePlan, itemPose, ejectAt, chuteBox, createFolder } from "../public/origami.js";
import { fold as E, cycle as C, core, origami as OC } from "../public/cfg.js";

const pub = new URL("../public/", import.meta.url), read = f => fs.readFileSync(new URL(f, pub), "utf8");
let failed = 0;
function check(name, fn) {
  try { const note = fn(); console.log(`PASS ${name}${note ? ` (${note})` : ""}`); }
  catch (e) { failed++; console.log(`FAIL ${name}: ${e.message}`); }
}
const skip = (name, why) => console.log(`SKIP ${name}: ${why}`);
const ok = (cond, msg) => { if (!cond) throw new Error(msg); };
const JSDOM_DIR = process.env.JSDOM_DIR;
const dom = JSDOM_DIR && new (createRequire(`${JSDOM_DIR}/`)("jsdom").JSDOM)("<!doctype html><body></body>");
const NAMES = ["crane", "boat", "house", "bird", "box", "tree", "star", "heart", "windmill", "plane"];
const PAPER = { crane: "red", boat: "blue", house: "green", bird: "gold", box: "red", tree: "green", star: "gold", heart: "red", windmill: "gold", plane: "red" };
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const PH = (o = {}) => ({ feed: 1, print: 1, stamp: 1, turn: 0, fold: 1, drop: 0, ...o });
const TH = Math.atan(E.chute), THD = TH * 180 / Math.PI;

// ---- lane: placer's laneOf once O lands, else the fixture (R.md §3.1 with O.md's numbers) ----
const LF = { col: 620, gutter: 16, lane: [30, 64], item: [24, 36], pad: 14, inset: 8 };
function laneFix(vw) {
  if (vw >= LF.col + 2 * (LF.gutter + LF.lane[1] + LF.inset)) {
    const x1 = (vw - LF.col) / 2 - LF.inset;
    return { x0: x1 - LF.lane[1], x1, item: LF.item[1], pad: 0 };
  }
  const x0 = (vw - Math.min(vw, LF.col + 2 * LF.gutter + LF.pad)) / 2;
  return { x0, x1: x0 + LF.lane[0], item: LF.item[0], pad: LF.pad };
}
const LANE_SRC = placerLane(390) ? "placer.js laneOf" : "fixture (R.md §3.1; placer.js laneOf is null)";
const laneAt = vw => placerLane(vw) ?? laneFix(vw);

// M as card.js measures a page in its flow stage (C5 §3): the rig rigUp (+ δ) px above the stage top, .persp padding-block
// 8, page W = min(vw − 32 − pad, 620) at (vw − W)/2 + pad/2 (pad: O's --rail-pad). tokens.css --page-pad.
const PERSP = 8;
function measure(vw, vh, H, { lane = laneAt(vw), delta = 0, rows = 5, chars = 100 } = {}) {
  const pad = lane ? lane.pad ?? 0 : 0, W = Math.min(vw - 32 - pad, 620), p = vw <= C.narrow ? [20, 20] : [30, 24];
  return { stageW: vw, stageH: C.rigUp + delta + PERSP + H + PERSP, vh, top: C.rigUp + delta + PERSP, left: (vw - W) / 2 + pad / 2, W, H,
           pLeft: p[0], pTop: p[1], pW: W - 2 * p[0], pH: H - 2 * p[1], rows, chars };
}
// Every valid feed × machine (32) and H at each screen, with O's lane; lane null (the interim) at 390 and 1280. headBox
// sweeps a whole print (~50 ms), so the matrix is built once and origami.js caches it per G.
const SCREENS = [[360, 740], [390, 844], [768, 1024], [800, 900], [980, 800], [1076, 900], [1280, 900]];
const HS = [70, 120, 200, 320, 450, 520];
const kindsFor = feed => Object.keys(HEADS).filter(k => !HEADS[k].feeds || HEADS[k].feeds.includes(feed));
const CASES = [];
for (const [vw, vh] of SCREENS) for (const H of HS) for (const feed of Object.keys(C.feeds)) for (const kind of kindsFor(feed))
  for (const lane of vw === 390 || vw === 1280 ? [laneAt(vw), null] : [laneAt(vw)]) {
    const G = rigGeom(measure(vw, vh, H, { lane }), feed);
    CASES.push({ G, lane, kind, feed, vw, H, b: folderBox(G, kind, lane), tag: `${vw}x${vh} H${H} ${feed} ${kind} lane ${lane ? "O" : "null"}` });
  }
const cases = () => CASES;
const virt = (b, lane) => lane ?? { x0: b.x + b.size + E.gap, x1: b.x + b.size + E.gap + 30, item: E.item };
const mouthOf = b => b.gate === "right" ? b.x + b.size : b.x, sideOf = b => b.gate === "right" ? 1 : -1;

function mirror([x, y], [[ax, ay], [bx, by]]) {
  const dx = bx - ax, dy = by - ay, t = ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy), fx = ax + t * dx, fy = ay + t * dy;
  return [2 * fx - x, 2 * fy - y];
}
const samePts = (a, b, tol = 0) => a.length === b.length && a.every((p, i) => tol ? dist(p, b[i]) <= tol : p[0] === b[i][0] && p[1] === b[i][1]);
const byId = K => Object.fromEntries(K.map(p => [p.id, p]));
const bounds = K => { const xs = K.flatMap(p => p.pts.map(q => q[0])), ys = K.flatMap(p => p.pts.map(q => q[1])); return [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]; };

check("O1 registry: 10 names and papers; every index.html data-fold name resolves, 2–3 per page; constant vertex counts; start area 1e4; points in 0–100", () => {
  ok(JSON.stringify(Object.keys(SHAPES).sort()) === JSON.stringify([...NAMES].sort()), `names ${Object.keys(SHAPES)}`);
  const used = [...read("index.html").matchAll(/data-fold="([^"]+)"/g)].map(m => m[1].trim().split(/\s+/));
  ok(used.length === 12 && used.every(l => l.length >= 2 && l.length <= 3 && l.every(n => n in SHAPES)), `index.html fold lists ${used.map(l => l.join(" "))}`);
  ok(NAMES.every(n => used.flat().includes(n)), "a shape no page uses");
  for (const n of NAMES) {
    const s = SHAPES[n], count = byId(s.frames[0].map(p => ({ id: p.id, n: p.pts.length })));
    ok(s.paper === PAPER[n] && s.steps.length >= 3 && s.frames.length === s.steps.length + 1, `${n}: paper ${s.paper}, ${s.steps.length} steps`);
    for (const K of s.frames) for (const p of K) {
      ok(p.pts.length === count[p.id].n && p.pts.length >= 3, `${n}/${p.id}: ${p.pts.length} vertices`);
      for (const [x, y] of p.pts) ok(x >= -1e-9 && x <= 100 + 1e-9 && y >= -1e-9 && y <= 100 + 1e-9, `${n}/${p.id}: point ${x},${y}`);
    }
    const area = s.frames[0].reduce((a, p) => a + Math.abs(p.pts.reduce((t, q, i) => { const r = p.pts[(i + 1) % p.pts.length]; return t + q[0] * r[1] - r[0] * q[1]; }, 0)) / 2, 0);
    ok(Math.abs(area - 1e4) < 1e-6 && s.frames[0].every(p => !p.back), `${n}: start area ${area} or a piece coloured side up`);
  }
});

check("O2 foldFlap: identity at 0, mirror at 1, hinge fixed, d -> d·cos πf, back from f > .5", () => {
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647 * 100;
  for (let k = 0; k < 400; k++) {
    const h = [[rnd(), rnd()], [rnd(), rnd()]], pts = Array.from({ length: 5 }, () => [rnd(), rnd()]);
    if (dist(...h) < 1) continue;
    const z = foldFlap(pts, h, 0), one = foldFlap(pts, h, 1), q = foldFlap(pts, h, .3);
    ok(samePts(z.pts, pts) && !z.back && one.back, "f = 0 / f = 1");
    pts.forEach((p, i) => ok(dist(one.pts[i], mirror(p, h)) < 1e-9, "f = 1 is not the mirror"));
    for (const e of h) ok(dist(foldFlap([e], h, .37).pts[0], e) < 1e-9, "a hinge point moved");
    const [[ax, ay], [bx, by]] = h, l = dist(...h), nn = [-(by - ay) / l, (bx - ax) / l];
    pts.forEach((p, i) => {
      const d0 = (p[0] - ax) * nn[0] + (p[1] - ay) * nn[1], d = (q.pts[i][0] - ax) * nn[0] + (q.pts[i][1] - ay) * nn[1];
      ok(Math.abs(d - d0 * Math.cos(.3 * Math.PI)) < 1e-9, "not d·cos πf");
    });
  }
  ok(!foldFlap([[1, 1]], [[0, 0], [0, 1]], .5).back && foldFlap([[1, 1]], [[0, 0], [0, 1]], .5 + 1e-9).back, "back does not switch just after .5");
});

const F1 = Array.from({ length: 1001 }, (_, i) => i / 1000), F2 = Array.from({ length: 10001 }, (_, i) => i / 10000);
function maxJump(name, fs_) {
  let worst = 0, prev = byId(shapeAt(name, fs_[0]));
  for (const f of fs_.slice(1)) {
    const cur = byId(shapeAt(name, f));
    for (const id in cur) cur[id].pts.forEach((p, j) => { worst = Math.max(worst, dist(p, prev[id].pts[j])); });
    prev = cur;
  }
  return worst;
}
check("O3 shapes: steps chain exactly, folds are mirrors on top, the square holds through the hopper, continuous and smoothed, f = 1 is the last keyframe = shapeSVG; the new folds land exactly", () => {
  const notes = [];
  for (const n of NAMES) {
    const s = SHAPES[n], last = s.frames.at(-1), steps = s.steps.length, done = shapeAt(n, 1);
    for (const f of [0, E.hopper / 2, E.hopper]) ok(shapeAt(n, f).every(p => samePts(p.pts, byId(s.frames[0])[p.id].pts)), `${n}: the square moved in the hopper share`);
    ok(done.every(p => samePts(p.pts, byId(last)[p.id].pts) && p.back === byId(last)[p.id].back), `${n}: f = 1 is not the last keyframe`);
    for (let i = 0; i < steps; i++) {
      const from = byId(s.frames[i]), to = byId(s.frames[i + 1]);
      ok(shapeStep(n, i, 0).every(p => samePts(p.pts, from[p.id].pts)) && shapeStep(n, i, 1).every(p => samePts(p.pts, to[p.id].pts)), `${n} step ${i}: ends`);
      if (s.steps[i] === "fold") {
        const moved = Object.keys(to).filter(id => to[id].back !== from[id].back);
        ok(moved.length, `${n} step ${i}: a fold that flips nothing`);
        for (const id of Object.keys(to)) if (!moved.includes(id)) ok(samePts(to[id].pts, from[id].pts), `${n} step ${i}: ${id} moved without folding`);
        for (const id of moved) {
          const P = from[id].pts, Q = to[id].pts, k = P.findIndex((p, j) => dist(p, Q[j]) > 1e-6);
          if (k < 0) continue;
          const h = [[(P[k][0] + Q[k][0]) / 2, (P[k][1] + Q[k][1]) / 2], [(P[k][0] + Q[k][0]) / 2 - (Q[k][1] - P[k][1]), (P[k][1] + Q[k][1]) / 2 + (Q[k][0] - P[k][0])]];
          P.forEach((p, j) => ok(dist(mirror(p, h), Q[j]) < 1e-6, `${n} step ${i}: ${id} is not a mirror image`));
        }
        const mid = shapeStep(n, i, .75), top = Math.max(...mid.filter(p => !moved.includes(p.id)).map(p => p.z));
        ok(mid.filter(p => moved.includes(p.id)).every(p => p.z > top), `${n} step ${i}: flipped flaps not on top`);
      }
      const fb = E.hopper + (1 - E.hopper) * i / steps, here = byId(shapeAt(n, fb + 1e-12)), near = byId(shapeAt(n, fb + 1e-4));
      for (const id in here) here[id].pts.forEach((p, j) => ok(dist(p, near[id].pts[j]) < 1e-4, `${n} step ${i}: starts with a jerk`));
    }
    const j1 = maxJump(n, F1), j2 = maxJump(n, F2);
    ok(j1 <= 3 && j2 <= j1 / 5, `${n}: jump ${j1.toFixed(2)} per .001 (${j2.toFixed(3)} per .0001)`);
    const drawn = [...shapeSVG(n).matchAll(/<path class="([^"]+)" d="([^"]+)"/g)];
    ok(drawn.length === last.length && drawn.every(([, cls, d], i) => {
      const nums = d.match(/-?\d+\.\d+/g).map(Number), want = done[i].pts.flat();
      return cls.includes("of-b") === done[i].back && nums.length === want.length && nums.every((v, j) => Math.abs(v - want[j]) <= .005);
    }), `${n}: shapeSVG is not the last keyframe`);
    notes.push(`${n} ${j1.toFixed(1)}`);
  }
  const T = [50, 0], R = [100, 50], B = [50, 100], L = [0, 50], CC = [50, 50], TL = [0, 0], TR = [100, 0];
  const w0 = byId(SHAPES.windmill.frames[0]), w1 = byId(SHAPES.windmill.frames[1]);
  for (const [id, a, b] of [["t1", T, R], ["t3", R, B], ["t5", B, L], ["t7", L, T]]) {
    const j = w0[id].pts.findIndex(p => samePts([p], [a]));
    ok(j >= 0 && samePts([w1[id].pts[j]], [b], 1e-9), `windmill step 1: ${id} doesn't take ${a} to ${b}`);
  }
  const p0 = byId(SHAPES.plane.frames[0]), p1 = byId(SHAPES.plane.frames[1]);
  for (const [id, a] of [["fl", TL], ["fr", TR]]) {
    const j = p0[id].pts.findIndex(p => samePts([p], [a]));
    ok(j >= 0 && samePts([p1[id].pts[j]], [CC], 1e-9), `plane step 1: ${id}'s corner doesn't land on the centre`);
  }
  return `worst jump per .001: ${notes.join(", ")}`;
});

// C's feed rollers as createFeed places them (recomputed): circles [x, y, tip radius].
function rollers(G) {
  const { W, H } = G.L, [dx, dy] = C.feeds[G.feed], r = C.bedRim, m = C.feedTrain.m, train = layoutTrain(C.feedTrain);
  const [x0, y0] = G.proj(W / 2 + Math.sign(dx) * (W / 2 + 2 * r), H / 2 + Math.sign(dy) * (H / 2 + 2 * r));
  const R = train[0].r + m, ex = Math.min(Math.max(x0, R), G.stageW - R), ey = Math.min(y0, G.stageH - R);
  return train.map(g => [ex + g.x, ey + g.y, g.r + m]);
}
const clearOf = (b, r, pad) => r.right + pad <= b.x || r.left >= b.x + b.size + pad || r.bottom + pad <= b.y || r.top >= b.y + b.size + pad;
const rectClear = (a, r) => r.right <= a.x0 || r.left >= a.x1 || r.bottom <= a.y0 || r.top >= a.y1;
// Independent statement of the placement rule (E4 r2.4 with r4's foot), lane or not.
const headroomOf = lane => { const a = OC.arm, w = lane.wide ? 1 : 0; return a.stem[w] + a.bellows[w] + lane.item / 2 + Math.max(a.hover, a.lift) + a.link[w] / 2 + a.clear; };
function ruleBox(G, kind, lane) {
  const c = [[0, 0], [G.L.W, 0], [G.L.W, G.L.H], [0, G.L.H]].map(([x, y]) => G.proj(x, y));
  const page = { left: Math.min(...c.map(p => p[0])), right: Math.max(...c.map(p => p[0])), top: Math.min(...c.map(p => p[1])), bottom: Math.max(...c.map(p => p[1])) };
  const av = [page, folderAvoid(G, kind)[1], ...(C.feeds[G.feed][0] < 0 ? [{ left: page.left - E.rollers, right: page.left + E.rollers, top: page.top - E.rollers, bottom: page.bottom + E.rollers }] : [])];
  const all = lane ? [...av, { left: lane.x0, right: lane.x1, top: -1e9, bottom: 1e9 }] : av, roof = Math.min(...av.map(b => b.top)) - E.gap;
  const foot = Math.min(G.bedY, G.stageH - E.edge), leftOfPage = G.proj(0, G.L.H)[0], room = Math.min(...av.map(b => b.left)) - E.gap;
  const m = s => ({ x: lane ? lane.x0 - E.gap - s : Math.max(E.edge, (room - s) / 2), y: foot - s, size: s });
  const t = s => ({ x: lane ? lane.x1 + E.gap : Math.max(E.edge, leftOfPage), y: Math.max(C.topPad, roof - s, lane ? C.topPad + headroomOf(lane) - (.76 * s + E.gap * Math.sin(TH) - lane.item / 2) : -Infinity), size: s });
  const inStage = b => b.x >= E.edge && b.x + b.size <= G.stageW / 2 - 8 && b.y >= C.topPad && b.y + b.size <= G.stageH - E.edge;
  const hard = all.filter(r => !av.includes(r)), above0 = { ...t(E.boxMin), y: C.topPad }; // owner 17:39: may overlap page and head
  // (r6) sunk so the exit is ≥ topPad + O's headroom (hang + max(hover, lift) + pin + clear; restated from cfg)
  const above = lane ? { ...above0, y: C.topPad + Math.max(0, C.topPad + headroomOf(lane) - (C.topPad + .76 * E.boxMin + E.gap * Math.sin(TH) - lane.item / 2)) } : above0;
  return [m(E.box), m(E.boxNarrow), t(E.boxNarrow), m(E.boxMin), t(E.boxMin)].find(b => inStage(b) && all.every(r => clearOf(b, r, E.gap))) ??
    (inStage(above) && hard.every(r => clearOf(above, r, E.gap)) ? above : null);
}

check("O4 placement: inside the stage, top ≥ topPad, left of F's half, clear by gap of page/head/rollers/lane strip (the above spot: the strip, and the roller circles) and F's arm; gate by position; the chute clear; same as the rule restated; a folder in every case with O's lane, size box at 1280 for H ≥ 120", () => {
  let n = 0, nulls = 0;
  const kinds = {}, lowHead = [];
  for (const { G, lane, kind, tag, vw, H, b } of cases()) {
    n++;
    const r = ruleBox(G, kind, lane);
    ok(JSON.stringify(b && { x: b.x, y: b.y, size: b.size }) === JSON.stringify(r), `${tag}: ${JSON.stringify(b)} vs rule ${JSON.stringify(r)}`);
    if (lane && vw >= 1076 && H >= 120) ok(b && (vw !== 1280 || b.size === E.box), `${tag}: ${JSON.stringify(b)}`);
    if (lane) ok(b, `${tag}: no folder (owner 17:39: one above every paragraph)`);
    if (!b) { nulls++; continue; }
    kinds[`${b.spot} ${b.size}${b.gate[0]}`] = (kinds[`${b.spot} ${b.size}${b.gate[0]}`] ?? 0) + 1;
    const hard = r2 => b.spot !== "above" || !r2.soft; // the above spot may overlap the page and the heads (owner 17:39)
    ok(b.x >= E.edge && b.y >= C.topPad && b.y + b.size <= G.stageH - E.edge && b.x + b.size <= G.stageW / 2 - 8, `${tag}: outside its region`);
    ok(b.gate === (!lane || b.x + b.size <= lane.x0 ? "right" : "left"), `${tag}: gate ${b.gate}`);
    ok(folderAvoid(G, kind, lane).filter(hard).every(r2 => clearOf(b, r2, E.gap - 1e-9)), `${tag}: within gap of an avoid box`);
    for (const [cx, cy, rr] of rollers(G)) {
      const nx = Math.min(Math.max(cx, b.x), b.x + b.size), ny = Math.min(Math.max(cy, b.y), b.y + b.size);
      ok(Math.hypot(cx - nx, cy - ny) >= rr + 4, `${tag}: touches a feed roller`);
    }
    const arm = armRig(G);
    for (let i = 0; i <= 20; i++) {
      const a = arm.at(PH({ stamp: i / 20 }));
      for (const [x, y] of [a.E, a.T, a.P]) ok(x < b.x - 4 || x > b.x + b.size + 4 || y < b.y - 4 || y > b.y + b.size + 4, `${tag}: F's arm reaches the folder`);
    }
    const cb = chuteBox(b, b.gate, lane), L = virt(b, lane);
    ok(folderAvoid(G, kind).filter(hard).every(r2 => rectClear(cb, r2)), `${tag}: the chute meets an avoid box`);
    const tip = mouthOf(b) + sideOf(b) * E.gap, edge = b.gate === "right" ? L.x0 : L.x1;
    if (lane) { // (r6) O's headroom: the arm's tip pin stays under topPad over this folder
      const ex = dispensePlan(G, 1, lane, kind)[0].exit[1];
      if (ex < C.topPad + headroomOf(lane) - 1e-9) { lowHead.push(`${tag} ${b.spot} ${(ex - C.topPad - headroomOf(lane)).toFixed(2)}`); }
    }
    ok(sideOf(b) * (edge - tip) >= -1e-9, `${tag}: the lip tip passes the lane edge`);
  }
  ok(!lowHead.length, `exit above topPad + O.headroom in ${lowHead.length} cases: ${lowHead.slice(0, 3).join("; ")}`);
  return `${n} cases (lane: ${LANE_SRC}); size+gate ${JSON.stringify(kinds)}; null ${nulls}`;
});

check("O5 plan: p0/p1 tile cycle.phases.fold exactly; exit = §6 formula, in the stage, top ≥ topPad, within gap·(1 − cos θ) of the lane edge; null iff the box is", () => {
  const [a, bb] = C.phases.fold;
  for (const { G, lane, kind, tag, b } of cases()) for (const n of [1, 2, 3]) {
    const P = dispensePlan(G, n, lane, kind);
    ok(P.length === n && P[0].p0 === a && P.at(-1).p1 === bb && P.every((q, k) => (k === 0 || q.p0 === P[k - 1].p1) && q.p1 === a + (bb - a) * (k + 1) / n),
       `${tag} n${n}: windows ${JSON.stringify(P.map(q => [q.p0, q.p1]))}`);
    if (!b) { ok(P.every(q => q.exit === null), `${tag}: exit without a box`); continue; }
    const L = virt(b, lane), s = sideOf(b), ty = b.y + .76 * b.size, ex = P[0].exit;
    const want = [mouthOf(b) + s * E.gap * Math.cos(TH), ty + E.gap * Math.sin(TH) - L.item / 2];
    ok(dist(ex, want) < 1e-9, `${tag}: exit ${ex} vs ${want}`);
    ok(ex[0] >= 0 && ex[0] <= G.stageW && ex[1] - L.item / 2 >= C.topPad && ex[1] + L.item / 2 <= G.stageH, `${tag}: exit outside the stage`);
    ok(Math.abs((s > 0 ? L.x0 : L.x1) - ex[0]) <= E.gap * (1 - Math.cos(TH)) + 1e-9, `${tag}: exit ${ex[0]} vs lane edge`);
  }
  ok(dispensePlan(rigGeom(measure(1280, 900, 300), "left"), 4, laneAt(1280), "crank").length === 3, "n 4 not clamped to 3");
});

check("O6 hand-off pose: at u → 1 the centre is exit, size lane.item, rot 0, op 1 (O's claw takes it there); op 0 at u = 1; the folder is opaque at every p1", () => {
  ok(C.phases.drop[0] >= C.phases.fold[1], `drop starts at ${C.phases.drop[0]}, before the fold window ends`);
  for (const { G, lane, kind, tag, b } of cases()) {
    if (!b) continue;
    const ex = dispensePlan(G, 1, lane, kind)[0].exit, L = virt(b, lane);
    for (const name of ["crane", "plane", "windmill"]) {
      const P = itemPose(b, b.gate, lane, name, 1 - 1e-9), Z = itemPose(b, b.gate, lane, name, 1);
      ok(dist(P.c, ex) <= .5 && Math.abs(P.size - L.item) <= .5 && Math.abs(P.rot) <= .5 && P.op === 1, `${tag} ${name}: ${JSON.stringify(P)}`);
      ok(Z.op === 0, `${tag}: op ${Z.op} at u = 1`);
    }
  }
});

// The sequence of one folder over f, as O7 reads it.
const SEQ = [[1280, 300, "left", "crank"], [1024, 200, "bottom", "cylinder"], [390, 450, "bottom", "musicbox"], [390, 520, "right", "clamshell"], [768, 320, "left", "emboss"]];
check("O7 sequence: one item visible, ⌊n·f⌋; ≤ 3 px per .001 of f within a window; lip and ram continuous; ram behind the item on the table, never past x 100", () => {
  const notes = [];
  let worst = 0, used = 0;
  for (const [vw, H, feed, kind] of SEQ) for (const lane of [laneAt(vw), null]) for (const n of [2, 3]) {
    const G = rigGeom(measure(vw, 900, H, { lane }), feed), b = folderBox(G, kind, lane), tag = `${vw} H${H} ${lane ? "O" : "null"} n${n}`;
    if (!b) { notes.push(`${tag} no box`); continue; }
    used++;
    const it = virt(b, lane).item, k = b.size / 100, names = ["crane", "plane", "windmill"].slice(0, n);
    let prev = null;
    for (let i = 0; i <= 4000; i++) {
      const f = i / 4000, x = n * f, a = Math.min(n - 1, Math.floor(x)), u = x - a;
      const poses = names.map((s, j) => itemPose(b, b.gate, lane, s, j < a ? 1 : j > a ? 0 : u));
      const vis = poses.map((p, j) => p.op > 0 ? j : -1).filter(j => j >= 0);
      ok(vis.length <= 1 && (vis.length === 0 || vis[0] === a), `${tag} f ${f}: visible ${vis}`);
      const ej = ejectAt(b, lane, n, f), e = (u - E.eject) / (1 - E.eject);
      ok(ej.ram <= 100 - 1e-9 && ej.ram >= 35 - 1e-9, `${tag}: ram ${ej.ram}`);
      if (u < 1 && e >= E.keys[0] && e <= E.keys[1]) { // pushed along the table: trailing edge, right-gate units
        const trail = (sideOf(b) > 0 ? poses[a].c[0] - it / 2 - b.x : b.x + b.size - poses[a].c[0] - it / 2) / k;
        ok(ej.ram <= trail + .01, `${tag} f ${f}: ram ${ej.ram} passes the item's edge ${trail}`);
      }
      if (prev && prev.a === a && u < 1) {
        const d = dist(poses[a].c, prev.c) / .25; // per .001 of f
        worst = Math.max(worst, d);
        ok(d <= 3, `${tag} f ${f}: item moves ${d.toFixed(2)} px per .001`);
      }
      if (prev) ok(Math.abs(ej.lip - prev.lip) < 3 && Math.abs(ej.ram - prev.ram) < 2, `${tag} f ${f}: lip/ram jump`); // per .00025 of f
      prev = { a, c: poses[a].c, lip: ej.lip, ram: ej.ram };
    }
  }
  ok(used >= 8, `only ${used} sequences had a folder`);
  return `${used} sequences; worst ${worst.toFixed(2)} px per .001${notes.length ? `; ${notes.join(", ")}` : ""}`;
});

check("O8 train: drive \"fold\", meshing, inside the 100-unit square (O9 reads turns per item from the DOM)", () => {
  ok(E.train.drive === "fold" && E.train.turns > 0, `drive ${E.train.drive}`);
  const g = layoutTrain(E.train), m = E.train.m, at = read("origami.js").match(/TRAIN_AT = \[(\d+), (\d+)\]/).slice(1).map(Number);
  for (let i = 1; i < g.length; i++) ok(Math.abs(dist([g[i].x, g[i].y], [g[i - 1].x, g[i - 1].y]) - (g[i].r + g[i - 1].r)) < 1e-9, "not meshing");
  for (const q of g) ok(at[0] + q.x - q.r - m >= 0 && at[1] + q.y - q.r - m >= 0 && at[0] + q.x + q.r + m <= 100 && at[1] + q.y + q.r + m <= 100, "a gear sticks out");
});

check("O11 purity: origami.js reads no clock, timer or scroll", () => {
  ok(!/requestAnimationFrame|setTimeout|setInterval|Date\.now|performance\.now|scrollY/.test(read("origami.js")), "origami.js reads time or scroll");
});

check("O12 legibility: each finished shape fills ≥ .5 of its cropOf square on both axes", () => {
  const notes = [];
  for (const n of NAMES) {
    const [x0, x1, y0, y1] = bounds(SHAPES[n].frames.at(-1)), { s } = cropOf(n), a = (x1 - x0) / s, b = (y1 - y0) / s;
    ok(a >= .5 && b >= .5, `${n}: ${a.toFixed(2)} × ${b.toFixed(2)}`);
    notes.push(`${n} ${Math.min(a, b).toFixed(2)}`);
  }
  return notes.join(", ");
});

// ---- E-r2a coverage: the real pages (12 since the kids split, 2026-11-27) under a line model ----
const tok = read("tokens.css"), num = re => +tok.match(re)[1];
const TEXT = { wide: num(/--text-size:\s*([\d.]+)px/), narrow: num(/max-width: 420px\)[^}]*--text-size:\s*([\d.]+)px/), sign: num(/--type-sign:\s*([\d.]+)px/) };
const PAGES = [...read("index.html").matchAll(/<p (class="sign" )?data-machine="([^"]+)" data-feed="([^"]+)" data-fold="([^"]+)"[^>]*>([^<]*)<\/p>/g)]
  .map(m => ({ sign: !!m[1], machine: m[2], feed: m[3], folds: m[4].trim().split(/\s+/), text: m[5] }));
function lines(text, width, cw) { // greedy wrap, every character cw wide
  let n = 1, cur = 0;
  for (const w of text.split(/\s+/)) { const len = w.length * cw; if (cur && cur + cw + len > width) { n++; cur = len; } else cur += (cur ? cw : 0) + len; }
  return n;
}
function pageM(pg, vw, vh, cw17, delta, lane) {
  const narrow = vw <= C.narrow, pad = lane?.pad ?? 0, W = Math.min(vw - 32 - pad, 620), [padV, padH] = narrow ? [20, 20] : [24, 30];
  const size = pg.sign ? TEXT.sign : narrow ? TEXT.narrow : TEXT.wide, lh = pg.sign ? 1.4 : 1.62, cw = cw17 * size / 17;
  const rows = lines(pg.text, W - 2 * padH, cw), H = Math.round(2 * padV + rows * size * lh);
  return { ...measure(vw, vh, H, { lane, delta, rows, chars: (pg.text.match(/\S/g) ?? []).length }), pLeft: padH, pTop: padV, pW: W - 2 * padH, pH: H - 2 * padV };
}
const CWS = [6.8, 7.6, 8.4];
const GS = new Map(); // one G per (screen, cw, δ, page), so origami.js's head-box cache serves every boxMin variant
function coverage(vw, vh, cw, delta = 0, F = E) {
  const lane = laneAt(vw);
  return PAGES.map((pg, i) => {
    const key = `${vw} ${cw} ${delta} ${i}`, G = GS.get(key) ?? GS.set(key, rigGeom(pageM(pg, vw, vh, cw, delta, lane), pg.feed)).get(key);
    return { pg, G, lane, b: folderBox(G, pg.machine, lane, F) };
  });
}
const count = r => r.filter(x => x.b).length;
check("E-r2a coverage: every page gets a folder at 390, 600 and 1280 at every cw (owner 17:39: above every paragraph, spacing unchanged); ≥ 980 px margin + gate right where it fits", () => {
  console.log(`  assumptions: text ${TEXT.wide}/${TEXT.narrow} px (narrow ≤ ${C.narrow}), line-height 1.62 (sign ${TEXT.sign} px × 1.4), page pad 24/30 (narrow 20), ` +
              `cw ${CWS.join("/")} px at 17 px (scaled to the size), greedy wrap; rigUp ${C.rigUp}, topPad ${C.topPad}, persp pad ${PERSP}; lane: ${LANE_SRC}`);
  const out = [];
  for (const [vw, vh] of [[390, 844], [600, 900], [1280, 900], [360, 740]]) for (const cw of CWS) {
    const r = coverage(vw, vh, cw), spots = {};
    for (const x of r) if (x.b) spots[x.b.spot] = (spots[x.b.spot] ?? 0) + 1;
    out.push(`${vw} cw ${cw}: ${count(r)}/${PAGES.length} ${JSON.stringify(spots)}`);
    console.log(`  ${vw}×${vh} cw ${cw}: ${r.map((x, i) => `P${i + 1} H${x.G.L.H} ${x.b ? `${x.b.spot} ${x.b.size}${x.b.gate[0]}@${x.b.x.toFixed(0)},${x.b.y.toFixed(0)}` : "null"}`).join(" · ")}`);
    ok(PAGES.length === 12 && count(r) === PAGES.length, `${vw} cw ${cw}: ${count(r)}/${PAGES.length}`);
  }
  let margins = 0;
  for (const vw of [980, 1024, 1280, 1440]) for (const cw of CWS) for (const x of coverage(vw, 900, cw)) {
    const L = x.lane, foot = Math.min(x.G.bedY, x.G.stageH - E.edge), fitsMargin = [E.box, E.boxNarrow].some(s => {
      const b = { x: L.x0 - E.gap - s, y: foot - s, size: s };
      return b.x >= E.edge && b.y >= C.topPad && folderAvoid(x.G, x.pg.machine, L).every(r2 => clearOf(b, r2, E.gap));
    });
    if (fitsMargin) ok(x.b && x.b.x + x.b.size + E.gap === L.x0 && x.b.gate === "right", `${vw} cw ${cw} ${x.pg.folds}: margin fits but got ${JSON.stringify(x.b)}`);
    if (vw === 1280 && x.b?.spot === "margin") margins++;
  }
  ok(margins > 0, "no margin folder at 1280");
  return out.filter(o => !o.startsWith("360")).join("; ");
});

check("E-r2b window: phases.fold [0, .55]; p0/p1 tile it (O5); per-item seconds ≥ 1.5 for n ≤ 3", () => {
  ok(C.phases.fold[0] === 0 && C.phases.fold[1] === .55, `fold ${C.phases.fold}`);
  const secs = [1, 2, 3].map(n => (C.phases.fold[1] - C.phases.fold[0]) / C.phases.turn[0] * core.play.T / n);
  ok(secs.every(s => s >= 1.5), `per-item ${secs.map(s => s.toFixed(2))} s`);
  return `per item ${secs.map(s => s.toFixed(2)).join("/")} s`;
});

check("E-r2c lip stays open: from item 0's e .45 to f = 1 the lip angle is exactly the lowered angle (n 2, 3)", () => {
  const lane = laneAt(1280), b = folderBox(rigGeom(measure(1280, 900, 300), "left"), "crank", lane), low = -90 + (90 + THD);
  for (const n of [2, 3]) {
    const f0 = (E.eject + E.lip[1] * (1 - E.eject)) / n + 1e-12; // just past e .45 (float)
    ok(ejectAt(b, lane, n, f0 - .01 / n).lip < low, `n${n}: already lowered before the lip window ends`);
    for (let i = 0; i <= 4000; i++) { const f = f0 + (1 - f0) * i / 4000, l = ejectAt(b, lane, n, f).lip; ok(l === low, `n${n} f ${f}: lip ${l}`); }
  }
});

check("E-r2f chuteBox: holds the lip's sweep and the item outside the mouth from e .55 to exit; between the mouth and the lane's far edge; clear of every avoid box but the strip", () => {
  let n = 0;
  for (const { G, lane, kind, tag, b } of cases()) {
    if (!b) continue;
    n++;
    const cb = chuteBox(b, b.gate, lane), L = virt(b, lane), s = sideOf(b), m = mouthOf(b), ty = b.y + .76 * b.size;
    const inn = ([x, y]) => x >= cb.x0 - 1e-9 && x <= cb.x1 + 1e-9 && y >= cb.y0 - 1e-9 && y <= cb.y1 + 1e-9;
    ok(s > 0 ? cb.x0 >= m - 1e-9 && cb.x1 <= L.x1 + 1e-9 : cb.x1 <= m + 1e-9 && cb.x0 >= L.x0 - 1e-9, `${tag}: ${JSON.stringify(cb)} not between the mouth ${m} and the lane ${L.x0}–${L.x1}`);
    for (let i = 0; i <= 40; i++) { // the lip's axis, upright to lowered
      const phi = (-90 + (90 + THD) * i / 40) * Math.PI / 180;
      for (const r of [0, .5, 1]) ok(inn([m + s * r * E.gap * Math.cos(phi), ty + r * E.gap * Math.sin(phi)]), `${tag}: the lip leaves the chute box`);
    }
    for (let i = 0; i <= 40; i++) {
      const u = E.eject + (1 - E.eject) * (E.keys[1] + (1 - E.keys[1]) * i / 40) - (i === 40 ? 1e-9 : 0), P = itemPose(b, b.gate, lane, "crane", u);
      const r = P.rot * Math.PI / 180, h = P.size / 2;
      for (const [dx, dy] of [[-h, -h], [h, -h], [h, h], [-h, h]]) {
        const q = [P.c[0] + dx * Math.cos(r) - dy * Math.sin(r), P.c[1] + dx * Math.sin(r) + dy * Math.cos(r)];
        if (s * (q[0] - m) > 0) ok(inn(q), `${tag} u ${u}: the item's corner ${q} leaves the chute box`);
      }
    }
    ok(folderAvoid(G, kind).filter(r2 => b.spot !== "above" || !r2.soft).every(r2 => rectClear(cb, r2)), `${tag}: chute box meets an avoid box`);
  }
  return `${n} folders`;
});

if (!dom) for (const c of ["O9 DOM", "E-r2d reset"]) skip(c, "needs JSDOM_DIR");
else {
  const doc = dom.window.document, NS = "http://www.w3.org/2000/svg", proto = dom.window.Element.prototype, set0 = proto.setAttribute;
  let writes = 0;
  proto.setAttribute = function (...a) { writes++; return set0.apply(this, a); };
  const rig = (vw, H, feed, kind, shapes, lane = laneAt(vw)) => {
    const G = rigGeom(measure(vw, 900, H, { lane }), feed), back = doc.createElementNS(NS, "svg");
    return { G, back, part: createFolder(back, G, { shapes, shape: shapes.at(-1), kind, lane }), lane };
  };
  const attrs = root => [...root.querySelectorAll("*")].map(e => [...e.attributes].map(a => `${a.name}=${a.value}`).join(" ")).join("\n");
  const nums = s => s.match(/-?\d+(\.\d+)?/g).map(Number);
  check("O9 DOM / E-r2e n: one g.of-folder in rig.back with n sheets; labels; sheet transform = itemPose; crank turns per item; no writes for the same ph; sweeps agree; box = dispensePlan's; n 1–3 fold and eject; 4 → 3, no warning", () => {
    const warn0 = console.warn;
    let warns = 0, built = 0;
    console.warn = () => { warns++; };
    try {
      for (const [vw, H, feed, kind] of [[1280, 300, "left", "crank"], [390, 450, "bottom", "musicbox"], [1024, 200, "bottom", "cylinder"]])
        for (const lane of [laneAt(vw), null]) for (const shapes of [["star"], ["plane", "windmill"], ["plane", "windmill", "boat"], ["crane", "heart", "star", "bird"]]) {
          const r = rig(vw, H, feed, kind, shapes, lane), tag = `${vw} ${lane ? "O" : "null"} ${shapes.join(" ")}`, root = r.back.querySelector(".of-folder");
          const n = Math.min(3, shapes.length), b = folderBox(r.G, kind, lane), ex = dispensePlan(r.G, n, lane, kind)[0].exit;
          ok(JSON.stringify(r.part.box) === JSON.stringify(b) && (b ? !!ex : ex === null), `${tag}: createFolder box differs from folderBox/dispensePlan`);
          if (!b) { ok(!root, `${tag}: a folder without a box`); continue; }
          built++;
          ok(r.back.children.length === 1 && root, `${tag}: ${r.back.children.length} groups`);
          const sheets = [...root.querySelectorAll(".of-sheet")];
          ok(sheets.length === n, `${tag}: ${sheets.length} sheets`);
          const labels = [...root.querySelectorAll("[data-label]")].map(e => e.getAttribute("data-label"));
          ok(root.getAttribute("data-label") === `folder · ${shapes.slice(0, 3).join(" ")}` && labels.includes(`eject · gate ${b.gate}`) &&
             shapes.slice(0, 3).every((s, i) => labels.includes(`item ${i + 1}/${n} · ${s}`)) && labels.every(l => !l.startsWith("P")), `${tag}: labels ${labels}`);
          const spin0 = root.querySelector(".spin"), g0 = layoutTrain(E.train)[0];
          for (const f of [0, .03, .2, .29, .34, .5, .61, .8, .97, 1]) {
            r.part.update(PH({ fold: f }));
            const x = n * f, a = Math.min(n - 1, Math.floor(x));
            sheets.forEach((el, i) => {
              const P = itemPose(b, b.gate, lane, shapes[i], i < a ? 1 : i > a ? 0 : x - a), cr = cropOf(shapes[i]), t = nums(el.getAttribute("transform"));
              const want = [P.c[0], P.c[1], P.rot, P.size / cr.s, -cr.cx, -cr.cy];
              ok(t.length === 6 && t.every((v, j) => Math.abs(v - want[j]) <= .006), `${tag} f ${f} item ${i}: transform ${t} vs ${want}`);
              ok(Math.abs(+el.getAttribute("opacity") - P.op) <= .006, `${tag} f ${f} item ${i}: opacity`);
            });
            const rot = nums(spin0.getAttribute("transform"))[0], want = gearAngle(g0, E.train.turns * TAU * n * f) * 180 / Math.PI;
            ok(Math.abs(rot - want) <= .006, `${tag} f ${f}: crank ${rot} vs ${want} (turns per item)`);
            ok(!/NaN|undefined|Infinity/.test(root.outerHTML), `${tag}: bad number`);
          }
          const w = writes;
          r.part.update(PH({ fold: 1 }));
          ok(writes === w, `${tag}: ${writes - w} writes for the same ph`);
          const fwd = rig(vw, H, feed, kind, shapes, lane), bwd = rig(vw, H, feed, kind, shapes, lane);
          for (let i = 0; i <= 100; i++) fwd.part.update(PH({ fold: .1 * i / 100 }));
          for (let i = 0; i <= 100; i++) bwd.part.update(PH({ fold: .9 - .8 * i / 100 }));
          ok(attrs(fwd.back) === attrs(bwd.back), `${tag}: sweep .9 → .1 differs from the forward sweep`);
          for (let i = 0; i < n; i++) { // every item folds (a path moves) and ejects (it reaches exit)
            const one = rig(vw, H, feed, kind, shapes, lane), el = one.back.querySelectorAll(".of-sheet")[i], dOf = () => [...el.querySelectorAll(".of-p")].map(p => p.getAttribute("d")).join();
            one.part.update(PH({ fold: i / n }));
            const d0 = dOf();
            one.part.update(PH({ fold: (i + .6 * E.eject) / n }));
            ok(dOf() !== d0, `${tag}: item ${i} doesn't fold`);
            one.part.update(PH({ fold: (i + 1 - 1e-9) / n }));
            ok(dist(nums(el.getAttribute("transform")).slice(0, 2), ex) <= .5, `${tag}: item ${i} doesn't reach exit`);
          }
        }
    } finally { console.warn = warn0; }
    ok(warns === 0, `${warns} console.warn from origami.js`);
    return `${built} folders built`;
  });
  check("E-r2d reset: a folder swept to f = 1 and rebuilt matches a fresh build at ph 0", () => {
    const a = rig(1280, 300, "left", "crank", ["plane", "windmill", "boat"]);
    for (let i = 0; i <= 50; i++) a.part.update(PH({ fold: i / 50 }));
    a.back.replaceChildren();
    const again = createFolder(a.back, a.G, { shapes: ["plane", "windmill", "boat"], kind: "crank", lane: a.lane }), fresh = rig(1280, 300, "left", "crank", ["plane", "windmill", "boat"]);
    again.update(PH({ fold: 0, feed: 0, print: 0, stamp: 0 }));
    fresh.part.update(PH({ fold: 0, feed: 0, print: 0, stamp: 0 }));
    ok(attrs(a.back) === attrs(fresh.back), "a rebuild at ph 0 differs from a fresh folder");
  });
  proto.setAttribute = set0;
}

console.log(failed ? `\n${failed} check(s) FAILED` : "\nall origami checks passed");
process.exit(failed ? 1 : 0);
