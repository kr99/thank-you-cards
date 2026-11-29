// RP1 folder (design/D3.md r4 §8.1): a seeded trace of what the folder's writer puts in the DOM (the back layer's markup:
// folder opacity, every sheet's transform, opacity, paths and blade, the lip, the ram, the train's spins), so the pose seam
// (C16) can be checked against the writer as it was before it. Run with RECORD=1 JSDOM_DIR=... (before C16) to write
// folder-poses.json; back3d.check.mjs RP1 replays the same trace.
import crypto from "node:crypto";
import fs from "node:fs";
import { createRequire } from "node:module";

// pages: screens × machines/feeds × heights × item counts, with O's lane and without (lane null: O not landed)
export const CASES = [[390, "crank", "left", 300, 3, true], [390, "typewheel", "right", 200, 2, true], [390, "musicbox", "bottom", 380, 1, false],
  [800, "emboss", "diag", 260, 2, true], [1280, "crank", "left", 300, 3, true], [1280, "cylinder", "bottom", 380, 3, true],
  [1280, "clamshell", "top", 200, 2, false], [1280, "emboss", "left", 450, 3, true]];
export async function trace(pub, jsdomDir) {
  const { JSDOM } = createRequire(`${jsdomDir}/`)("jsdom");
  const { rigGeom } = await import(new URL("page.js", pub));
  const { laneOf } = await import(new URL("placer.js", pub));
  const { createFolder, SHAPES } = await import(new URL("origami.js", pub));
  const { measure } = await import(new URL("../checks/stage-model.mjs", pub));
  const names = Object.keys(SHAPES), out = {};
  for (const [vw, kind, feed, H, n, withLane] of CASES) {
    const d = new JSDOM(`<svg><g class="back"></g></svg>`).window.document, back = d.querySelector(".back");
    const lane = withLane ? laneOf(vw) : null, G = rigGeom(measure(vw, 900, H, { lane }), feed);
    const shapes = Array.from({ length: n }, (_, i) => names[(i * 3 + vw) % names.length]);
    const folder = createFolder(back, G, { shapes, kind, lane });
    const key = `${vw} ${kind} ${feed} H${H} n${n}${withLane ? "" : " nolane"}`;
    if (!folder.box) { out[key] = "nobox"; continue; }
    let seed = 13;
    const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
    out[key] = [];
    for (let f = 0; f < 200; f++) {
      const fold = f % 17 === 16 ? 1 : f % 19 === 18 ? 0 : rnd(), ph = { feed: 1, print: 1, stamp: 1, turn: 0, fold, drop: f % 7 === 6 ? rnd() : 0 };
      folder.update(ph, rnd() * 9);
      out[key].push(crypto.createHash("sha1").update(back.innerHTML).digest("hex").slice(0, 12));
    }
  }
  return out;
}
if (process.env.RECORD) {
  const pub = new URL("../../../public/", import.meta.url), got = await trace(pub, process.env.JSDOM_DIR);
  fs.writeFileSync(new URL("folder-poses.json", import.meta.url), JSON.stringify(got));
  console.log(`recorded ${Object.keys(got).length} cases: ${Object.entries(got).map(([k, v]) => `${k} ${v.length ?? v}`).join("; ")}`);
}
