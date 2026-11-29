// P1 (design/D3.md §8.1): a seeded trace of every plant/set part's writer strings, so the pose seam (C2) can be checked
// against the writers as they were before it. Run with RECORD=1 (before C2) to write poses.json; three-card.check.mjs
// replays the same trace against public/plant.js and compares.
import crypto from "node:crypto";

export async function trace(pub) {
  const { MAKE, unit, vessel, pipeRun } = await import(new URL("plant.js", pub));
  const parts = {
    mill: MAKE.mill("m", { idle: true }), mill0: MAKE.mill("m0"), beam: MAKE.beam("b", { idle: true }), pump: MAKE.pump("p", { idle: true }),
    vessel: MAKE.vessel("v"), pipe: MAKE.pipe("pp", [[0, 0], [70, 0], [90, 12], [190, 12]]), throttle: MAKE.throttle("th"),
    ram: MAKE.ram("r"), crown: MAKE.crown("c"), deck: MAKE.deck("d"),
    boiler: unit("u", "works · boiler house", [{ part: vessel("uv"), x: 0, y: 0 }, { part: pipeRun("up", [[40, 22], [123, 22], [123, 34]]), x: 0, y: 0 },
                                             { part: MAKE.mill("um", { idle: true }), x: 223, y: 56 }])
  };
  let seed = 7;
  const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
  const s = { y: 0, run: 0, vs: 0, acc: 0, t: 0, dt: 0, still: false, job: { ram: 0 }, sleeve: 0 };
  const out = Object.fromEntries(Object.keys(parts).map(k => [k, []]));
  for (let f = 0; f < 200; f++) {
    const dt = 1 / 120 + rnd() / 30, still = f % 23 === 22; // a still frame now and then
    Object.assign(s, { dt: still ? 0 : dt, t: s.t + dt, y: s.y + (rnd() - .4) * 400, vs: (rnd() - .5) * 6000, acc: (rnd() - .5) * 40000,
                       still, sleeve: rnd() * 7, job: { ram: rnd() } });
    if (!still) s.run += s.vs * .012 * dt;
    for (const [k, p] of Object.entries(parts)) {
      p.step?.(s);
      const str = p.writers.map(([key, a, fn]) => `${key}|${a}=${fn(s)}`).join(";");
      out[k].push(crypto.createHash("sha1").update(str).digest("hex").slice(0, 10));
    }
  }
  return out;
}

if (process.env.RECORD) {
  const fs = await import("node:fs");
  const out = await trace(new URL("../../../public/", import.meta.url));
  fs.writeFileSync(new URL("poses.json", import.meta.url), JSON.stringify(out));
  console.log(`recorded ${Object.keys(out).length} parts × ${out.mill.length} frames`);
}
