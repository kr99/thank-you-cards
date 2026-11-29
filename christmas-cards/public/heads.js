// Print heads (component D): the machine that prints each page while it lies flat on the bed.
// Six machines: crank press, inked cylinder, clamshell platen, music-box drum with cam hammers, toggle emboss die and a
// Geneva-stepped type wheel. Ink appears at the moment of contact: ink() gives the revealed share of the text box and
// card.js turns it into the <p> clip-path. Every machine is a pure function of ph (never time, never raw scroll):
// headRig() returns its parts as primitives in stage px, which createHead() draws, headBox() bounds (component E) and
// checks/heads.check.mjs measures. Parts aim only through G.proj (component C). Numbers live in cfg.js (heads).
// Design: design/D.md.
import { heads as D } from "./cfg.js";
import { fx, deg, pathOf, gearSVG, wheelSVG, layoutTrain, gearAngle, rivets, filigree, TAU, RAD, clamp01, lerp, smoother, boxOf as ptsBox } from "./svg.js";

// Every machine the HTML may name (data-machine), with its default feed; `feeds` restricts a machine.
export const HEADS = Object.freeze(Object.fromEntries(Object.entries(D.machines).map(([k, v]) => [k, Object.freeze({ ...v })])));

// ---- ink: revealed share f of the <p> box along an axis, from its start or end edge ----
const FULL = Object.freeze({ axis: "y", from: "start", f: 1 });
const rowsOf = L => Math.max(1, L.rows | 0);

export function ink(kind, ph, L) {
  if (kind === "cylinder") return wipe(ph.feed, L);
  if (kind === "typewheel") return typeInk(ph.print, L);
  if (kind === "musicbox") { const R = rowsOf(L); return { axis: "y", from: "start", f: Math.min(1, Math.floor(ph.print * R) / R) }; }
  return { axis: "y", from: "start", f: ph.print >= D.contact ? 1 : 0 }; // strike: all at once, at contact
}

// Cylinder: the roller is fixed on the line the sheet's leading edge reaches last (page bottom for a bottom feed, top
// for a top feed); whatever has passed under it is printed. The sheet's offset is C's, so the edge tracks it exactly.
function wipe(feed, L) {
  const y = Math.abs(L.feedY) * (1 - smoother(feed)), fromBottom = L.feedY >= 0; // y: sheet still to travel
  const f = fromBottom ? (L.H - y - L.pTop) / L.pH : (L.pTop + L.pH - y) / L.pH;
  return { axis: "y", from: fromBottom ? "start" : "end", f: clamp01(f) };
}

// ---- type wheel: Geneva stop-and-go, one strike per non-space glyph at mid-dwell ----
const N = D.geneva.n, BE = Math.PI / 2 - Math.PI / N, AD = Math.sin(Math.PI / N); // half engaged angle; a/d
// Driver angle: from the start of the first dwell to the end of the last, one turn per glyph.
const alphaOf = (t, k) => BE + t * (TAU * k - 2 * BE);
// (1e-9 of a turn: a strike computed at its own instant counts, whatever the float rounding)
const struckOf = (alpha, k) => Math.min(k, Math.max(0, Math.floor((alpha - Math.PI) / TAU + 1e-9) + 1));
// Driven wheel at driver angle alpha: pos = glyph steps indexed so far (continuous, flat while dwelling);
// beta is the driver angle from the line of centres (0: pin deepest in its slot).
function geneva(alpha) {
  const m = Math.round(alpha / TAU), beta = alpha - m * TAU, engaged = Math.abs(beta) < BE;
  const gamma = engaged ? Math.atan2(AD * Math.sin(beta), 1 - AD * Math.cos(beta)) : Math.sign(beta) * Math.PI / N;
  return { engaged, pos: m - .5 + gamma * N / TAU };
}

// The strike plan: right edges (page-local, L.edges from card.js; evenly spread if missing), the row of each glyph
// (a right edge stepping back starts a row), and where the wheel lands on each glyph.
function typeLine(L) {
  const n = Math.max(1, L.chars | 0);
  const E = L.edges?.length ? L.edges : Array.from({ length: n }, (_, i) => L.pLeft + L.pW * (i + 1) / n);
  const row = E.map(() => 0);
  for (let i = 1; i < E.length; i++) row[i] = row[i - 1] + (E[i] < E[i - 1] ? 1 : 0);
  const steps = E.slice(1).map((e, i) => e - E[i]).filter(d => d > 0).sort((a, b) => a - b);
  const w = steps.length ? steps[steps.length >> 1] : L.pW / E.length; // typical advance
  // a glyph's middle: half an advance back from its right edge, but never left of its neighbour's right edge
  const x = E.map((e, i) => i && row[i] === row[i - 1] ? Math.max(e - w / 2, (E[i - 1] + e) / 2) : e - w / 2);
  return { E, k: E.length, row, rows: row.at(-1) + 1, x };
}

function typeInk(t, L) {
  const T = typeLine(L), j = struckOf(alphaOf(t, T.k), T.k);
  if (j >= T.k) return FULL;
  if (T.rows > 1) { // several rows: a row shows once its last glyph is struck
    let done = 0;
    for (let i = 0; i < j; i++) if (T.row[i + 1] !== T.row[i]) done++;
    return { axis: "y", from: "start", f: done / T.rows };
  }
  return { axis: "x", from: "start", f: j ? clamp01((T.E[j - 1] - L.pLeft) / L.pW) : 0 };
}

// ---- drawing primitives: {d: pts | path, cls} path, {c, r, cls} circle, {svg, at, a, r} rotated group,
// {raw, box} static markup with its bounding points; a path given as a string may carry its bounding pts ----
const up = ([x, y, k], h) => [x, y - h * k, k]; // raised off the paper by h page px
const tf = p => `translate(${fx(p.at[0])} ${fx(p.at[1])}) rotate(${deg(p.a ?? 0)})`;
const dOf = p => typeof p.d === "string" ? p.d : pathOf(p.d, !p.open);
const markup = p => p.raw ?? (p.svg != null ? `<g class="${p.cls ?? ""}" transform="${tf(p)}">${p.svg}</g>`
  : p.c ? `<circle class="${p.cls}" cx="${fx(p.c[0])}" cy="${fx(p.c[1])}" r="${fx(p.r)}"/>` : `<path class="${p.cls}" d="${dOf(p)}"/>`);
function setPrim(el, p) {
  if (p.svg != null) el.setAttribute("transform", tf(p));
  else if (p.c) { el.setAttribute("cx", fx(p.c[0])); el.setAttribute("cy", fx(p.c[1])); el.setAttribute("r", fx(p.r)); }
  else el.setAttribute("d", dOf(p));
}
// Screen box of primitives: a raw part's box, a circle's square, or a path's points.
const boxOf = prims => ptsBox(prims.flatMap(p => {
  const o = p.at ?? p.c;
  return p.raw != null ? p.box : o ? [[o[0] - p.r, o[1] - p.r], [o[0] + p.r, o[1] + p.r]] : p.pts ?? (Array.isArray(p.d) ? p.d : []);
}));

// ---- shared parts ----
// The <p> box Q projected flat (G.flat), corners TL TR BR BL as [X, Y, k]; sc shrinks the hardware on narrow stages.
function geoOf(G) {
  const { pLeft: x0, pTop: y0, pW, pH } = G.L, P = (x, y) => G.proj(x, y);
  const q = [P(x0, y0), P(x0 + pW, y0), P(x0 + pW, y0 + pH), P(x0, y0 + pH)], xs = q.map(p => p[0]);
  return { L: G.L, P, q, sc: G.narrow ? D.narrow : 1, left: Math.min(...xs), right: Math.max(...xs), mid: (q[0][0] + q[1][0]) / 2,
           kt: (q[0][2] + q[1][2]) / 2, yt: (q[0][1] + q[1][1]) / 2 };
}
const trainOf = (spec, sc) => ({ m: spec.m * sc, gears: layoutTrain({ ...spec, m: spec.m * sc }) });
// D3 C13/C14: some prims also carry their shapes as data for the GL heads (heads3d-a.js, heads3d-b.js), beside the
// markup they already had: gear {N, m, tone}, wheel {r, tone}, parts (a rotated group's shapes in its own frame), holes
// (a skeleton plate's two holes), rects (the gantry's iron), segs (stroked lines), polys (small closed shapes). The SVG is
// unchanged (RP1).
const trainPrims = (T, [x, y], drive) => T.gears.map((g, i) =>
  ({ svg: gearSVG(g.N, T.m, i ? "cu" : ""), gear: { N: g.N, m: T.m, tone: i ? "cu" : "" }, at: [x + g.x, y + g.y], a: gearAngle(g, drive), r: g.r + T.m }));

// A die block over Q raised h; its face (underside) is Q itself at h = 0.
function dieBlock(g, h) {
  const face = g.q.map(p => up(p, h));
  return { face, prims: plate(face, g.sc) };
}
// A platen seen from above: a skeleton plate (rim, cross rib, two lightening holes, so fresh ink shows through)
// D.die px above its face quad, and the brass front edge between them.
function plate(face, sc) {
  const top = face.map(([x, y]) => [x, y - D.die * sc]), [a, b, c, d] = top;
  const at = (u, v) => [lerp(lerp(a[0], b[0], u), lerp(d[0], c[0], u), v), lerp(lerp(a[1], b[1], u), lerp(d[1], c[1], u), v)];
  const quad = (u0, u1) => [at(u0, .18), at(u1, .18), at(u1, .82), at(u0, .82)], holes = [quad(.05, .47), quad(.53, .95)];
  return [{ d: pathOf(top) + holes.map(h => pathOf(h)).join(""), pts: top, holes, cls: "hd-iron skel" }, { d: [face[3], face[2], c, d], cls: "hd-edge" }];
}
// Cast-iron gantry: a riveted beam whose underside is at y, on two columns down to Q's top, just outside Q.
function gantry(g, y) {
  const s = g.sc, x0 = g.left - D.slack + 2, x1 = g.right + D.slack - 2, cw = 10 * s, bh = 12 * s, br = 14 * s, foot = g.yt;
  const rect = (a, b, c, d) => `<path class="hd-iron" d="${pathOf([[a, b], [c, b], [c, d], [a, d]])}"/>`;
  const raw = rect(x0, y - bh, x0 + cw, foot) + rect(x1 - cw, y - bh, x1, foot) + rect(x0, y - bh, x1, y) +
    rivets([[x0 + cw / 2, y - bh / 2], [x1 - cw / 2, y - bh / 2]], 2 * s) +
    `<g transform="translate(${fx(x0 + cw)} ${fx(y)})">${filigree("bracket", br, br)}</g>` +
    `<g transform="translate(${fx(x1 - cw)} ${fx(y)}) scale(-1 1)">${filigree("bracket", br, br)}</g>`;
  return { raw, box: [[x0, y - bh], [x1, foot]], rects: [[x0, y - bh, x0 + cw, foot], [x1 - cw, y - bh, x1, foot], [x0, y - bh, x1, y]], cls: "hd-iron" };
}
// How far a strike head stands open at t = ph.print: 1 at the ends, 0 at contact.
const openAt = t => t <= D.contact ? 1 - t / D.contact : (t - D.contact) / (1 - D.contact);

// ---- machines: g -> {frame: prims drawn once, pose(ph) -> plain numbers, draw(pose) -> {prims, probe}}; probe holds what
// the checks measure. D3 C11 (§6.7 pose seam): instead of at(ph) computing and drawing in one -> pose(ph) holds the numbers
// at(ph) computed (angles, strokes, lifts), draw(pose) builds the prims from them alone, so the SVG writer and the GL heads
// (C13, C14) read one pose. ----
const MACHINES = {
  // v2's crank-slider: bottom dead centre is contact. A pinion drives the crank wheel (crankTrain, drive "print").
  crank(g) {
    const s = g.sc, R = D.crank.R * s, Lr = D.crank.L * s, T = trainOf(D.crankTrain, s), C = [g.mid, g.yt - D.die * s - Lr - R];
    return {
      frame: [gantry(g, C[1] - T.gears[0].r - T.m - 4 * s)],
      pose(ph) { // phi: crank angle (0 top dead centre, π contact); d: crank centre to slider px
        const phi = Math.PI * (ph.print <= D.contact ? ph.print / D.contact : 1 + (ph.print - D.contact) / (1 - D.contact));
        return { phi, d: -R * Math.cos(phi) + Math.sqrt(Lr * Lr - (R * Math.sin(phi)) ** 2) };
      },
      draw({ phi, d }) {
        const slider = [g.mid, C[1] + d];
        const pin = [C[0] + R * Math.sin(phi), C[1] - R * Math.cos(phi)], die = dieBlock(g, (Lr + R - d) / g.kt);
        return { probe: { face: die.face }, prims: [...die.prims, ...trainPrims(T, C, phi),
          { d: [pin, slider], open: true, cls: "hd-rod" }, { c: pin, r: 3 * s, cls: "hd-pin" }, { c: slider, r: 4 * s, cls: "hd-brass" }] };
      }
    };
  },

  // Platen hinged on Q's far (top) edge, swung open by `open` degrees and shut flat on Q at contact.
  clamshell(g) {
    const s = g.sc, { pLeft: x0, pTop: y0, pW, pH } = g.L, [tl, tr] = g.q, hx = [tl[0] - 10 * s, tr[0] + 10 * s];
    const wr = D.clamshell.wheel * s, arm = D.clamshell.arm * s;
    const cheek = x => ({ d: [[x - 6 * s, tl[1] + 2 * s], [x + 6 * s, tl[1] + 2 * s], [x, tl[1] - 16 * s]], cls: "hd-iron" });
    return {
      frame: [cheek(hx[0]), cheek(hx[1]), { d: [[hx[0], tl[1]], [hx[1], tr[1]]], open: true, cls: "hd-axle" }],
      pose: ph => ({ a: D.clamshell.open * RAD * openAt(ph.print), spin: 2 * TAU * ph.print }), // a: platen open rad; spin: wheel rad
      draw({ a, spin }) {
        const c = Math.cos(a), sn = Math.sin(a);
        const pt = (x, yl) => up(g.P(x, y0 + (yl - y0) * c), (yl - y0) * sn);
        const face = [pt(x0, y0), pt(x0 + pW, y0), pt(x0 + pW, y0 + pH), pt(x0, y0 + pH)];
        const hand = [hx[1] + arm * Math.sin(30 * RAD - a), tr[1] - arm * Math.cos(30 * RAD - a)];
        return { probe: { face }, prims: [...plate(face, s),
          { d: [[hx[1], tr[1]], hand], open: true, cls: "hd-rod" }, { c: hand, r: 4 * s, cls: "hd-brass" },
          { svg: wheelSVG(wr, "fe"), wheel: { r: wr, tone: "fe" }, at: [hx[1], tr[1]], a: spin, r: wr }] };
      }
    };
  },

  // Toggle linkage: two links straighten at contact, pressing the die down; a screw from the handwheel works the knee.
  emboss(g) {
    const s = g.sc, l = D.emboss.link * s, yt = g.yt - D.die * s, top = [g.mid, yt - 2 * l], wr = D.emboss.wheel * s;
    const wheelAt = [g.right + D.slack - 2 - 10 * s - wr, top[1] + l];
    return {
      frame: [gantry(g, top[1] - 4 * s)],
      pose(ph) { // b: link angle from straight (0 at contact); hs: die stroke px
        const b = D.emboss.swing * RAD * openAt(ph.print);
        return { b, hs: 2 * l * (1 - Math.cos(b)) };
      },
      draw({ b, hs }) {
        const knee = [top[0] + l * Math.sin(b), top[1] + l * Math.cos(b)], foot = [g.mid, yt - hs], die = dieBlock(g, hs / g.kt);
        return { probe: { face: die.face }, prims: [...die.prims, { d: [top, knee, foot], open: true, cls: "hd-rod" },
          { d: [knee, wheelAt], open: true, cls: "hd-axle" }, { c: knee, r: 3.5 * s, cls: "hd-pin" }, { c: top, r: 4 * s, cls: "hd-brass" },
          { svg: wheelSVG(wr, "st"), wheel: { r: wr, tone: "st" }, at: wheelAt, a: 3 * b, r: wr }] };
      }
    };
  },

  // Inked roller fixed on the roller line; it turns with the sheet (surface speed = sheet speed) through cylTrain.
  cylinder(g) {
    const s = g.sc, { L } = g, T = trainOf(D.cylTrain, s), r = T.gears[0].r;
    const [xa, Y, k] = g.P(L.pLeft, L.feedY >= 0 ? L.H : 0), xb = g.P(L.pLeft + L.pW, L.feedY >= 0 ? L.H : 0)[0], rS = r * k, yc = Y - rS;
    const gear0 = [g.right + D.slack - r - T.m - 1, yc], x0 = xa - 4 * s, x1 = Math.min(xb + 4 * s, gear0[0]), dir = Math.sign(L.feedY) || 1;
    return {
      frame: [{ d: [[x0, Y - 2 * rS], [x1, Y - 2 * rS], [x1, Y], [x0, Y]], cls: "hd-roller" },
              { d: [[x1, yc], gear0], open: true, cls: "hd-axle" }, { c: [x0, yc], r: 4 * s, cls: "hub" }],
      pose: ph => ({ theta: Math.abs(L.feedY) * smoother(ph.feed) / r }), // px of sheet / px of roller radius = rad
      draw({ theta }) {
        let flutes = "";
        const segs = [];
        for (let i = 0; i < D.cylinder.flutes; i++) {
          const a = dir * theta + TAU * i / D.cylinder.flutes;
          if (Math.cos(a) > 0) { flutes += `M${fx(x0 + 2)} ${fx(yc - rS * Math.sin(a))}H${fx(x1 - 2)}`; segs.push([[x0 + 2, yc - rS * Math.sin(a)], [x1 - 2, yc - rS * Math.sin(a)]]); }
        }
        return { probe: { theta, r, line: Y }, prims: [{ d: flutes || "M0 0", segs, max: D.cylinder.flutes, w: 1, cap: "butt", cls: "hd-flute" }, ...trainPrims(T, gear0, theta)] };
      }
    };
  },

  // A pinned drum on a carriage walks down Q a row at a time; its pins lift the hammers, which all fall on the row
  // at ph.print = i/rows (the ink steps then). The carriage moves only while every hammer is up.
  musicbox(g) {
    const s = g.sc, { L } = g, R = rowsOf(L), H = D.musicbox, nh = H.hammers, lift = H.lift * s, rd = H.drum * s, bh = 7 * s, hw = 4.5 * s;
    const rowY = rho => L.pTop + (rho + .5) * L.pH / R, xs = Array.from({ length: nh }, (_, i) => L.pLeft + L.pW * (i + .5) / nh);
    const rail = (x, side) => [g.P(x, L.pTop), g.P(x, L.pTop + L.pH)].map(([X, Y]) => [X + side * 10 * s, Y]);
    const rise = i => .25 + .1 * i / Math.max(1, nh - 1);
    const hammer = (sig, i) => sig < .85 ? smoother(sig / rise(i)) : 1 - ((sig - .85) / .15) ** 2; // pin lifts, then it falls
    return {
      frame: [{ d: rail(L.pLeft, -1), open: true, cls: "hd-axle" }, { d: rail(L.pLeft + L.pW, 1), open: true, cls: "hd-axle" }],
      pose(ph) { // rho: carriage row (continuous); h: each hammer's lift px; turn: drum rad
        const x = ph.print * R, r = Math.floor(x), sig = x - r, rho = r ? Math.min(R - 1, r - 1 + smoother((sig - .1) / .6)) : 0;
        return { rho, h: xs.map((_, i) => lift * hammer(sig, i)), turn: TAU / H.pitches * x };
      },
      draw({ rho, h, turn }) {
        const c = xs.map(xx => g.P(xx, rowY(rho))), [, Y, k] = c[0];
        const bar = Y - (lift + bh + 6 * s) * k, dc = bar - rd;
        const xl = g.P(L.pLeft, rowY(rho))[0] - 10 * s, xr = g.P(L.pLeft + L.pW, rowY(rho))[0] + 10 * s, xd = [c[0][0] - 8 * s, c[nh - 1][0] + 8 * s];
        let pins = "";
        const polys = [];
        c.forEach(([cx], i) => { for (let p = 0; p < 3; p++) { const a = turn + .37 * TAU * i / nh + TAU * p / 3, y0 = dc - rd * Math.sin(a) - 2 * s;
          if (Math.cos(a) > 0) { pins += `M${fx(cx)} ${fx(y0)}l${fx(2 * s)} ${fx(2 * s)}l${fx(-2 * s)} ${fx(2 * s)}l${fx(-2 * s)} ${fx(-2 * s)}Z`;
            polys.push([[cx, y0], [cx + 2 * s, y0 + 2 * s], [cx, y0 + 4 * s], [cx - 2 * s, y0 + 2 * s]]); } } });
        const heads = c.map(([cx, cy], i) => { const b = cy - h[i] * k; return { d: [[cx - hw, b - bh], [cx + hw, b - bh], [cx + hw, b], [cx - hw, b]], cls: "hd-brass" }; });
        return { probe: { rho, h, contact: c }, prims: [
          { d: [[xl, bar], [xr, bar]], open: true, cls: "hd-axle" },
          { d: c.map(([cx], i) => `M${fx(cx)} ${fx(bar)}V${fx(heads[i].d[0][1])}`).join(""), segs: c.map(([cx], i) => [[cx, bar], [cx, heads[i].d[0][1]]]), cls: "hd-rod thin" },
          { d: [[xd[0], dc - rd], [xd[1], dc - rd], [xd[1], dc + rd], [xd[0], dc + rd]], cls: "hd-drum" },
          { d: pins || "M0 0", polys, max: 3 * nh, cls: "hd-pin" }, ...heads] };
      }
    };
  },

  // A carriage on a rail carries the type wheel and its Geneva drive along the line: the driver turns once per glyph,
  // the wheel indexes while the pin is in a slot and dwells otherwise; the type wheel strikes at mid-dwell.
  typewheel(g) {
    const s = g.sc, { L } = g, T = typeLine(L), gen = D.geneva, d = gen.d * s, a = d * AD, pr = gen.pin * s, rt = gen.wheel * s;
    const rowY = r => L.pTop + (r + .5) * L.pH / T.rows, psi0 = -Math.PI / 2; // driver straight above the wheel
    const Rg = Math.sqrt(d * d - a * a), hw = pr + .6 * s, rin = d - a - pr - 1, rs = Math.sqrt(Rg * Rg - hw * hw), da = Math.asin(hw / Rg);
    const star = []; // Geneva wheel outline: rim arcs between n slots, slot i at psi0 − π/n + 2πi/n in the wheel's frame
    for (let i = 0; i < N; i++) {
      const u = psi0 - Math.PI / N + TAU * i / N, side = (r, sg) => [r * Math.cos(u) - sg * hw * Math.sin(u), r * Math.sin(u) + sg * hw * Math.cos(u)];
      star.push(side(rs, -1), side(rin, -1), side(rin, 1), side(rs, 1));
      for (let j = 1; j < 6; j++) { const an = lerp(u + da, u + TAU / N - da, j / 6); star.push([Rg * Math.cos(an), Rg * Math.sin(an)]); }
    }
    const slugs = Array.from({ length: 12 }, (_, i) => `<rect class="hd-type" x="${fx(-2 * s)}" y="${fx(-rt - 3 * s)}" width="${fx(4 * s)}" height="${fx(5 * s)}" transform="rotate(${i * 30})"/>`).join("");
    const wheel = `<circle class="hd-brass" r="${fx(rt)}"/>${slugs}<path class="hd-iron" d="${pathOf(star)}"/><circle class="hub" r="${fx(3 * s)}"/>`;
    const driver = `<circle class="hd-iron" r="${fx(a * .6)}"/><path class="hd-rod thin" d="M0 0H${fx(a)}"/><circle class="hd-pin" cx="${fx(a)}" r="${fx(pr)}"/>`;
    // the same shapes as data (each group's own frame, paint order): slugs as rects at angle i·30°, the star as its outline,
    // with its parts for the GL (the hub disc of radius rin, and per rim lobe the wedge between two slots: convex pieces)
    const wheelParts = [{ c: [0, 0], r: rt, cls: "hd-brass" },
      ...Array.from({ length: 12 }, (_, i) => ({ rect: [-2 * s, -rt - 3 * s, 2 * s, -rt + 2 * s], a: i * 30 * RAD, cls: "hd-type" })),
      { star: star, rin, Rg, hw, n: N, u0: psi0 - Math.PI / N, cls: "hd-iron" }, { c: [0, 0], r: 3 * s, cls: "hub" }];
    const driverParts = [{ c: [0, 0], r: a * .6, cls: "hd-iron" }, { d: [[0, 0], [a, 0]], open: true, cls: "hd-rod thin" }, { c: [a, 0], r: pr, cls: "hd-pin" }];
    return {
      frame: [],
      // al: driver angle; pos: glyph steps indexed (Geneva, unclamped); h: wheel lift px; drv, whl: driver and wheel rad
      pose(ph) {
        const al = alphaOf(ph.print, T.k), gv = geneva(al), pos = Math.min(T.k - 1, Math.max(0, gv.pos));
        return { al, pos: gv.pos, engaged: gv.engaged, h: gen.lift * s * (1 + Math.cos(al)) / 2, drv: psi0 + Math.PI + al, whl: -TAU / N * pos };
      },
      draw({ pos: p0, engaged, h, drv, whl }) {
        const pos = Math.min(T.k - 1, Math.max(0, p0)), j0 = Math.floor(pos), j1 = Math.min(T.k - 1, j0 + 1), f = pos - j0;
        const yl = rowY(lerp(T.row[j0], T.row[j1], f)), [cx, cy, k] = g.P(lerp(T.x[j0], T.x[j1], f), yl);
        const W = [cx, cy - h * k - rt], Dc = [W[0] + d * Math.cos(psi0), W[1] + d * Math.sin(psi0)];
        const ry = Dc[1] - a - 4 * s, cw = a + 5 * s;
        const xl = g.P(L.pLeft, yl)[0] - 8 * s, xr = g.P(L.pLeft + L.pW, yl)[0] + 8 * s;
        return { probe: { D: Dc, W, a, drv, whl, psi0, pos: p0, engaged, h, contact: [cx, cy] }, prims: [
          { d: [[xl, ry], [xr, ry]], open: true, cls: "hd-axle" },
          { d: [[W[0] - cw, ry], [W[0] + cw, ry], [W[0] + cw, W[1]], [W[0] - cw, W[1]]], cls: "hd-iron" },
          { svg: wheel, parts: wheelParts, at: W, a: whl, r: rt + 3 * s }, { svg: driver, parts: driverParts, at: Dc, a: drv, r: a + pr }] };
      }
    };
  }
};

// ---- the head as a whole: its machine plus the exit. It withdraws above the flat page while the arm stamps, then (PT2) rises
// on the job's exit clock (ph.drop = (tm − T)/exit) to Rclear, clear of the page's projected top at any turn, and fades ----
// PT2: instead of the head height tracking the turning page (G.poseAt(ph) per frame) -> Rclear, the most any turn ∈ [0, 1]
//   needs, worked out once at build; ph.turn is not read (card passes turn 0 to machines).
const END = Object.freeze({ feed: 1, print: 1, stamp: 0, turn: 0, fold: 1, drop: 0 });
export function headRig(kind, G) {
  const g = geoOf(G), m = (MACHINES[kind] ?? MACHINES.crank)(g), W = G.L.W;
  const topY = pose => Math.min(G.proj(0, 0, pose)[1], G.proj(W, 0, pose)[1]);
  const bottom0 = boxOf([...m.frame, ...m.draw(m.pose(END)).prims]).bottom, need = pose => bottom0 - topY(pose) + D.gap;
  const R0 = Math.max(0, need(G.flat));
  let Rclear = R0;
  for (let i = 0; i <= 64; i++) Rclear = Math.max(Rclear, need(G.poseAt({ ...END, turn: i / 64 })));
  // C11: draw(pose) is memoised on the last pose object (pose() draws once for the exit's box; the writer reuses it)
  let last = { q: null, r: null };
  const draw = q => q === last.q ? last.r : (last = { q, r: m.draw(q) }).r;
  // pose(ph): the machine's numbers plus dy (the head's rise, px) and o (its opacity), frozen (C11 review nit: a reader
  // can't change the object draw() is memoised on). The shape, in one place (angles rad, lengths px):
  //   crank { phi, d } · clamshell { a, spin } · emboss { b, hs } · cylinder { theta } · musicbox { rho, h: [per hammer],
  //   turn } · typewheel { al, pos, engaged, h, drv, whl }; every kind also { dy, o }.
  function pose(ph) {
    const q = m.pose(ph), r = draw(q);
    const w = R0 * smoother(ph.stamp / D.withdraw), lift = ph.drop > 0 ? Math.max(w, R0 + (Rclear - R0) * smoother(ph.drop / D.drop.rise)) : w;
    const dy = -lift - D.drop.dist * G.exitH * smoother(ph.drop);
    // C5 §6: in a short flow stage the leaving head reaches the rig top (Y 0); it is gone by then, or it covers the page before
    const top = dy < 0 ? boxOf([...m.frame, ...r.prims]).top + dy : Infinity;
    q.dy = dy; q.o = Math.min(1 - smoother(ph.drop / D.drop.fade), smoother(top / D.drop.edge));
    if (q.h?.length) Object.freeze(q.h);
    return Object.freeze(q);
  }
  return {
    frame: m.frame, R0, Rclear, pose, draw,
    at(ph) { const q = pose(ph); return { ...draw(q), dy: q.dy, o: q.o }; }
  };
}

// Screen footprint {left, top, right, bottom} a head sweeps for E: its whole print (ph.print and ph.feed 0..1) and its
// rise while the arm stamps (ph.stamp, which overlaps E's fold window); the turn and drop come after the fold.
export function headBox(kind, G) {
  const rig = headRig(kind, G), prims = [...rig.frame], up1 = rig.at({ ...END, stamp: 1 });
  for (const t of [...Array.from({ length: 129 }, (_, i) => i / 128), D.contact]) prims.push(...rig.at({ ...END, feed: t, print: t, fold: t }).prims);
  const b = boxOf(prims), lifted = boxOf([...rig.frame, ...up1.prims]);
  return { ...b, top: Math.min(b.top, lifted.top + up1.dy) };
}

const KEYS = ["feed", "print", "stamp", "turn", "drop"];
export function createHead(front, G, { kind }) {
  const rig = headRig(kind, G);
  front.insertAdjacentHTML("beforeend", `<g class="head hd-${kind}">${rig.frame.map(markup).join("")}<g>${rig.at(END).prims.map(markup).join("")}</g></g>`);
  const root = front.lastElementChild, els = [...root.lastElementChild.children];
  let shown = "", pose = rig.pose(END);
  // C11: pose is the last frame's numbers (rig.pose); the writer draws from it alone, and the GL head (rig3d's
  // builder.pose(part)) reads the same object (read-only: frozen). kind, rig (frame, draw) and root (the g.head, for the
  // GL heads' SVG twins) are for the GL builders (C13, C14).
  return {
    kind, rig, root,
    get pose() { return pose; },
    update(ph) {
      const key = KEYS.map(k => ph[k]).join();
      if (key === shown) return;
      shown = key;
      pose = rig.pose(ph);
      root.setAttribute("transform", `translate(0 ${fx(pose.dy)})`);
      root.setAttribute("opacity", fx(pose.o));
      rig.draw(pose).prims.forEach((p, i) => setPrim(els[i], p));
    }
  };
}

// ---- D4: headIcon(kind), rack silhouettes for G4's gantry (design/P.md §7) ----
// Static markup in a 64 × 64 box: a lifting eye at (32, 5) (the gantry's hook engages it), a sling to the machine's top,
// a base plate x 8–56, y 56–60, and an outline that echoes the head's main mechanism. Classes hi-body (iron silhouette),
// hi-line (rods, axles, slings) and hi-eye only; no ids, data-wk or data-label. Memoised per kind.
// D3 C9 (§6.4): the icon is a list of primitives, iconParts(kind) (64-box, y down): { t: "rect", cls, x, y, w, h, rx },
// { t: "circle", cls, x, y, r }, { t: "line", cls, segs: [[[x, y], ...], ...] } (open polylines, one path), { t: "poly",
// cls, pts } (closed). headIcon emits the same markup from them (byte for byte the D4 strings; lit: the keys D4 wrote as bare numbers); engine3d.js extrudes them.
const hiR = (x, y, w, h, rx = 0) => ({ t: "rect", cls: "hi-body", x, y, w, h, rx });
const hiC = (x, y, r, cls = "hi-body") => ({ t: "circle", cls, x, y, r });
const hiL = (...pts) => ({ t: "line", cls: "hi-line", segs: [pts] });
const hiP = pts => ({ t: "poly", cls: "hi-body", pts });
const spokes = (x, y, r, n, a0 = 0) => ({ t: "line", cls: "hi-line", segs: Array.from({ length: n }, (_, i) => {
  const a = a0 + TAU * i / n; return [[x, y], [x + r * Math.cos(a), y + r * Math.sin(a)]]; }) });
const ICON = {
  crank: () => [hiR(12, 10, 4, 46), hiR(48, 10, 4, 46), hiR(12, 10, 40, 4), hiC(32, 24, 9), spokes(32, 24, 7, 4, Math.PI / 4),
    hiL([38, 28], [32, 44]), hiR(22, 44, 20, 8, 1), hiL([32, 8], [32, 10])],
  cylinder: () => [hiR(8, 18, 6, 38), hiR(50, 18, 6, 38), hiR(12, 26, 40, 14, 7), hiL([18, 30], [46, 30]), hiL([18, 33], [46, 33]),
    hiL([18, 36], [46, 36]), hiC(54, 20, 6), hiC(54, 20, 1.6, "hi-line"), hiL([11, 18], [32, 8], [53, 18])],
  clamshell: () => {
    const a = 38 * RAD, c = Math.cos(a), s = Math.sin(a), h = [16, 44];
    const pl = [[0, 0], [40, 0], [40, -6], [0, -6]].map(([x, y]) => [h[0] + x * c + y * s, h[1] - x * s + y * c]);
    return [hiR(14, 44, 42, 6), hiL([18, 50], [18, 56]), hiL([52, 50], [52, 56]), hiP(pl), hiC(48, 34, 8), spokes(48, 34, 6, 3),
      hiC(48, 34, 1.8, "hi-line"), hiL([20, 44], [32, 8], [pl[2][0] - 2, pl[2][1] + 1])];
  },
  musicbox: () => [hiR(14, 16, 36, 10, 4), ...[20, 26, 32, 38, 44].map(x => hiC(x, 21, 1.1, "hi-line")),
    hiL([12, 30], [52, 30]), ...[18, 25, 32, 39, 46].flatMap(x => [hiL([x, 30], [x, 44]), hiR(x - 2.5, 44, 5, 5)]),
    hiL([12, 16], [12, 56]), hiL([52, 16], [52, 56]), hiL([32, 8], [32, 16])],
  emboss: () => [hiR(24, 12, 16, 6), hiL([32, 18], [40, 30], [32, 42]), hiC(40, 30, 2), hiR(22, 42, 20, 8, 1),
    hiC(52, 30, 6), spokes(52, 30, 5, 4), hiL([46, 30], [40, 30]), hiL([22, 18], [22, 56]), hiL([42, 18], [42, 42]), hiL([32, 8], [32, 12])],
  typewheel: () => [hiR(4, 16, 56, 4, 1), hiR(22, 18, 20, 6, 1), hiC(32, 28, 4), hiC(32, 38, 10),
    ...Array.from({ length: 12 }, (_, i) => { const a = TAU * i / 12, x = 32 + 11 * Math.cos(a), y = 38 + 11 * Math.sin(a);
      return { ...hiR(x - 1, y - 1, 2, 2), lit: ["w", "h"] }; }),
    hiC(32, 38, 2, "hi-line"), hiL([32, 24], [32, 38]), hiL([8, 20], [8, 56]), hiL([56, 20], [56, 56]), hiL([14, 16], [32, 8], [50, 16])]
};
const ALL = ["x", "y", "w", "h", "r"], EYE = { t: "circle", cls: "hi-eye", x: 32, y: 5, r: 3, lit: ALL }, PLATE = { ...hiR(8, 56, 48, 4), lit: ALL };
const PARTS = new Map(), ICONS = new Map();
// The icon's primitives in paint order: the eye, the kind's outline, the base plate. Memoised per kind (frozen).
export function iconParts(kind) {
  if (!Object.hasOwn(HEADS, kind) || !ICON[kind]) throw new Error(`headIcon: unknown kind "${kind}"`);
  if (!PARTS.has(kind)) PARTS.set(kind, Object.freeze([EYE, ...ICON[kind](), PLATE].map(p => Object.freeze(p))));
  return PARTS.get(kind);
}
const primSVG = p => { const n = k => p.lit?.includes(k) ? String(p[k]) : fx(p[k]); return p.t === "rect" ? `<rect class="${p.cls}" x="${n("x")}" y="${n("y")}" width="${n("w")}" height="${n("h")}"${p.rx ? ` rx="${fx(p.rx)}"` : ""}/>`
  : p.t === "circle" ? `<circle class="${p.cls}" cx="${n("x")}" cy="${n("y")}" r="${n("r")}"/>`
  : `<path class="${p.cls}" d="${p.t === "poly" ? pathOf(p.pts) : p.segs.map(q => pathOf(q, false)).join("")}"/>`; };
export function headIcon(kind) {
  if (!ICONS.has(kind)) ICONS.set(kind, iconParts(kind).map(primSVG).join(""));
  return ICONS.get(kind);
}
