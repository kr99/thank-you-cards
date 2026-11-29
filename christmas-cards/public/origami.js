// Origami folder (component E): a small cast-iron folding table beside each page that folds a square of paper into
// the page's shapes (data-fold) while the page is printed and stamped, then fades as the page turns up; each finished
// item slides down the lip to O's claw (placer.js). The impression of folding comes from
// flaps flipping about hinge lines (foldFlap: the flap's signed distance to the hinge goes d -> d·cos πf, its other
// side shows once f > .5) and from polygon morphs. Every frame is a pure function of ph.fold and ph.drop (never time,
// never raw scroll). Parts aim only through G (component C); the folder keeps out of D's head footprint (headBox),
// the flat page, the feed rollers and F's arm half of the stage. Numbers live in cfg.js (fold). Design: design/E.md, design/E4.md r4.
// Corrections (2026-11-26, E4):
//   instead of one origami shape per page in the corner -> 2–3 items per page, folded in turn and dispensed through a gate
//   and chute toward O's lane (dispensePlan, itemPose, chuteBox);
//   instead of the gate side chosen by wide/narrow regime -> chosen by position: folder left of the lane → right gate;
//   instead of the folder centred in the margin -> it hugs the lane (by gap), so the chute is always gap px long;
//   instead of p scrubbed by scroll in a pinned stage -> p from the page's print clock in its flow stage (D7);
//   instead of R's rail taking each item at p1 -> O's swing arm, with the lip left lowered between items (r3);
//   instead of C.clear as the folder's top bound -> C5's topPad, and the margin's foot min(bedY, stageH − edge) (r4);
//   instead of skipping pages where need > gap -> folder above every paragraph, spacing unchanged (owner 17:39): the "above" spot;
//   (O landing) instead of the interim hand-over to span.fold (hand(), .placed) and the lane-null fade -> O's claw takes each
//   item at exit; instead of SHEET.x 36 -> 34, 2 units further from the mouth, so O's open claw clears the next sheet by
//   ≥ arm.clear px at the 1280 margin folder (critique design-O-r2).
import { fold as E, cycle as C } from "./cfg.js";
import { fx, pathOf, gearSVG, layoutTrain, gearAngle, placed, plate, rivets, filigree, TAU, smoother, boxOf, clamp01 } from "./svg.js";
import { HEADS, headBox } from "./heads.js";
import { headroom } from "./placer.js"; // (r6) O's headroom for the "above" spot (a function: safe across the import cycle)

const mix = (a, b, t) => a.map((p, j) => [(1 - t) * p[0] + t * b[j][0], (1 - t) * p[1] + t * b[j][1]]); // exact at 0 and 1

// ---- the fold: a flap turned π·f about the hinge line, seen from above (orthographic) ----
// f = 0 leaves the flap exactly as it is, f = 1 gives its exact mirror image; points on the hinge never move.
export function foldFlap(pts, [[ax, ay], [bx, by]], f) {
  const l = Math.hypot(bx - ax, by - ay), nx = -(by - ay) / l, ny = (bx - ax) / l, k = 1 - Math.cos(Math.PI * f);
  return { pts: pts.map(([x, y]) => { const d = (x - ax) * nx + (y - ay) * ny; return [x - k * d * nx, y - k * d * ny]; }), back: f > .5 };
}

// ---- shapes: a square of paper (100 units, y down) cut into pieces; each step folds some pieces about a hinge,
// turns the whole model over, or morphs pieces into new outlines. White side up at the start; a piece shows its
// coloured back after an odd number of flips. Step lists follow design/E.md's table loosely (an impression).
const TL = [0, 0], TR = [100, 0], BR = [100, 100], BL = [0, 100], CC = [50, 50], T = [50, 0], R = [100, 50], B = [50, 100], L = [0, 50];
const H = y => [[0, y], [100, y]], V = x => [[x, 0], [x, 100]];
const DIAG = [TL, BR], ADIAG = [TR, BL];
// The square in five triangles about the centre (crane, bird), four (heart), or a centre diamond and four corners (star).
const X5 = { n: [TL, TR, CC], e: [TR, BR, CC], s1: [BR, B, CC], s2: [B, BL, CC], w: [BL, TL, CC] };
const X4 = { n: [TL, TR, CC], e: [TR, BR, CC], s: [BR, BL, CC], w: [BL, TL, CC] };
const BLINTZ = { d: [T, R, B, L], c0: [TL, T, L], c1: [T, TR, R], c2: [R, BR, B], c3: [B, BL, L] };
const CORNERS_IN = { c0: [T, L], c1: [T, R], c2: [R, B], c3: [B, L] };
// Affine stretch of every piece: x -> x0 + sx·x, y -> y0 + sy·y.
const stretch = (x0, sx, y0, sy) => pts => pts.map(([x, y]) => [x0 + sx * x, y0 + sy * y]);
// Five-pointed star, first point up: outline (10 vertices) and the kite facet of point i.
const STAR = Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 19 : 47; return [50 + r * Math.cos(a), 53 + r * Math.sin(a)]; });
const kite = i => [[50, 53], STAR[(i * 2 + 9) % 10], STAR[i * 2], STAR[i * 2 + 1]];
// Windmill (E4 §7): eight triangles about the centre; sails splay from the hub (50, 36), sail i at −115° + 90°·i.
const X8 = { t0: [TL, T, CC], t1: [T, TR, CC], t2: [TR, R, CC], t3: [R, BR, CC], t4: [BR, B, CC], t5: [B, BL, CC], t6: [BL, L, CC], t7: [L, TL, CC] };
const pol = (deg, r) => [50 + r * Math.cos(deg * Math.PI / 180), 36 + r * Math.sin(deg * Math.PI / 180)];
const sails = turn => {
  const a = i => -115 + 90 * i + turn, out = { t0: [[48, 36], [52, 36], [53, 98], [47, 98]] }; // t0 (under t7): the paper post
  ["t1", "t3", "t5", "t7"].forEach((id, i) => { out[id] = [pol(a(i) + 50, 22), pol(a(i), 36), [50, 36]]; });     // coloured sails
  ["t2", "t4", "t6"].forEach((id, i) => { out[id] = [pol(a(i), 34), pol(a(i) - 30, 20), [50, 36]]; });           // white rims
  return out;
};

const SHAPE_DEFS = {
  crane: { paper: "red", start: X5, steps: [
    { fold: ["s1", "s2", "w"], hinge: DIAG },                       // diagonal
    { fold: ["n", "w"], hinge: [CC, TR] },                         // kite: in half again
    { morph: { n: [[50, 6], [62, 30], [64, 46], [50, 94], [36, 46], [38, 30]], e: [[50, 8], [64, 46], [36, 46]],
               s2: [[36, 46], [64, 46], [50, 92]], s1: [[50, 20], [60, 46], [50, 80]], w: [[50, 20], [40, 46], [50, 80]] } }, // petal
    { morph: { n: [[30, 66], [44, 60], [56, 58], [76, 62], [62, 72], [46, 76]],                                 // neck and tail
               s1: [[32, 66], [14, 34], [5, 43], [12, 28], [19, 29], [40, 61]],
               s2: [[64, 64], [92, 30], [96, 33], [72, 66]],
               e: [[46, 62], [78, 98], [68, 62]], w: [[36, 62], [24, 100], [60, 62]] } },
    { fold: ["e", "w"], hinge: H(62) }                              // wings flip up
  ] },
  boat: { paper: "blue", start: {
    brimL: [TL, T, [50, 16], [0, 16]], midL: [[0, 16], [50, 16], CC], cornerL: [[0, 16], CC, L],
    brimR: [T, TR, [100, 16], [50, 16]], midR: [[50, 16], [100, 16], CC], cornerR: [[100, 16], R, CC],
    lower: [L, R, [100, 84], [0, 84]], keel: [[0, 84], [100, 84], BR, BL] }, steps: [
    { fold: ["brimL", "midL", "cornerL", "brimR", "midR", "cornerR"], hinge: H(50) },          // half
    { folds: [[["cornerL"], [CC, [0, 84]]], [["cornerR"], [CC, [100, 84]]]] },                // two corners down
    { folds: [[["brimL", "brimR"], H(84)], [["keel"], H(84)]] },                              // brims up
    { turn: true },
    { morph: { keel: [[14, 62], [86, 62], [76, 82], [24, 82]], lower: [[24, 60], [50, 12], [76, 60], [50, 60]],  // open out
               brimL: [[6, 60], [50, 60], [50, 84], [22, 84]], brimR: [[50, 60], [94, 60], [78, 84], [50, 84]],
               midL: [[34, 58], [50, 24], [50, 58]], midR: [[50, 24], [66, 58], [50, 58]],
               cornerL: [[30, 58], [50, 20], [50, 58]], cornerR: [[50, 20], [70, 58], [50, 58]] } }
  ] },
  house: { paper: "green", start: {
    top: [TL, TR, [100, 25], CC, [0, 25]], tcL: [[0, 25], CC, L], tcR: [[100, 25], R, CC],
    bcL: [L, CC, [0, 75]], bcR: [R, [100, 75], CC], door: [[42, 100], [42, 80], [58, 80], [58, 100]],
    wall: [[0, 75], CC, [100, 75], BR, [58, 100], [58, 80], [42, 80], [42, 100], BL] }, steps: [
    { fold: ["top", "tcL", "tcR"], hinge: H(50) },                                            // half
    { folds: [[["tcL", "bcL"], [CC, [0, 75]]], [["tcR", "bcR"], [CC, [100, 75]]]] },          // two roof corners down
    { turn: true },
    { morph: stretch(4, .92, -66, 1.6) },                                                    // stand it up
    { fold: ["door"], hinge: [[42.64, 94], [42.64, 62]] }                                    // door crease (x = 4 + .92·(100 − 58))
  ] },
  bird: { paper: "gold", start: X5, steps: [
    { fold: ["s1", "s2", "w"], hinge: DIAG },                       // diagonal
    { fold: ["n", "w"], hinge: [CC, TR] },                         // tail: in half again
    { morph: { n: [[18, 62], [40, 52], [70, 52], [84, 60], [64, 74], [36, 74]],                                 // head
               s1: [[70, 54], [76, 40], [86, 38], [96, 45], [87, 48], [84, 58]],
               s2: [[24, 60], [4, 48], [11, 60], [4, 72], [24, 68]],
               e: [[40, 62], [56, 98], [66, 62]], w: [[30, 60], [28, 96], [58, 60]] } },     // e's tip 98, not 96: O12 (E4)
    { fold: ["e", "w"], hinge: H(61) }                              // wings flip up
  ] },
  box: { paper: "red", start: {
    mid: [[25, 25], [75, 25], [75, 75], [25, 75]],
    ts: [[25, 0], [75, 0], [75, 25], [25, 25]], bs: [[25, 75], [75, 75], [75, 100], [25, 100]],
    ls: [[0, 25], [25, 25], [25, 75], [0, 75]], rs: [[75, 25], [100, 25], [100, 75], [75, 75]],
    c0: [TL, [25, 0], [25, 25], [0, 25]], c1: [[75, 0], TR, [100, 25], [75, 25]],
    c2: [[75, 75], [100, 75], BR, [75, 100]], c3: [[0, 75], [25, 75], [25, 100], BL] }, steps: [
    { folds: [[["ts", "c0", "c1"], H(25)], [["bs", "c2", "c3"], H(75)]] },                    // edges to centre
    { folds: [[["ls", "c0", "c3"], V(25)], [["rs", "c1", "c2"], V(75)]] },                    // and the sides: corners on top
    { morph: { c0: [[31, 23.5], [50, 14], [50, 33], [31, 42.5]], c1: [[50, 14], [69, 23.5], [69, 42.5], [50, 33]],  // raise walls
               c2: [[50, 33], [69, 42.5], [50, 52], [31, 42.5]], c3: [[31, 23.5], [50, 33], [31, 42.5], [12, 33]],
               ls: [[12, 33], [50, 52], [50, 90], [12, 71]], bs: [[50, 52], [88, 33], [88, 71], [50, 90]],
               ts: [[12, 33], [50, 14], [50, 52], [12, 52]], rs: [[50, 14], [88, 33], [88, 52], [50, 52]],
               mid: [[20, 33], [50, 18], [80, 33], [50, 48]] } }
  ] },
  tree: { paper: "green", start: {
    lt: [T, TL, BL], rt: [T, BR, TR], t1: [T, [70, 40], [30, 40]], t2: [[30, 40], [70, 40], [87.5, 75], [12.5, 75]],
    t3: [[12.5, 75], [87.5, 75], BR, [56, 100], [56, 88], [44, 88], [44, 100], BL], trunk: [[44, 100], [44, 88], [56, 88], [56, 100]] }, steps: [
    { folds: [[["lt"], [T, BL]], [["rt"], [T, BR]]] },                                        // kite
    { turn: true },
    { morph: { t1: [[50, 4], [70, 34], [30, 34]], t2: [[44, 22], [56, 22], [80, 56], [20, 56]],              // pleat tiers
               t3: [[40, 42], [60, 42], [90, 80], [56, 80], [56, 80], [44, 80], [44, 80], [10, 80]],
               lt: [[50, 30], [36, 74], [50, 74]], rt: [[50, 30], [50, 74], [64, 74]],
               trunk: [[44, 80], [44, 68], [56, 68], [56, 80]] } },
    { fold: ["trunk"], hinge: H(80) }                                                          // trunk tuck
  ] },
  star: { paper: "gold", start: BLINTZ, steps: [
    { folds: Object.entries(CORNERS_IN).map(([id, h]) => [[id], h]) },                         // four corners in
    { morph: { d: STAR, c0: kite(1), c1: kite(2), c2: kite(3), c3: kite(4) } },              // points out
    { turn: true }                                                                            // flip
  ] },
  windmill: { paper: "gold", start: X8, steps: [
    { folds: [[["t1"], [TR, CC]], [["t3"], [BR, CC]], [["t5"], [BL, CC]], [["t7"], [TL, CC]]] },                // pinwheel base
    { morph: sails(0) },                                                                       // splay sails
    { morph: sails(45) }                                                                       // spin
  ] },
  plane: { paper: "red", start: { fl: [TL, T, L], fr: [T, TR, R], bl: [T, B, BL, L], br: [T, R, BR, B] }, steps: [
    { folds: [[["fl"], [T, L]], [["fr"], [T, R]]] },                                         // corners to the centre
    { morph: { bl: [[50, 8], [50, 96], [36, 96], [34, 40]], br: [[50, 8], [66, 40], [64, 96], [50, 96]],      // narrow
               fl: [[48, 60], [50, 8], [34, 40]], fr: [[50, 8], [52, 60], [66, 40]] } },
    { fold: ["bl", "fl"], hinge: V(50) },                                                     // in half
    { morph: { bl: [[50, 4], [50, 88], [16, 94], [33, 50]], br: [[50, 4], [67, 50], [84, 94], [50, 88]],      // wings out
               fl: [[49, 86], [50, 8], [46, 60]], fr: [[50, 8], [51, 86], [54, 60]] } }
  ] },
  heart: { paper: "red", start: X4, steps: [
    { fold: ["n", "w"], hinge: ADIAG },                                                       // diagonal
    { morph: { e: [[96, 8], [92, 50], [50, 96], [50, 30]], s: [[50, 30], [50, 96], [8, 50], [4, 8]],          // sides up
               n: [[50, 34], [88, 50], [50, 90]], w: [[50, 34], [50, 90], [12, 50]] } },
    { turn: true },                                                                           // top corners over
    { morph: { s: [[50, 26], [62, 12], [80, 8], [94, 20], [94, 40], [50, 92]],                                // round off
               e: [[50, 92], [6, 40], [6, 20], [20, 8], [38, 12], [50, 26]],
               n: [[50, 34], [80, 46], [50, 84]], w: [[50, 34], [50, 84], [20, 46]] } }
  ] }
};

// A polygon brought up to n vertices by splitting its longest edge, again and again, at the midpoint (no change of shape).
function upTo(pts, n) {
  const out = pts.map(p => [...p]);
  while (out.length < n) {
    let best = 0, len = -1;
    out.forEach((p, i) => { const q = out[(i + 1) % out.length], d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d > len + 1e-9) { len = d; best = i; } });
    const p = out[best], q = out[(best + 1) % out.length];
    out.splice(best + 1, 0, [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]);
  }
  return out;
}

// Keyframes K0..Kn (each piece: id, pts, back, z) and each step's plan, at(t) for its local share t in 0..1.
// A piece keeps one vertex count throughout (the most any of its outlines has), so morphs blend vertex by vertex.
// A flip puts the flipped pieces on top, their stacking order reversed (z switches at t = .5, where the flap is edge-on).
const freeze = K => Object.freeze(K.map(p => Object.freeze({ ...p, pts: Object.freeze(p.pts.map(q => Object.freeze(q))) })));
function build(def) {
  const counts = {};
  for (const [id, pts] of Object.entries(def.start)) counts[id] = pts.length;
  for (const s of def.steps) if (s.morph && typeof s.morph === "object") for (const [id, pts] of Object.entries(s.morph)) counts[id] = Math.max(counts[id], pts.length);
  let K = freeze(Object.entries(def.start).map(([id, pts], z) => ({ id, pts: upTo(pts, counts[id]), back: false, z })));
  const frames = [K], plans = [];
  for (const s of def.steps) {
    const from = K;
    if (s.morph) {
      const to = freeze(from.map(p => typeof s.morph === "function" ? { ...p, pts: s.morph(p.pts) }
                                    : s.morph[p.id] ? { ...p, pts: upTo(s.morph[p.id], counts[p.id]) } : p));
      plans.push(Object.freeze({ kind: "morph", from, to, at: t => from.map((p, i) => ({ ...p, pts: mix(p.pts, to[i].pts, t) })) }));
      K = to;
    } else {
      const groups = s.turn ? [[from.map(p => p.id), V(50)]] : s.folds ?? [[s.fold, s.hinge]];
      const hingeOf = id => groups.find(([ids]) => ids.includes(id))?.[1], top = Math.max(...from.map(p => p.z));
      const hi = Math.max(...from.filter(p => hingeOf(p.id)).map(p => p.z));
      const to = freeze(from.map(p => hingeOf(p.id) ? { ...p, pts: foldFlap(p.pts, hingeOf(p.id), 1).pts, back: !p.back, z: top + 1 + hi - p.z } : p));
      plans.push(Object.freeze({ kind: "fold", from, to, hinges: groups.map(([ids, h]) => ({ ids, h })), at: t => from.map((p, i) => {
        const h = hingeOf(p.id);
        if (!h) return p;
        const r = foldFlap(p.pts, h, t);
        return { ...p, pts: r.pts, back: r.back ? !p.back : p.back, z: r.back ? to[i].z : p.z };
      }) }));
      K = to;
    }
    frames.push(K);
  }
  return { paper: def.paper, frames: Object.freeze(frames), plans: Object.freeze(plans) };
}
const BUILT = Object.fromEntries(Object.entries(SHAPE_DEFS).map(([k, d]) => [k, build(d)]));

// Every shape the HTML may name (data-fold): its paper colour, keyframes (pieces with id, pts, back, z) and steps.
export const SHAPES = Object.freeze(Object.fromEntries(Object.entries(BUILT).map(([k, b]) =>
  [k, Object.freeze({ paper: b.paper, frames: b.frames, steps: Object.freeze(b.plans.map(p => p.kind)) })])));

const byZ = K => [...K].sort((a, b) => a.z - b.z);
// The paper at ph.fold = f, pieces back to front: the square until the hopper share is done, then the steps share the
// rest equally, each smoothed; exactly the last keyframe at f = 1.
const stepAt = (name, f) => {
  const n = BUILT[name].plans.length, u = (f - E.hopper) / (1 - E.hopper);
  if (u <= 0) return { i: -1, t: 1 };
  if (u >= 1) return { i: n - 1, t: 1 };
  const x = u * n, i = Math.floor(x);
  return { i, t: smoother(x - i), run: true };
};
export function shapeAt(name, f) {
  const { frames, plans } = BUILT[name], s = stepAt(name, f);
  return byZ(s.run ? plans[s.i].at(s.t) : frames[s.i + 1]);
}

// One step of a shape at its local share t, pieces back to front (checks/origami.check.mjs).
export const shapeStep = (name, i, t) => byZ(BUILT[name].plans[i].at(t));

const sideCls = p => p.back ? "of-p of-b" : "of-p";
const pathsOf = K => K.map(p => `<path class="${sideCls(p)}" d="${pathOf(p.pts)}"/>`).join("");
// The square shapeSVG frames (shape units): the finished shape's bounds, centred, plus 6 units.
export function cropOf(name) {
  const K = BUILT[name].frames.at(-1), xs = K.flatMap(p => p.pts.map(q => q[0])), ys = K.flatMap(p => p.pts.map(q => q[1]));
  return { cx: (Math.min(...xs) + Math.max(...xs)) / 2, cy: (Math.min(...ys) + Math.max(...ys)) / 2,
           s: Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) + 6 };
}
// The finished shape for O's items, cropped square to its own bounds.
export function shapeSVG(name) {
  const { cx, cy, s } = cropOf(name);
  return `<svg class="of-shape of-${BUILT[name].paper}" viewBox="${fx(cx - s / 2)} ${fx(cy - s / 2)} ${fx(s)} ${fx(s)}">${pathsOf(byZ(BUILT[name].frames.at(-1)))}</svg>`;
}

// ---- placement: the folder's square box {x, y, size, spot, gate} in rig px, or null when nowhere fits ----
// A candidate fits when it is inside the stage (top ≥ topPad, foot ≤ stageH − edge, x ≥ edge), left of F's arm half
// (stageW/2 − 8), and clear by gap of the flat page, the heads' swept boxes, the feed rollers' strip (feed from the left)
// and O's lane strip. Given a kind, only that head is avoided; card.js passes the page's machine.
const HEAD_BOXES = new WeakMap(); // G -> {kind: headBox}: a head's sweep is costly (~50 ms) and G is fixed per measure()
const headOf = (k, G) => { let m = HEAD_BOXES.get(G); if (!m) HEAD_BOXES.set(G, m = {}); return m[k] ??= headBox(k, G); };
export function folderAvoid(G, kind, lane) {
  const { W, H: h } = G.L, page = boxOf([[0, 0], [W, 0], [W, h], [0, h]].map(([x, y]) => G.proj(x, y)));
  const kinds = kind ? [kind] : Object.keys(HEADS).filter(k => !HEADS[k].feeds || HEADS[k].feeds.includes(G.feed)), heads = kinds.map(k => headOf(k, G));
  const rollers = C.feeds[G.feed][0] < 0 ? [{ left: page.left - E.rollers, right: page.left + E.rollers, top: page.top - E.rollers, bottom: page.bottom + E.rollers }] : [];
  const strip = lane ? [{ left: lane.x0, right: lane.x1, top: -Infinity, bottom: Infinity }] : [];
  // soft: the "above" spot may overlap it (the rollers' strip is coarse; the checks hold the folder off the roller circles)
  return [page, ...heads, ...rollers].map(b => ({ ...b, soft: true })).concat(strip);
}
// Candidates, first fit wins: margin(box), margin(boxNarrow), tuck(boxNarrow), margin(boxMin), tuck(boxMin).
// With O's lane: margin hugs the lane on its left at the bed's foot; tuck sits right of it under the heads' roof. Gate by
// position: a folder left of the lane opens right. Lane null (O not landed): margin centred in the room left of the
// page, tuck over the page's left edge, gate right. F is cfg's fold block (the checks vary boxMin).
export function folderBox(G, kind, lane, F = E) {
  const base = folderAvoid(G, kind), avoid = lane ? folderAvoid(G, kind, lane) : base;
  const fitsIn = list => ({ x, y, size }) => x >= F.edge && x + size <= G.stageW / 2 - 8 && y >= C.topPad && y + size <= G.stageH - F.edge &&
    list.every(b => x + size + F.gap <= b.left || x >= b.right + F.gap || y + size + F.gap <= b.top || y >= b.bottom + F.gap);
  const fits = fitsIn(avoid);
  const roof = Math.min(...base.map(b => b.top)) - F.gap, foot = Math.min(G.bedY, G.stageH - F.edge); // foot: E4 r4
  const room = Math.min(...base.map(b => b.left)) - F.gap, pageLeft = G.proj(0, G.L.H)[0]; // the bottom edge is the hinge
  const margin = size => ({ x: lane ? lane.x0 - F.gap - size : Math.max(F.edge, (room - size) / 2), y: foot - size, size, spot: "margin" });
  // (impl O r2) with O's lane, tuck's y also has a floor: exit.y ≥ topPad + O.headroom (O4 asserts it for every folder;
  // at 800 a tuck under a low roof was 1.6 px short), so a tuck that would sink into the roof's gap gives way
  const floor = size => lane ? C.topPad + headroom(lane) - (.76 * size + E.gap * Math.sin(THETA) - lane.item / 2) : -Infinity;
  const tuck = size => ({ x: lane ? lane.x1 + F.gap : Math.max(F.edge, pageLeft), y: Math.max(C.topPad, roof - size, floor(size)), size, spot: "tuck" });
  // Last resort (owner 17:39, "it fits fine on phone, above the paragraphs"): tuck's x at the stage's top, in the gap above
  // the page. It may overlap the paper's edge and the heads' sweep (the folder is behind both); it stays inside the stage,
  // left of F's half, and clear of the lane strip.
  // (r6, O design r2) instead of y = topPad -> sunk by max(0, topPad + O.headroom(lane) − exit.y), so O's tip pin stays
  // under topPad; about 1 px at 796–1279 and 0 on phones (the paragraphs' spacing is unchanged)
  const above0 = { ...tuck(F.boxMin), y: C.topPad, spot: "above" };
  const above = lane ? { ...above0, y: C.topPad + Math.max(0, C.topPad + headroom(lane) - rigOf(above0, "left", lane).exit[1]) } : above0;
  const b = [margin(F.box), margin(F.boxNarrow), tuck(F.boxNarrow), margin(F.boxMin), tuck(F.boxMin)].find(fits) ??
    (fitsIn(avoid.filter(a => !a.soft))(above) ? above : null);
  return b ? { ...b, gate: !lane || b.x + b.size <= lane.x0 ? "right" : "left" } : null;
}

// ---- the eject (E4 §3–4): folder units are a 100-unit square drawn for a right gate; a left gate mirrors x ----
const THETA = Math.atan(E.chute), SHEET = { x: 34, y: 20, s: .56, drop: 22 }, TRAIN_AT = [16, 76], LIP_W = 2.5;
const lerp = (a, b, t) => (1 - t) * a + t * b; // exact at 0 and 1 (svg.js lerp is exact at 0 only); clamp01: svg.js (v3 nits, arch C1)
const laneFor = (box, lane) => lane ?? { x0: box.x + box.size + E.gap, x1: box.x + box.size + E.gap + 30, item: E.item }; // virtual lane
function rigOf(box, gate, lane) {
  const L = laneFor(box, lane), k = box.size / 100, side = gate === "right" ? 1 : -1, it = L.item;
  const X = xu => box.x + k * (side > 0 ? xu : 100 - xu), mx = X(100), ty = box.y + .76 * box.size;
  return { L, k, side, it, X, mx, ty, exit: [mx + side * E.gap * Math.cos(THETA), ty + E.gap * Math.sin(THETA) - it / 2] };
}

// Pure. Same box as createFolder for the same (G, kind, lane). n = 1..3 (more are dropped). Windows tile cycle.phases.fold.
export function dispensePlan(G, n, lane, kind) {
  const box = folderBox(G, kind, lane), [a, b] = C.phases.fold, m = Math.min(n, 3), exit = box ? rigOf(box, box.gate, lane).exit : null;
  return Array.from({ length: m }, (_, k) => ({ p0: a + (b - a) * k / m, p1: a + (b - a) * (k + 1) / m, exit }));
}

// Item pose at u (its share of its own window), rig px: centre c, size (the cropOf square's side), rot (deg), op.
// Folding on the easel (u < eject), then e = (u − eject)/(1 − eject): settle onto the table at item size (e → keys[0]),
// the ram's push to the mouth (→ keys[1]), the slide down the lowered lip to exit (→ 1). At u ≥ 1 O owns it (op 0).
export function itemPose(box, gate, lane, name, u) {
  const g = rigOf(box, gate, lane), { cx, cy, s } = cropOf(name), [k0, k1] = E.keys, ej = E.eject;
  if (u >= 1) return { c: [...g.exit], size: g.it, rot: 0, op: 0 };
  const easel = d => ({ c: [box.x + g.k * ((g.side > 0 ? SHEET.x : 100 - SHEET.x - 100 * SHEET.s) + SHEET.s * cx),
                            box.y + g.k * (SHEET.y - SHEET.drop * (1 - d) + SHEET.s * cy)], size: g.k * SHEET.s * s, rot: 0, op: d });
  if (u < ej) return easel(smoother(clamp01(u / ej / E.hopper)));
  const e = (u - ej) / (1 - ej), P0 = easel(1).c, y = g.ty - g.it / 2;
  const P1 = [g.X(35) + g.side * g.it / 2, y], P2 = [g.mx - g.side * g.it / 2, y], mix2 = (A, B, t) => [lerp(A[0], B[0], t), lerp(A[1], B[1], t)];
  if (e < k0) { const t = smoother(e / k0); return { c: mix2(P0, P1, t), size: lerp(easel(1).size, g.it, t), rot: 0, op: 1 }; }
  if (e < k1) return { c: mix2(P1, P2, smoother((e - k0) / (k1 - k0))), size: g.it, rot: 0, op: 1 };
  const t = smoother((e - k1) / (1 - k1));
  return { c: mix2(P2, g.exit, t), size: g.it, rot: g.side * THETA * 180 / Math.PI * Math.sin(Math.PI * t), op: 1 };
}

// The lip angle (deg from +x toward +y, right-gate frame: −90 upright, atan(chute) lowered) and the ram's face (folder
// units, right-gate frame) at ph.fold = f for n items. The lip lowers once, over item 0's lip window, and stays lowered.
export function ejectAt(box, lane, n, f) {
  const it = laneFor(box, lane).item / (box.size / 100), ej = E.eject, [k0, k1] = E.keys, [l0, l1] = E.lip;
  const x = n * f, a = Math.min(n - 1, Math.floor(x)), e = (Math.min(1, x - a) - ej) / (1 - ej), e0 = (Math.min(1, x) - ej) / (1 - ej);
  const lip = -90 + (90 + THETA * 180 / Math.PI) * smoother(clamp01((e0 - l0) / (l1 - l0)));
  const far = 100 - it, ram = e < k0 || e >= .8 ? 35 : e < k1 ? lerp(35, far, smoother((e - k0) / (k1 - k0))) : lerp(far, 35, smoother((e - k1) / (.8 - k1)));
  return { lip, ram };
}

// Rig px the lip sweeps (its one lowering) plus the item's corners outside the mouth on its way to exit, sampled over
// the slide (CHUTE_N steps; a multiple of 40, so every point E-r2f samples is one of them). O keeps its post out of it.
// (O landing) instead of the item's box at its largest tilt at both ends of the slide -> the swept corners: the item is
// level at the exit, so the box no longer reaches 6 px past it into O's lane (design/O.md §3.4's first lever).
const CHUTE_N = 240;
export function chuteBox(box, gate, lane) {
  const g = rigOf(box, gate, lane), P2 = [g.mx - g.side * g.it / 2, g.ty - g.it / 2], h = g.it / 2, out = v => g.side > 0 ? Math.max(v, g.mx) : Math.min(v, g.mx);
  const xs = [g.mx, g.mx + g.side * E.gap], ys = [g.ty - E.gap, g.ty + E.gap * Math.sin(THETA)];
  for (let i = 0; i <= CHUTE_N; i++) { // as itemPose's slide: e = smoother(t), centre mix(P2, exit, e), tilt side·θ·sin πe
    const e = smoother(i / CHUTE_N), c = [lerp(P2[0], g.exit[0], e), lerp(P2[1], g.exit[1], e)], r = g.side * THETA * Math.sin(Math.PI * e);
    for (const [dx, dy] of [[-h, -h], [h, -h], [h, h], [-h, h]]) {
      const q = [c[0] + dx * Math.cos(r) - dy * Math.sin(r), c[1] + dx * Math.sin(r) + dy * Math.cos(r)];
      if (g.side * (q[0] - g.mx) > 0) { xs.push(out(q[0])); ys.push(q[1]); }
    }
  }
  return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
}

// ---- the machine, drawn in the 100-unit square scaled to the box: riveted base plate, a skeleton train with a crank
// (θ = turns·2π·n·ph.fold), the brass table on an iron post at the far end (holding the hopper), the ram in its sleeve
// through the post, the brass lip hinged at the mouth; then one sheet per item (rig px, never mirrored), and the hopper in
// front. g.of-folder itself carries no transform, so each sheet's transform is exactly itemPose.
export function createFolder(back, G, { shapes, shape, kind, lane = null }) {
  const names = (shapes?.length ? shapes : [shape]).slice(0, 3).map(s => Object.hasOwn(BUILT, s) ? s : Object.keys(BUILT)[0]), n = names.length;
  const box = folderBox(G, HEADS[kind] ? kind : undefined, lane);
  let shown = "";
  if (!box) return { box, update() {} };

  const { gate } = box, k = box.size / 100, R = gate === "right", mir = R ? "" : ` transform="matrix(-1 0 0 1 100 0)"`, mx = u => R ? u : 100 - u;
  const T = `translate(${fx(box.x)} ${fx(box.y)}) scale(${fx(k)})`, Lu = E.gap / k;
  const train = layoutTrain(E.train), r0 = train[0].r;
  const crank = `<path class="of-crank" d="M0 0L${fx(r0 * .62)} 0"/><circle class="of-knob" cx="${fx(r0 * .62)}" r="1.9"/>`;
  const gears = train.map((g, i) => placed(g.x, g.y, gearSVG(g.N, E.train.m, i ? "st" : "") + (i ? "" : crank), "spin")).join("");
  back.insertAdjacentHTML("beforeend", `<g class="of-folder" data-label="folder · ${names.join(" ")}">` +
    `<g transform="${T}"><g class="of-art"${mir}><g transform="translate(0 86)">${plate(100, 14, { inset: 4, r: 1.5 })}</g>` +
    `<g transform="translate(${TRAIN_AT[0]} ${TRAIN_AT[1]})">${gears}</g>` +
    `<rect class="of-table" x="30" y="76" width="70" height="10" rx="1.5"/>${rivets([[40, 81], [95, 81]], 1.3)}` +
    `<rect class="of-post" x="30" y="6" width="5" height="70" rx="1"/></g>` +
    `<g class="of-eject" data-label="eject · gate ${gate}"><rect class="of-sleeve" x="${mx(R ? 27 : 38)}" y="66" width="11" height="6" rx="1"/>` +
    `<rect class="of-ram" y="68" height="2"/><rect class="of-ram" y="65" width="5" height="11" rx="1"/>` +
    `<rect class="of-lip" x="0" y="${-LIP_W / 2}" width="${fx(Lu)}" height="${LIP_W}" rx="1"/></g></g>` +
    names.map((s, i) => `<g class="of-sheet of-${BUILT[s].paper}" data-label="item ${i + 1}/${n} · ${s}" opacity="0">${pathsOf(shapeAt(s, 0))}<path class="of-blade" d="M0 0"/></g>`).join("") +
    `<g transform="${T}"><g${mir}><path class="of-hopper" d="M30 1H100L92 16H40Z"/><path class="of-slot" d="M43 13H89"/>` +
    `<g transform="translate(30 16)">${filigree("bracket", 10, 10)}</g></g></g></g>`);
  const root = back.lastElementChild, [rod, block] = root.querySelectorAll(".of-ram"), lip = root.querySelector(".of-lip"), spins = [...root.querySelectorAll(".spin")];
  const last = new Map(), set = (el, a, v) => { const m = last.get(el) ?? last.set(el, {}).get(el); if (m[a] !== v) { m[a] = v; el.setAttribute(a, v); } };
  const sheets = [...root.querySelectorAll(".of-sheet")].map((el, i) => ({ el, name: names[i], paths: [...el.querySelectorAll(".of-p")], blade: el.querySelector(".of-blade"), crop: cropOf(names[i]) }));
  function draw(S, u, active) { // u: the item's share of its window (0 before it, 1 after it)
    const P = itemPose(box, gate, lane, S.name, u), q = P.size / S.crop.s, f = Math.min(1, u / E.eject);
    set(S.el, "transform", `translate(${fx(P.c[0])} ${fx(P.c[1])}) rotate(${fx(P.rot)}) scale(${fx(q)}) translate(${fx(-S.crop.cx)} ${fx(-S.crop.cy)})`);
    set(S.el, "opacity", fx(P.op));
    shapeAt(S.name, f).forEach((p, i) => { set(S.paths[i], "d", pathOf(p.pts)); set(S.paths[i], "class", sideCls(p)); });
    const st = stepAt(S.name, f), plan = active && st.run && BUILT[S.name].plans[st.i].kind === "fold" ? BUILT[S.name].plans[st.i] : null;
    set(S.blade, "d", plan ? bladeOf(plan, st.t) : "M0 0");
    set(S.blade, "stroke-opacity", plan ? fx(Math.sin(Math.PI * st.t)) : "0");
  }
  // D3 C16 (§6.7 pose seam): instead of update(ph) computing and writing in one -> poseOf(ph) holds the numbers it computed
  // (o: folder opacity; items[i] { u: its share of its window, active }; lip: deg, right-gate frame; ram: face, folder
  // units; theta: train drive rad), frozen; the writer writes from it alone, and back3d.js's GL folder reads the same pose.
  function poseOf(ph) {
    const x = n * ph.fold, a = Math.min(n - 1, Math.floor(x)), u = x - a, { lip: phi, ram } = ejectAt(box, lane, n, ph.fold);
    return Object.freeze({ o: 1 - smoother(ph.drop / E.fade), items: Object.freeze(names.map((_, i) => Object.freeze({ u: i < a ? 1 : i > a ? 0 : u, active: i === a && u < 1 }))),
      lip: phi, ram, theta: E.train.turns * TAU * n * ph.fold });
  }
  let pose = poseOf({ fold: 0, drop: 0 });
  // the drawn geometry for the GL (folder units: the 100-unit square at box, mirrored for a left gate) and its 2D paint order
  const rig = Object.freeze({ box, gate, k, R, n, names, Lu, train, r0, crankR: r0 * .62, TRAIN_AT, LIP_W });
  const sheetsBox = () => { const g = rigOf(box, gate, lane), it = g.it, xs = [box.x, box.x + box.size, g.exit[0] - it, g.exit[0] + it], ys = [box.y - k * SHEET.drop, box.y + box.size, g.exit[1] + it];
    return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; };
  const reach = E.gap + LIP_W * k; // the lip and its sweep stand out of the square by at most this
  return {
    box, rig, root,
    get pose() { return pose; },
    // rig3d.js slot entries (§3): the machine (base, train, table, post, eject), then the sheets (paper), then the hopper
    // (drawn over the sheets in 2D, so it stays SVG); play boxes in stage px
    glOrder: () => [{ name: "folder", role: "machine", box: [box.x - reach, box.y, box.x + box.size + reach, box.y + box.size + reach] },
      { name: "sheets", role: "paper", box: sheetsBox() }, { name: "hopper", role: "paper", box: [box.x, box.y, box.x + box.size, box.y + .2 * box.size] }],
    update(ph) {
      const key = `${ph.fold},${ph.drop}`;
      if (key === shown) return;
      shown = key;
      const q = pose = poseOf(ph);
      set(root, "opacity", fx(q.o));
      sheets.forEach((S, i) => draw(S, q.items[i].u, q.items[i].active));
      set(lip, "transform", `translate(${mx(100)} 76) rotate(${fx(R ? q.lip : 180 - q.lip)})`);
      set(rod, "x", fx(R ? 30 : 70 - (q.ram - 35)));
      set(rod, "width", fx(Math.max(0, q.ram - 35)));
      set(block, "x", fx(R ? q.ram - 5 : 100 - q.ram));
      spins.forEach((el, i) => set(el, "transform", `rotate(${fx(gearAngle(train[i], q.theta) * 180 / Math.PI)})`));
    }
  };
}

// The blade lies along the first hinge of a fold, carried out to the folding flaps' far edge (where it is now).
function bladeOf(plan, t) {
  const { ids, h } = plan.hinges[0], [[ax, ay], [bx, by]] = h, l = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / l, uy = (by - ay) / l;
  let far = [ax, ay], dmax = -1;
  for (const p of plan.from) if (ids.includes(p.id)) for (const q of p.pts) {
    const d = Math.abs((q[0] - ax) * uy - (q[1] - ay) * ux);
    if (d > dmax) { dmax = d; far = q; }
  }
  const [px, py] = foldFlap([far], h, t).pts[0], half = Math.min(30, l / 2);
  return `M${fx(px - ux * half)} ${fx(py - uy * half)}L${fx(px + ux * half)} ${fx(py + uy * half)}`;
}
