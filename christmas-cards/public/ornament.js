// Glyph stamps and Christmas lights (component F). Design: design/F.md; numbers in cfg.js (orn).
// - GLYPHS / glyphSVG: the Christmas glyphs B puts in each page's span.mark (data-glyph): five Lucide icons and two
//   custom steampunk ones, all a 2-unit round stroke in currentColor on a 24-unit grid (only berries fill).
// - createArm: a two-link brass arm on the front rig layer that stamps the mark at the page's bottom-right corner
//   during ph.stamp and sets .inked on the mark at contact. A pure function of ph (never time, never raw scroll).
// - lightsSVG: a string of brass-capped Edison bulbs for each div.lights between pages; ornament.css twinkles them.
//
// Lucide icons star, snowflake, bell, tree-pine, gift: copied byte-for-byte from the npm package lucide-static@0.460.0
// (package/icons/<name>.svg, inner elements only) under this licence (package/LICENSE, verbatim):
//
// ISC License
//
// Copyright (c) for portions of Lucide are held by Cole Bemis 2013-2022 as part of Feather (MIT). All other copyright (c) for Lucide are held by Lucide Contributors 2022.
//
// Permission to use, copy, modify, and/or distribute this software for any
// purpose with or without fee is hereby granted, provided that the above
// copyright notice and this permission notice appear in all copies.
//
// THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
// WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
// MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
// ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
// WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
// ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
// OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.
import { orn as O, cycle } from "./cfg.js";
import { fx, deg, pathOf, gearPts, gearSVG, plate, filigree, rivets, lerp, smoother } from "./svg.js";

const mix = (p, q, t) => [lerp(p[0], q[0], t), lerp(p[1], q[1], t)];
const dist = (p, q) => Math.hypot(q[0] - p[0], q[1] - p[1]);

// ---- glyphs ----
const lucide = els => Object.freeze({ src: "lucide", body: els.join("") });
const custom = els => Object.freeze({ src: "custom", body: els.join("") }); // custom, not Lucide
const at = (cx, cy, pts) => pts.map(([x, y]) => [cx + x, cy + y]);
// A holly leaf from base b to tip t, half-width w, spined along both edges.
function leaf(b, t, w) {
  const len = dist(b, t), n = [(b[1] - t[1]) / len, (t[0] - b[0]) / len];
  const pt = (s, o) => [lerp(b[0], t[0], s) + n[0] * o * w, lerp(b[1], t[1], s) + n[1] * o * w];
  const side = o => [pt(.25, .9 * o), pt(.45, .5 * o), pt(.65, o), pt(.85, .5 * o)];
  return pathOf([b, ...side(1), t, ...side(-1).reverse()]);
}
const dot = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="currentColor" stroke="none"/>`;

// Order as DESIGN-v3 §4 (star first: it is B's fallback for an unknown name).
export const GLYPHS = Object.freeze({
  star: lucide(['<path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z" />']),
  snowflake: lucide(['<line x1="2" x2="22" y1="12" y2="12" />', '<line x1="12" x2="12" y1="2" y2="22" />',
    '<path d="m20 16-4-4 4-4" />', '<path d="m4 8 4 4-4 4" />', '<path d="m16 4-4 4-4-4" />', '<path d="m8 20 4-4 4 4" />']),
  // custom, not Lucide: a holly sprig (two leaves, three berries) on a 10-tooth cog (A's gearPts), all in the stamp ink.
  "holly-cog": custom([`<path d="${pathOf(at(12, 15, gearPts(10, 1.3)))}"/>`, '<circle cx="12" cy="15" r="2"/>',
    `<path d="${leaf([11, 6.6], [3.2, 5.2], 1.8)}"/>`, `<path d="${leaf([13, 6.6], [20.8, 5.2], 1.8)}"/>`,
    dot(12, 6.2, 1.6), dot(10.2, 4.4, 1.3), dot(13.8, 4.4, 1.3)]),
  bell: lucide(['<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />', '<path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />']),
  // custom, not Lucide: a bauble hung from a tiny cog cap (A's gearPts), with a filigree band.
  bauble: custom([`<path d="${pathOf(at(12, 5.2, gearPts(8, 1)))}"/>`, '<circle cx="12" cy="15.6" r="6.4"/>',
    '<path d="M5.8 14.6c1.1-1.5 2.2 1.5 3.1 0s2.2 1.5 3.1 0 2.2 1.5 3.1 0 2.2 1.5 3.1 0"/>']),
  "tree-pine": lucide(['<path d="m17 14 3 3.3a1 1 0 0 1-.7 1.7H4.7a1 1 0 0 1-.7-1.7L7 14h-.3a1 1 0 0 1-.7-1.7L9 9h-.2A1 1 0 0 1 8 7.3L12 3l4 4.3a1 1 0 0 1-.8 1.7H15l3 3.3a1 1 0 0 1-.7 1.7H17Z" />', '<path d="M12 22v-3" />']),
  gift: lucide(['<rect x="3" y="8" width="18" height="4" rx="1" />', '<path d="M12 8v13" />',
    '<path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7" />', '<path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5" />'])
});

export function glyphSVG(name) {
  const g = GLYPHS[name];
  if (!g) throw new Error(`glyphSVG: unknown glyph "${name}"`);
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" ` +
         `stroke-linejoin="round" focusable="false">${g.body}</svg>`;
}

// ---- the stamping arm ----
// Shoulder S on a riveted bracket. Where the margin holds it (span px right of the contact C, plus the bracket) it sits
// there at bed level; a nearer bed-level shoulder couldn't reach the hover. Otherwise (phones, tablets) it sits in the
// strip right of the flat page's bottom-right corner, at hover height, so the bracket and the parked arm stay clear of the
// flat page (checks/ornament.check.mjs 3). Not every pose keeps left of that corner: a sheet still feeding in from the bottom,
// right or diag-r has points nearer the viewer (k > 1), which may project past it.
// Links l1 = l2 = reach·|S − C|. The wrist T rides hh above the stamp face's centre P. IK keeps one branch (elbow up
// while T is left of S, outboard while T is above it), so the elbow never flips. Path over ph.stamp: park (raised straight up
// from S, the face clear of the page) → hover (C raised lift·k) → contact → hover → park, each leg smoothed.
export function armRig(G) {
  const { W, H } = G.L, A = O.arm, size = G.narrow ? O.mark.sizeNarrow : O.mark.size, sc = size / O.mark.size;
  const [gx, gy] = G.glyph, [cx, cy, k] = G.proj(gx, gy), C = [cx, cy];
  const face = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => G.proj(gx + u * size / 2, gy + v * size / 2).slice(0, 2));
  const R = G.proj(W, H)[0], margin = cx + A.span + A.bracket / 2 + 2 <= G.stageW;
  const b = margin ? A.bracket : Math.min(A.bracket, G.stageW - R - 2);
  const S = margin ? [cx + A.span, G.bedY] : [(R + G.stageW) / 2, cy - A.lift * k];
  const l = A.reach * dist(S, C), hh = size * k, half = Math.max(...face.map(p => p[0])) - cx;
  const parkX = Math.max(S[0], R + 1 + half), park = [parkX, S[1] - Math.sqrt((2 * l - 3) ** 2 - (parkX - S[0]) ** 2)];
  const hover = [cx, cy - A.lift * k - hh], touch = [cx, cy - hh], c = A.contact;
  const keys = [[0, park], ...(A.wait > 0 ? [[A.wait, park]] : []), [.6 * c, hover], // holds its park while D's head withdraws
                [c, touch], [c + .4 * (1 - c), hover], [1, park]];
  function wrist(s) {
    const i = Math.max(0, keys.findIndex(([t]) => t >= s) - 1), [a, p] = keys[i], [z, q] = keys[i + 1];
    return mix(p, q, smoother((s - a) / (z - a)));
  }
  function elbow(T) {
    const d = [T[0] - S[0], T[1] - S[1]], r = Math.hypot(...d), h = Math.sqrt(Math.max(0, l * l - r * r / 4));
    return [S[0] + d[0] / 2 - h * d[1] / r, S[1] + d[1] / 2 + h * d[0] / r];
  }
  return {
    S, C, l, b, hh, k, sc, face, margin,
    at(ph) {
      const T = wrist(ph.stamp);
      return { T, E: elbow(T), P: [T[0], T[1] + hh], inked: ph.stamp >= c,
               dy: -A.rise * G.exitH * smoother(ph.drop), o: 1 - smoother(ph.drop / A.fade) };
    }
  };
}

// The hand, drawn about its face centre (the mark's projected square less C) and placed by translate(P): a brass die block whose underside
// is the projected mark square, an inked lip, and a knurled handle up to the wrist pivot.
// D3 C15: the hand's shapes about P, shared with arm3d.js (side: the die's projected side, top: its face, lip: bl to br,
// the handle from −hh to y0, half-width hw)
export function handGeom({ C, face, hh, k, sc }) {
  const rel = face.map(([x, y]) => [x - C[0], y - C[1]]), dz = 3 * k, top = rel.map(([x, y]) => [x, y - dz]);
  const [, , br, bl] = rel, hw = 2.6 * sc, y0 = (top[0][1] + top[3][1]) / 2;
  return { rel, top, br, bl, hw, y0, hh, sc, side: [top[3], top[2], br, bl] };
}
function handSVG(rig) {
  const { hh, sc } = rig, { top, br, bl, hw, y0 } = handGeom(rig);
  const knurl = [0, 1, 2, 3].map(i => { const y = -hh + (i + 1) * (y0 + hh) / 5; return `M${fx(-hw)} ${fx(y + 1.5 * sc)}L${fx(hw)} ${fx(y - 1.5 * sc)}`; }).join("");
  return `<path class="orn-die-side" d="${pathOf([top[3], top[2], br, bl])}"/><path class="orn-die" d="${pathOf(top)}"/>` +
         `<path class="orn-lip" d="${pathOf([bl, br], false)}"/>` +
         `<rect class="orn-handle" x="${fx(-hw)}" y="${fx(-hh)}" width="${fx(2 * hw)}" height="${fx(y0 + hh)}" rx="${fx(hw / 2)}"/>` +
         `<path class="orn-knurl" d="${knurl}"/><circle class="orn-pivot" cy="${fx(-hh)}" r="${fx(2.2 * sc)}"/>`;
}

export function createArm(front, G, { mark }) {
  const rig = armRig(G), { S, b, sc } = rig;
  const bracket = `<g transform="translate(${fx(S[0] - b / 2)} ${fx(S[1] - b / 2)})">${plate(b, b, { rivets: false, rx: 2 })}` +
    `<g transform="translate(${fx(b * .2)} ${fx(b * .2)})">${filigree("corner", b * .6, b * .6)}</g>` +
    rivets([[.15, .15], [.85, .15], [.85, .85], [.15, .85]].map(([u, v]) => [u * b, v * b]), b * .06) + `</g>`;
  front.insertAdjacentHTML("beforeend", `<g class="orn-arm${G.narrow ? " narrow" : ""}">${bracket}` +
    `<path class="orn-link"/><path class="orn-link hi"/><g class="orn-elbow">${gearSVG(10, 1.1 * sc, "st")}</g>` +
    `<g class="orn-hand">${handSVG(rig)}</g><circle class="orn-pivot" cx="${fx(S[0])}" cy="${fx(S[1])}" r="${fx(3.2 * sc)}"/></g>`);
  const root = front.lastElementChild, links = [...root.querySelectorAll(".orn-link")];
  const gear = root.querySelector(".orn-elbow"), hand = root.querySelector(".orn-hand");
  let shown = "", inked = mark.classList.contains("inked");
  // D3 C15 pose seam (design/D3.md §6.7): the numbers update() computes, as pose; the SVG writer and the GL arm (arm3d.js)
  // both read it. rig.at(ph) (T wrist, E elbow, P hand, inked, dy rise, o opacity) and ang, the elbow gear's turn (rad).
  const poseOf = ph => { const a = rig.at(ph); return { ...a, ang: Math.atan2(a.T[1] - a.E[1], a.T[0] - a.E[0]) }; };
  let pose = poseOf({ stamp: 0, drop: 0 });
  function write(a) {
    const d = pathOf([S, a.E, a.T], false);
    root.setAttribute("transform", `translate(0 ${fx(a.dy)})`);
    root.setAttribute("opacity", fx(a.o));
    for (const el of links) el.setAttribute("d", d);
    gear.setAttribute("transform", `translate(${fx(a.E[0])} ${fx(a.E[1])}) rotate(${deg(a.ang)})`);
    hand.setAttribute("transform", `translate(${fx(a.P[0])} ${fx(a.P[1])})`);
    if (a.inked !== inked) { inked = a.inked; mark.classList.toggle("inked", inked); }
  }
  return {
    rig, root, narrow: !!G.narrow,
    get pose() { return pose; },
    update(ph) {
      const key = `${ph.stamp},${ph.drop}`;
      if (key === shown) return;
      shown = key;
      write(pose = poseOf(ph));
    }
  };
}

// ---- Christmas lights ----
// One span of twisted wire between brass hooks: a cubic whose control points are evenly spaced in x, so x is linear
// in t and y(x) = y0 + 3t(1 − t)·a exactly (a = 4/3 of the sag). Bulbs every ≥ pitch px, caps clipped on the wire and
// turned to its tangent, colours cycling; each glow gets one of 4 twinkle classes and a period and delay hashed from
// its index (deterministic). The base state is fully lit, so a stopped animation (motion off) leaves steady bulbs.
const COLOURS = ["red", "green", "gold", "blue"], HOOK = 6, Y0 = 6;
const rnd = n => { const s = Math.sin(n * 12.9898 + 78.233) * 43758.5453; return s - Math.floor(s); };
export function lightsGeom(width) {
  const L = O.lights, pitch = width <= cycle.narrow ? L.pitchNarrow : L.pitch;
  const x0 = HOOK, x1 = width - HOOK, span = x1 - x0, a = 4 * L.sag * L.h / 3;
  const n = Math.max(1, Math.floor(span / pitch)), step = span / n;
  const wire = `M${fx(x0)} ${Y0}C${fx(x0 + span / 3)} ${fx(Y0 + a)} ${fx(x1 - span / 3)} ${fx(Y0 + a)} ${fx(x1)} ${Y0}`;
  const bulbs = Array.from({ length: n }, (_, i) => {
    const x = x0 + (i + .5) * step, t = (x - x0) / span, dur = lerp(...L.twinkle, rnd(i));
    return { x, y: Y0 + 3 * t * (1 - t) * a, ang: Math.atan(3 * a * (1 - 2 * t) / span), colour: COLOURS[i % 4],
             tw: Math.floor(rnd(i + .31) * 4), dur, delay: -rnd(i + .73) * dur };
  });
  return { x0, x1, y0: Y0, wire, bulbs };
}
const BULB = '<path class="orn-glass" d="M-2.6 6C-2.6 9-5.6 10.6-5.6 14.2A5.6 5.6 0 0 0 5.6 14.2C5.6 10.6 2.6 9 2.6 6Z"/>' +
  '<path class="orn-fil" d="M-1.1 6.5V11.4Q0 14.4 1.1 11.4V6.5"/><rect class="orn-cap" x="-3" width="6" height="6.4" rx="1"/>' +
  '<path class="orn-rib" d="M-3 2.1H3M-3 4.3H3"/>';
let strings = 0; // gradient ids stay unique: B renders one string per slot, and again on a width change
export function lightsSVG(width) {
  const g = lightsGeom(width), id = `orn-l${++strings}`;
  const grads = COLOURS.map(c => `<radialGradient id="${id}-${c}" class="orn-${c}"><stop offset="0" stop-color="currentColor" stop-opacity=".8"/>` +
    `<stop offset=".45" stop-color="currentColor" stop-opacity=".3"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></radialGradient>`).join("");
  const hook = (x, s) => `<path class="orn-hook" d="M${fx(x)} ${Y0}c${-3 * s} 0 ${-4.5 * s}-2 ${-4.5 * s}-3.5a2 2 0 0 1 ${4 * s} 0"/>`;
  const bulbs = g.bulbs.map(u => `<g class="orn-${u.colour}" transform="translate(${fx(u.x)} ${fx(u.y)}) rotate(${deg(u.ang)})">` +
    `<circle class="orn-glow tw${u.tw}" cy="14" r="12" fill="url(#${id}-${u.colour})" ` +
    `style="animation-duration:${u.dur.toFixed(2)}s;animation-delay:${u.delay.toFixed(2)}s"/>${BULB}</g>`).join("");
  return `<svg viewBox="0 0 ${fx(width)} ${O.lights.h}" style="--orn-dim:${O.lights.dim}" focusable="false"><defs>${grads}</defs>` +
    `<path class="orn-wire" d="${g.wire}"/><path class="orn-twist" d="${g.wire}"/>${hook(g.x0, 1)}${hook(g.x1, -1)}${bulbs}</svg>`;
}
