// RP1 stamp arm (design/D3.md r4 §8.1): a seeded trace of what the stamp arm's writer puts in the DOM (the front layer's
// markup: root transform and opacity, the links' path, the elbow gear's transform, the hand's transform) and the mark's
// inked class, so the pose seam (C15) can be checked against the writer as it was before it. Run with RECORD=1
// JSDOM_DIR=... (before C15) to write arm-poses.json; arm3d.check.mjs RP1 replays it.
import crypto from "node:crypto";
import fs from "node:fs";
import { createRequire } from "node:module";

// pages as ornament.check measures them: two screens, two heights, every feed (the margin and narrow-strip brackets)
export const CASES = [[390, 844, 260, "left"], [390, 844, 380, "right"], [1280, 900, 260, "left"], [1280, 900, 380, "bottom"], [800, 900, 300, "diag"]];
export async function trace(pub, jsdomDir) {
  const { JSDOM } = createRequire(`${jsdomDir}/`)("jsdom");
  const { rigGeom } = await import(new URL("page.js", pub));
  const { createArm } = await import(new URL("ornament.js", pub));
  const { cycle: C } = await import(new URL("cfg.js", pub));
  const { measure } = await import(new URL("../checks/stage-model.mjs", pub));
  const out = {};
  for (const [vw, vh, H, feed] of CASES) {
    if (!C.feeds[feed]) continue;
    const d = new JSDOM(`<!doctype html><body><svg></svg><span class="mark"></span></body>`).window.document, front = d.querySelector("svg"), mark = d.querySelector(".mark");
    const arm = createArm(front, rigGeom(measure(vw, vh, H), feed), { mark });
    let seed = 11;
    const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
    const pick = () => { const r = rnd(); return r < .1 ? 0 : r < .2 ? 1 : rnd(); };
    const key = `${vw}x${vh} H${H} ${feed}`; out[key] = [];
    for (let f = 0; f < 200; f++) {
      const ph = { feed: 1, print: 1, stamp: pick(), turn: 0, fold: 0, drop: f % 4 ? 0 : pick() };
      arm.update(ph, rnd() * 9);
      out[key].push(crypto.createHash("sha1").update(front.innerHTML + "|" + mark.className).digest("hex").slice(0, 12));
    }
  }
  return out;
}
if (process.env.RECORD) {
  const pub = new URL("../../../public/", import.meta.url), got = await trace(pub, process.env.JSDOM_DIR);
  fs.writeFileSync(new URL("arm-poses.json", import.meta.url), JSON.stringify(got));
  console.log(`recorded ${Object.keys(got).length} cases × 200, ${new Set(Object.values(got).flat()).size} distinct`);
}
