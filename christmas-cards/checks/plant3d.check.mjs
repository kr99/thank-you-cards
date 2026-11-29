// D3 C6/C7: the plant's GL builders (public/plant3d-engines.js, public/plant3d-vessels.js) against plant.js and the SVG
// they twin. node checks/plant3d.check.mjs, run from a folder whose node_modules has jsdom and three@cfg (JSDOM_DIR, else
// the cwd). Builders are built on the real backdrop's placed parts and posed with the same s the SVG writers read.
// PL0 load: works3d.js's hooks register mill, beam, pump (C6) and vessel, pipe, boiler, throttle, ram (C7); the far pass
//   goes live with no stub; with any later kind stubbed (none since C9: gantry and engine are real, as crown and deck since C8) every plant
//   instance is a real build.
// PL1 (D3 §8.1) mill/beam/pump: every posed GL group equals its SVG group (the writer's transform within the part's
//   drawing, to the writer's rounding) for s over a turn; rod lengths constant (|pin − crosshead| = L ± .01, every joint closes); pistons inside bores.
// PL2 (D3 §8.1) vessel/pipe (alone and in the boiler unit): needle, water frame, safety lever and pulse frame equal their
//   SVG groups as the part steps; the water's top lies on the writer's tilted line (level, slosh), the lever lifts hv, the
//   pulses are the SVG's dashes at pose.off clipped to the window. PL2b throttle and ram (C9's) as PL1. PL2c the gauge face
//   draws pressureDial's red line, ticks and numerals, and redraws when a recolour changes its tokens.
// PL3 steam stays SVG: the .pl-steam visible rule; plant puffs sit inside marked parts.
// PLB budget: every plant mesh between −depth and +stack in its part's px (§3, §6.4); posed groups in front of z = 0.
// A check that ran no case fails; the run fails if any check fails or none ran.
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
const require = createRequire(import.meta.url);
let cssText;

const DIR = process.env.JSDOM_DIR ?? process.cwd(), pub = new URL("../public/", import.meta.url);
const { JSDOM } = createRequire(`${DIR}/`)("jsdom");
const THREE = await import(pathToFileURL(`${DIR}/node_modules/three/build/three.module.js`));
const W3 = await import(new URL("works3d.js", pub)), EN = await import(new URL("plant3d-engines.js", pub)), VE = await import(new URL("plant3d-vessels.js", pub));
const PL = await import(new URL("plant.js", pub)), { pressureDial } = await import(new URL("svg.js", pub));
const { createBackdrop } = await import(new URL("backdrop.js", pub));
const { works: W, three: T3, plant: P } = await import(new URL("cfg.js", pub));
const { TAU, RAD } = await import(new URL("svg.js", pub));

let failed = 0, ran = 0;
function check(name, fn) {
  try { const n = fn(); if (!n) throw new Error("ran no case"); ran++; console.log(`PASS ${name} (${n})`); }
  catch (e) { failed++; console.log(`FAIL ${name}: ${e.message}`); }
}
const ok = (c, m) => { if (!c) throw new Error(m); };
const near = (a, b, e = 1e-6) => Math.abs(a - b) <= e;

const TOKENS = { "--bg": "#111c18", "--bg-deep": "#0a120f", "--brass": "#c9a24a", "--brass-hi": "#f1d894", "--brass-lo": "#6e531f",
  "--copper": "#b8693e", "--copper-lo": "#6a361c", "--steel": "#8a9692", "--steel-lo": "#3b4643", "--iron": "#1c2622", "--iron-hi": "#3a4541", "--iron-lo": "#0f1512",
  "--paper": "#f1e6c9", "--ink": "#24150a", "--wk-red": "#b3262c", "--wk-steam": "#e8e2d2" };
const ENGINES = Object.keys(EN.BUILDERS), VESSELS = Object.keys(VE.BUILDERS), PLANT = [...ENGINES, ...VESSELS];
class Renderer { constructor() { this.renders = 0; } setSize() {} setPixelRatio() {} render() { this.renders++; } setRenderTarget() {} clear() {} clearDepth() {} setClearColor() {} dispose() {} }

function view(vw, vh) {
  const dm = new JSDOM(`<!doctype html><html data-motion="3d"><body><main></main></body></html>`), win = dm.window, doc = win.document;
  for (const [k, v] of Object.entries(TOKENS)) doc.documentElement.style.setProperty(k, v);
  win.ResizeObserver = class { observe() {} disconnect() {} };
  const svg = doc.createElementNS("http://www.w3.org/2000/svg", "svg"), canvas = doc.createElement("canvas");
  svg.setAttribute("class", "works"); doc.body.append(canvas, svg);
  Object.defineProperty(canvas, "clientWidth", { get: () => vw }); Object.defineProperty(canvas, "clientHeight", { get: () => vh });
  const bd = createBackdrop(svg); bd.build(vw, vh);
  const renderer = new Renderer(), v = W3.createWorks3d({ THREE, canvas, renderer, backdrop: bd, doc, win });
  v.ctx.env = () => null; // PMREM needs WebGL
  const move = y => { bd.draw({ t: 10, dt: 1 / 60, y, vel: 300, vh, vw, still: false }, { focus: .4, plays: [] }); v.draw(); for (const sc of Object.values(v.scenes)) sc.updateMatrixWorld(true); };
  const roots = () => Object.values(v.scenes).flatMap(sc => { const out = []; sc.traverse(o => { if (o.userData?.parts && o.userData.twin) out.push(o); }); return out; });
  // A standalone build of placed plant part p (root at the origin), as works3d builds it.
  const build = p => { const kind = W3.kindOf(p.i);
    const b = BUILT[kind].build(v.ctx, { kind, at: "part", item: p, key: `p${p.i}`, copy: "t0" }); b.root.updateMatrixWorld(true); return { kind, ...b }; };
  return { doc, svg, bd, v, move, roots, renderer, build };
}
const BUILT = { ...EN.BUILDERS, ...VE.BUILDERS };
const plantOf = (bd, kinds) => bd.state.built.placed.filter(p => kinds.includes(W3.kindOf(p.i)));

// ---- SVG transform chains (y down) as 2×3 [a, b, c, d, e, f] ----
const mul = (m, n) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
function parse(t = "") {
  let m = [1, 0, 0, 1, 0, 0];
  for (const [, f, args] of t.matchAll(/(\w+)\(([^)]*)\)/g)) {
    const a = args.trim().split(/[\s,]+/).map(Number);
    if (f === "translate") m = mul(m, [1, 0, 0, 1, a[0], a[1] ?? 0]);
    else if (f === "rotate") { const r = a[0] * RAD, c = Math.cos(r), s = Math.sin(r); m = mul(m, [c, s, -s, c, 0, 0]); }
    else if (f === "scale") m = mul(m, [a[0], 0, 0, a[1] ?? a[0], 0, 0]);
    else throw new Error(`transform ${f}`);
  }
  return m;
}
const apply = (m, [x, y]) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
// The SVG group of writer key `key`: the chain from the part's drawing (inside #wk-p<i>) to it, with its own transform the
// writer's string for s.
function svgChain(svg, i, key, own) {
  const el = svg.querySelector(`#wk-p${i} [data-wk="${key}"]`);
  ok(el, `no SVG group ${key}`);
  const up = [];
  for (let a = el.parentNode; a && a.id !== `wk-p${i}`; a = a.parentNode) up.unshift(a.getAttribute("transform") ?? "");
  return [...up, own].reduce((m, t) => mul(m, parse(t)), [1, 0, 0, 1, 0, 0]);
}
const inv = o => o.matrixWorld.clone().invert();
const local = (root, obj, p = [0, 0, 0]) => new THREE.Vector3(...p).applyMatrix4(obj.matrixWorld).applyMatrix4(inv(root));
// Every transform writer of the part vs its GL group (parts.groups by the key's last name): three points (0 and 10 px out)
// to the writers' own rounding: fx keeps .01 px (± .005), deg .001° (≤ 1e-4 px at 10 px).
const TOL = .006;
function parity(r, p, inst, s) {
  let n = 0;
  for (const [key, attr, f] of p.part.writers) {
    if (attr !== "transform") continue;
    const name = key.split(".").at(-1), g = inst.root.userData.parts.groups[name];
    ok(g, `${p.label}: no GL group for ${key}`);
    const M = svgChain(r.svg, p.i, key, f(s));
    for (const q of [[0, 0], [10, 0], [0, 10]]) {
      const [x, y] = apply(M, q), v = local(inst.root, g, [q[0], -q[1], 0]);
      ok(near(v.x, x, TOL) && near(v.y, -y, TOL), `${p.label} ${key} at ${q}: GL ${v.x.toFixed(4)}, ${(-v.y).toFixed(4)} vs SVG ${x.toFixed(4)}, ${y.toFixed(4)}`);
    }
    n++;
  }
  return n;
}
const turn = (drive, k = 36) => Array.from({ length: k }, (_, j) => ({ y: 0, run: (j / k) * TAU / (drive.k || 1), still: false, t: 10 + j / 60, dt: 1 / 60, vs: 0, acc: 0 }));
const boxIn = (root, m) => { const b = new THREE.Box3(); m.geometry.computeBoundingBox(); b.copy(m.geometry.boundingBox).applyMatrix4(m.matrixWorld.clone().premultiply(inv(root))); return b; };

// Builders live from the table: everything not built yet is a stub, so passes go live.
// D3 C8: the set pieces (crown, deck) are real now (three-gears.js BUILDERS through works3d.js's hook), so only C9's are stubbed.
const SETS = Object.keys((await import(new URL("three-gears.js", pub))).BUILDERS);
// D3 C9: gantry and engine are real too (engine3d.js BUILDERS), so nothing is stubbed now; LATER stays for a kind added later.
const GANTRY = Object.keys((await import(new URL("engine3d.js", pub))).BUILDERS);
const LATER = [...new Set([...W.plant.map(p => p.make), "mill", ...W.sets.map(p => p.make), "gantry", "engine"])].filter(k => !PLANT.includes(k) && !SETS.includes(k) && !GANTRY.includes(k) && !["train", "flywheel", "pipes"].includes(k));

check("PL0 load: works3d.js's C6 and C7 hooks register mill, beam, pump, vessel, pipe, boiler (needs mill), throttle and ram at import, so the far pass (trains 0, 1, pipes, beam) is live at 1280 with no stub (with C8's crown and deck, mid and near too), gantry and engine too since C9; with any later kind stubbed (none now), every plant instance is a real build with its part's label", () => {
  ok(PLANT.every(k => { const c = W3.contents({ placed: [], pipes: [] }); c.far = [{ kind: k }]; return W3.livePasses(c)[0] === "far"; }), "a plant kind is not registered");
  ok(VE.BUILDERS.boiler.needs?.join() === "mill", "boiler does not need mill");
  const r = view(1280, 800); r.move(300);
  ok(r.v.live.join() === "far,mid,near,gantry,engine", `no stubs: live ${r.v.live}`); // D3 C8: the sets make mid and near live; C9: gantry and engine
  const beams = r.roots().filter(o => o.userData.label === "works · beam engine");
  ok(beams.length === 4 && beams.every(o => o.userData.parts.groups?.beam), `${beams.length} beam engines`);
  const offs = LATER.map(k => W3.register(k, { build: () => ({ root: new THREE.Group() }) }));
  try {
    let n = 0;
    for (const [vw, vh] of [[1280, 800], [390, 844]]) {
      const q = view(vw, vh); q.move(500);
      ok(["far", "mid", "near"].every(p => q.v.live.includes(p)), `${vw}: live ${q.v.live}`);
      for (const p of plantOf(q.bd, PLANT)) {
        const set = q.roots().filter(o => o.userData.twin.id === `wk-p${p.i}`);
        ok(set.length === 4 && set.every(o => o.userData.label === p.label && Object.keys(o.userData.parts.groups).length && o.children.length), `${vw} ${p.label}: ${set.length} builds`);
        n++;
      }
    }
    ok(n >= W.plant.filter(p => p.x !== null).length, `${n} plant parts placed`);
    return `${n} plant parts placed (1280 + 390)`;
  } finally { offs.forEach(f => f()); }
});

check("PL1 mill/beam/pump (and the boiler's mill) over a turn: every posed GL group equals its SVG group (the writer's own transform for s within the part's drawing, 3 points to the writer's rounding, .006 px); every joint closes and rod lengths stay constant (|pin − crosshead| = L ± .01); pistons stay inside their bores", () => {
  let n = 0, groups = 0, joints = 0;
  for (const [vw, vh] of [[1280, 800], [390, 844]]) {
    const r = view(vw, vh); r.move(200);
    const ps = plantOf(r.bd, [...ENGINES, "boiler"]);
    ok(ps.length, `${vw}: no engine shown`);
    for (const p of ps) {
      const inst = r.build(p), kind = W3.kindOf(p.i), { joints: J, bores } = inst.root.userData.parts;
      for (const s of turn(P[kind === "boiler" ? "mill" : kind].drive)) {
        inst.pose(s); inst.root.updateMatrixWorld(true);
        groups += parity(r, p, inst, s);
        for (const [a, b, L] of J) {
          const d = local(inst.root, a).distanceTo(local(inst.root, b));
          ok(near(d, L, .01), `${p.label}: joint ${L ? `length ${d.toFixed(4)} vs ${L}` : `gap ${d.toFixed(4)}`} at run ${s.run.toFixed(3)}`);
          joints++;
        }
        for (const { piston, cyl, axis } of bores) {
          const pb = boxIn(inst.root, piston), cb = boxIn(inst.root, cyl);
          ok(pb.min[axis] >= cb.min[axis] - 1e-6 && pb.max[axis] <= cb.max[axis] + 1e-6, `${p.label}: piston ${pb.min[axis].toFixed(2)}..${pb.max[axis].toFixed(2)} outside the bore ${cb.min[axis].toFixed(2)}..${cb.max[axis].toFixed(2)}`);
        }
        n++;
      }
      ok(J.some(j => j[2] > 0), `${p.label}: no rod length measured`);
    }
  }
  return `${n} poses, ${groups} group parities, ${joints} joints`;
});

const SVGNS = "http://www.w3.org/2000/svg";
// Frames that move the receiver (pressure over the valve's set, then off; sloshing acceleration) and turn the pipe's run.
const frames = (n = 180) => Array.from({ length: n }, (_, j) => ({ y: 0, run: j * .21, still: false, t: 10 + j / 60, dt: 1 / 60, vs: j < 140 ? 3000 : 0, acc: 900 * Math.sin(j / 5), job: {}, sleeve: 0 }));
const subsOf = (inst, kind) => kind === "boiler" ? inst.root.userData.parts.items.map(o => o.userData.parts) : [inst.root.userData.parts];

check("PL2 vessel and pipe (alone and in the boiler house) as the part steps: needle, water frame, safety lever and pulse frame equal their SVG groups (writer's rounding); the water's top vertices lie on the writer's line (level, tilted phi) to 1e-6; the lever lifts the valve (its arm point) hv; each pulse is the SVG dash at pose.off (path start, dasharray, window clip read from the DOM) to .006 px", () => {
  let n = 0, tilt = 0, lift = 0, cut = 0;
  const offs = new Set();
  for (const [vw, vh] of [[1280, 800], [390, 844]]) {
    const r = view(vw, vh); r.move(100);
    const ps = plantOf(r.bd, ["vessel", "pipe", "boiler"]);
    ok(ps.length, `${vw}: no vessel or pipe shown`);
    for (const p of ps) {
      const kind = W3.kindOf(p.i), inst = r.build(p), subs = subsOf(inst, kind);
      p.part.reset?.();
      for (const s of frames()) {
        p.part.step?.(s); inst.pose(s); inst.root.updateMatrixWorld(true);
        parity(r, p, inst, s);
        const poses = kind === "boiler" ? p.part.poseOf(s) : [p.part.poseOf(s)];
        subs.forEach((sp, j) => {
          const q = poses[j];
          if (sp.water) { // receiver
            const wf = sp.groups.water, pos = sp.water.geometry.attributes.position;
            for (const t of sp.top) {
              const v = new THREE.Vector3().fromBufferAttribute(pos, t).applyMatrix4(sp.water.matrixWorld).applyMatrix4(inv(wf));
              ok(Math.abs(v.y) < 1e-6, `${p.label}: water top ${v.y} off the line (level ${q.level}, phi ${q.phi})`);
            }
            const Q = PL.vessel("x").geo.Q, tip = local(inst.root, sp.groups.lever, [P.vessel.valve.arm, 0, 0]);
            ok(near(tip.y, -Q[1] + q.hv, 1e-9), `${p.label}: lever end ${tip.y} vs ${-Q[1] + q.hv}`);
            tilt += Math.abs(q.phi) > .5; lift += q.hv > .5;
          }
          if (sp.pulses) { // pipe: the SVG's own dash pattern and clip
            const key = p.part.writers.find(w => w[0].endsWith(`${kind === "boiler" ? "p" : ""}.flow`))[0], el = r.svg.querySelector(`#wk-p${p.i} [data-wk="${key}"]`);
            const path = el.querySelector("path"), [x0, x1] = /M(-?[\d.]+) 0H(-?[\d.]+)/.exec(path.getAttribute("d")).slice(1).map(Number);
            const [dash, gap] = path.getAttribute("stroke-dasharray").split(" ").map(Number), clip = r.svg.querySelector(`#${key.split(".")[0]}-flow rect`);
            const c0 = +clip.getAttribute("x"), c1 = c0 + +clip.getAttribute("width");
            let shown = 0;
            sp.pulses.forEach((m, k) => {
              const a = Math.max(c0, x0 + k * (dash + gap) + q.off), b = Math.min(c1, x1, x0 + k * (dash + gap) + q.off + dash);
              ok(m.visible === b > a, `${p.label}: pulse ${k} visible ${m.visible}, dash ${a}..${b}`);
              if (b > a) { ok(near(m.position.x - m.scale.x / 2, a, TOL) && near(m.position.x + m.scale.x / 2, b, TOL), `${p.label}: pulse ${k} ${m.position.x - m.scale.x / 2}..${m.position.x + m.scale.x / 2} vs ${a}..${b}`); shown++; cut += b - a < dash - 1e-9; }
            });
            ok(shown >= 2, `${p.label}: ${shown} pulses in the window`);
            offs.add(q.off.toFixed(2));
          }
        });
        n++;
      }
    }
  }
  ok(tilt && lift && offs.size > 20 && cut, `nothing moved: tilt ${tilt}, lift ${lift}, ${offs.size} offsets, ${cut} clipped pulses`);
  return `${n} frames (tilted ${tilt}, lifted ${lift}, ${offs.size} pulse offsets, ${cut} clipped)`;
});

check("PL2b throttle and ram (C9's gantry, built on their own SVG): bell, rod, fly valve and ram head equal their SVG groups over the sleeve's lift and the ram's stroke; the throttle's joints close (rod lr), the ram's piston stays in its bore", () => {
  const r = view(1280, 800);
  let n = 0;
  for (const [kind, part] of [["throttle", PL.throttle("tq")], ["ram", PL.ram("rq", { ...P.ram, stroke: 20, name: "ram" })]]) {
    const host = r.doc.createElementNS(SVGNS, "g"); host.id = "wk-p99"; host.innerHTML = part.svg; r.svg.append(host);
    const inst = BUILT[kind].build(r.v.ctx, { kind, at: "gantry", item: { part }, key: kind, copy: "" }), { joints, bores } = inst.root.userData.parts;
    for (let j = 0; j <= 24; j++) {
      const s = { still: false, sleeve: 7 * j / 24, job: { ram: j / 24 }, y: 0, run: 0, t: 0, dt: 0 };
      inst.pose(s); inst.root.updateMatrixWorld(true);
      n += parity(r, { part, i: 99, label: kind }, inst, s);
      for (const [a, b, L] of joints) { const d = local(inst.root, a).distanceTo(local(inst.root, b)); ok(near(d, L, .01), `${kind}: joint ${d} vs ${L}`); }
      for (const { piston, cyl, axis } of bores) { const pb = boxIn(inst.root, piston), cb = boxIn(inst.root, cyl); ok(pb.min[axis] >= cb.min[axis] - 1e-6 && pb.max[axis] <= cb.max[axis] + 1e-6, `${kind}: piston outside its bore`); }
    }
    ok(kind === "ram" ? bores.length : joints.length === 3, `${kind}: nothing measured`);
    host.remove();
  }
  return `${n} group parities`;
});

check("PL2c gauge face: on a canvas it draws pressureDial's red line (same arc ends), majors and minors (same count), numerals and unit (same text) in the tokens' colours; a recolour redraws it once, an unchanged pose does not; with no 2D canvas the face is plain paper", () => {
  const r = view(1280, 800), calls = [], st = {};
  const c2 = new Proxy(st, { get: (t, k) => k in t ? t[k] : (...a) => calls.push({ f: k, a, stroke: t.strokeStyle, fill: t.fillStyle }), set: (t, k, v) => (t[k] = v, true) });
  const fake = { width: 0, height: 0, getContext: () => c2 }, ctx = { ...r.v.ctx, canvas: size => (fake.width = fake.height = size, fake) };
  const part = PL.vessel("vq"), inst = BUILT.vessel.build(ctx, { kind: "vessel", at: "x", item: { part }, key: "v", copy: "" }), face = inst.root.userData.parts.face;
  ok(face.canvas === fake && face.draws === 1, `canvas ${!!face.canvas}, ${face.draws} draws`);
  const svgDial = pressureDial(P.vessel.gauge, W.gauge, P.vessel.valve.set);
  const [sx, sy, , , ex, ey] = /class="dial-red"[^>]*d="M(-?[\d.]+) (-?[\d.]+)A(-?[\d.]+) (-?[\d.]+) 0 [01] 1 (-?[\d.]+) (-?[\d.]+)"/.exec(svgDial).slice(1).map(Number).filter((_, j) => j !== 2 && j !== 3).flatMap((v, j, all) => j === 1 ? [v, 0, 0] : [v]);
  const red = calls.find(c => c.f === "arc" && c.stroke === ctx.mat("--wk-red").color.getStyle());
  ok(red, "no red arc in --wk-red");
  const same = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) < 2e-3;
  ok(same(red.a[3], Math.atan2(sy, sx)) && same(red.a[4], Math.atan2(ey, ex)), `red arc ${red.a[3]}..${red.a[4]} vs SVG ${Math.atan2(sy, sx)}..${Math.atan2(ey, ex)}`);
  const ticks = calls.filter(c => c.f === "moveTo").length, svgTicks = [...svgDial.matchAll(/class="dial-tick[^"]*" d="([^"]*)"/g)].reduce((k, m) => k + (m[1].match(/M/g) ?? []).length, 0);
  ok(ticks === svgTicks && ticks > 0, `${ticks} ticks vs SVG ${svgTicks}`);
  const texts = calls.filter(c => c.f === "fillText").map(c => c.a[0]), svgTexts = [...svgDial.matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map(m => m[1]);
  ok(texts.join() === svgTexts.join() && calls.filter(c => c.f === "fillText").every(c => c.fill === ctx.mat("--ink").color.getStyle()), `text ${texts} vs ${svgTexts}`);
  inst.pose({ still: true }); ok(face.draws === 1, "redrawn with no change");
  ctx.mat("--ink").color.set("#123456"); inst.pose({ still: true });
  ok(face.draws === 2 && calls.filter(c => c.f === "fillText").at(-1).fill === ctx.mat("--ink").color.getStyle(), `recolour: ${face.draws} draws`);
  const plain = BUILT.vessel.build(r.v.ctx, { kind: "vessel", at: "x", item: { part }, key: "v2", copy: "" }).root.userData.parts.face;
  ok(plain.canvas === null && plain.mat.color.getStyle() === r.v.ctx.mat("--paper").color.getStyle(), "no plain face without a canvas");
  return `${ticks} ticks, ${texts.length} texts, red arc, recolour`;
});

check("PL3 steam stays SVG (§1): backdrop.css shows .pl-steam in 3D (visible inside its hidden, marked part group, CSS 2.1 §11.2); every plant puff sits in a GL-marked part at 1280 with the plant passes live", () => {
  const css = (cssText ??= require("node:fs").readFileSync(new URL("backdrop.css", pub), "utf8"));
  ok(/html\[data-motion="3d"\] \.works \.pl-steam\s*\{\s*visibility:\s*visible;?\s*\}/.test(css), "no visible rule for .pl-steam");
  const offs = LATER.map(k => W3.register(k, { build: () => ({ root: new THREE.Group() }) }));
  try {
    const r = view(1280, 800); r.move(400);
    const puffs = [...r.svg.querySelectorAll(".pl-steam")];
    ok(puffs.length && puffs.every(el => el.closest("[data-gl]") && !el.hasAttribute("data-gl")), `${puffs.length} puffs, unmarked ${puffs.filter(el => !el.closest("[data-gl]")).length}`);
    return `${puffs.length} puffs over marked parts`;
  } finally { offs.forEach(f => f()); }
});

check("PLB budget: every plant mesh lies between −depth and +stack in its part's px (riders ≤ three.stack, §3); posed groups stand in front of z = 0, and an engine's static drawing behind it (2D draw order)", () => {
  let n = 0;
  for (const [vw, vh] of [[1280, 800], [390, 844]]) { const r = view(vw, vh); r.move(0);
  for (const p of plantOf(r.bd, PLANT)) {
    const inst = r.build(p), G = inst.root.userData.parts.groups, moving = new Set();
    for (const g of Object.values(G)) g.traverse(o => moving.add(o));
    let statFront = -Infinity, moveFront = Infinity;
    inst.root.traverse(m => {
      if (!m.isMesh) return;
      const b = boxIn(inst.root, m);
      ok(b.max.z <= T3.stack + 1e-6 && b.min.z >= -T3.depth - 1e-6, `${p.label}: mesh z ${b.min.z.toFixed(3)}..${b.max.z.toFixed(3)}`);
      if (moving.has(m)) moveFront = Math.min(moveFront, b.max.z); else statFront = Math.max(statFront, b.max.z);
      n++;
    });
    ok(moveFront > 0 && (!ENGINES.includes(W3.kindOf(p.i)) || statFront <= 1e-9), `${p.label}: static front ${statFront}, lowest moving front ${moveFront}`);
  } }
  return `${n} meshes`;
});

console.log(failed ? `${failed} FAILED, ${ran} passed` : `all ${ran} passed`);
process.exit(failed || !ran ? 1 : 0);
