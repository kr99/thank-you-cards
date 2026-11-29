// Component A checks (design/A.md "Checks"). Run: node checks/A.check.mjs — node only, no dependencies.
// Baselines come from v2/ (public/mech.js and public/card.css go away once B lands).
import fs from "node:fs";

const here = new URL(".", import.meta.url);
const src = p => fs.readFileSync(new URL(p, here), "utf8");
const svg = await import(new URL("../public/svg.js", here));
const cfgMod = await import(new URL("../public/cfg.js", here));
const v2 = await import(new URL("../v2/mech.js", here));
const { CFG, gear } = cfgMod;
const TAU = Math.PI * 2;

// ---- tiny runner ----
let failed = 0;
function check(name, fn) {
  try { const note = fn(); console.log(`PASS ${name}${note ? ` (${note})` : ""}`); }
  catch (e) { failed++; console.log(`FAIL ${name}: ${e.message}`); }
}
const ok = (cond, msg) => { if (!cond) throw new Error(msg); };

// ---- geometry ----
const sub = ([ax, ay], [bx, by]) => [ax - bx, ay - by];
const cross = ([ax, ay], [bx, by]) => ax * by - ay * bx;
const dot = ([ax, ay], [bx, by]) => ax * bx + ay * by;
const len = ([x, y]) => Math.hypot(x, y);
const edges = poly => poly.map((p, i) => [p, poly[(i + 1) % poly.length]]);
function inside([px, py], poly) {
  let c = false;
  for (const [[x1, y1], [x2, y2]] of edges(poly))
    if ((y1 > py) !== (y2 > py) && px < x1 + (py - y1) * (x2 - x1) / (y2 - y1)) c = !c;
  return c;
}
function crosses([a, b], [c, d]) {
  const o = (p, q, r) => Math.sign(cross(sub(q, p), sub(r, p)));
  return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0;
}
function segDist(p, [a, b]) {
  const ab = sub(b, a), t = Math.max(0, Math.min(1, dot(sub(p, a), ab) / dot(ab, ab)));
  return len(sub(p, [a[0] + t * ab[0], a[1] + t * ab[1]]));
}

// A placed gear: outline in train coordinates plus centre and tip radius.
function placeGear(g, m, angle) {
  const c = Math.cos(angle), s = Math.sin(angle);
  return { c: [g.x, g.y], ra: g.r + m, poly: svg.gearPts(g.N, m).map(([x, y]) => [g.x + x * c - y * s, g.y + x * s + y * c]) };
}
// Edges of A that come within `reach` of B's tip circle (prunes the pair tests).
const nearEdges = (A, B, reach) => edges(A.poly).filter(e => segDist(B.c, e) < B.ra + reach);

function pairIssue(A, B, m, adjacent) {
  if (adjacent) {
    const pen = A.poly.filter(p => len(sub(p, B.c)) < B.ra && inside(p, B.poly)).length +
                B.poly.filter(p => len(sub(p, A.c)) < A.ra && inside(p, A.poly)).length;
    return pen ? `${pen} vertices inside the mating gear` : "";
  }
  const ea = nearEdges(A, B, m), eb = nearEdges(B, A, m);
  if (ea.some(e => eb.some(f => crosses(e, f)))) return "outlines intersect";
  const gap = Math.min(...ea.flatMap(([p]) => eb.map(f => segDist(p, f))), ...eb.flatMap(([p]) => ea.map(f => segDist(p, f))), Infinity);
  return gap < m ? `clearance ${gap.toFixed(2)} < m ${m}` : "";
}

// 24 drive angles spread over a whole turn and, by the extra 1/N0 step, across one tooth pitch of the driver.
const driveAngles = N0 => Array.from({ length: 24 }, (_, k) => k * (TAU / 24 + TAU / (24 * N0)));

function trainIssues(spec, layout = svg.layoutTrain(spec)) {
  const out = [];
  for (let i = 0; i < layout.length; i++) for (let j = i + 1; j < layout.length; j++) {
    const a = layout[i], b = layout[j];
    if (j === i + 1 && Math.abs(Math.hypot(b.x - a.x, b.y - a.y) - (a.r + b.r)) > 1e-9) out.push(`${i}-${j} centre distance`);
  }
  for (const drive of driveAngles(spec.N[0])) {
    const placedGears = layout.map(g => placeGear(g, spec.m, svg.gearAngle(g, drive)));
    for (let i = 0; i < placedGears.length; i++) for (let j = i + 1; j < placedGears.length; j++) {
      const issue = pairIssue(placedGears[i], placedGears[j], spec.m, j === i + 1);
      if (issue) out.push(`${i}-${j} @${drive.toFixed(3)}: ${issue}`);
    }
  }
  return out;
}

// Every train in CFG: any object with a numeric m and an array N.
function walkTrains(obj, path = "CFG", out = []) {
  if (obj && typeof obj === "object") {
    if (typeof obj.m === "number" && Array.isArray(obj.N)) out.push({ name: path, ...obj });
    for (const [k, v] of Object.entries(obj)) walkTrains(v, `${path}.${k}`, out);
  }
  return out;
}
const SAMPLES = [
  { name: "sample: v2 margin train", m: 4, N: [40, 18, 30, 20, 26], dirs: [62, 118, 58, 122], drive: "ys" },
  { name: "sample: v2 station pair", m: 2.5, N: [18, 24], dirs: [40], drive: "ys" },
  // odd N: a phase error of exactly pi is a whole number of pitches on an even gear, so only odd N shows it
  { name: "sample: odd-N train", m: 3, N: [17, 23, 15], dirs: [0, 90], drive: "ys" }
];
const cfgTrains = walkTrains(CFG), trains = [...cfgTrains, ...SAMPLES];

// ---- 1. meshing ----
check("1 meshing: every train, all pairs, 24 drive angles", () => {
  for (const t of trains) { const bad = trainIssues(t); ok(!bad.length, `${t.name}: ${bad.slice(0, 3).join("; ")}`); }
  return `${cfgTrains.length} train(s) from CFG + ${SAMPLES.length} samples; CFG trains are sample-only until C, D, G add theirs`;
});
check("1 meshing: half-pitch phase shift is caught", () => {
  for (const t of SAMPLES) {
    const layout = svg.layoutTrain(t);
    layout[1] = { ...layout[1], phase: layout[1].phase + Math.PI / layout[1].N };
    ok(trainIssues(t, layout).some(s => s.includes("vertices inside")), `${t.name}: mis-phased train passed`);
  }
});

// ---- 2. drive ----
// One `drive` name per train (DESIGN-v3 §3); other drive-ish fields such as a rate (driveK) are allowed.
const driveProblem = t =>
  "drives" in t ? "several drives" : typeof t.drive !== "string" || !t.drive.trim() ? "drive is not a non-empty string" : "";
check("2 drive: exactly one named drive per train; ratio = -N_prev/N", () => {
  for (const t of trains) {
    ok(!driveProblem(t), `${t.name}: ${driveProblem(t)}`);
    const g = svg.layoutTrain(t);
    for (let i = 1; i < g.length; i++) ok(Math.abs(g[i].ratio / g[i - 1].ratio + t.N[i - 1] / t.N[i]) < 1e-12, `${t.name}: ratio ${i}`);
  }
  for (const bad of [{ m: 4, N: [20] }, { m: 4, N: [20], drive: "" }, { m: 4, N: [20], drive: ["ys", "tick"] }, { m: 4, N: [20], drive: "ys", drives: "tick" }])
    ok(driveProblem(bad), `bad train accepted: ${JSON.stringify(bad)}`);
  ok(!driveProblem({ m: 4, N: [20], drive: "ys", driveK: .0035 }), "train with a drive rate field rejected");
});

// ---- 3. regression ----
check("3 regression: gearPts equals v2/mech.js within 1e-9 (N 12-40, m 2.5 and 4)", () => {
  let worst = 0;
  for (const m of [2.5, 4]) for (let N = 12; N <= 40; N++) {
    const a = svg.gearPts(N, m), b = v2.gearPts(N, m);
    ok(a.length === b.length, `N${N} m${m}: ${a.length} vs ${b.length} points`);
    a.forEach(([x, y], i) => { worst = Math.max(worst, Math.abs(x - b[i][0]), Math.abs(y - b[i][1])); });
  }
  ok(worst <= 1e-9, `max diff ${worst}`);
  return `max diff ${worst}`;
});

// ---- 4. skeleton ----
check("4 skeleton: holes inside hub-rim band, one per spoke gap, clear of spokes, none on small gears", () => {
  let withHoles = 0, without = 0;
  for (const m of [1.5, 2.5, 4, 6]) for (let N = 8; N <= 120; N++) {
    const R = m * N / 2, hub = Math.max(gear.hubMin, gear.hubFrac * R), rim = Math.max(gear.rimMin, gear.rimFrac * R);
    const h = Math.max(gear.spokeMin, gear.spokeFrac * R) / 2, ri = hub + 2, ro = R - 1.25 * m - rim;
    const n = (gear.spokesBy.find(([maxN]) => N <= maxN) ?? gear.spokesBy.at(-1))[1], holes = svg.gearHoles(N, m);
    if (ro - ri < gear.holeMin) { ok(!holes.length, `N${N} m${m}: holes in a band under holeMin`); without++; continue; }
    ok(holes.length === n, `N${N} m${m}: ${holes.length} holes for ${n} spokes`);
    withHoles++;
    const axes = Array.from({ length: n }, (_, k) => [Math.cos(TAU * k / n), Math.sin(TAU * k / n)]);
    for (const hole of holes) {
      ok(hole.a[1] < hole.a[2] && hole.a[0] < hole.a[3], `N${N} m${m}: empty hole`);
      hole.a.forEach((t, i) => {
        const r = [hole.ri, hole.ro, hole.ro, hole.ri][i], p = [r * Math.cos(t), r * Math.sin(t)];
        ok(r >= ri - 1e-9 && r <= ro + 1e-9, `N${N} m${m}: corner radius ${r} outside ${ri}..${ro}`);
        const toSpoke = Math.min(...axes.map(u => dot(p, u) < 0 ? len(p) : Math.abs(cross(u, p))));
        ok(toSpoke >= h - 1e-9, `N${N} m${m}: corner cuts a spoke (${toSpoke} < ${h})`);
      });
    }
  }
  ok(!svg.gearHoles(12, 2.5).length, "12-tooth m2.5 pinion has holes");
  ok((svg.wheelSVG(40).match(/M/g) || []).length === 1 + gear.spokesBy.at(-1)[1], "wheel r40: wrong hole count");
  return `${withHoles} gears with holes, ${without} solid`;
});

// ---- 5. clean output ----
check("5 clean output: no -0.00, NaN or Infinity", () => {
  ok(svg.fx(-0) === "0.00" && svg.fx(-0.001) === "0.00" && svg.fx(-0.004) === "0.00", "fx gives -0.00");
  ok(svg.deg(-1e-9) === "0.000" && svg.deg(Math.PI) === "180.000", "deg");
  const out = [svg.pathOf([[0, -0.001], [1, 2]], false), svg.placed(-0.001, 3, "", "spin"), svg.rivets([[1, 2]]),
               svg.plate(120, 40), svg.plate(10, 10, { rivets: false }), svg.wheelSVG(6), svg.wheelSVG(80, "fe")];
  for (let N = 8; N <= 80; N += 3) for (const tone of ["", "cu", "st", "fe"]) out.push(svg.gearSVG(N, 2.5, tone));
  for (const kind of ["bracket", "scroll", "corner"]) for (const [w, h] of [[10, 10], [80, 40], [40, 120], [300, 24]]) out.push(svg.filigree(kind, w, h));
  const bad = out.find(s => /NaN|Infinity|-0\.0+(?!\d)/.test(s));
  ok(!bad, `bad output: ${bad?.slice(0, 120)}`);
  let threw = false; try { svg.filigree("nope", 10, 10); } catch { threw = true; }
  ok(threw, "unknown filigree kind did not throw");
  return `${out.length} builder outputs`;
});

// ---- 6. contrast ----
const tokens = css => Object.fromEntries([...css.matchAll(/(--[\w-]+):\s*(#[0-9a-f]{6})\b/gi)].map(([, k, v]) => [k, v]));
const lum = hex => {
  const ch = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4);
  return .2126 * ch[0] + .7152 * ch[1] + .0722 * ch[2];
};
const ratio = (a, b) => { const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x); return (hi + .05) / (lo + .05); };
check("6 contrast (WCAG): v3 tokens at least v2's ratios", () => {
  const t3 = tokens(src("../public/tokens.css")), t2 = tokens(src("../v2/card.css"));
  const pairs = [["ink on paper", ["--ink", "--paper-lo"], ["--ink-stamped", "--plate-lo"]],
                 ["text on bg", ["--text", "--bg"], ["--text", "--bg"]],
                 ["muted on bg", ["--text-muted", "--bg"], ["--text-muted", "--bg"]]];
  return pairs.map(([name, [f3, b3], [f2, b2]]) => {
    for (const k of [f3, b3]) ok(t3[k], `tokens.css lacks ${k}`);
    const now = ratio(t3[f3], t3[b3]), was = ratio(t2[f2], t2[b2]);
    ok(now >= was - 1e-9, `${name}: ${now.toFixed(2)} < v2 ${was.toFixed(2)}`);
    return `${name} ${now.toFixed(2)} vs v2 ${was.toFixed(2)}`;
  }).join(", ");
});

// ---- 7. CFG shape ----
check("7 CFG shape: 11 named-export keys, markers on own lines, svg.js imports only gear", () => {
  const keys = ["gear", "core", "cycle", "heads", "fold", "orn", "works", "perf", "cont", "plant", "origami"];
  ok(JSON.stringify(Object.keys(CFG)) === JSON.stringify(keys), `CFG keys ${Object.keys(CFG)}`);
  for (const k of keys) ok(cfgMod[k] === CFG[k], `${k} is not the named export`);
  const lines = src("../public/cfg.js").split("\n").map(l => l.trim());
  const markers = ["A (gear)", "B (core)", "C (cycle)", "D (heads)", "E (fold)", "F (orn)", "G (works)", "H (perf)", "K (continue)", "L (labels)", "P (plant)", "O (origami placement)", "M (map)", "T3 (three)", "A (aggregate)", "PT3 (tune)"].map(m => `// --- ${m} ---`);
  for (const m of markers) ok(lines.includes(m), `missing marker line "${m}"`);
  const stray = lines.filter(l => l.includes("// ---") && !markers.includes(l));
  ok(!stray.length, `marker shares a line: "${stray[0]}"`);
  const imports = src("../public/svg.js").split("\n").filter(l => /^\s*import\b/.test(l));
  ok(imports.length === 1 && /^import \{ gear \} from "\.\/cfg\.js";$/.test(imports[0].trim()), `svg.js imports: ${imports.join(" | ")}`);
});

// ---- 8. no romanDial (A4, with G4a: the engine's dial is a pressure gauge in backdrop.js) ----
check("8 no romanDial", () => {
  ok(svg.romanDial === undefined, "svg.js still exports romanDial");
});

// ---- S finish (design/S.md §8, A 24–26) ----
check("24 finishGear: walls.n wall <use>s of the gear; engraving iff ra ≥ engraveMin, bolts iff hub > 8; sun only on request; no patina", () => {
  const F = cfgMod.gear.finish, g = svg.gearGeom(24, 4), small = svg.gearGeom(8, 1.5);
  const f = svg.finishGear("wk-x", g, "", { sun: false });
  ok((f.back.match(/<use href="#wk-x" class="wall"/g) ?? []).length === F.walls.n, `walls ${f.back}`);
  ok(!/pat|patina/.test(f.back + f.face) && !f.over && !f.defs.some(d => /<mask/.test(d)), "patina, or light without sun");
  ok((g.ra >= F.engraveMin) === f.face.includes("wk-eng-") && f.defs.some(d => /class="bolt"/.test(d)) === g.hub > 8, "engraving or bolts");
  const fs_ = svg.finishGear("wk-y", small);
  ok((small.ra >= F.engraveMin) === !!fs_.face, `small gear ra ${small.ra}: face ${fs_.face}`);
  const lit = svg.finishGear("wk-z", g, "", { sun: true }), mir = svg.finishGear("wk-z", g, "", { sun: true, lx: -1 });
  ok(lit.over.includes('mask="url(#wk-z-m)"') && lit.defs.some(d => d.includes('id="wk-z-m"')) && !/scale\(-1/.test(lit.over) && /scale\(-1 1\)/.test(mir.over), "sun and its mirror flip");
  ok(/translate\(-/.test(mir.back) && !/translate\(-/.test(f.back), "the mirror's walls are not baked to −x");
});
check("25 finishDefs: every gradient id once; every stop reads a token (no literal colour)", () => {
  const d = svg.finishDefs(), ids = [...d.matchAll(/ id="([^"]+)"/g)].map(m => m[1]);
  for (const id of ["wk-sun", "wk-spec", "wk-bolt", "wk-boss", "wk-soft", "wk-cylG", "wk-cylV", "wk-cylVm", "wk-brassV", "wk-shaftG", "wk-rodG", "wk-vesG", "wk-vesGm", "wk-rivG", "wk-rivGm", "wk-glass", "wk-turned"])
    ok(ids.filter(i => i === id).length === 1, `${id} × ${ids.filter(i => i === id).length}`);
  const stops = [...d.matchAll(/<stop [^>]*>/g)].map(m => m[0]);
  ok(stops.length > 40 && stops.every(t => /stop-color:var\(--[\w-]+\)/.test(t) && !/#[0-9a-f]{3}|rgb\(/i.test(t)), "a literal stop colour");
  return `${ids.length} gradients, ${stops.length} stops`;
});
check("26 no objectBoundingBox gradient on a line or a stroke-only path", () => {
  const css = ["plant.css", "tokens.css", "backdrop.css"].map(f => fs.readFileSync(new URL(`../public/${f}`, here), "utf8")).join("\n");
  const src = ["plant.js", "backdrop.js", "svg.js"].map(f => fs.readFileSync(new URL(`../public/${f}`, here), "utf8")).join("\n");
  ok(!/stroke="url\(/.test(src), 'a stroke="url(…)"');
  for (const m of css.matchAll(/([^{}]+)\{([^}]*)\}/g)) if (/stroke:\s*url\(|stroke:\s*var\(--(cylV|vesG|rivG)/.test(m[2])) throw new Error(`gradient stroke in ${m[1].trim()}`);
  ok(!/\.pl-rod(?![\w-])[^{,]*\{[^}]*url\(/.test(css), ".pl-rod uses a gradient");
});

console.log(failed ? `\n${failed} check(s) FAILED` : "\nall A checks passed");
process.exitCode = failed ? 1 : 0;
