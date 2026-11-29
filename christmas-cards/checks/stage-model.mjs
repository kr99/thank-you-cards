// The page stage as card.js measures it in C5's flow stage, and E-r2a's line model of the 10 real pages
// (copied from checks/origami.check.mjs, which runs its checks on import). Used by checks/placer.check.mjs.
// The rig is rigUp (+ delta) px above the stage top; .persp padding-block 8; page W = min(vw − 32 − pad, 620) at
// (vw − W)/2 + pad/2 (pad: O's --rail-pad).
import fs from "node:fs";
import { cycle as C } from "../public/cfg.js";

const pub = new URL("../public/", import.meta.url), read = f => fs.readFileSync(new URL(f, pub), "utf8");
export const PERSP = 8;
export function measure(vw, vh, H, { lane = null, delta = 0, rows = 5, chars = 100 } = {}) {
  const pad = lane ? lane.pad ?? 0 : 0, W = Math.min(vw - 32 - pad, 620), p = vw <= C.narrow ? [20, 20] : [30, 24];
  return { stageW: vw, stageH: C.rigUp + delta + PERSP + H + PERSP, vh, top: C.rigUp + delta + PERSP, left: (vw - W) / 2 + pad / 2, W, H,
           pLeft: p[0], pTop: p[1], pW: W - 2 * p[0], pH: H - 2 * p[1], rows, chars };
}
const tok = read("tokens.css"), num = re => +tok.match(re)[1];
export const TEXT = { wide: num(/--text-size:\s*([\d.]+)px/), narrow: num(/max-width: 420px\)[^}]*--text-size:\s*([\d.]+)px/), sign: num(/--type-sign:\s*([\d.]+)px/) };
export const PAGES = [...read("index.html").matchAll(/<p (class="sign" )?data-machine="([^"]+)" data-feed="([^"]+)" data-fold="([^"]+)"[^>]*>([^<]*)<\/p>/g)]
  .map(m => ({ sign: !!m[1], machine: m[2], feed: m[3], folds: m[4].trim().split(/\s+/), text: m[5] }));
function lines(text, width, cw) { // greedy wrap, every character cw wide
  let n = 1, cur = 0;
  for (const w of text.split(/\s+/)) { const len = w.length * cw; if (cur && cur + cw + len > width) { n++; cur = len; } else cur += (cur ? cw : 0) + len; }
  return n;
}
export function pageM(pg, vw, vh, cw17, delta, lane) {
  const narrow = vw <= C.narrow, pad = lane?.pad ?? 0, W = Math.min(vw - 32 - pad, 620), [padV, padH] = narrow ? [20, 20] : [24, 30];
  const size = pg.sign ? TEXT.sign : narrow ? TEXT.narrow : TEXT.wide, lh = pg.sign ? 1.4 : 1.62, cw = cw17 * size / 17;
  const rows = lines(pg.text, W - 2 * padH, cw), H = Math.round(2 * padV + rows * size * lh);
  return { ...measure(vw, vh, H, { lane, delta, rows, chars: (pg.text.match(/\S/g) ?? []).length }), pLeft: padH, pTop: padV, pW: W - 2 * padH, pH: H - 2 * padV };
}
export const CWS = [6.8, 7.6, 8.4];
