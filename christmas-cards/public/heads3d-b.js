// D3 C14: the print heads in 3D, part B: the inked cylinder (roller, flutes, cylTrain), the music box (rails, drum, pins,
// hammer rods and heads) and the Geneva type wheel (carriage, type wheel, star and driver), with heads3d-a.js's kit and
// rim-inset rules (design/D3.md r4 §6.7); and the hook: rig3d.js's "head" builder for all six kinds (card.js imports this
// module). The SVG's prims carry their shapes as data (heads.js: segs, polys, parts), so the GL draws what the SVG draws.
// - segs (flutes; hammer rods): one bar per line, butt caps for the flutes (heads.css: no linecap), up to `max` of them.
// - polys (the drum's pins): small convex diamonds, F = O ∩ (O − s) each, up to `max`, moved rigidly.
// - parts (the type wheel and its driver turn about `at` by `a`): each part eroded by e = |s|/2 in the part's frame
//   (heads3d-a.js turnPiece): circles r − e; the twelve type slugs as rects shrunk by e; the Geneva star as convex pieces
//   (the hub disc of radius rin and, per rim lobe, the wedge between two slots' sides under the rim chords), eroded by e; the
//   driver's crank as a bar of half-width w/2 − e. e = min(|k|·depth/2, the part's width/4).
// Corrections / deferred (tunable): instead of the star's flat slot bottoms -> the hub disc's arc (a notch of at most
//   hw²/2rin ≈ .5 px at each slot bottom's corners, inside 2D's outline).
import { registerRig } from "./rig3d.js";
import { buildHead, barsPiece, polyPiece, turnPiece, matOf, WIDTH, eMax, erodeConvex, circlePts, ccw } from "./heads3d-a.js";

// keep the side of a line where n·p ≥ c (Sutherland–Hodgman, one plane)
function keep(P, [nx, ny], c) {
  const out = [], side = p => nx * p[0] + ny * p[1] - c;
  for (let j = 0; j < P.length; j++) {
    const p = P[j], q = P[(j + 1) % P.length], sp = side(p), sq = side(q);
    if (sp >= 0) out.push(p);
    if ((sp >= 0) !== (sq >= 0)) { const t = sp / (sp - sq); out.push([p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]); }
  }
  return out;
}
const rotP = ([x, y], a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]; // SVG rotate(a), y down

// The Geneva star as convex pieces eroded by e: the hub disc (radius rin) and the n rim lobes (between the sides of slot
// i and slot i + 1, under the SVG's own rim chords: star holds per slot its 4 side points, then 5 rim points). Slot i
// lies along u_i = u0 + 2πi/n, its sides ±hw off its centreline.
export function starPieces({ star, rin, hw, n, u0 }, e) {
  const out = [{ outer: circlePts(rin - e, 48) }], per = star.length / n;
  for (let i = 0; i < n; i++) {
    const a = u0 + 2 * Math.PI * i / n, b = a + 2 * Math.PI / n;
    const lobe = [[0, 0], ...star.slice(per * i + 3, per * i + per), star[(per * (i + 1)) % star.length]];
    let W = keep(lobe, [-Math.sin(a), Math.cos(a)], hw);
    W = keep(W, [Math.sin(b), -Math.cos(b)], hw);
    W = erodeConvex(W, e);
    if (W.length >= 3) out.push({ outer: W });
  }
  return out;
}

export const PIECES_B = {
  segs: (env, parent, p) => { const pc = barsPiece(env, parent, p.max ?? p.segs.length, p.w ?? WIDTH[p.cls] ?? 1, p.cls, { butt: p.cap === "butt" });
    pc.update(p.segs); return { update: q => pc.update(q.segs), pc }; },
  polys: (env, parent, p) => {
    const max = p.max ?? p.polys.length, base = env.reserve(max), src = env.cur, slots = Array(max).fill(null);
    const update = q => slots.forEach((sl, i) => {
      const P = q.polys[i];
      if (!P) { sl?.hide(); return; }
      if (!sl) slots[i] = polyPiece(env, parent, P, p.cls, { order: base + i, src, name: `${p.cls} ${i}` });
      else sl.update(P); // polyPiece shows or hides its mesh
    });
    update(p); return { update, slots };
  },
  parts: (env, parent, p) => {
    const { THREE, k, D } = env, outer = new THREE.Group(), turns = [], E = eMax(k, D), add = (e, make, cls, name) => turns.push(turnPiece(env, outer, e, make, matOf(env.ctx, cls), name));
    parent.add(outer);
    const rects = p.parts.filter(q => q.rect);
    for (const q of p.parts) {
      if (q.rect) { // the slugs, all at once where the first is (same class, same size)
        if (q !== rects[0]) continue;
        const [x0, y0, x1, y1] = q.rect, e = Math.min(E, Math.min(x1 - x0, y1 - y0) / 4);
        add(e, ee => rects.map(r => ({ outer: [[r.rect[0] + ee, r.rect[1] + ee], [r.rect[2] - ee, r.rect[1] + ee], [r.rect[2] - ee, r.rect[3] - ee], [r.rect[0] + ee, r.rect[3] - ee]].map(pt => rotP(pt, r.a)) })), q.cls, "slugs");
      } else if (q.star) add(Math.min(E, q.hw), ee => starPieces(q, ee), q.cls, "star");
      else if (q.c) add(Math.min(E, q.r / 2), ee => [{ outer: circlePts(q.r - ee, 40, false, q.c) }], q.cls, q.cls);
      else if (Array.isArray(q.d) && q.open) {
        const w = WIDTH[q.cls] ?? 3, e = Math.min(E, w / 4);
        add(e, ee => q.d.slice(1).map((b, i) => { const a = q.d[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], h = w / 2 - ee, nn = [-u[1] * h, u[0] * h];
          return { outer: ccw([[a[0] + nn[0], a[1] + nn[1]], [b[0] + nn[0], b[1] + nn[1]], [b[0] - nn[0], b[1] - nn[1]], [a[0] - nn[0], a[1] - nn[1]]]) }; }), q.cls, "crank");
      } else throw new Error("heads3d: a part with no GL shape");
    }
    const update = q => { outer.position.set(q.at[0], -q.at[1], 0); for (const t of turns) t.turn(q.a); };
    update(p); return { update, turns };
  }
};

export const RIG = { build: (ctx, e) => buildHead(ctx, e, PIECES_B) };
registerRig("head", RIG); // card.js imports this module (the C13/C14 hook)
