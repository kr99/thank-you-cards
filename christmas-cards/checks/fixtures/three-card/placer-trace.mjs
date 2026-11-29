// RP1 placer (design/D3.md r4 §8.1): a seeded trace of what the placer arm's writer puts in the DOM (the front layer's
// markup: arm opacity, screw thread, head gear, carriage, link, boss, claw, bellows, carried items; and which bracket
// items show), so the pose seam (C12) can be checked against the writer as it was before it. Run with RECORD=1
// JSDOM_DIR=... (before C12) to write placer-poses.json; placer3d.check.mjs RP1 replays the same trace.
import crypto from "node:crypto";
import fs from "node:fs";
import { createRequire } from "node:module";

// pages as placer.check builds them (P11/P12): screens × heights × machines/feeds × item counts
export const CASES = [[390, "crank", "left", 300, 3], [390, "typewheel", "right", 200, 2], [1280, "crank", "left", 300, 3],
                      [1280, "cylinder", "bottom", 380, 3], [800, "emboss", "diag", 260, 2]];
export async function trace(pub, jsdomDir) {
  const { JSDOM } = createRequire(`${jsdomDir}/`)("jsdom");
  const { rigGeom } = await import(new URL("page.js", pub));
  const { laneOf, createOrigami } = await import(new URL("placer.js", pub));
  const { core } = await import(new URL("cfg.js", pub));
  const { measure } = await import(new URL("../checks/stage-model.mjs", pub));
  const NAMES = ["crane", "boat", "heart"], T = core.play.T, out = {};
  for (const [vw, kind, feed, H, n] of CASES) {
    const dom = new JSDOM(`<!doctype html><body><nav class="controls"><button class="motion-toggle"></button></nav><svg><g class="back"></g><g class="front"></g></svg><div class="persp"></div></body>`, { url: "https://card.test/" });
    const d = dom.window.document, front = d.querySelector(".front"), persp = d.querySelector(".persp");
    const O = createOrigami(d.querySelector(".controls"), () => {});
    O.write(vw);
    const G = rigGeom(measure(vw, 900, H, { lane: laneOf(vw) }), feed);
    const placer = O.part({ back: d.querySelector(".back"), front, persp }, G, { machine: kind, folds: NAMES.slice(0, n) });
    if (!placer?.rig) continue;
    let seed = 11;
    const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32, key = `${vw} ${kind} ${feed} H${H} n${n}`;
    out[key] = [];
    for (let f = 0; f < 200; f++) {
      const tp = f % 37 === 36 ? (rnd() < .5 ? -.3 : T + .3) : rnd() * T, ph = { feed: 1, print: 1, stamp: 1, turn: 0, fold: f % 13 === 12 ? 1 : rnd(), drop: f % 7 === 6 ? rnd() : 0 };
      placer.update(ph, tp);
      const on = [...persp.querySelectorAll(".op-item")].map(e => e.classList.contains("on") ? 1 : 0).join("");
      // v3 nits: the screw's data-label (added 2026-11-28, critique impl-O-r2) is a name, not pose: left out so the
      // pre-C12 hashes still apply (instead of re-recording them -> the one attribute dropped).
      out[key].push(crypto.createHash("sha1").update(front.innerHTML.replace(/op-th-\d+/g, "op-th").replace(' data-label="placer screw"', "") + "|" + on).digest("hex").slice(0, 12));
    }
  }
  return out;
}
if (process.env.RECORD) {
  const pub = new URL("../../../public/", import.meta.url), got = await trace(pub, process.env.JSDOM_DIR);
  fs.writeFileSync(new URL("placer-poses.json", import.meta.url), JSON.stringify(got));
  console.log(`recorded ${Object.keys(got).length} cases × 200`);
}
