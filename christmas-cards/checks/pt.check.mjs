// PT1 job clock (design/PT.md §2, §4: J1–J4 on motion.js; J5 is smoke-v4's "11 still" and three-card's M4, and the card-level
// J2b runs in smoke-v4's "jobs" mode). PT2: J6 on heads.js's exit (page.js geometry), J7 runs checks/placer.check.mjs.
//   From /home/user: JSDOM_DIR=/home/user node <abs path>/checks/pt.check.mjs (J7's placer check needs JSDOM_DIR)
// PT2 correction: instead of J6 "any page turn at any tm" -> any turn once the head has risen (ph.drop ≥ heads.drop.rise),
//   the flat page (turn 0) before that: the page can't turn before T + exit (J1), and a head at the flat page's height
//   can't clear a turned page, so a literal J6 would need the head to jump to Rclear at the exit's first frame.
// Correction (critique/design-D3-r4-PT-r1.md note 5): instead of J1 "for any scroll path" -> a page wholly above the
//   viewport (skipped past) is exempt: it finishes at once with its lift, as PT §2 keeps.
import { seedState, stepState, pOf, jobP, jobDrop, triggered } from "../public/motion.js";
import { core, cycle, heads as D } from "../public/cfg.js";
import { createCycle } from "../public/page.js";
import { HEADS, headRig } from "../public/heads.js";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

let failed = 0, cases = 0;
function check(name, fn) {
  try { const n = fn(); cases += n; console.log(`PASS ${name} (${n} cases)`); if (!n) throw new Error("ran no case"); }
  catch (e) { failed++; console.log(`FAIL ${name}: ${e.message}`); }
}
const ok = (c, m) => { if (!c) throw new Error(m); };
const play = core.play, END = cycle.phases.turn[0], { T, exit } = play, vh = 800, dt = 1 / 60;
ok(exit > 0 && play.lead > 0, "cfg core.play needs exit and lead");
// A seeded random walk of scroll positions (document px) around a page at top 2000, h 300.
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const PAGE = { top: 2000, h: 300 };
function run(path, page = PAGE, prevC = () => null) { // path: y per frame; returns per-frame {t, y, st}
  const out = []; let st = seedState({ y: path[0], vh, ...page }, play);
  path.forEach((y, k) => { const t = k * dt; st = stepState(st, { t, dt, y, vh, ...page, prevC: prevC(y) }, play, END); out.push({ t, y, st }); });
  return out;
}
const walk = (n, y0, step) => { const a = [y0]; for (let i = 1; i < n; i++) a.push(Math.max(0, a[i - 1] + (rnd() - .45) * step)); return a; };

check("J1 a play lasts T + exit; printed only after it; the lift (shown) stays 0 until then (skipped-past pages exempt)", () => {
  let n = 0;
  for (let r = 0; r < 40; r++) {
    const fr = run(walk(Math.ceil((T + exit + 3) / dt), 1000 + 400 * rnd(), 40 + 200 * rnd()));
    const k0 = fr.findIndex(f => f.st.state === "play");
    if (k0 < 0) continue;
    const t0 = fr[k0].st.t0, kp = fr.findIndex((f, k) => k > k0 && f.st.state === "printed");
    const skipped = kp >= 0 && fr[kp].y > PAGE.top + PAGE.h;
    if (skipped) continue;
    for (const f of fr.slice(k0)) {
      if (f.t - t0 < T + exit - 1e-9) { ok(f.st.state === "play", `t ${f.t - t0}: ${f.st.state} before T + exit`); ok(pOf(f.st, f.t, play, END) <= END + 1e-12, "page lifted during the job"); }
      n++;
    }
    if (kp >= 0) ok(fr[kp].t - t0 >= T + exit - 1e-9, `printed at ${fr[kp].t - t0}`);
  }
  return n;
});

check("J2 no machine phase changes with scroll alone: at a fixed t the job's p and drop depend on the state's clock, not on y or the lift", () => {
  let n = 0;
  for (const t0 of [0, 1.3]) for (const t of [0, 2, T - .01, T, T + .3 * exit, T + exit, T + 4]) {
    const ref = { p: null, d: null };
    for (const shown of [0, .2, .7, 1]) for (const state of t - t0 < T + exit ? ["play"] : ["printed"]) {
      const st = { state, t0, shown, caught: shown === 1 }, p = jobP(st, t, play, END), d = jobDrop(st, t, play);
      ref.p ??= p; ref.d ??= d;
      ok(p === ref.p && d === ref.d, `t ${t}: p ${p} vs ${ref.p}, drop ${d} vs ${ref.d} with shown ${shown}`);
      ok(p <= END && d >= 0 && d <= 1, `out of range p ${p} drop ${d}`);
      n++;
    }
  }
  ok(jobDrop({ state: "play", t0: 0 }, T + exit / 2, play) === .5, "drop is not linear over the exit");
  ok(jobDrop({ state: "printed", t0: -Infinity }, 0, play) === 1 && jobP({ state: "printed", t0: -Infinity }, 0, play, END) === END, "a finished page's machines aren't gone");
  return n + 2;
});

check("J3 trigger: starts at the first frame where top ≤ at·vh or the previous centre ≤ lead·vh; never before", () => {
  let n = 0, byLead = 0;
  for (let r = 0; r < 60; r++) { // the gap from the previous page's centre to this top: 100–700 px (a figure between them)
    const gap = 100 + 600 * rnd(), prevC = y => PAGE.top - gap - y, path = walk(400, 400 + 800 * rnd(), 30 + 60 * rnd());
    const fr = run(path, PAGE, prevC);
    const seeded = seedState({ y: path[0], vh, ...PAGE }, play).state;
    if (seeded !== "idle") continue;
    const want = path.findIndex((y, k) => k >= 0 && (PAGE.top - y <= play.at * vh || prevC(y) <= play.lead * vh));
    const got = fr.findIndex(f => f.st.state !== "idle");
    ok(got === want, `run ${r}: started at frame ${got}, trigger at ${want}`);
    if (got >= 0) ok(triggered({ top: PAGE.top, y: path[got], vh, prevC: prevC(path[got]) }, play), "triggered() disagrees");
    if (got >= 0 && PAGE.top - path[got] > play.at * vh) byLead++;
    n++;
  }
  ok(byLead > 0, "no run started by the lead rule");
  return n;
});

check("J4 scroll back during a job: the job continues; a printed page never returns to idle (except by replay)", () => {
  let n = 0;
  for (let r = 0; r < 30; r++) {
    const down = Array.from({ length: 60 }, (_, k) => 1000 + k * 12), back = Array.from({ length: 900 }, (_, k) => Math.max(0, down.at(-1) - k * (2 + 6 * rnd())));
    const fr = run([...down, ...back]);
    const k0 = fr.findIndex(f => f.st.state === "play");
    ok(k0 >= 0 && k0 < down.length, `run ${r}: no start on the way down`);
    for (const f of fr.slice(k0)) { ok(f.st.state !== "idle", `run ${r}: back to idle at t ${f.t}`); n++; }
    ok(fr.at(-1).st.state === "printed", `run ${r}: job didn't finish while scrolling back (${fr.at(-1).st.state})`);
  }
  return n;
});

// ---- PT2 ----
// A page's M as card.js measures it in its flow stage (as checks/heads.check.mjs), every kind, feed, screen and height.
function measure(vw, H) {
  const W = Math.min(vw - 32, 620), pad = vw <= 420 ? [20, 20] : [30, 24], pH = H - 2 * pad[1];
  return { stageW: vw, stageH: cycle.rigUp + H + 16, vh: 844, top: cycle.rigUp + 8, left: (vw - W) / 2, W, H, pLeft: pad[0], pTop: pad[1],
           pW: W - 2 * pad[0], pH, rows: Math.max(1, Math.round(pH / 29)), chars: 120, edges: [40, 60, 80, 100, 120], sign: { rows: 1 } };
}
const ptsOf = prims => prims.flatMap(p => { const o = p.at ?? p.c;
  return p.raw != null ? p.box : o ? [[o[0], o[1] - p.r], [o[0], o[1] + p.r]] : p.pts ?? (Array.isArray(p.d) ? p.d : []); });

check("J6 a leaving head (o > 0, tm ≥ T) stays clear of the page's projected top by heads.gap: at any turn ∈ [0, 1] once risen (drop ≥ heads.drop.rise), the flat page before; it reads no ph.turn; gone (o 0) by T + exit", () => {
  let n = 0;
  const st = { state: "play", t0: 0 };
  for (const kind of Object.keys(HEADS)) for (const feed of HEADS[kind].feeds ?? Object.keys(cycle.feeds)) for (const vw of [360, 390, 1280]) for (const H of [70, 150, 320, 520]) {
    const cyc = createCycle(measure(vw, H), feed), G = cyc.G, rig = headRig(kind, G), tag = `${kind} ${feed} ${vw} H${H}`;
    const top = turn => { const pose = G.poseAt({ feed: 1, print: 1, stamp: 0, turn, fold: 1, drop: 0 });
      return Math.min(...[[0, 0], [G.L.W, 0], [G.L.W, G.L.H], [0, G.L.H]].map(([x, y]) => G.proj(x, y, pose)[1])); };
    const tops = Array.from({ length: 33 }, (_, i) => top(i / 32));
    for (let tm = T - .25; tm <= T + exit + .25; tm += 1 / 120) {
      const drop = jobDrop(st, tm, play), mph = { ...cyc.at(jobP(st, tm, play, END)).ph, turn: 0, drop }, r = rig.at(mph);
      ok(JSON.stringify(rig.at({ ...mph, turn: .5 })) === JSON.stringify(r), `${tag} tm ${tm.toFixed(3)}: the head reads ph.turn`);
      if (tm >= T + exit) ok(r.o === 0, `${tag}: opacity ${r.o} at tm ${tm.toFixed(3)} ≥ T + exit`);
      if (tm < T || r.o <= 0) continue;
      const low = Math.max(...ptsOf([...rig.frame, ...r.prims]).map(([, y]) => y)) + r.dy;
      for (const t of drop >= D.drop.rise ? tops : [tops[0]]) { ok(low <= t - D.gap + .5, `${tag} tm ${tm.toFixed(3)} drop ${drop.toFixed(3)}: head at ${low.toFixed(1)}, page top ${t.toFixed(1)} − gap ${D.gap}`); n++; }
    }
    ok(rig.Rclear >= rig.R0, `${tag}: Rclear ${rig.Rclear} < R0 ${rig.R0}`);
  }
  return n;
});

check("J7 placer P1–P18 pass unchanged (checks/placer.check.mjs, P14 in smoke-v4; only its fade's input, ph.drop, is now the exit clock)", () => {
  const r = spawnSync(process.execPath, [fileURLToPath(new URL("./placer.check.mjs", import.meta.url))], { encoding: "utf8", env: process.env, timeout: 600000 });
  const out = `${r.stdout}${r.stderr}`, pass = [...out.matchAll(/^PASS (P\d+b?)\b/gm)].map(m => m[1]), fail = [...out.matchAll(/^FAIL (P\d+b?)\b/gm)].map(m => m[1]);
  ok(r.status === 0 && !fail.length, `placer.check exit ${r.status}; failed ${fail.join(", ") || "-"}`);
  ok(process.env.JSDOM_DIR, "J7 needs JSDOM_DIR (P11–P13 skip without it)");
  for (let i = 1; i <= 18; i++) if (i !== 14) ok(pass.includes(`P${i}`), `P${i} didn't pass (${pass.join(" ")})`); // P14 is smoke-v4's 14o/14
  return pass.length;
});

console.log(failed ? `${failed} PT check(s) FAILED` : `all PT checks passed (${cases} cases)`);
process.exit(failed || !cases ? 1 : 0);
