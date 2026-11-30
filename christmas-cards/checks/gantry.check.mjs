// TL6 (docs/adr/0004): the gantry is a System in public/gantry.js. Run: node checks/gantry.check.mjs
import fs from "node:fs";
const pub = new URL("../public/", import.meta.url);
const G = await import(new URL("gantry.js", pub)), B = await import(new URL("backdrop.js", pub));
const { works: W } = await import(new URL("cfg.js", pub)), { laneOf } = await import(new URL("placer.js", pub));
const GN = W.gantry;
let failed = 0;
const check = (n, f) => { try { f(); console.log(`PASS ${n}`); } catch (e) { failed++; console.log(`FAIL ${n}: ${e.message}`); } };
const ok = (c, m) => { if (!c) throw new Error(m); };
const geo = G.gantryGeo(1280, 800, laneOf(1280), false);
const pl = { i: 0, kind: G.KINDS[1], p: 0, t0: 1, bed: [640, 700], top: 300 };
const ctx = { kinds: [pl.kind], xs: [640] };
const start = () => G.gantryStep(G.gantryRest(geo, 0), [pl], pl.t0, geo, ctx);

check("G1 backdrop re-exports the gantry API unchanged", () => {
  for (const k of ["KINDS", "gantryGeo", "gantryRest", "gantryPose", "gantryStep", "cableFor"]) ok(B[k] === G[k], k);
});
check("G2 gantry.js is host-free: no DOM, clocks, scroll or Director", () => {
  const src = fs.readFileSync(new URL("gantry.js", pub), "utf8").split("\n").filter(l => !l.trim().startsWith("//")).join("\n");
  ok(!/scrollY|innerHeight|getBoundingClientRect|addEventListener|performance\.now|requestAnimationFrame|setTimeout|TimelineDirector|timeline\.js|document\b/.test(src), "host/clock/Director reference");
});
check("G3 step and pose are deterministic and pure (inputs untouched)", () => {
  const st = start(), snap = JSON.stringify(st), a = G.gantryPose(st, [pl], 1.5, geo), b = G.gantryPose(st, [pl], 1.5, geo);
  ok(JSON.stringify(a) === JSON.stringify(b) && JSON.stringify(st) === snap, "impure");
});
check("G4 golden: a job starts carrying page k's machine", () => {
  const q = { ...pl, p: .5 * GN.serve }, st = G.gantryStep(start(), [q], 2, geo, ctx), pose = G.gantryPose(st, [q], 2, geo);
  ok(st.run?.type === "job" && pose.carried?.k === 1 && pose.slots[1] === 0, JSON.stringify(pose.carried));
});
check("G5 mid-carry reverse: the carried machine ghosts out, then is gone", () => {
  const mid = { ...pl, p: .8 * GN.serve }; let st = G.gantryStep(start(), [mid], 2, geo, ctx);
  ok(G.gantryPose(st, [mid], 2, geo).carried, "not carrying");
  st = G.gantryStep(st, [], 2.1, geo, ctx); // the page reversed away: its play is gone
  ok(G.gantryPose(st, [], 2.1 + GN.ghost / 2, geo).ghost?.k === 1, "no ghost");
  ok(G.gantryPose(st, [], 2.1 + GN.ghost + .01, geo).ghost === null, "ghost stays");
});
check("G6 motion off: step returns the rest pose", () => {
  const st = G.gantryStep(start(), [pl], 2, geo, { ...ctx, motion: false });
  ok(JSON.stringify(st) === JSON.stringify(G.gantryRest(geo, 0)), "not rest");
});
if (failed) { console.log(`${failed} gantry check(s) FAILED`); process.exit(1); }
