// Brass map (M, design/M.md r2): brass plates on an iron sea, each on a piston. poseAt -> sceneAt (px) -> dirty writes.
// Corrections (2026-11-26):
// - instead of a sticky map scrubbed by the scroll -> a map in flow on its own 12 s clock, started by its scroll
//   threshold or a tap, with a replay knob (D7, §12.5);
// - instead of a home pin -> no home pin and no home name; the routes start from the USA plate's centroid,
//   unmarked (coordinator, 2026-11-26).
// Implementer (impl/M-report.md): own dt-clamped clock; later plates rise to earlier neighbours' z; shadow k ≤ 1.
import { map as C, core } from "./cfg.js";
import { clamp, clamp01, lerp, smoother as S, fx, pathOf, TAU } from "./svg.js";
import { seedState, stepState, pOf } from "./motion.js";
import { createReplay } from "./replay.js";
import { PLATES, MARKS, CALLOUTS } from "./mapdata.js";

const { lon: [L0, L1], lat: [B0, B1] } = C.crop, AH = 1000 * C.aspect, rw = (L1 - L0) * C.squash;
const sc = Math.min(1000 * (1 - 2 * C.pad[0]) / rw, AH * (1 - 2 * C.pad[1]) / (B1 - B0));
const ox = (1000 - sc * rw) / 2, oy = (AH - sc * (B1 - B0)) / 2;
export const project = (lon, lat) => [ox + sc * (lon - L0) * C.squash, oy + sc * (B1 - lat)];

const seg = (K, m) => { let i = 0; while (i < K.length - 1 && m >= K[i + 1][0]) i++;
  const a = K[i], b = K[i + 1]; return [a, b, b && m > a[0] ? S((m - a[0]) / (b[0] - a[0])) : 0]; };
const keyed = (K, m) => { const [a, b, u] = seg(K, m); return b ? lerp(a[1], b[1], u) : a[1]; };
const keysOf = id => { let k = C.z[id]; while (typeof k === "string") k = C.z[k]; return k || [[0, 0]]; };
const hash = (i, j) => { const s = Math.sin(i * 91.7 + j * 17.3) * 43758.55; return s - Math.floor(s); };
const win = (m, [a, b]) => clamp01((m - a) / (b - a));
const { amp, hz, ease } = C.bob;
export const PL = PLATES.map((p, i) => {
  const w = p.pts.map(v => project(...v)), xs = w.map(v => v[0]), ys = w.map(v => v[1]);
  const bb = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], c = [(bb[0] + bb[2]) / 2, (bb[1] + bb[3]) / 2];
  const K = keysOf(p.id), o = [c[0] - 500, c[1] - AH / 2], n = Math.hypot(...o) || 1;
  return { ...p, i, w, bb, c, K, south: w.reduce((s, v) => v[1] > s[1] ? v : s), dir: o.map(v => v / n),
    s: C.enter.stagger * i / (PLATES.length - 1), A: lerp(amp[0], amp[1], hash(i, 1)), f: lerp(hz[0], hz[1], hash(i, 2)),
    ph: TAU * hash(i, 3), seg: K.slice(1).map((k, j) => [K[j][0], k[0], k[1] !== K[j][1]]).filter(s => s[2]), nb: [] };
});
for (const p of PL) for (const q of PL.slice(0, p.i))
  if (p.w.some(a => q.w.some(b => Math.hypot(a[0] - b[0], a[1] - b[1]) <= C.near))) p.nb.push(q.i);
const byId = Object.fromEntries(PL.map(p => [p.id, p])), MK = Object.fromEntries(MARKS.map(k => [k.id, k]));
const free = (p, m) => S(Math.min(Infinity, ...p.seg.map(([a, b]) => m < a ? a - m : m > b ? m - b : 0)) / ease);
const env = m => S(win(m, C.bob.in)) * (1 - S(win(m, C.bob.out)));
const ss = u => u * u * (3 - 2 * u);
const pop = u => u <= 0 ? 0 : u < .7 ? C.marks.over * ss(u / .7) : lerp(C.marks.over, 1, S((u - .7) / .3));

export function views(W) {
  const s0 = W / 1000, v = C.views, wd = p => p.bb[2] - p.bb[0];
  const kOf = (id, sub) => C.Pd / (C.Pd - Math.max(...keysOf(id).map(k => k[1])) + sub);
  const zoom = (id, { Z, px }) => ({ cx: byId[id].c[0], cy: byId[id].c[1],
    Z: clamp(Math.max(Z, px / (wd(byId[id]) * s0 * kOf(id, amp[1]))), 1, C.zoomMax) });
  const u = byId.usa, [ax, ay] = project(v.atlantic.lon, v.atlantic.lat);
  return { full: { cx: 500, cy: AH / 2, Z: 1 }, usa: { cx: u.c[0], cy: u.c[1], Z: clamp(v.usa.fill * 1000 / (wd(u) * kOf("usa", 0)), 1, C.zoomMax) },
    atlantic: { cx: ax, cy: ay, Z: v.atlantic.Z }, nl: zoom("nl", v.nl), fr: zoom("fr", v.fr) };
}

// m -> camera, plate z/k/drift, pops, sails, route reveals, rest blend w (pure).
export function poseAt(m, V) {
  const [a, b, u] = seg(C.cam, m), A = V[a[1]], B = b && V[b[1]], plates = {}, zs = [], E = env(m), marks = {};
  const cam = B ? { cx: lerp(A.cx, B.cx, u), cy: lerp(A.cy, B.cy, u), Z: Math.exp(lerp(Math.log(A.Z), Math.log(B.Z), u)) } : A;
  for (const p of PL) {
    let z = keyed(p.K, m) + (E && p.A * Math.sin(TAU * p.f * m * C.T + p.ph) * E * free(p, m));
    for (const j of p.nb) z = Math.max(z, zs[j]);
    const d = C.enter.dist * 1000 * (1 - S((m - p.s) / C.enter.span));
    plates[p.id] = { z: zs[p.i] = z, k: C.Pd / (C.Pd - z), dx: p.dir[0] * d, dy: p.dir[1] * d };
  }
  for (const k of MARKS) marks[k.id] = pop(win(m, C.marks.pop[k.id]));
  const m0 = C.marks.pop.leiden[0];
  return { cam, plates, marks, sails: 45 + 360 * C.marks.sails * ss(clamp01((m - m0) / (1 - m0))),
    routes: C.route.win.map(w => S(win(m, w))), w: S(win(m, [C.rest.from, C.rest.to])) };
}

export function matrixOf(pl, cam, W) {
  const a = W / 1000 * cam.Z * pl.k;
  return [a, W / 2 + a * (pl.dx - cam.cx), W * C.aspect / 2 + a * (pl.dy - cam.cy)];
}
const at = (M, [x, y]) => [M[0] * x + M[1], M[0] * y + M[2]];
const R = C.callout, EM = C.rest.emblem;
export const BOX = CALLOUTS.map(c => ({ ...c, w: R.pad * 3 + EM + Math.max(...c.lines.map(t => t.length)) * R.font * R.em,
  h: R.pad * 2 + R.line * c.lines.length }));

// The pose in px for frame width W.
export function sceneAt(m, W, V = views(W)) {
  const P = poseAt(m, V), H = W * C.aspect, cam = P.cam, w = P.w, M = {}, sh = {};
  const out = { P, H, M, sh, marks: {}, dots: {}, co: [], leads: [], routes: [] };
  for (const p of PL) { const pl = P.plates[p.id], o = Math.max(0, C.shadow.base + C.shadow.per * pl.z);
    M[p.id] = matrixOf(pl, cam, W); sh[p.id] = matrixOf({ k: Math.min(1, pl.k), dx: pl.dx + o, dy: pl.dy + o }, cam, W); }
  out.grat = matrixOf({ k: 1, dx: 0, dy: 0 }, cam, W);
  out.tags = PL.map(p => at(M[p.id], p.c).map(v => Math.round(v * 2) / 2));
  out.rods = ["usa", "europe", "nl", "fr"].map(id => P.plates[id].z > 2 && [at(sh[id], byId[id].south), at(M[id], byId[id].south)]);
  const pt = id => at(M[MK[id].plate], project(MK[id].lon, MK[id].lat));
  for (const k of MARKS) { const [x, y] = pt(k.id), n = C.marks.nudge[k.id], s = P.marks[k.id];
    const g = out.marks[k.id] = { x: x + n[0] * (1 - w), y: y + n[1] * (1 - w) + 4 * (1 - Math.min(1, s)), s: s * (1 - w) };
    if (g.s > .05 && (n[0] || n[1])) out.leads.push([g.x, g.y, x, y]);
    if (k.glyph === "pin") out.dots[k.id] = { x, y, s: w * Math.min(1, s) }; }
  for (const c of BOX) { const g = out.marks[c.mark], d = out.dots[c.mark], [rx, ry, side] = R.corner[c.mark], o = R.at[c.mark];
    const x1 = lerp(d.x + o[0] + (o[2] === "start" ? c.w : 0), rx * W, S(2 * w - 1)), y0 = lerp(d.y + o[1], side === "top" ? ry * H : ry * H - c.h, S(2 * w)), s = P.marks[c.mark]; // up or down, then across: never over its dot
    const tx = lerp(g.x, d.x, w), ty = lerp(g.y, d.y, w), ex = clamp(tx, x1 - c.w, x1), ey = clamp(ty, y0, y0 + c.h);
    out.co.push({ x: x1, y: y0, w: c.w, h: c.h, s, e: w });
    if (s > .05 && Math.hypot(tx - ex, ty - ey) > 3) out.leads.push([ex, ey, tx, ty]); }
  const A = at(M.usa, byId.usa.c);
  for (const [j, id] of ["amsterdam", "paris"].entries()) {
    const B = pt(id), L = Math.hypot(B[0] - A[0], B[1] - A[1]), Q = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2 - C.route.lift * L], q = P.routes[j];
    const bz = t => [0, 1].map(i => (1 - t) ** 2 * A[i] + 2 * (1 - t) * t * Q[i] + t * t * B[i]);
    const dots = Array.from({ length: Math.ceil(C.route.dots * q) }, (_, i) => bz(i / (C.route.dots - 1)));
    const h = bz(q), t = [0, 1].map(i => 2 * (1 - q) * (Q[i] - A[i]) + 2 * q * (B[i] - Q[i]));
    out.routes.push({ A, B, Q, dots, plane: q > 0 && q < 1 && [...h, Math.atan2(t[1], t[0]) * 180 / Math.PI] });
  }
  return out;
}

const MILL = a => `<path class="mk-tw" d="M-3 0L-2-10H2L3 0ZM-2.6-10L0-13L2.6-10Z"/><g class="mk-sl" transform="translate(0 -11) rotate(${a})">` +
  `<path d="M0 0V-7M0 0H7M0 0V7M0 0H-7"/><path class="mk-bl" d="M0-2.5h2v-4.5h-2zM2.5 0v2h4.5v-2zM0 2.5h-2v4.5h2zM-2.5 0v-2h-4.5v2z"/></g>`;
const GLYPH = { pin: `<path class="mk-ndl" d="M0 0V-9"/><circle class="mk-hd" cy="-13.5" r="4.5"/>`, mill: MILL(45),
  tower: `<path class="mk-tw" d="M-6 0L-3.4-5.5L-1.4-12L-.4-18H.4L1.4-12L3.4-5.5L6 0H3.4Q0-5-3.4 0Z"/><path class="mk-rl" d="M-3.6-5.5H3.6M-1.6-11.5H1.6"/>` };
const lab = s => ` data-label="map · ${s}"`, use = (cls, id, tr = "") => `<use class="${cls}" href="#mp-${id}"${tr && ` transform="${tr}"`}/>`;
const mtx = ([a, e, f]) => `matrix(${a.toFixed(4)} 0 0 ${a.toFixed(4)} ${fx(e)} ${fx(f)})`;
const tl = (x, y, s) => `translate(${fx(x)} ${fx(y)}) scale(${s.toFixed(3)})`;
const seg2 = (a, b) => `M${fx(a[0])} ${fx(a[1])}L${fx(b[0])} ${fx(b[1])}`;

// D3 C17: the graticule's segments in map units (the SVG's path below; map3d.js draws the same lines in GL)
export const GRAT = [];
for (let l = -135; l <= 45; l += 15) GRAT.push([project(l, 0), project(l, 90)]);
for (let b = 0; b <= 90; b += 15) GRAT.push([project(-150, b), project(60, b)]);

function markup() {
  const grat = GRAT.map(([a, b]) => seg2(a, b)), [n, d] = C.walls;
  return `<svg aria-hidden="true"><defs><linearGradient id="mp-g" x1="0" y1="0" x2="1" y2="1">` +
    ["brass-hi", "brass", "brass-lo"].map((c, i) => `<stop offset="${i / 2}" style="stop-color:var(--${c})"/>`).join("") + `</linearGradient>` +
    PL.map(p => `<path id="mp-${p.id}" d="${pathOf(p.w)}"/>`).join("") + `</defs><rect class="mp-sea" width="100%" height="100%"/>` +
    `<g class="mp-grat"${lab("graticule")}><path d="${grat.join("")}"/></g>` + PL.map(p => use("mp-sh", p.id)).join("") +
    ["USA", "Europe", "Netherlands", "France"].map(s => `<g${lab(`rod ${s}`)}><path class="mp-rod" d="M0 0"/></g>`).join("") +
    PL.map(p => `<g class="mp-pl">${Array.from({ length: n }, (_, k) => use(`mp-w${n - k}`, p.id, `translate(${fx(.7 * d * (n - k))} ${fx(d * (n - k))})`)).join("")}` +
      use("mp-face", p.id) + use("mp-eng", p.id, `matrix(.92 0 0 .92 ${fx(p.c[0] * .08)} ${fx(p.c[1] * .08)})`) + `</g>`).join("") +
    CALLOUTS.map(c => `<g${lab(`route ${c.year}`)}><path class="mp-route" stroke-width="${2 * C.route.r}" d="M0 0"/><path class="mk-pl" d="M6 0L-5-4L-2.5 0L-5 4Z"/></g>`).join("") +
    `<g${lab("leaders")}><path class="mp-leads" d="M0 0"/></g>` + MARKS.map(k => `<g class="mk"${lab(k.name)}>${GLYPH[k.glyph]}</g>`).join("") +
    MARKS.filter(k => k.glyph === "pin").map(k => `<g class="mp-dot"${lab(k.name.replace("pin", "dot"))}><circle r="${C.rest.dot}"/></g>`).join("") +
    BOX.map(c => `<g class="co"${lab(`callout ${c.year}`)}><rect class="co-box" x="${fx(-c.w)}" width="${fx(c.w)}" height="${c.h}" rx="2" ` +
      `fill-opacity="${R.o}"/><g class="co-emb">${GLYPH[c.emblem]}</g>` + c.lines.map((t, j) => `<text class="co-t" x="${fx(-c.w + R.pad * 2 + EM)}" ` +
      `y="${R.pad + R.line * (j + 1) - 3}" textLength="${fx(t.length * R.font * R.em)}" lengthAdjust="spacingAndGlyphs">` +
      `${t.replace(/&/g, "&amp;")}</text>`).join("") + `</g>`).join("") +
    `<rect class="mp-bezel"/><rect class="mp-rule"/>${`<circle class="rivet" r="2.2"/>`.repeat(4)}` +
    `<g class="cmp"${lab("compass")}><path d="M0-11L2.2-2.2L11 0L2.2 2.2L0 11L-2.2 2.2L-11 0L-2.2-2.2Z"/></g>` +
    PL.map(p => `<g class="map-tagpt"${lab(p.name)}><rect width="1" height="1" fill="none"/></g>`).join("") + `</svg>`;
}

export function createMap(figure, host = { still: () => false }) {
  const doc = figure.ownerDocument, frame = doc.createElement("div"), P = { ...core.play, T: C.T, at: C.at, exit: 0 }; // PT1: the map has no exit (PT §1: already on its own time)
  frame.className = "map-frame";
  frame.innerHTML = markup();
  figure.append(frame);
  const $ = s => [...frame.querySelectorAll(s)], svg = frame.firstChild, pls = $(".mp-pl"), shs = $(".mp-sh"), tags = $(".map-tagpt"),
    rods = $(".mp-rod"), mks = $(".mk"), dots = $(".mp-dot"), cos = $(".co"), embs = $(".co-emb"), rts = $(".mp-route"),
    pln = $(".mk-pl"), [grat] = $(".mp-grat"), [leads] = $(".mp-leads"), [sails] = $(".mk .mk-sl"), [bez] = $(".mp-bezel"),
    [rule] = $(".mp-rule"), rivs = $(".rivet"), [cmp] = $(".cmp");
  const put = (el, k, v) => { const o = el.$w || (el.$w = {}); if (o[k] !== v) { o[k] = v; el.setAttribute(k, v); } };
  let W = 0, V = null, box = { top: 0, h: 0 }, vh = 0, maxY = 0, mt = 0, drawn = NaN, drawnW = 0, down = null;
  let st = { state: "idle", t0: 0, shown: 0, caught: true };
  // D3 C17: the last drawn scene (map3d.js poses the GL map from it); its text "m|W" keys rig3d.js's redraw
  let scene = null;
  const mOf = () => pOf(st, mt, P, 1);
  const play = () => { if (!host.still()) st = { state: "play", t0: mt, shown: 0, caught: true }; };
  const knob = createReplay(figure, 0, play, { mount: figure, name: "the map", verbs: ["Play", "Replay"], end: 1, label: "map · replay" });
  figure.addEventListener("pointerdown", e => { down = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
  figure.addEventListener("pointerup", e => { const d = down; down = null;
    if (d && d.id === e.pointerId && st.state === "idle" && !e.target.closest?.("button, a") &&
        Math.hypot(e.clientX - d.x, e.clientY - d.y) < core.play.tapSlop) play(); });

  function paint(m) {
    if (!W || (m === drawn && W === drawnW)) return;
    drawn = m; drawnW = W;
    const s = sceneAt(m, W, V);
    scene = Object.freeze({ m, W, H: W * C.aspect, s, toString: () => `${m}|${W}` });
    PL.forEach((p, i) => { put(pls[i], "transform", mtx(s.M[p.id])); put(shs[i], "transform", mtx(s.sh[p.id]));
      put(tags[i], "transform", `translate(${s.tags[i].join(" ")})`); });
    put(grat, "transform", mtx(s.grat));
    s.rods.forEach((r, i) => put(rods[i], "d", r ? `M${fx(r[0][0] - 3)} ${fx(r[0][1])}h6v6h-6z${seg2(...r)}` : "M0 0"));
    MARKS.forEach((k, i) => { const g = s.marks[k.id]; put(mks[i], "transform", tl(g.x, g.y, g.s)); });
    put(sails, "transform", `translate(0 -11) rotate(${fx(s.P.sails)})`);
    Object.values(s.dots).forEach((g, i) => put(dots[i], "transform", tl(g.x, g.y, g.s)));
    s.co.forEach((c, i) => { put(cos[i], "transform", tl(c.x, c.y, c.s));
      put(embs[i], "transform", tl(-c.w + R.pad + EM / 2, c.h / 2 + EM / 2, c.e * EM / 18)); });
    put(leads, "d", s.leads.map(l => seg2(l, l.slice(2))).join("") || "M0 0");
    s.routes.forEach((r, i) => { put(rts[i], "d", r.dots.map(([x, y]) => `M${fx(x)} ${fx(y)}h0`).join("") || "M0 0");
      put(pln[i], "transform", r.plane ? `translate(${fx(r.plane[0])} ${fx(r.plane[1])}) rotate(${fx(r.plane[2])})` : "scale(0)"); });
  }
  return {
    read() {
      const r = figure.getBoundingClientRect(), root = doc.documentElement, nw = Math.round(r.width * 100) / 100;
      box = { top: r.top + doc.defaultView.scrollY, h: r.height }; vh = root.clientHeight; maxY = root.scrollHeight - vh;
      if (nw > 0 && nw !== W) {
        W = nw; V = views(W); const H = W * C.aspect;
        put(svg, "viewBox", `0 0 ${fx(W)} ${fx(H)}`);
        for (const [el, i] of [[bez, 1.5], [rule, 4.5]]) { put(el, "x", i); put(el, "y", i); put(el, "width", fx(W - 2 * i)); put(el, "height", fx(H - 2 * i)); }
        rivs.forEach((el, i) => { put(el, "cx", fx(i % 2 ? W - 8 : 8)); put(el, "cy", fx(i > 1 ? H - 8 : 8)); });
        put(cmp, "transform", `translate(20 ${fx(H - 20)})`);
      }
    },
    stopY: () => W ? clamp(box.top + (box.h - vh) / 2, 0, Math.max(0, maxY)) : null,
    seed(f) { st = seedState({ y: f.y, vh: f.vh || vh, ...box }, P); },
    update(f, step) {
      if (f.still) return paint(1);
      if (step) { mt += clamp(f.dt || 0, 0, core.dtMax);
        st = stepState(st, { t: mt, dt: f.dt, y: f.y, vh: f.vh || vh, top: box.top, h: box.h }, P, 1); }
      const m = mOf();
      paint(m); knob.set(st.state, m);
    },
    get state() { return { ...st, m: mOf() }; },
    get scene() { return scene; }
  };
}
