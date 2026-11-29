// RP1 heads (design/D3.md r4 §8.1): a seeded trace of what every head's writer puts in the DOM (root transform and
// opacity, each moving primitive's attributes), so the pose seam (C11) can be checked against the writers as they were
// before it. Run with RECORD=1 JSDOM_DIR=... (before C11) to write head-poses.json; heads.check.mjs RP1 replays it.
import crypto from "node:crypto";
import { createRequire } from "node:module";

// Pages as heads.check measures them (C5 §3 flow stage): two screens, two heights, every allowed feed.
const SCREENS = [[390, 844], [1280, 900]], HS = [200, 380];
export async function trace(pub, jsdomDir) {
  const { rigGeom } = await import(new URL("page.js", pub));
  const { HEADS, createHead } = await import(new URL("heads.js", pub));
  const { cycle: C } = await import(new URL("cfg.js", pub));
  const { JSDOM } = createRequire(`${jsdomDir}/`)("jsdom");
  const measure = (vw, vh, H, kind) => {
    const W = Math.min(vw - 32, 620), pad = vw <= 420 ? [20, 20] : [30, 24], pH = H - 2 * pad[1];
    const M = { stageW: vw, stageH: C.rigUp + H + 16, vh, top: C.rigUp + 8, left: (vw - W) / 2, W, H, pLeft: pad[0], pTop: pad[1],
                pW: W - 2 * pad[0], pH, rows: Math.max(1, Math.round(pH / 29)), chars: 120 };
    if (kind === "typewheel") { const n = 21; M.edges = Array.from({ length: n }, (_, i) => M.pLeft + 10 + (M.pW - 20) * (i + 1) / n); M.chars = n; M.rows = 1; }
    return M;
  };
  const out = {};
  for (const kind of Object.keys(HEADS)) for (const [vw, vh] of SCREENS) for (const H of HS)
    for (const feed of HEADS[kind].feeds ?? Object.keys(C.feeds)) {
      const G = rigGeom(measure(vw, vh, H, kind), feed), d = new JSDOM(`<svg></svg>`).window.document, front = d.querySelector("svg");
      const head = createHead(front, G, { kind }), root = front.lastElementChild, moving = [...root.lastElementChild.children];
      let seed = 11;
      const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
      const pick = () => { const r = rnd(); return r < .1 ? 0 : r < .2 ? 1 : r < .27 ? .5 : rnd(); }; // ends and mid now and then
      const rows = [];
      for (let f = 0; f < 200; f++) {
        const t = pick(), ph = { feed: t, print: f % 7 ? t : pick(), stamp: f % 3 ? 0 : pick(), turn: 0, fold: pick(), drop: f % 4 ? 0 : pick() };
        head.update(ph, rnd() * 9);
        const s = [root.getAttribute("transform"), root.getAttribute("opacity"),
                   ...moving.map(el => ["transform", "cx", "cy", "r", "d"].map(a => el.getAttribute(a)).join(","))].join("|");
        rows.push(crypto.createHash("sha1").update(s).digest("hex").slice(0, 10));
      }
      out[`${kind} ${vw}x${vh} H${H} ${feed}`] = rows;
    }
  return out;
}

if (process.env.RECORD) {
  const fs = await import("node:fs");
  const out = await trace(new URL("../../../public/", import.meta.url), process.env.JSDOM_DIR);
  fs.writeFileSync(new URL("head-poses.json", import.meta.url), JSON.stringify(out));
  console.log(`recorded ${Object.keys(out).length} head pages × ${Object.values(out)[0].length} frames`);
}
