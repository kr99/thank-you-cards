// Component C checks (design/C.md "Checks"). Run: node checks/page.check.mjs — node only, no dependencies.
// The CSS side is modelled independently: a 4x4 matrix built from the strings card.js writes (stageCSS on .persp,
// css.transform/origin on .page), never from page.js's own projection.
import fs from "node:fs";
import { rigGeom, createCycle, createFeed } from "../public/page.js";
import { smoother } from "../public/svg.js";
import { cycle as C, orn } from "../public/cfg.js";

let failed = 0;
function check(name, fn) {
  try { const note = fn(); console.log(`PASS ${name}${note ? ` (${note})` : ""}`); }
  catch (e) { failed++; console.log(`FAIL ${name}: ${e.message}`); }
}
const ok = (cond, msg) => { if (!cond) throw new Error(msg); };
const FEEDS = Object.keys(C.feeds), PH_KEYS = Object.keys(C.phases);
// M as card.js measures it in the flow stage (C5 §3, §7): stageW = vw, the rig rigUp above the stage, the page 8 px
// into .persp, centred in the column (left = (vw − W)/2 + pad/2, pad = O's --rail-pad).
function measure(vw, vh, H, pad = 0) {
  const W = Math.min(vw - 32 - pad, 620), tp = vw <= 420 ? [20, 20] : [30, 24];
  return { stageW: vw, stageH: C.rigUp + H + 16, vh, top: C.rigUp + 8, left: (vw - W) / 2 + pad / 2, W, H, pLeft: tp[0], pTop: tp[1],
           pW: W - 2 * tp[0], pH: H - 2 * tp[1], rows: Math.max(1, Math.round((H - 2 * tp[1]) / 29)), chars: 120 };
}

// ---- independent CSS model: 4x4 row-major matrices ----
const mul = (A, B) => A.map((r, i) => B[0].map((_, j) => r.reduce((s, _, k) => s + A[i][k] * B[k][j], 0)));
const I = () => [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]];
const T = (x, y, z = 0) => [[1, 0, 0, x], [0, 1, 0, y], [0, 0, 1, z], [0, 0, 0, 1]];
const RX = a => { const c = Math.cos(a), s = Math.sin(a); return [[1, 0, 0, 0], [0, c, -s, 0], [0, s, c, 0], [0, 0, 0, 1]]; }; // CSS rotateX
const PERSP = d => [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, -1 / d, 1]];
const num = (s, unit) => { const m = new RegExp(`^(-?\\d+(?:\\.\\d+)?)${unit}$`).exec(s.trim()); if (!m) throw new Error(`"${s}" is not a <${unit}> value`); return +m[1]; };
function parseTransform(str) {
  if (str === "none") return I();
  let M = I(), rest = str;
  for (const [all, fn, args] of str.matchAll(/(\w+)\(([^)]*)\)/g)) {
    const a = args.split(",");
    if (fn === "translate") M = mul(M, T(num(a[0], "px"), num(a[1], "px")));
    else if (fn === "rotateX") M = mul(M, RX(num(a[0], "deg") * Math.PI / 180));
    else throw new Error(`unexpected transform function ${fn}`);
    rest = rest.replace(all, "");
  }
  ok(!rest.trim(), `unparsed transform text "${rest}"`);
  return M;
}
const pct = (s, w, h) => { const [x, y] = s.split(" ").map(v => num(v, "%") / 100); return [x * w, y * h]; };
const pxs = s => s.split(" ").map(v => num(v, "px"));
// Page-local point -> rig px [X, Y, z before perspective]: perspective of .persp · .page's offset in it ·
// the transform wrapped in its origin.
function cssMap(stageCSS, M, css) {
  // stageCSS.origin is in .persp px (its box starts at the stage top, rigUp below the rig's top): shift to rig px.
  const P = num(stageCSS.perspective, "px"), [px, py0] = pxs(stageCSS.origin), py = py0 + RIG_UP, [ox, oy] = pct(css.origin, M.W, M.H);
  const pre = [T(M.left, M.top), T(ox, oy), parseTransform(css.transform), T(-ox, -oy)].reduce(mul);
  const A = [T(px, py), PERSP(P), T(-px, -py), pre].reduce(mul);
  return (x, y) => { const v = A.map(r => r[0] * x + r[1] * y + r[3]); return [v[0] / v[3], v[1] / v[3], pre[2][0] * x + pre[2][1] * y + pre[2][3]]; };
}
const corners = M => [[0, 0], [M.W, 0], [M.W, M.H], [0, M.H]];
const boxOf = pts => ({ top: Math.min(...pts.map(p => p[1])), bottom: Math.max(...pts.map(p => p[1])), left: Math.min(...pts.map(p => p[0])), right: Math.max(...pts.map(p => p[0])) });

const SCREENS = [[360, 740], [390, 844], [844, 390], [1280, 900]];
const HS = [70, 120, 200, 320, 450, 520];
const PADS = [0, 14];
const RIG_UP = C.rigUp, STEP = (a, b, d) => Array.from({ length: Math.round((b - a) / d) + 1 }, (_, i) => a + i * d);

check("1 progress: every ph monotone in p over 0..1 (step .001); drop inside turn; fold ends at .55, before stamp ends", () => {
  const [d0, d1] = C.phases.drop, [t0, t1] = C.phases.turn;
  ok(d0 >= t0 && d1 <= t1, `drop [${d0}, ${d1}] not inside turn [${t0}, ${t1}]`);
  ok(C.phases.fold[1] === .55 && C.phases.fold[1] < C.phases.stamp[1], `fold ${C.phases.fold}`);
  const cyc = createCycle(measure(390, 844, 300), "left");
  let prev = null;
  for (const p of STEP(0, 1, .001)) {
    const r = cyc.at(p);
    ok(PH_KEYS.every(k => r.ph[k] >= 0 && r.ph[k] <= 1), `out of 0..1 at p ${p}`);
    if (prev) ok(PH_KEYS.every(k => r.ph[k] >= prev.ph[k]), `not monotone at p ${p}`);
    prev = r;
  }
});

check("2 rest: at(1) exact REST with every ph 1; at(1 − 1e-6) not; at(0) opacity 0 and a feed-start transform", () => {
  for (const [vw, vh] of SCREENS) for (const H of HS) for (const feed of FEEDS) {
    const cyc = createCycle(measure(vw, vh, H), feed), r = cyc.at(1), near = cyc.at(1 - 1e-6), z = cyc.at(0);
    ok(r.p === 1 && r.s === 0 && r.css === cyc.at(2).css && r.css.transform === "none" && r.css.opacity === "1" && r.css.origin === "50% 50%", `${feed} H ${H}: not REST at p = 1`);
    ok(PH_KEYS.every(k => r.ph[k] === 1), "ph not all exactly 1 at p = 1");
    ok(near.css.transform !== "none", `rest reached early`);
    ok(Number(z.css.opacity) === 0 && z.css.transform !== "none", `p 0: ${JSON.stringify(z.css)}`);
  }
});

check("3 projection: G.proj matches the CSS 4x4 matrix within 0.5 px (corners, centre; every feed, p step .01); feed depth < .6·perspective", () => {
  let worst = 0, deepest = 0, n = 0;
  for (const [vw, vh] of SCREENS) for (const H of HS) for (const feed of FEEDS) for (const pad of PADS) {
    const M = measure(vw, vh, H, pad), cyc = createCycle(M, feed), G = cyc.G;
    for (const p of STEP(0, 1, .01)) {
      const r = cyc.at(p), pose = G.poseAt(r.ph), css = cssMap(cyc.stageCSS, M, r.css);
      for (const [x, yl] of [...corners(M), [M.W / 2, M.H / 2]]) {
        const [X, Y, Z] = css(x, yl), [gx, gy] = G.proj(x, yl, pose), e = Math.hypot(X - gx, Y - gy);
        ok(e < .5, `${vw}x${vh} H ${H} ${feed} p ${p.toFixed(2)} (${x}, ${yl}): off by ${e.toFixed(3)} px`);
        worst = Math.max(worst, e); deepest = Math.max(deepest, Z); n++;
      }
    }
    for (let i = 0; i <= 4; i++) ok(Math.hypot(...G.debugPts[i].map((v, j) => v - G.proj(...[[0, 0], [M.W, 0], [M.W, M.H], [0, M.H], [M.W / 2, M.H / 2]][i], G.flat)[j])) < 1e-9, "debugPts not the flat corners and centre");
  }
  ok(deepest < .6 * C.perspective, `page comes ${deepest.toFixed(0)} px toward the viewer (limit ${.6 * C.perspective})`);
  return `${n} points, worst ${worst.toFixed(4)} px, nearest depth ${deepest.toFixed(0)} px`;
});

// The unclamped top-feed start, built here from cfg alone (not from page.js): rotateX(flat) translate(0, −max(reach·stageH/2, H + feedClear)).
const unclampedTop = (M, stageCSS) => cssMap(stageCSS, M, { transform: `rotateX(${C.flat}deg) translate(0px, ${-Math.max(C.reach * M.stageH / 2, M.H + C.feedClear)}px)`, origin: "50% 100%" });
check("4 stage top: every sheet corner over p 0..1 (step .005) has Y ≥ 0, every feed, screen, H and pad; the top feed's clamp holds at topPad where active (and whether it bites)", () => {
  let n = 0, bites = 0, clamped = 0;
  for (const [vw, vh] of SCREENS) for (const H of HS) for (const pad of PADS) {
    for (const feed of FEEDS) {
      const M = measure(vw, vh, H, pad), cyc = createCycle(M, feed);
      for (const p of STEP(0, 1, .005)) {
        const css = cssMap(cyc.stageCSS, M, cyc.at(p).css);
        for (const [x, y] of corners(M)) { const Y = css(x, y)[1]; ok(Y >= -1e-6, `${vw}x${vh} H ${H} ${feed} p ${p.toFixed(3)}: corner (${x}, ${y}) at Y ${Y.toFixed(2)}`); n++; }
      }
      if (feed !== "top") continue;
      const start = Math.min(...corners(M).map(([x, y]) => cssMap(cyc.stageCSS, M, cyc.at(0).css)(x, y)[1]));
      const free = Math.min(...corners(M).map(([x, y]) => unclampedTop(M, cyc.stageCSS)(x, y)[1]));
      if (free < 0) bites++;
      if (free < C.topPad) { clamped++; ok(Math.abs(start - C.topPad) <= .5, `${vw}x${vh} H ${H}: clamped start at ${start.toFixed(2)}, not topPad ± .5`); }
    }
  }
  // C5 §7: if no case bites, the clamp is dead code at these sizes; note it and keep the check (reported in impl/B4r-C5-report.md).
  return `${n} corners; top feed: clamp active in ${clamped} cases, ${bites} break Y ≥ 0 without it${bites ? "" : " (clamp is dead code at these sizes)"}`;
});

check("5 feed: every data-feed in index.html is a unit direction in cycle.feeds; feedTrain drive is \"feed\"; rollers keep pace with the sheet", () => {
  const html = fs.readFileSync(new URL("../public/index.html", import.meta.url), "utf8");
  const used = [...html.matchAll(/data-feed="([\w-]+)"/g)].map(m => m[1]);
  ok(used.length === 12 && used.every(f => FEEDS.includes(f)), `feeds in HTML: ${used}`); // 12 pages (DECISIONS-v4 D1; kids split 2026-11-27)
  FEEDS.forEach(f => ok(Math.abs(Math.hypot(...C.feeds[f]) - 1) < 1e-3, `${f} not a unit vector`));
  ok(C.feedTrain.drive === "feed", `feedTrain drive ${C.feedTrain.drive}`);
  // Fake SVG layer: records the rollers' rotate() attributes.
  const M = measure(390, 844, 300), G = rigGeom(M, "bottom"), spins = [];
  const back = { html: "", insertAdjacentHTML(_, h) { this.html += h; }, querySelectorAll: () => [...back.html.matchAll(/class="spin"/g)].map(() => { const el = { setAttribute(_, v) { el.v = v; } }; spins.push(el); return el; }) };
  const feed = createFeed(back, G), r0 = C.feedTrain.m * C.feedTrain.N[0] / 2;
  ok(back.html.includes("feed-bed") && spins.length === C.feedTrain.N.length, "bed or rollers missing");
  for (const f of [.2, .5, 1]) {
    feed.update({ feed: f });
    const rad = parseFloat(/rotate\((-?[\d.]+)\)/.exec(spins[0].v)[1]) * Math.PI / 180;
    ok(Math.abs(rad * r0 - Math.abs(G.L.feedY) * smoother(f)) < .01, `roller surface ${(rad * r0).toFixed(2)} px vs sheet ${(Math.abs(G.L.feedY) * smoother(f)).toFixed(2)} px`);
  }
});

check("6 G contract (what D, E and F read): proj, flat, poseAt, bedY = M.top + M.H, glyph, narrow, L.feedY signed with the feed, exitH; no pinned", () => {
  for (const [vw, vh] of SCREENS) for (const feed of FEEDS) for (const H of HS) {
    const M = measure(vw, vh, H), G = rigGeom(M, feed);
    for (const k of ["stageW", "stageH", "bedY", "exitH"]) ok(Number.isFinite(G[k]), `G.${k}`);
    ok(!("pinned" in G), "G.pinned is back");
    ok(G.bedY === M.top + M.H, `bedY ${G.bedY}`);
    ok(G.exitH === Math.min(Math.max(G.stageH, 160), .5 * vh) && G.exitH >= Math.min(160, .5 * vh) && G.exitH <= .5 * vh, `exitH ${G.exitH}`);
    for (const k of ["W", "H", "pLeft", "pTop", "pW", "pH", "rows", "chars", "feedY"]) ok(Number.isFinite(G.L[k]), `G.L.${k}`);
    ok(Math.sign(G.L.feedY) === Math.sign(C.feeds[feed][1]), `${feed}: feedY ${G.L.feedY}`);
    if (!C.feeds[feed][0] && feed !== "top") ok(Math.abs(G.L.feedY) >= M.H + C.feedClear, `${feed}: sheet starts on the page box`);
    const [, yb] = G.proj(M.W / 2, M.H, G.flat);
    ok(Math.abs(yb - G.bedY) < 1e-9, `flat page's bottom edge ${yb} not on the bed ${G.bedY}`);
    ok(G.narrow === (vw <= C.narrow) && G.glyph[0] < M.W && G.glyph[1] < M.H, "glyph or narrow");
    const atRest = G.proj(10, 20, G.poseAt({ feed: 1, turn: 1 }));
    ok(Math.abs(atRest[0] - M.left - 10) < 1e-9 && Math.abs(atRest[1] - M.top - 20) < 1e-9 && atRest[2] === 1, "poseAt(turned) is not the rest box");
  }
});

check("7 CFG: no run, hold, stack, bed or originY; rigUp ≤ orn.lights.h; phases.fold is [0, .55]", () => {
  for (const k of ["run", "hold", "stack", "bed", "originY"]) ok(!(k in C), `cycle.${k} is back`);
  ok(C.rigUp <= orn.lights.h, `rigUp ${C.rigUp} > lights ${orn.lights.h}`);
  ok(JSON.stringify(C.phases.fold) === "[0,0.55]", `fold ${C.phases.fold}`);
});

check("8 static CSS: page.css holds C5's .stage and .page rules and the print reset; no :not(.flow) selector", () => {
  const css = fs.readFileSync(new URL("../public/page.css", import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s+/g, " ");
  const want = [".stage { width: var(--vw, 100vw); margin-inline: calc(50% - var(--vw, 100vw) / 2 - var(--rail-pad, 0px) / 2) calc(50% - var(--vw, 100vw) / 2 + var(--rail-pad, 0px) / 2); }",
                ".persp { position: relative; z-index: 1; isolation: isolate; display: grid; padding-block: 8px; }",
                ".page { justify-self: center; margin-left: var(--rail-pad, 0px); width: min(calc(var(--vw, 100vw) - 2 * var(--gutter) - var(--rail-pad, 0px)), var(--col)); }",
                "@media print { .stage { width: auto; margin-inline: 0; } .page { width: auto; margin-left: var(--op-print-pad, 0px); } }"]; // (O impl r1) instead of margin-left 0 -> O's print strip
  for (const w of want) ok(css.includes(w), `missing: ${w}`);
  ok(!css.includes(":not(.flow)"), ":not(.flow) remains");
});

console.log(failed ? `\n${failed} C check(s) FAILED` : "\nall C checks passed");
process.exit(failed ? 1 : 0);
