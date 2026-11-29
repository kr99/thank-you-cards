// Page cycle (component C): FEED -> PRINT -> (wait flat) -> TURN UP for one page, in its own flow box.
// The sheet slides onto the iron bed lying back (CSS 3D, rotateX about its own bottom edge), is printed and stamped there,
// waits face up, then turns up into place at REST. p comes from B: its per-page clock (0 → turn[0]) and the scroll's
// lift (turn[0] → 1). The projection maths is private here: parts aim only through G.proj, and checks/page.check.mjs
// holds G.proj to the CSS 4x4 matrix. Numbers live in cfg.js (cycle). Design: design/C.md, design/C5.md.
// Corrections (2026-11-26, C5): instead of a pinned, vh-tall sticky stage scrubbed by the scroll -> a stage that is the
//   sheet's own flow box (plus rigUp), with p handed in by B's clock and lift (D7); instead of the stack into the output
//   tray -> no stack; the page ends upright at REST.
import { cycle as C } from "./cfg.js";
import { fx, deg, pathOf, placed, plate, filigree, gearSVG, layoutTrain, gearAngle, RAD, smoother } from "./svg.js";

// At rest the page is plain 2D, with exact values rather than near-zero ones, so the text renders crisp.
export const REST = Object.freeze({ transform: "none", origin: "50% 50%", opacity: "1" }); // card.js writes it while still
// The print's end on B's clock: p runs 0 -> PRINT_END over core.play.T, then the scroll's lift runs PRINT_END -> 1. The
// one copy of this fact (v3 nits, arch C2: instead of card.js, replay.js, placer.js and backdrop.js each reading turn[0]).
export const PRINT_END = C.phases.turn[0];
const DONE = Object.freeze({ p: 1, s: 0, ph: Object.freeze(Object.fromEntries(Object.keys(C.phases).map(k => [k, 1]))), css: REST });
const FLAT = Object.freeze({ feed: 1, turn: 0 }); // fed in, not yet turned: the pose heads and arm aim at
const BISECT = 20; // iterations of the top-feed clamp

// Share of window [a, b] that p has covered: exactly 0 before it, exactly 1 after it.
const within = (p, [a, b]) => p <= a ? 0 : p >= b ? 1 : (p - a) / (b - a);
const phasesAt = p => Object.fromEntries(Object.entries(C.phases).map(([k, w]) => [k, within(p, w)]));

// A pose is rotateX(a) translate(fx, fy) about the page's bottom centre.
function poseOf(F, ph) {
  const u = smoother(ph.feed), v = smoother(ph.turn);
  return { a: C.flat * RAD * (1 - v), fx: F[0] * (1 - u), fy: F[1] * (1 - u) };
}
const cssOf = (pose, opacity) => ({
  transform: `rotateX(${deg(pose.a)}deg) translate(${fx(pose.fx)}px, ${fx(pose.fy)}px)`, origin: "50% 100%", opacity: fx(opacity)
});

// G: the stage geometry every part aims through (DESIGN-v3 §1, C5 §3). M is card.js's measurement of the page at rest, in
// stage coordinates: the origin is the rig's top-left (the viewport's x 0, rigUp px above the stage top).
// proj(x, yl, pose) maps a page-local point to stage px [X, Y, k] (k = perspective scale) through the transform the
// page gets in that pose; poseAt(ph) is the page's pose at that moment; flat is the print pose.
export function rigGeom(M, feed) {
  const { stageW, stageH, top, left, W, H, vh } = M, [dx, dy] = C.feeds[feed];
  const P = C.perspective, cx = left + W / 2, cy = top + H / 2; // the perspective origin is the page centre
  function proj(x, yl, pose) {
    const lx = x - W / 2 + pose.fx, ly = yl - H + pose.fy, z = ly * Math.sin(pose.a);
    const sx = left + W / 2 + lx, sy = top + H + ly * Math.cos(pose.a), k = P / (P - z);
    return [cx + (sx - cx) * k, cy + (sy - cy) * k, k];
  }
  // Feed start offset (px, in-plane): off the stage on the feed's side. A feed from the top is clamped (bisection on |fy|)
  // so every corner of the sheet at ph.feed = 0 stays at Y ≥ topPad: nothing draws over the page above.
  const F = [dx * C.reach * stageW, dy * Math.max(C.reach * stageH / 2, H + C.feedClear)];
  if (dy < 0) {
    const minY = fy => Math.min(...[[0, 0], [W, 0], [W, H], [0, H]].map(([x, y]) => proj(x, y, poseOf([F[0], fy], { feed: 0, turn: 0 }))[1]));
    if (minY(F[1]) < C.topPad) {
      let lo = 0, hi = -F[1];
      for (let i = 0; i < BISECT; i++) { const m = (lo + hi) / 2; if (minY(-m) >= C.topPad) lo = m; else hi = m; }
      F[1] = -lo;
    }
  }
  const poseAt = ph => poseOf(F, ph), flat = poseAt(FLAT);
  const proj1 = (x, yl, pose = flat) => proj(x, yl, pose);
  const narrow = stageW <= C.narrow, inset = C.markInset[narrow ? 1 : 0];
  return {
    stageW, stageH, flat, proj: proj1, poseAt, bedY: top + H, feed, narrow,
    exitH: Math.min(Math.max(stageH, 160), .5 * vh), // D's drop and F's rise travel (C5 §3)
    L: { W, H, pLeft: M.pLeft, pTop: M.pTop, pW: M.pW, pH: M.pH, rows: M.rows, chars: M.chars, edges: M.edges, feedY: F[1], feedX: F[0] },
    glyph: [W - inset, H - inset],
    debugPts: [[0, 0], [W, 0], [W, H], [0, H], [W / 2, H / 2]].map(([x, y]) => proj1(x, y).slice(0, 2))
  };
}

// The page's cycle as a function of p (B's clock to turn[0], then the scroll's lift). stageCSS goes on .persp, whose box
// starts at the stage top, so the origin is the page centre less rigUp.
export function createCycle(M, feed) {
  const G = rigGeom(M, feed);
  return {
    G, stageCSS: { perspective: `${C.perspective}px`, origin: `${fx(M.left + M.W / 2)}px ${fx(M.top + M.H / 2 - C.rigUp)}px` },
    at(p) {
      if (p >= 1) return DONE; // exact REST, frozen
      const ph = phasesAt(p);
      return { p, s: 0, ph, css: cssOf(G.poseAt(ph), Math.min(1, ph.feed / C.fadeIn)) };
    }
  };
}

// The iron bed under the flat page (its footprint plus a rim), a riveted front face down to the stage foot, and a pair
// of skeleton feed rollers on the side the sheet comes from, turned so their surface keeps pace with the sheet.
export function createFeed(back, G) {
  const { W, H } = G.L, [dx, dy] = C.feeds[G.feed], r = C.bedRim, pt = (x, y) => G.proj(x, y).slice(0, 2);
  const bed = [pt(-r, -r), pt(W + r, -r), pt(W + r, H + r), pt(-r, H + r)];
  const [[xl, yf], [xr]] = [bed[3], bed[2]], w = xr - xl, h = Math.max(0, G.stageH - yf), b = Math.min(28, h);
  const face = h > 0 ? `<g transform="translate(${fx(xl)} ${fx(yf)})">${plate(w, h, { inset: Math.min(6, h / 2) })}` +
    filigree("bracket", b, b) + `<g transform="translate(${fx(w)} 0) scale(-1 1)">${filigree("bracket", b, b)}</g></g>` : "";
  const train = layoutTrain(C.feedTrain), r0 = train[0].r, travel = Math.hypot(G.L.feedX, G.L.feedY);
  const [x0, y0] = pt(W / 2 + Math.sign(dx) * (W / 2 + 2 * r), H / 2 + Math.sign(dy) * (H / 2 + 2 * r));
  const R = r0 + C.feedTrain.m, ex = Math.min(Math.max(x0, R), G.stageW - R), ey = Math.min(y0, G.stageH - R); // kept on stage
  const rollers = train.map((g, i) => placed(g.x, g.y, gearSVG(g.N, C.feedTrain.m, i ? "cu" : ""), "spin")).join("");
  back.insertAdjacentHTML("beforeend", `<g class="feed"><path class="feed-bed" d="${pathOf(bed)}"/>${face}` +
    `<g transform="translate(${fx(ex)} ${fx(ey)})">${rollers}</g></g>`);
  const spins = [...back.querySelectorAll(".feed .spin")];
  let shown = NaN;
  // D3 C16 hook (additive): the feed's play box in stage px for rig3d's GL prefix (§3): it stays SVG while three.rig.feed is
  // off and blocks only the back-slot parts it overlaps. Bed, face plate and roller tips; nothing here moves but the spins.
  const tips = train.map(g => [ex + g.x, ey + g.y, g.r + C.feedTrain.m]);
  const glBox = [Math.min(...bed.map(p => p[0]), ...tips.map(([x, , r]) => x - r)), Math.min(...bed.map(p => p[1]), ...tips.map(([, y, r]) => y - r)),
                 Math.max(...bed.map(p => p[0]), ...tips.map(([x, , r]) => x + r)), Math.max(h > 0 ? G.stageH : -Infinity, ...bed.map(p => p[1]), ...tips.map(([, y, r]) => y + r))];
  return {
    glBox: () => glBox,
    update(ph) {
      const theta = travel * smoother(ph.feed) / r0; // px of sheet / px of roller radius = rad
      if (theta === shown) return;
      shown = theta;
      spins.forEach((el, i) => el.setAttribute("transform", `rotate(${deg(gearAngle(train[i], theta))})`));
    }
  };
}
