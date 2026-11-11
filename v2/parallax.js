/* parallax.js - DOM-free parallax-shift chip math (STUBS: design round, bodies not implemented).
 * Design: plans/parallax-design.md. Builds on EffectsMath.parallaxOffsets (effects-math.js:56-70); does not edit it.
 * UMD: global Parallax / CommonJS. Units: offsets in CELL WIDTHS (wiring multiplies by cell pitch px).
 * Screen axes: +x right, +y down; dir in degrees, 0 = right, 90 = down. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./effects-math.js'));
  else root.Parallax = factory(root.EffectsMath);
})(typeof self !== 'undefined' ? self : this, function (EM) {
  'use strict';

  /* key -> {lo, hi, def}. amp mirrors MotionPhases PARAMS.parallaxShift.amp [0,1].
   * dir is NEW (not yet in grammar). Defaults are UNCONFIRMED (amp 0.5 = mockup value, dir 0 = rightward). */
  var PARAMS = { amp: { lo: 0, hi: 1, def: 0.5 }, dir: { lo: 0, hi: 359, def: 0 } };
  var BG_DEPTH = 0; // background = farthest plane; factor (2*0-1) = -1 -> moves opposite to near cubes

  /** Out-and-back bell. 0 for u<=0 or u>=1 (exact, so end state = rest), else sin(pi*u). Peak 1 at u=0.5.
   * @param {number} u phase progress
   * @returns {number} 0..1 */
  function envelope(u) { throw new Error('not implemented'); }

  /** Phase progress u = (t - t0) / (t1 - t0), clamped to [0,1]. Degenerate window (t1 <= t0) -> 0.
   * @param {number} t clock seconds
   * @param {number} t0 phase start s
   * @param {number} t1 phase end s
   * @returns {number} */
  function progress(t, t0, t1) { throw new Error('not implemented'); }

  /** Offset of one plane at depth d.
   * e = envelope(u); k = amp*(2d-1)*e;  dx = k*cos(dir*pi/180); dy = k*sin(dir*pi/180); dz = amp*d*e.
   * Same linear-in-depth model as EffectsMath.parallaxOffsets (dy=0 there == dir 0 here).
   * May return -0 (fine for CSS).
   * @param {number} depth 0 (bg) | 1/3 | 2/3 | 1 (near)
   * @param {number} amp 0..1
   * @param {number} u phase progress
   * @param {number} dir degrees
   * @returns {{dx:number, dy:number, dz:number}} */
  function shift(depth, amp, u, dir) { throw new Error('not implemented'); }

  /** Seeded per-cell depth, row-major, length rows*cols, values in {1/3, 2/3, 1}.
   * Must equal the layering EffectsMath uses for the same seed:
   *   EM.parallaxOffsets(rows, cols, 1, 0.5, seed).map(o => o.dz)   (sin(pi/2) === 1, so dz === depth)
   * ponytail: derives depth via parallaxOffsets instead of exporting seededRandom; export it if this reads too clever.
   * @param {number} rows
   * @param {number} cols
   * @param {number} seed
   * @returns {number[]} */
  function cellDepths(rows, cols, seed) { throw new Error('not implemented'); }

  /** Whole-card offsets at progress u.
   * a = reduced ? 0 : amp.  bg = shift(BG_DEPTH, a, u, dir) without dz;  cells[i] = shift(cellDepths(..)[i], a, u, dir).
   * @param {{rows:number, cols:number, amp:number, dir:number, seed:number, reduced?:boolean}} o
   * @param {number} u
   * @returns {{bg:{dx:number, dy:number}, cells:{dx:number, dy:number, dz:number}[]}} */
  function frame(o, u) { throw new Error('not implemented'); }

  /** Chip params -> canonical {amp, dir}. Non-finite/missing -> PARAMS def. amp clamped [0,1].
   * dir: ((round(dir) % 360) + 360) % 360  (so -90 -> 270, 720 -> 0).
   * @param {{amp?:unknown, dir?:unknown}} p
   * @returns {{amp:number, dir:number}} */
  function normalizeParams(p) { throw new Error('not implemented'); }

  return { PARAMS: PARAMS, BG_DEPTH: BG_DEPTH, envelope: envelope, progress: progress, shift: shift,
    cellDepths: cellDepths, frame: frame, normalizeParams: normalizeParams };
});
