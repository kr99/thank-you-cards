// D3 checks (design/D3.md §8.1) for C1 (Motion 3D / 2D / Off: M1–M7), C2 (pose seam P1, Off freeze M8), C3 (GL kit: K1–K5,
// L1, plus K6 placement and GL1 glint, added with C3), C8 (set pieces: S1 crown, S2 deck), plus PR1.
// Run from /home/user: JSDOM_DIR=/home/user PRIVATE_TERMS="<comma-separated terms>" node <abs path>/checks/three-card.check.mjs
// With no argument it runs every mode in its own process (card.js is a module, imported once per process) and fails any
// mode that ran no check. The whole-card modes run on a temp copy of public/ whose three-gears.js is a wrapper
// (fixtures/three-card/): hasWebGL and the three.js import come from globalThis.__t3, so jsdom (no WebGL) can drive them.
// Layout is mocked as in smoke-v4 (rects, rAF on a fake clock, matchMedia, ResizeObserver). C1 mounts a renderer only;
// what it draws is C3's, so these checks spy the fake THREE.WebGLRenderer (made, disposed). C3: the "three.js" the card loads is
// the npm copy of cfg three.version (JSDOM_DIR/node_modules/three) with that fake WebGLRenderer in place of the real one.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const MODES = {
  unit: "node: P1 pose parity, M8 backdrop freeze, M7 CSS, K1–K6, GL1, S1, S2, RG1, RG3, RG3b, PR1 privacy", gl: "WebGL + three.js load: M1, M3, M4, M5, M6, M7, M8, L1, RG0, RG0b",
  nogl: "no WebGL: M2 (2D + note.gl)", load: "three.js fails to load, then loads on a later 3D press: M2 (note.load), retry",
  reduced: "reduced motion: M2 (starts Off, rest pose, no load)", pending: "a pending load: M5 (last press wins, one import)"
};
const here = new URL(".", import.meta.url), realPub = new URL("../public/", here);
const mode = process.argv[2];
let failed = 0, ran = 0;
function check(name, fn) {
  try { const note = fn(); ran++; console.log(`PASS ${name}${note ? ` (${note})` : ""}`); }
  catch (e) { failed++; console.log(`FAIL ${name}: ${e.message}`); }
}
async function acheck(name, fn) {
  try { const note = await fn(); ran++; console.log(`PASS ${name}${note ? ` (${note})` : ""}`); }
  catch (e) { failed++; console.log(`FAIL ${name}: ${e.message}`); }
}
const ok = (cond, msg) => { if (!cond) throw new Error(msg); };

if (!mode) { // ---- driver ----
  let bad = 0;
  for (const m of Object.keys(MODES)) {
    // A mode that hangs (a broken card.js in gl mode) fails at the timeout instead of hanging the suite (critique impl-D3-C1C2).
    const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url), m], { encoding: "utf8", env: process.env, timeout: 60000 });
    process.stdout.write(`\n== ${m}: ${MODES[m]}\n${r.stdout ?? ""}${r.stderr ?? ""}`);
    const n = (r.stdout?.match(/^PASS/gm) ?? []).length;
    if (r.error || r.signal) process.stdout.write(`FAIL ${m}: did not finish (${r.error?.code ?? r.signal})\n`);
    if (!n) process.stdout.write(`FAIL ${m}: ran no checks (exit ${r.status})\n`);
    if (r.status !== 0 || !n || r.error || r.signal) bad++;
  }
  console.log(bad ? `\n${bad} mode(s) FAILED` : "\nall three-card modes passed");
  process.exit(bad ? 1 : 0);
}

const { JSDOM, VirtualConsole } = createRequire(`${process.env.JSDOM_DIR ?? process.cwd()}/`)("jsdom");
const THREE = await import(pathToFileURL(`${process.env.JSDOM_DIR ?? process.cwd()}/node_modules/three/build/three.module.js`));
// A WebGLRenderer stand-in (jsdom has no WebGL): it logs the calls the GL view makes. T: the counters the card checks read.
function fakeRenderer(T = {}) {
  return class WebGLRenderer {
    constructor({ canvas } = {}) { T.made = (T.made ?? 0) + 1; T.last = this; this.canvas = canvas; this.log = []; this.renders = 0; }
    dispose() { T.disposed = (T.disposed ?? 0) + 1; }
    setSize(w, h) { this.log.push("setSize"); this.size = [w, h]; } setPixelRatio(d) { this.dpr = d; }
    render() { this.log.push("render"); this.renders++; } setRenderTarget(t) { this.rt = t; } clear() {} clearDepth() {} setClearColor() {}
    // D3 C8: the set pieces make mid and near live in the card, so works3d draws an environment (three's PMREMGenerator,
    // three.module.js:2853): the calls it makes on its renderer, as no-ops.
    getClearColor(c) { return c.setRGB(0, 0, 0); } getClearAlpha() { return 0; } getRenderTarget() { return this.rt ?? null; } compile() {}
    get coordinateSystem() { return THREE.WebGLCoordinateSystem; } getActiveCubeFace() { return 0; } getActiveMipmapLevel() { return 0; }
    get xr() { return { enabled: false }; } setViewport() {} setScissor() {} setScissorTest() {}
  };
}

// ======================= unit (node + a jsdom svg) =======================
if (mode === "unit") {
  const { trace } = await import(new URL("fixtures/three-card/pose-trace.mjs", here));
  await acheck("P1 pose parity: every plant/set part's writer strings over 200 seeded s (still frames among them) equal the pre-C2 fixture; each part has poseOf", async () => {
    const want = JSON.parse(fs.readFileSync(new URL("fixtures/three-card/poses.json", here), "utf8")), got = await trace(realPub);
    const keys = Object.keys(want);
    ok(keys.length === 11 && keys.every(k => want[k].length === 200), "fixture is not 11 parts × 200 frames");
    for (const k of keys) { const i = want[k].findIndex((h, j) => h !== got[k][j]); ok(i < 0, `${k}: frame ${i} differs`); }
    const { MAKE } = await import(new URL("plant.js", realPub));
    for (const [k, f] of Object.entries(MAKE)) { const p = k === "pipe" ? f("x", [[0, 0], [50, 0]]) : f("x"); ok(typeof p.poseOf === "function", `${k}: no poseOf`); }
    return `${keys.length} parts × 200 frames`;
  });

  const dom = new JSDOM(`<!doctype html><body><main></main></body>`);
  const { createBackdrop } = await import(new URL("backdrop.js", realPub)), { works: W } = await import(new URL("cfg.js", realPub));
  const rig = (vw, vh) => {
    const svg = dom.window.document.createElementNS("http://www.w3.org/2000/svg", "svg");
    dom.window.document.body.append(svg);
    const bd = createBackdrop(svg); bd.build(vw, vh);
    const rot = k => +/^rotate\((-?[\d.]+)\)$/.exec(svg.querySelector(`[data-wk="${k}"]`).getAttribute("transform"))[1];
    return { svg, bd, rot, frame: o => ({ t: 10, dt: 1 / 60, y: 0, vel: 0, vh, vw, still: false, ...o }) };
  };
  check("M8 backdrop: Off after a moving frame keeps run, idle phases, gantry and every drawn transform; vs 0, the governor held; on again the governor eases down exactly as if the scroll had just stopped (a twin with no Off); a still frame with no moving frame is the rest pose", () => {
    const r = rig(1280, 800), twin = rig(1280, 800), plays = [{ i: 0, kind: "crank", p: .1, t0: 1, bed: [640, 500], top: 300 }];
    let t = 1, y = 0;
    for (let i = 0; i < 90; i++) { t += 1 / 60; y += 30; for (const q of [r, twin]) q.bd.draw(q.frame({ t, y, vel: 1800 }), { focus: .4, plays }); }
    const moving = r.svg.innerHTML, st0 = r.bd.state, run0 = st0.run, gst0 = JSON.stringify(st0.gst), arm0 = r.rot("armL"), needle0 = r.rot("needle");
    ok(needle0 > -135 && arm0 > W.governor.phi[0] + 1, `not moving: needle ${needle0}, arm ${arm0}`);
    r.bd.draw(r.frame({ t: t + 5, dt: 0, y: y + 900, still: true }), { focus: 0, plays: [] });
    const st1 = r.bd.state;
    ok(r.svg.innerHTML === moving, "the Off frame changed the drawing");
    ok(st1.run === run0 && JSON.stringify(st1.gst) === gst0 && st1.vs === 0 && st1.hold > 0, `run ${st1.run} vs ${run0}, vs ${st1.vs}, hold ${st1.hold}`);
    for (let i = 0; i < 30; i++) r.bd.draw(r.frame({ t: t + 6 + i, dt: 0, y: 5000, still: true }), { focus: 1, plays: [] });
    ok(r.svg.innerHTML === moving, "more Off frames changed the drawing");
    // on again, scroll still: the flywheel stays (vs eases from 0 toward 0), the governor eases down, step by step
    let arm = arm0, worst = 0;
    for (let i = 0; i < 120; i++) {
      r.bd.draw(r.frame({ t: t + 40 + i / 60, y, vel: 0 }), { focus: .4, plays });
      twin.bd.draw(twin.frame({ t: t + (i + 1) / 60, y, vel: 0 }), { focus: .4, plays });
      const a = r.rot("armL"); ok(a <= arm + 1e-9, `arm rose at frame ${i}`); worst = Math.max(worst, arm - a); arm = a;
      ok(a === twin.rot("armL") && r.rot("needle") === twin.rot("needle"), `frame ${i}: governor ${a} / needle ${r.rot("needle")} vs the twin's ${twin.rot("armL")} / ${twin.rot("needle")}`);
    }
    ok(r.bd.state.run === run0, "the flywheel moved with no scroll after Off");
    ok(Math.abs(arm - W.governor.phi[0]) < 1e-3 && r.rot("needle") === -135, `not down after 2 s: arm ${arm}`);
    const q = rig(1280, 800);
    q.bd.draw(q.frame({ still: true, dt: 0, y: 700 }), { focus: 0, plays: [] });
    ok(q.rot("needle") === -135 && Math.abs(q.rot("armL") - W.governor.phi[0]) < 1e-3 && q.bd.state.s === null, "the first still frame is not the rest pose");
    return `held arm ${arm0.toFixed(1)}°, largest drop ${worst.toFixed(2)}°/frame`;
  });
  check("M8 placement exposed for the 3D view: built.placed (one per shown part: translate, scale, mirror dy, label) and built.pipes (wide only)", () => {
    for (const [vw, vh, pipes] of [[1280, 800, true], [390, 844, false]]) {
      const r = rig(vw, vh), b = r.bd.state.built, labels = [...r.svg.querySelectorAll(".wk-layer [data-label]")].filter(g => !g.dataset.wk).map(g => g.dataset.label).sort();
      ok(b.placed.length && JSON.stringify(b.placed.map(p => p.label).sort()) === JSON.stringify(labels) && b.placed.every(p => [p.ox, p.y, p.s, p.dy].every(Number.isFinite)), `${vw}: placed ${b.placed.map(p => p.label)} vs ${labels}`);
      for (const p of b.placed) { const g = r.svg.querySelector(`#wk-p${p.i}`); ok(g?.getAttribute("transform").startsWith(`translate(${p.ox.toFixed(2)}`), `${p.label}: ${g?.getAttribute("transform")} vs ox ${p.ox}`); }
      ok(pipes ? b.pipes.length === W.pipes.length : b.pipes.length === 0, `${vw}: ${b.pipes.length} pipes`);
    }
  });

  check("M8c Off then a rebuild at a new size: the still frame is the new size's rest pose (no gantry posed for the old geometry); the puff is paused in Off, not dropped", () => {
    const r = rig(390, 844), plays = [{ i: 0, kind: "crank", p: .1, t0: 1, bed: [195, 500], top: 300 }];
    let t = 1;
    for (let i = 0; i < 90; i++) { t += 1 / 60; r.bd.draw(r.frame({ t, y: 30 * i, vel: 1800 }), { focus: .4, plays }); }
    const trolley = () => r.svg.querySelector('[data-wk="gn-trolley"]').getAttribute("transform");
    r.bd.draw(r.frame({ t: t + 1, dt: 0, still: true }), { focus: 0, plays: [] });
    const frozen = trolley();
    r.bd.build(844, 390); r.bd.draw(r.frame({ t: t + 2, dt: 0, still: true, vw: 844, vh: 390 }), { focus: 0, plays: [] });
    const q = rig(844, 390); q.bd.draw(q.frame({ t: 1, dt: 0, still: true }), { focus: 0, plays: [] });
    const rest = q.svg.querySelector('[data-wk="gn-trolley"]').getAttribute("transform");
    ok(trolley() === rest && r.rot("needle") === -135 && r.bd.state.s === null, `after the rebuild: ${trolley()} vs rest ${rest} (frozen ${frozen})`);
    const css = fs.readFileSync(new URL("backdrop.css", realPub), "utf8");
    for (const k of ["a", "b"]) ok(new RegExp(`html\\.still \\.wk-steam\\.puff-${k} circle \\{ animation: wk-puff-${k} [^}]*!important; animation-play-state: paused !important; \\}`).test(css), `puff-${k} not paused in Off`);
    ok(/html\.still \.wk-steam\[class\*="puff-"\] circle:nth-child\(3\) \{ animation-delay: \.24s !important/.test(css), "delays lost in Off");
    return `frozen ${frozen} -> rest ${rest}`;
  });
  check("L1 CSS: in 3D a [data-gl] twin is visibility: hidden (not display, so getBBox still works) and works label tags stay visible", () => {
    const css = fs.readFileSync(new URL("backdrop.css", realPub), "utf8");
    ok(/html\[data-motion="3d"\] \[data-gl\] \{ visibility: hidden; \}/.test(css) && /html\[data-motion="3d"\] \.works text\.lb-tag \{ visibility: visible; \}/.test(css) && !/\[data-gl\][^{]*\{[^}]*display/.test(css), "rules missing");
  });
  check("M7 print CSS: @media print hides .works3d (!important) and html.printing hides it; the canvas shows only while html[data-motion=3d]", () => {
    const css = fs.readFileSync(new URL("base.css", realPub), "utf8"), print = css.slice(css.indexOf("@media print"));
    ok(/\.works3d\s*\{\s*display:\s*none\s*!important/.test(print), "no print hide rule");
    ok(/html\.printing \.works3d\s*\{\s*display:\s*none/.test(css), "no html.printing hide rule");
    ok(/\.works3d\s*\{[^}]*visibility:\s*hidden/.test(css) && /html\[data-motion="3d"\] \.works3d\s*\{\s*visibility:\s*visible/.test(css), "canvas not hidden outside 3D");
  });

  // ---- C3: the GL kit (kit3d.js, works3d.js) with the npm three and a logging stand-in renderer ----
  const kit = await import(new URL("kit3d.js", realPub)), W3 = await import(new URL("works3d.js", realPub));
  const TG = await import(new URL("three-gears.js", realPub)), { fx, TONE } = await import(new URL("svg.js", realPub));
  const { three: T3, gear: A } = await import(new URL("cfg.js", realPub));
  const KINDS = [...new Set(["train", "flywheel", ...W.plant.map(p => p.make), "mill", "pipes", ...W.sets.map(p => p.make), "gantry", "engine"])];
  // A works rig with its GL view: its own document (svg.works + canvas.works3d), tokens inline on <html>, a stand-in renderer.
  const TOKENS = { "--bg": "#111c18", "--bg-deep": "#0a120f", "--brass": "#c9a24a", "--brass-hi": "#f1d894", "--brass-lo": "#6e531f",
    "--copper": "#b8693e", "--copper-lo": "#6a361c", "--steel": "#8a9692", "--steel-lo": "#3b4643", "--iron": "#1c2622", "--iron-hi": "#3a4541", "--iron-lo": "#0f1512" };
  function view3d(vw, vh, motion = "3d") {
    const dm = new JSDOM(`<!doctype html><html data-motion="${motion}"><body><main></main></body></html>`), win = dm.window, doc = win.document, ro = [];
    for (const [k, v] of Object.entries(TOKENS)) doc.documentElement.style.setProperty(k, v);
    win.ResizeObserver = class { constructor(cb) { ro.push(cb); } observe() {} disconnect() {} };
    const svg = doc.createElementNS("http://www.w3.org/2000/svg", "svg"), canvas = doc.createElement("canvas");
    svg.setAttribute("class", "works"); doc.body.append(canvas, svg);
    Object.defineProperty(canvas, "clientWidth", { get: () => vw }); Object.defineProperty(canvas, "clientHeight", { get: () => vh });
    const bd = createBackdrop(svg); bd.build(vw, vh);
    const R = fakeRenderer(), renderer = new R({ canvas }), v = W3.createWorks3d({ THREE, canvas, renderer, backdrop: bd, doc, win });
    v.ctx.env = () => null; // PMREM needs WebGL; the stand-in has none
    const move = (o = {}) => bd.draw({ t: 10, dt: 1 / 60, y: 300, vel: 600, vh, vw, still: false, ...o }, { focus: .4, plays: [] });
    return { doc, win, svg, canvas, bd, renderer, v, ro, move };
  }
  // Stub builders: each build is logged with its entry; a root with one marker point at local (5, 3, −2) (y up).
  function stubs(kinds = KINDS) {
    const built = [], offs = kinds.map(k => W3.register(k, { build(ctx, e) { const root = new THREE.Group(); built.push({ e, root }); return { root, pose() {}, dispose() {} }; } }));
    return { built, off: () => offs.forEach(f => f()) };
  }
  const near = (a, b, e = 1e-6) => Math.abs(a - b) <= e;
  // D3 C6: the builder files' own tables (works3d.js's hooks register them at import), taken out for "none registered" and
  // put back after; a file not built yet adds nothing.
  const HOOKED = Object.assign({}, ...await Promise.all(["works3d-trains.js", "plant3d-engines.js", "plant3d-vessels.js", "three-gears.js", "engine3d.js"]
    .map(f => import(new URL(f, realPub)).then(m => m.BUILDERS, () => ({})))));
  const bare = () => { for (const k of Object.keys(HOOKED)) W3.register(k, {})(); return () => { for (const [k, b] of Object.entries(HOOKED)) W3.register(k, b); }; };

  check("K1 oblique projection: (x, y, 0) lands on (x, y) px exactly; depth d shows +(d·kx, d·ky); a mirrored group's rim keeps that sign; all again after frame(w2, h2)", () => {
    const cam = kit.camera(THREE), [kx, ky] = kit.obliqueK(), { n, dx, dy } = A.finish.walls;
    ok(near(kx, n * dx / T3.depth, 1e-12) && near(ky, n * dy / T3.depth, 1e-12), `k ${kx}, ${ky}`);
    let pts = 0, seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (const [w, h] of [[1280, 800], [390, 844], [1920, 600]]) {
      kit.frame(THREE, cam, w, h);
      const px = v => { const p = v.clone().project(cam); return [(p.x + 1) / 2 * w, (1 - p.y) / 2 * h]; };
      const g = new THREE.Group(); g.position.set(w, -37, 0); g.scale.x = -1; g.updateMatrixWorld();
      for (let i = 0; i < 40; i++) {
        const x = rnd() * w, y = rnd() * h, d = rnd() * 20, a = px(new THREE.Vector3(x, -y, 0)), b = px(new THREE.Vector3(x, -y, -d));
        ok(near(a[0], x) && near(a[1], y), `${w}×${h}: (${x}, ${y}) -> ${a}`);
        ok(near(b[0] - x, d * kx) && near(b[1] - y, d * ky), `${w}×${h}: depth ${d} -> ${b[0] - x}, ${b[1] - y}`);
        const m0 = px(new THREE.Vector3(x, -y, 0).applyMatrix4(g.matrixWorld)), m1 = px(new THREE.Vector3(x, -y, -d).applyMatrix4(g.matrixWorld));
        ok(near(m1[0] - m0[0], d * kx) && near(m1[1] - m0[1], d * ky), `mirrored: rim ${m1[0] - m0[0]}, ${m1[1] - m0[1]}`);
        pts++;
      }
      const I = cam.projectionMatrix.clone().multiply(cam.projectionMatrixInverse).elements;
      ok(I.every((e, j) => near(e, j % 5 === 0 ? 1 : 0, 1e-9)), "projectionMatrixInverse is not the inverse");
    }
    return `${pts} points at 3 sizes on one camera`;
  });

  check("K2 pass plan from s: far, mid, near (× layer o) -> layers × dim (× narrow) -> gantry × gdim (× narrow) -> engine × engineO; the numbers are the SVG writers' for the same s; a partly live plan keeps the order", () => {
    const css = fs.readFileSync(new URL("backdrop.css", realPub), "utf8"), engO = +/\.wk-engine\s*\{\s*opacity:\s*([\d.]+)/.exec(css)[1];
    ok(engO === T3.engineO, `backdrop.css .wk-engine ${engO} vs cfg three.engineO ${T3.engineO}`);
    let n = 0;
    for (const [vw, vh] of [[1280, 800], [390, 844]]) for (const focus of [0, .37, 1]) {
      const r = rig(vw, vh); r.bd.draw(r.frame({ y: 500, vel: 300 }), { focus, plays: [] });
      const s = r.bd.state.s, steps = kit.plan(s, r.bd.state.built.narrow), at = sel => r.svg.querySelector(sel).getAttribute("opacity");
      ok(steps.map(x => `${x.pass}>${x.into}${x.enc ? "+" : ""}`).join() === "far>layers+,mid>layers+,near>layers+,layers>screen,gantry>screen+,engine>screen+", `order ${steps.map(x => x.pass)}`);
      for (const k of ["far", "mid", "near"]) ok(steps.find(x => x.pass === k).o === +at(`.wk-layer.${k}`), `${k} o`);
      ok(fx(steps[3].o) === at('[data-wk="layers"]') && fx(steps[4].o) === at('[data-wk="gantry"]'), `${vw}, focus ${focus}: layers ${steps[3].o} vs ${at('[data-wk="layers"]')}, gantry ${steps[4].o} vs ${at('[data-wk="gantry"]')}`);
      ok(steps[5].o === engO, "engine o");
      n++;
    }
    const part = kit.plan({ dim: .5, gdim: .5 }, false, ["far", "mid"]).map(x => x.pass).join();
    ok(part === "far,mid,layers", `far+mid live: ${part}`);
    return `${n} frames (2 sizes × 3 focus values)`;
  });

  check("K3 colours: materials and lights take token values when built; a changed token is picked up on the next build, not before", () => {
    const r = view3d(1280, 800), css = k => r.win.getComputedStyle(r.doc.documentElement).getPropertyValue(k).trim();
    ok(css("--copper") === TOKENS["--copper"], `jsdom reads no tokens: "${css("--copper")}"`);
    r.move(); r.v.draw();
    const cu = r.v.ctx.mat("cu"), lo = r.v.ctx.mat("--brass-lo", { roughness: .6 }), hex = m => `#${m.color.getHexString()}`;
    ok(TONE.cu === "--copper" && hex(cu) === TOKENS["--copper"] && hex(lo) === TOKENS["--brass-lo"] && r.v.ctx.mat("cu") === cu, `cu ${hex(cu)}, lo ${hex(lo)}`);
    const hemi = () => r.v.scenes.far.userData.rig.children.find(o => o.isHemisphereLight);
    ok(`#${hemi().color.getHexString()}` === TOKENS["--brass-hi"], "hemisphere colour");
    r.doc.documentElement.style.setProperty("--copper", "#123456"); r.doc.documentElement.style.setProperty("--brass-hi", "#abcdef");
    r.move({ t: 11 }); r.v.draw();
    ok(hex(cu) === TOKENS["--copper"], "picked up before a build");
    r.bd.build(1280, 800); r.move({ t: 12 }); r.v.draw();
    ok(hex(cu) === "#123456" && `#${hemi().color.getHexString()}` === "#abcdef" && hex(lo) === TOKENS["--brass-lo"], `after the build: cu ${hex(cu)}, hemisphere #${hemi().color.getHexString()}`);
  });

  check("K4 live passes: bottom-up and whole; with one kind's builder missing, its pass and every pass above stay SVG; a builder's needs count (boiler needs mill); none registered -> nothing drawn", () => {
    let n = 0;
    for (const [vw, vh] of [[1280, 800], [390, 844]]) {
      const r = rig(vw, vh), st = r.bd.state, c = W3.contents(st.built, st.sets), all = new Set(KINDS);
      ok(W3.livePasses(c, k => all.has(k)).join() === kit.PASSES.join(), `${vw}: all registered -> ${W3.livePasses(c, k => all.has(k))}`);
      for (const [i, p] of kit.PASSES.entries()) for (const kind of new Set(c[p].map(e => e.kind))) {
        const live = W3.livePasses(c, k => k !== kind && all.has(k)), first = kit.PASSES.findIndex(q => c[q].some(e => e.kind === kind));
        ok(live.join() === kit.PASSES.slice(0, first).join(), `${vw}: without ${kind} (pass ${p}): live ${live}`);
        ok(first <= i, "order");
        n++;
      }
    }
    const back = bare(), r = view3d(1280, 800); r.move(); r.v.draw(); // D3 C6: the hooked builders out (the far pass goes live with C6)
    ok(!r.v.live.length && !r.v.drawn.length && !r.renderer.renders, `no builders: live ${r.v.live}, ${r.renderer.renders} renders`);
    const s1 = stubs(KINDS.filter(k => k !== "mill")), offB = W3.register("boiler", { needs: ["mill"], build: () => ({}) });
    r.move({ t: 11 }); r.v.draw();
    ok(r.v.live.join() === "far", `boiler without its mill: live ${r.v.live}`);
    offB(); s1.off(); back();
    return `${n} single-kind gaps`;
  });

  check("K5 resize: one ResizeObserver callback does setSize -> frame -> targets -> render while 3D shows; in 2D the render waits for the next 3D frame", () => {
    const out = [];
    for (const motion of ["3d", "2d"]) {
      const r = view3d(1280, 800, motion), st = stubs(); r.move(); r.v.draw();
      const log = r.renderer.log; log.length = 0;
      const upm = r.v.camera.updateProjectionMatrix.bind(r.v.camera); r.v.camera.updateProjectionMatrix = () => { log.push("frame"); upm(); };
      for (const [k, t] of Object.entries(r.v.targets)) { const f = t.setSize.bind(t); t.setSize = (a, b) => { log.push(`targets:${k}`); f(a, b); }; }
      r.ro.forEach(cb => cb([]));
      const i = x => log.findIndex(e => e.startsWith(x)), lastT = log.map(e => e.startsWith("targets")).lastIndexOf(true);
      ok(i("setSize") === 0 && i("frame") === 1 && i("targets") === 2 && lastT === 2 + Object.keys(r.v.targets).length - 1, `${motion}: ${log.slice(0, 10)}`);
      ok(motion === "3d" ? i("render") === lastT + 1 : i("render") < 0, `${motion}: render at ${i("render")}`);
      out.push(`${motion}: ${log.filter(e => !e.startsWith("targets")).slice(0, 3).join(" -> ")}`);
      st.off();
    }
    return out.join("; ");
  });

  check("K6 placement: each shown part 4 times (tile 0 and +T, each with its mirror) where the SVG draws it at this scroll; pipes twice; gantry at gs, engine at its box; mirrors have det < 0 (three 0.187.0 flips their front faces); every SVG twin marked (L1 at 1280 too)", () => {
    let n = 0;
    for (const [vw, vh] of [[1280, 800], [390, 844]]) {
      const r = view3d(vw, vh), st = stubs(); r.move({ y: 1234 }); r.v.draw();
      for (const sc of Object.values(r.v.scenes)) sc.updateMatrixWorld(true); // as WebGLRenderer.render does
      const b = r.bd.state.built, s = r.bd.state.s, { geo } = r.bd.state, px = v => [v.x, -v.y];
      for (const p of b.placed) {
        const mine = st.built.filter(q => q.e.item === p), rate = W.layers[p.layer].rate, par = -((s.y * rate) % b.T + b.T) % b.T;
        ok(mine.length === 4, `${p.label}: ${mine.length} instances`);
        for (const q of mine) {
          const t = +q.e.copy[1], m = q.e.copy.endsWith("m"), at = px(new THREE.Vector3(5, 3, 0).applyMatrix4(q.root.matrixWorld));
          const x = p.ox + p.s * 5, y = p.y + p.s * -3 + par + t * b.T, want = m ? [vw - x, y + p.dy] : [x, y];
          ok(near(at[0], want[0], 1e-6) && near(at[1], want[1], 1e-6), `${p.label} ${q.e.copy}: ${at} vs ${want}`);
          ok((q.root.matrixWorld.determinant() < 0) === m && near(Math.abs(q.root.matrixWorld.elements[10]), p.s), `${p.label} ${q.e.copy}: det ${q.root.matrixWorld.determinant()}`);
          n++;
        }
      }
      ok(st.built.filter(q => q.e.at === "pipe").length === 2 * b.pipes.length, "pipes");
      const g = st.built.find(q => q.e.kind === "gantry").root.matrixWorld.elements, e = st.built.find(q => q.e.kind === "engine").root.matrixWorld.elements;
      ok(near(g[0], geo.gs) && near(g[12], 0) && near(e[0], geo.engine.size / 100) && near(e[12], geo.engine.x) && near(-e[13], geo.engine.y), "gantry / engine");
      ok(st.built.filter(q => q.e.at === "set").length === W.sets.length && st.built.filter(q => q.e.at === "set").every(q => !q.root.parent), "sets: own camera, not in the ortho scene");
      const tw = [...r.svg.querySelectorAll('[id^="wk-"]:is(#wk-far, #wk-mid, #wk-near) > *, [data-wk^="slide-"] > use, .wk-layer > [data-wk$="-vis"], [data-wk="gantry"] > g > *, [data-wk="engine"] > *')].filter(el => !el.matches(".wk-steam") && !(el.matches("use") && !el.parentNode.firstElementChild.children.length)); // an empty layer (far on phones) draws nothing
      ok(tw.length > 20 && tw.every(el => el.hasAttribute("data-gl")) && !r.svg.querySelector(".wk-steam[data-gl]"), `${vw}: ${tw.filter(el => !el.hasAttribute("data-gl")).length} of ${tw.length} twins unmarked`);
      st.off();
    }
    return `${n} part instances`;
  });

  check("GL1 crown glint knob: cfg three.glint 0..1 × the room's key panel (1 = the r5-approved env, the same object); the sample's crown and the card's set-piece env read it; the flat gear keeps the plain env", () => {
    ok(T3.glint === 1 && TG.glinted() === T3.env && TG.glinted(1) === T3.env, "default is not today's look");
    const z = TG.glinted(0), h = TG.glinted(.4);
    ok(z.key.k === 0 && near(h.key.k, .4 * T3.env.key.k) && JSON.stringify({ ...h, key: { ...h.key, k: 0 } }) === JSON.stringify({ ...T3.env, key: { ...T3.env.key, k: 0 } }) && T3.env.key.k === 1, "only key.k changes");
    const css = k => TOKENS[k], key = e => TG.room(THREE, css, e).children[1].material.color.getHexString();
    ok(key(T3.env) === key(TG.glinted(1)) && key(z) === "000000", `key panel ${key(T3.env)} / ${key(z)}`);
    const src = fs.readFileSync(new URL("three-gears.js", realPub), "utf8"), w3 = fs.readFileSync(new URL("works3d.js", realPub), "utf8");
    ok(/room\(THREE, css, kind === "crown" \? glinted\(\) : T3\.env\)/.test(src) && /environment\(THREE, renderer, css, glinted\(glint\)\)/.test(w3), "mount / ctx.env don't read the knob");
  });

  // ---- C8: the set pieces (three-gears.js BUILDERS, registered by works3d.js's C8 hook) ----
  const { plant: P } = await import(new URL("cfg.js", realPub)), deg = r => r * 180 / Math.PI, TAU = 2 * Math.PI;
  const spin = (run, j = 0) => ({ y: 0, run, still: false, t: 10 + j / 60, dt: 1 / 60, vs: 0, acc: 0 });
  // K5/K6's stubs took every kind out on the way off: the hooked builders go back in first (as at import).
  const hooked = () => bare()();
  // The set builders' instances as works3d.js builds them in a live view (a spy on each builder's build: the table holds the
  // same objects), plus the live view itself after a draw at a scroll where both sets show.
  function liveSets(vw, vh, y) {
    const got = {}, keep = {};
    for (const k of ["crown", "deck"]) { const b = TG.BUILDERS[k]; keep[k] = b.build;
      b.build = (ctx, e) => { const inst = keep[k].call(b, ctx, e), r0 = inst.render; got[k] = { inst, e, calls: [] };
        inst.render = (rr, box, s) => { const t = rr.rt; got[k].calls.push({ box, s, rt: t, vp: t?.viewport?.toArray(), sc: t?.scissor?.toArray(), st: t?.scissorTest }); return r0(rr, box, s); }; return inst; }; }
    try { const r = view3d(vw, vh), envs = {}; r.v.ctx.env = (g = 1) => envs[g] ??= { glint: g }; // a token per glint (no PMREM here)
      r.move({ y }); r.v.draw(); return { r, got }; }
    finally { for (const k of Object.keys(keep)) TG.BUILDERS[k].build = keep[k]; }
  }
  check("S1 crown (D3 §8.1): three-gears.check's T7, T8, T11 pass; the hook registers crown and deck; at 1280 and 390 the mid pass goes live with no stub and draws the crown set with its own camera into its box, on its own target (drawn over the layers at three.setO, C8 review): posed from the crownDrive's poseOf (crown −φc, pinion ratio·φc + ph0), eye asin(plant.crown.S) ± .1° over the disc centre at the box's aspect, the glinted environment", () => {
    const t = spawnSync(process.execPath, [fileURLToPath(new URL("three-gears.check.mjs", here))], { encoding: "utf8", env: process.env, timeout: 60000 });
    for (const n of ["T7", "T8", "T11"]) ok(new RegExp(`^PASS ${n} `, "m").test(t.stdout ?? ""), `three-gears.check ${n}: ${(t.stdout ?? "").split("\n").find(l => l.includes(` ${n} `)) ?? "not run"}`);
    ok(t.status === 0, `three-gears.check exit ${t.status}`);
    const w3 = fs.readFileSync(new URL("works3d.js", realPub), "utf8"), hook = w3.match(/import \{ BUILDERS as (\w+) \} from "\.\/three-gears\.js";/);
    ok(hook && w3.includes(`for (const [k, b] of Object.entries(${hook[1]})) register(k, b);`), "works3d.js has no C8 hook registering three-gears.js's BUILDERS");
    ok(Object.keys(TG.BUILDERS).sort().join() === "crown,deck", `BUILDERS ${Object.keys(TG.BUILDERS)}`);
    hooked();
    ok(W3.livePasses({ ...W3.contents({ placed: [], pipes: [] }), far: [{ kind: "crown" }, { kind: "deck" }] })[0] === "far", "crown or deck not registered");
    let n = 0; const g0 = T3.glint; T3.glint = .5; // the knob read at render: a crown env other than the plain one
    try { for (const [vw, vh] of [[1280, 800], [390, 844]]) {
      const set = (() => { const r = view3d(vw, vh); r.move(); return r.bd.state.sets.find(p => p.spec.make === "crown"); })();
      const { r, got } = liveSets(vw, vh, Math.max(0, set.A - vh / 2) / set.rate);
      ok(r.v.live.includes("mid"), `${vw}: live ${r.v.live}`);
      const c = got.crown; ok(c && c.calls.length === 1, `${vw}: crown set rendered ${c?.calls.length ?? 0} times (vis ${set.vis})`);
      const q = c.e.item, [b0, b1, b2, b3] = q.part.box, { box } = c.calls[0], v = c.inst.view, cam = c.inst.camera;
      ok(near(box.w, (b2 - b0) * q.sc) && near(box.h, (b3 - b1) * q.sc) && near(cam.aspect, box.w / box.h), `${vw}: box ${box.w}×${box.h}, aspect ${cam.aspect}`);
      ok(c.inst.own === true && c.calls[0].rt === r.v.targets.sets && r.v.targets.sets !== r.v.targets.mid, `${vw}: the crown is not drawn on its own target (C8 review: over the layers at three.setO)`);
      { // v3 nits (critique impl-D3-C3 nit 3): renderSets' set-piece branch: viewport = scissor = the set's box (target px,
        // the dpr cancels in the ratios), scissor on while it renders; afterwards the target's whole viewport, scissor off.
        // (v3 should 1, critique impl-remedies-v3: instead of x and aspect only -> y too: the viewport counts from the
        // target's bottom, so its y over its height is (vh − the set's bottom) over box.h, the set's top at its clamped Y.)
        const { vp, sc, st, rt, s: s0 } = c.calls[0], x0 = q.x + q.sc * b0, Yc = Math.min(q.hi, Math.max(q.lo, q.A - q.rate * s0.y)), yb = vh - (Yc + q.sc * b3);
        ok(vp && sc && st === true && vp.every((v, j) => v === sc[j]), `${vw}: set viewport ${vp} vs scissor ${sc}, scissorTest ${st}`);
        ok(near(vp[2] / vp[3], box.w / box.h, 1e-6) && near(vp[0] / vp[2], x0 / box.w, 1e-6), `${vw}: set viewport ${vp} is not the box (x ${x0}, ${box.w}×${box.h})`);
        ok(near(vp[1] / vp[3], yb / box.h, 1e-6), `${vw}: set viewport y ${vp[1]} of height ${vp[3]}: ratio ${vp[1] / vp[3]}, want ${yb / box.h} (bottom-up: vh ${vh} − set bottom ${Yc + q.sc * b3})`);
        ok(rt.scissorTest === false && rt.viewport.toArray().join() === [0, 0, rt.width, rt.height].join(), `${vw}: after the set, viewport ${rt.viewport.toArray()} of ${rt.width}×${rt.height}, scissor ${rt.scissorTest}`);
      }
      const el = Math.atan2(cam.position.y, Math.hypot(cam.position.x, cam.position.z));
      ok(Math.abs(deg(el - Math.asin(P.crown.S))) < .1, `${vw}: eye ${deg(el).toFixed(3)}°`);
      const rigOf = sc => sc.children.filter(o => o.isGroup && o.children.some(l => l.isDirectionalLight));
      ok(c.inst.scene.environment?.glint === .5 && rigOf(c.inst.scene).length === 1, `${vw}: env ${JSON.stringify(c.inst.scene.environment)} or lights`);
      const rig0 = rigOf(c.inst.scene)[0]; r.v.ctx.env = g => ({ glint: g, recoloured: true }); c.inst.render(r.renderer, c.calls[0].box, r.bd.state.s);
      ok(c.inst.scene.environment.recoloured && rigOf(c.inst.scene).length === 1 && rigOf(c.inst.scene)[0] !== rig0, `${vw}: no relight on a new environment (a recolour)`);
      c.inst.render(r.renderer, { w: 2 * box.w, h: box.h }, r.bd.state.s); // a new box aspect refits
      const el2 = Math.atan2(cam.position.y, Math.hypot(cam.position.x, cam.position.z));
      ok(near(cam.aspect, 2 * box.w / box.h) && Math.abs(deg(el2 - Math.asin(P.crown.S))) < .1, `${vw}: after a new box, aspect ${cam.aspect}, eye ${deg(el2).toFixed(3)}°`);
      for (let j = 0; j < 24; j++) {
        const s = spin(j * TAU / 24 / (P.crown.drive.k || 1), j), p = q.part.poseOf(s); c.inst.pose(s);
        ok(near(v.crown.rotation.y, -p.th, 1e-12) && near(v.spin.rotation.z, v.mesh.ratio * p.th + v.mesh.ph0, 1e-12), `${vw}: pose at ${j}`); n++;
      }
    } } finally { T3.glint = g0; }
    return `T7, T8, T11 pass; ${n} poses at 2 sizes`;
  });
  check("S2 deck (D3 §8.1): con-rod length constant (its ends on the crank pin and the crosshead, ± .01) over a turn; the deck pinned to deckEngine's poseOf (big −θ, small −φs, crosshead xc − x0, pin at 2D px and floor depth (py − gy + lift)/S); eye elevation = asin(plant.deck.S) ± .1° over the plate's centre at the box's aspect; the near pass goes live and draws it (where the 2D set shows: not hidden)", () => {
    let n = 0, worst = 0; const hid = [], g0 = T3.glint; T3.glint = .5; // the glint is the crown's: the deck keeps the plain room
    hooked();
    try {
    for (const [vw, vh] of [[1280, 800], [390, 844]]) {
      const set = (() => { const r = view3d(vw, vh); r.move(); return r.bd.state.sets.find(p => p.spec.make === "deck"); })();
      const { r, got } = liveSets(vw, vh, Math.max(0, set.A - vh / 2) / set.rate);
      ok(r.v.live.includes("near"), `${vw}: live ${r.v.live}`);
      const c = got.deck;
      if (set.hidden) { ok(!c?.calls.length, `${vw}: a hidden deck (it doesn't fit, sc ${set.sc}) rendered`); hid.push(vw); continue; } // the SVG's gate
      ok(c && c.calls.length === 1, `${vw}: deck set rendered ${c?.calls.length ?? 0} times (vis ${set.vis})`);
      const q = c.e.item, [b0, b1, b2, b3] = q.part.box, { box } = c.calls[0], v = c.inst.view, cam = c.inst.camera, G = q.part.geo;
      ok(near(cam.aspect, box.w / box.h) && near(box.w, (b2 - b0) * q.sc) && near(box.h, (b3 - b1) * q.sc), `${vw}: box ${box.w}×${box.h}`);
      ok(!c.inst.own && c.calls[0].rt === r.v.targets.near, `${vw}: the deck is not drawn in the near pass`);
      const e = cam.position.clone().sub(v.centre), el = Math.atan2(e.y, Math.hypot(e.x, e.z));
      ok(Math.abs(deg(el - Math.asin(P.deck.S))) < .1, `${vw}: eye ${deg(el).toFixed(3)}° vs ${deg(Math.asin(P.deck.S)).toFixed(3)}°`);
      ok(c.inst.scene.environment?.glint === 1, `${vw}: deck env ${JSON.stringify(c.inst.scene.environment)}`);
      const bar = new THREE.Box3().copy(v.conrod.children[0].geometry.boundingBox ?? (v.conrod.children[0].geometry.computeBoundingBox(), v.conrod.children[0].geometry.boundingBox)).applyMatrix4(v.conrod.children[0].matrix);
      ok(near(bar.min.x, 0, .01) && near(bar.max.x, P.deck.L, .01), `${vw}: con-rod bar spans ${bar.min.x.toFixed(3)}..${bar.max.x.toFixed(3)}, not 0..L`);
      for (let j = 0; j < 72; j++) {
        const s = spin(j * TAU / 72 / (P.deck.drive.k || 1), j), p = q.part.poseOf(s); c.inst.pose(s); v.root.updateMatrixWorld(true);
        const W_ = (o3, x, y, z) => o3.localToWorld(new THREE.Vector3(x, y, z));
        const pin = W_(v.crank, 0, 0, 0), a = W_(v.conrod, 0, 0, 0), b = W_(v.conrod, P.deck.L, 0, 0), xh = W_(v.xhead, G.x0, v.yr, 0);
        const L = a.distanceTo(b), e1 = Math.hypot(a.x - pin.x, a.z - pin.z), e2 = b.distanceTo(xh);
        worst = Math.max(worst, Math.abs(L - P.deck.L), e1, e2);
        ok(Math.abs(L - P.deck.L) < .01 && e1 < .01 && e2 < .01 && near(a.y, v.yr, 1e-9), `${vw} ${j}: rod ${L.toFixed(4)}, off the pin ${e1.toFixed(4)}, off the crosshead ${e2.toFixed(4)}`);
        ok(near(v.big.rotation.y, -p.th, 1e-12) && near(v.small.rotation.y, -p.small, 1e-12) && near(v.xhead.position.x, p.xc - G.x0, 1e-12), `${vw} ${j}: pose`);
        ok(near(pin.x, p.px, 1e-9) && near(pin.z, (p.py - G.gy + P.deck.lift) / P.deck.S, 1e-9), `${vw} ${j}: pin ${pin.x}, ${pin.z} vs 2D ${p.px}, ${p.py}`);
        n++;
      }
    }
    } finally { T3.glint = g0; }
    ok(!hid.includes(1280), "the deck must draw at 1280");
    return `${n} poses, worst ${worst.toExponential(1)}${hid.length ? `; hidden at ${hid} as in 2D (no render)` : ""}`;
  });

  // ---- D3 C10: the rig and map host (rig3d.js) ----
  const R3 = await import(new URL("rig3d.js", realPub));
  check("RG1 GL prefix (D3 §3): per slot, the GL parts are the machine parts before any SVG element that blocks them: a part with no builder blocks every later one, paper and cfg-SVG parts (the feed bed, three.rig.feed off) only those they overlap, carried items skipped in the front slot; with no rig builder (C10) every slot is SVG, as card.js names its parts", () => {
    const has = (...n) => x => n.includes(x), names = r => r.gl.map(e => e.name).join(), why = r => r.svg.map(e => `${e.name}:${e.why}`).join();
    const A = [0, 0, 10, 10], B = [20, 0, 30, 10], AB = [5, 0, 25, 10], m = (name, box = null, role = "machine") => ({ name, role, box });
    let n = 0; const eq = (got, want, what) => { n++; ok(got === want, `${what}: ${got} want ${want}`); };
    const front = [m("placer", A), m("placer:items", B, "carried"), m("head", B), m("arm", AB)];
    eq(names(R3.glPrefix(front, { slot: "front", has: () => false })), "", "front, no builders");
    eq(why(R3.glPrefix(front, { slot: "front", has: () => false })), "placer:no builder,placer:items:carried,head:no builder,arm:no builder", "front, no builders, why");
    eq(names(R3.glPrefix(front, { slot: "front", has: has("head", "arm") })), "", "front: no placer builder blocks head and arm (interim)");
    eq(names(R3.glPrefix(front, { slot: "front", has: has("placer", "head") })), "placer,head", "front: arm has no builder");
    eq(names(R3.glPrefix(front, { slot: "front", has: has("placer", "head", "arm") })), "placer,head,arm", "front: carried items skipped");
    eq(names(R3.glPrefix(front, { slot: "back", has: has("placer", "head", "arm") })), "placer", "carried counts as paper outside the front slot (head overlaps it)");
    const back = (f, s) => [m("feed", A), m("folder", f), ...(s ? [m("folder:sheet", s, "paper"), m("x", s)] : [])];
    eq(names(R3.glPrefix(back(B), { slot: "back", has: has("feed", "folder"), feed: false })), "folder", "folder beside the SVG feed bed");
    eq(why(R3.glPrefix(back(AB), { slot: "back", has: has("feed", "folder"), feed: false })), "feed:cfg,folder:behind feed", "folder over the SVG feed bed");
    eq(names(R3.glPrefix(back(AB), { slot: "back", has: has("feed", "folder"), feed: true })), "feed,folder", "feed bed GL (three.rig.feed)");
    eq(names(R3.glPrefix(back(null), { slot: "back", has: has("feed", "folder"), feed: false })), "", "an unknown box counts as overlapping");
    eq(names(R3.glPrefix(back(B, B), { slot: "back", has: has("folder", "x"), feed: false })), "folder", "paper blocks the part it overlaps");
    eq(names(R3.glPrefix(back(B, [40, 0, 50, 10]).map((e, i) => i === 3 ? { ...e, box: B } : e), { slot: "back", has: has("folder", "x"), feed: false })), "folder,x", "paper doesn't block a part beside it");
    eq(JSON.stringify(R3.SLOTS), JSON.stringify({ back: ["feed", "folder"], front: ["placer", "head", "arm"] }), "slot order");
    eq(R3.rigNames().length, 0, "C10 registers no rig builder");
    // card.js's slots, in its buildParts order
    const src = fs.readFileSync(new URL("card.js", realPub), "utf8"), order = [...src.matchAll(/name: "(feed|folder|placer|head|arm)"/g)].map(x => x[1]).join();
    eq(order, "feed,folder,placer,head,arm", "card.js names its parts in paint order");
    const ents = R3.slotEntries([{ name: "folder", part: { glOrder: () => [m("folder"), m("folder:sheet", B, "paper")] } }, { name: "head", part: { glBox: () => A, box: [[0, 0], [1, 1]] } }]);
    eq(ents.map(e => `${e.name}/${e.role}/${e.box}`).join(), "folder/machine/null,folder:sheet/paper/20,0,30,10,head/machine/0,0,10,10", "slotEntries");
    return `${n} cases`;
  });
  await acheck("RG3 group order (D3 §3): with stub builders, each GL part renders alone into a cleared target (depth cleared between) in 2D paint order, blended with its opacity; the copy takes the top-left w×h at the context's dpr; no builder: no second renderer, blank canvases; removing a builder unmarks its twin", async () => {
    const dom = new JSDOM(`<main><div class="stage"><svg class="rig back"></svg><div class="persp"></div><svg class="rig front"><g class="h"></g></svg></div></main>`, { pretendToBeVisual: true });
    const D = dom.window.document, stage = D.querySelector(".stage"), log = [], made = [];
    dom.window.HTMLCanvasElement.prototype.getContext = function (k) { return k === "2d" ? (this.__c2 ??= { clearRect: (...a) => log.push(`clear2d ${a.join(" ")}`), drawImage: (src, ...a) => log.push(`copy ${a.join(" ")}`) }) : null; };
    class R { constructor({ canvas }) { made.push(this); this.domElement = canvas; this.capabilities = { maxTextureSize: 8192 }; }
      getContext() { return { MAX_VIEWPORT_DIMS: 1, MAX_RENDERBUFFER_SIZE: 2, getParameter: k => k === 1 ? [8192, 8192] : 8192 }; }
      setPixelRatio(d) { this.dpr = d; } setSize(w, h) { log.push(`size ${w} ${h}`); } setClearColor() {} setViewport(...a) { log.push(`vp ${a.join(" ")}`); }
      setScissor() {} setScissorTest() {} setRenderTarget(t) { this.rt = t; } clear() { log.push(this.rt ? (this.rt.isWebGLRenderTarget && this.rt.width > 1 ? "clearGroup" : "clearGroup") : "clearSlot"); }
      render(scene) { const names = scene.children.map(c => c.name).filter(Boolean); log.push(this.rt?.isWebGLRenderTarget ? `group ${names}` : `blit ${scene.children[0]?.material?.uniforms?.o?.value}`); }
      dispose() { this.gone = true; } };
    const NS = { ...THREE, WebGLRenderer: R }, sizes = { stageW: 390, stageH: 500 };
    const pg = { i: 0, stage, back: D.querySelector(".rig.back"), front: D.querySelector(".rig.front"), G: sizes, p: 0, md: 0, drawn: "play",
                 slots: { back: [{ name: "feed", part: {} }], front: ["placer", "head", "arm"].map(name => ({ name, part: { name } })) } };
    const env0 = T3.env.k; T3.env.k = 0; // no PMREM on the stub
    const host = R3.createRig3d({ THREE: NS, pages: [pg], doc: D, win: dom.window });
    try {
      const cv = [...stage.querySelectorAll("canvas.rig3d")];
      ok(cv.length === 2 && cv[0].nextElementSibling === pg.back && cv[1].nextElementSibling === pg.front && cv[0].classList.contains("back") && cv[1].classList.contains("front"), "canvases not mounted before their rig SVGs");
      host.draw();
      ok(!made.length && !log.length, `no builder: renderer made ${made.length}, ${log.join("; ")}`);
      const mk = (name, o = 1) => ({ build: (ctx, a) => { const root = new THREE.Group(); root.name = name; ok(a.part.name === name && a.slot === "front", "build arg");
        return { root, opacity: () => o, twin: () => name === "head" ? [pg.front.querySelector(".h")] : [], pose: p => { root.userData.posed = p.name; } }; } });
      const offs = [R3.registerRig("arm", mk("arm", .5)), R3.registerRig("head", mk("head")), R3.registerRig("placer", mk("placer"))];
      try {
        host.draw();
        const seq = log.filter(l => /^(group|blit|clearGroup|clearSlot)/.test(l)).join("; ");
        ok(seq === "clearSlot; clearGroup; group placer; blit 1; clearGroup; group head; blit 1; clearGroup; group arm; blit 0.5", `order: ${seq}`);
        ok(made.length === 1 && host.drawn === 1, `renderers ${made.length}, targets drawn ${host.drawn}`);
        const dpr = dom.window.devicePixelRatio || 1, cw = Math.round(390 * dpr), ch = Math.round(500 * dpr);
        ok(log.includes(`copy 0 0 ${cw} ${ch} 0 0 ${cw} ${ch}`) && cv[1].width === cw && cv[1].height === ch, `copy: ${log.filter(l => l.startsWith("copy"))}`);
        ok(log.includes("vp 0 0 390 500"), `viewport not the top-left: ${log.filter(l => l.startsWith("vp"))}`);
        ok(pg.front.querySelector(".h").hasAttribute("data-gl"), "the head's twin not marked");
        const before = log.length; host.draw(); ok(log.length === before, "an unchanged page redrew");
        pg.p = .5; host.draw(); ok(log.length > before, "a changed page didn't redraw");
        offs.pop()(); log.length = 0; host.draw(); // no placer builder: nothing in front goes GL (interim)
        ok(!pg.front.querySelector(".h").hasAttribute("data-gl") && log.some(l => l.startsWith("clear2d")) && !log.some(l => l.startsWith("group")), `after unregistering placer: ${log.join("; ")}`);
      } finally { offs.forEach(f => f()); }
      host.dispose();
      ok(!stage.querySelector("canvas.rig3d") && made[0].gone, "dispose left canvases or the renderer");
    } finally { T3.env.k = env0; }
    return "placer, head, arm in order; copy and marks";
  });

  await acheck("RG3b shared buffer (C10 review [should]): across targets the rig renderer's buffer, max(W, H) × dpr, never passes the context's limit: a short stage drawn after a tall, capped one keeps the cap; each copy reads the top-left of the buffer at its target's px", async () => {
    const dom = new JSDOM(`<main>${'<div class="stage"><svg class="rig back"></svg><div class="persp"></div><svg class="rig front"></svg></div>'.repeat(2)}</main>`, { pretendToBeVisual: true });
    const D = dom.window.document, st = [...D.querySelectorAll(".stage")], bufs = [], copies = [], MAX = 2048;
    Object.defineProperty(dom.window, "devicePixelRatio", { value: 3, configurable: true });
    dom.window.HTMLCanvasElement.prototype.getContext = function (k) { const el = this; return k === "2d" ? { clearRect() {}, drawImage: (src, sx, sy, sw, sh) => copies.push([sw, sh, el.width, el.height]) } : null; };
    class R { constructor({ canvas }) { this.domElement = canvas; this.capabilities = { maxTextureSize: MAX }; this.d = 1; }
      getContext() { return { MAX_VIEWPORT_DIMS: 1, MAX_RENDERBUFFER_SIZE: 2, getParameter: k => k === 1 ? [MAX, MAX] : MAX }; }
      setPixelRatio(d) { this.d = d; } setSize(w, h) { bufs.push(Math.max(w, h) * this.d); } setClearColor() {} setViewport() {} setScissor() {} setScissorTest() {}
      setRenderTarget() {} clear() {} render() {} dispose() {} };
    const mk = (i, h) => ({ i, stage: st[i], back: st[i].querySelector(".rig.back"), front: st[i].querySelector(".rig.front"), G: { stageW: 390, stageH: h }, p: 0, md: 0, drawn: "play",
      slots: { back: [], front: [{ name: "head", part: { name: "head" } }] } });
    const env0 = T3.env.k; T3.env.k = 0;
    const host = R3.createRig3d({ THREE: { ...THREE, WebGLRenderer: R }, pages: [mk(0, 3000), mk(1, 200)], doc: D, win: dom.window });
    const off = R3.registerRig("head", { build: () => ({ root: new THREE.Group() }) });
    try { host.draw(); } finally { off(); T3.env.k = env0; host.dispose(); }
    ok(bufs.length && Math.max(...bufs) <= MAX + 1e-6, `buffer px ${bufs.map(b => b.toFixed(0))} > ${MAX}`);
    ok(copies.length === 2 && copies.every(([sw, sh, cw, ch]) => sw === cw && sh === ch), `copies ${JSON.stringify(copies)}`);
    return `buffers ${bufs.map(b => b.toFixed(0))} ≤ ${MAX}; copies ${copies.map(c => c.slice(0, 2).join("×")).join(", ")}`;
  });

  check("PR1 privacy: no file under public/ names the owner's home state or city (terms from env PRIVATE_TERMS)", () => {
    const terms = (process.env.PRIVATE_TERMS ?? "").split(",").map(s => s.trim().toLowerCase()).filter(Boolean);
    if (!terms.length) return "no PRIVATE_TERMS defined: nothing to scan";
    const files = fs.readdirSync(realPub, { recursive: true }).filter(f => fs.statSync(new URL(f, realPub)).isFile());
    const hits = files.flatMap(f => { const t = fs.readFileSync(new URL(f, realPub), "utf8").toLowerCase(); return terms.filter(x => t.includes(x)).map(() => f); });
    ok(!hits.length, `${hits.length} hit(s) in ${[...new Set(hits)].join(", ")}`);
    return `${terms.length} terms × ${files.length} files`;
  });
  process.exit(failed || !ran ? 1 : 0);
}

// ======================= whole card in jsdom =======================
const VW = 390, VH = 844, reduce = mode === "reduced";
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "three-card-"));
fs.cpSync(fileURLToPath(realPub), tmp, { recursive: true });
fs.writeFileSync(path.join(tmp, "three-gears.js"), fs.readFileSync(new URL("fixtures/three-card/three-gears.js", here), "utf8").replaceAll("../../../public/", realPub.href));
process.on("exit", () => fs.rmSync(tmp, { recursive: true, force: true }));
const pub = pathToFileURL(tmp + path.sep);

const read = f => fs.readFileSync(new URL(f, pub), "utf8");
const html = read("index.html").replace(/<script type="module"[^>]*><\/script>/, "")
  .replace(/<link rel="stylesheet" href="([\w-]+\.css)">/g, (_, f) => `<style>${read(f)}</style>`);
const vc = new VirtualConsole();
vc.on("jsdomError", () => {}); // jsdom's own CSS parser gaps
const dom = new JSDOM(html, { url: "https://card.test/", pretendToBeVisual: true, virtualConsole: vc });
const w = dom.window, d = w.document, root = d.documentElement;

let Y = 0, now = 0, rafId = 0, rectReads = 0, scrolls = 0;
const rafQ = new Map(), roCallbacks = [];
const G = globalThis;
for (const k of ["document", "location", "NodeFilter", "Node"]) G[k] = w[k];
for (const k of ["getComputedStyle", "addEventListener", "removeEventListener", "dispatchEvent"]) G[k] = w[k].bind(w);
Object.defineProperty(G, "scrollY", { get: () => Y, configurable: true });
Object.defineProperty(w, "scrollY", { get: () => Y });
G.scrollTo = (x, y) => { scrolls++; Y = y; };
G.requestAnimationFrame = f => { rafQ.set(++rafId, f); return rafId; };
G.cancelAnimationFrame = id => rafQ.delete(id);
G.matchMedia = q => ({ matches: q.includes("reduced-motion") ? reduce : false, addEventListener() {} });
G.ResizeObserver = class { constructor(cb) { roCallbacks.push(cb); } observe() {} disconnect() {} };
w.ResizeObserver = G.ResizeObserver; w.matchMedia = G.matchMedia; // works3d.js reads them off the window
const frames = (n, ms = 1000 / 60) => { for (let i = 0; i < n; i++) { now += ms; const q = [...rafQ.values()]; rafQ.clear(); q.forEach(f => f(now)); } };
const settle = () => new Promise(r => setTimeout(r, 0)); // let the load promise chain run

// Mocked layout (smoke-v4's): lights 56, sheet 316 (page 300 at +8, x 16), figure.map 200, from the hero's foot.
const SLOT = 56, SHEET = 316, PAGE = 300, FIG = 200, TOP = Math.round(.92 * VH);
Object.defineProperty(root, "clientWidth", { get: () => VW });
Object.defineProperty(root, "clientHeight", { get: () => VH });
const box = (top, left, width, height) => ({ top, left, width, height, bottom: top + height, right: left + width, x: left, y: top });
const hOf = el => el.matches(".lights") ? SLOT : el.matches(".sheet") ? SHEET : el.matches("figure.map") ? FIG : 0;
function layout() { const m = new Map(); let y = TOP; for (const el of d.getElementById("message").children) { m.set(el, y); y += hOf(el); } return { m, end: y }; }
Object.defineProperty(root, "scrollHeight", { get: () => layout().end + 200 });
w.Element.prototype.getBoundingClientRect = function () {
  rectReads++;
  const { m } = layout(), owner = this.closest("#message > *");
  if (!owner || !m.has(owner)) return box(0, 0, 0, 0);
  const t = m.get(owner) - Y;
  if (owner.matches(".lights")) return this === owner ? box(t, 0, VW, SLOT) : box(0, 0, 0, 0);
  if (owner.matches("figure.map")) return box(t, 16, VW - 32, FIG);
  if (this.matches(".sheet, .stage, .persp")) return box(t, 0, VW, SHEET);
  if (this.matches(".page")) return box(t + 8, 16, VW - 32, PAGE);
  if (this.matches(".page p")) return box(t + 28, 36, VW - 72, PAGE - 40);
  return box(0, 0, 0, 0);
};
w.Range.prototype.getBoundingClientRect = function () { const i = this.startOffset; return box(20 + Math.floor(i / 40) * 28, 36 + (i % 40) * 8, 8, 28); };
Object.defineProperty(w.HTMLElement.prototype, "offsetHeight", { get() { return this.getBoundingClientRect().height; } });
Object.defineProperty(w.HTMLElement.prototype, "offsetWidth", { get() { return this.getBoundingClientRect().width; } });
const pageTop = i => layout().m.get(d.querySelectorAll("#message > .sheet")[i]) + 8;
const stopOf = i => Math.min(Math.max(pageTop(i) + PAGE / 2 - VH / 2, 0), root.scrollHeight - VH);

// WebGL and three.js, as the wrapper reads them. made/disposed count renderers; loads counts imports.
const T = G.__t3 = { gl: mode !== "nogl", loads: 0, made: 0, disposed: 0, fail: mode === "load", gate: null };
if (T.gl) G.WebGLRenderingContext = function () {};
const NS = { ...THREE, WebGLRenderer: fakeRenderer(T) };
T.load = () => {
  T.loads++;
  if (T.fail) { T.fail = false; return Promise.reject(new Error("blocked")); } // fails once; a later 3D press loads
  if (mode === "pending" && T.loads === 1) return new Promise(res => { T.gate = () => res(NS); });
  return Promise.resolve(NS);
};
for (const k of ["clientWidth", "clientHeight"]) Object.defineProperty(w.HTMLCanvasElement.prototype, k, { get: () => k === "clientWidth" ? VW : VH });

const errors = [];
const origError = console.error;
console.error = (...a) => { errors.push(a.join(" ")); };
process.on("uncaughtException", e => { errors.push(`uncaught: ${e.stack}`); });

let loadError = null;
try { await import(new URL("card.js", pub)); } catch (e) { loadError = e; }
// D3 C12: card.js registers the GL placer arm (placer3d.js). The jsdom modes test the works view and the empty rig host
// (one renderer, nothing marked), so every rig builder card.js registered (the placer, and the heads since C13/C14) is
// taken out here; RG0b puts the placer alone back. (instead of every mode with them live -> M1–M8, L1, RG0 count a second
// renderer.)
const R3 = await import(new URL("rig3d.js", pub)).catch(() => null), PLB = R3?.rigBuilder("placer");
for (const name of R3?.rigNames() ?? []) R3.registerRig(name, R3.rigBuilder(name))();
R3?.registerMap(null); // D3 C17: and the GL map (map3d.js) card.js registered, so the map stays SVG here too
const { three: T3, works: W, core } = await import(new URL("cfg.js", pub));
const { layoutTrain } = await import(new URL("svg.js", pub));

const btn = d.querySelector(".motion-toggle"), note = () => d.querySelector(".controls .motion-note");
const label = () => btn.querySelector(".label").textContent, works = () => d.querySelector("svg.works").innerHTML;
const canvas = () => d.querySelector("canvas.works3d");
const still = () => root.classList.contains("still"), dm = () => root.dataset.motion;
const rot = k => +/rotate\((-?[\d.]+)\)/.exec(d.querySelector(`.works [data-wk="${k}"]`).getAttribute("transform"))[1];
const pagesT = () => [...d.querySelectorAll("#message .page")].map(p => `${p.style.transform}|${p.style.opacity}|${p.closest(".sheet").querySelector(".rp")?.className}`).join(";");
// One look at what the switch shows: [label, data-motion, still, note].
const look = () => [label(), dm(), still(), note().textContent];
const is = (want, where) => { const got = look(); ok(JSON.stringify(got) === JSON.stringify(want), `${where}: ${JSON.stringify(got)} want ${JSON.stringify(want)}`); };
const press = () => btn.click();

check("load: card.js imported without errors; the note line is a role=status <p> in .controls; the button is a plain button (no switch role)", () => {
  ok(!loadError, `import failed: ${loadError?.stack}`);
  ok(note()?.tagName === "P" && note().getAttribute("role") === "status", "no note line");
  ok(btn.tagName === "BUTTON" && !btn.hasAttribute("role") && !btn.hasAttribute("aria-checked"), "button still a switch");
});

if (mode === "gl") {
  await settle();
  check("M1 cycle 3D -> 2D -> Off -> 3D: label, data-motion, html.still only in Off, lamp state; the GL view mounts once", () => {
    frames(2);
    is(["Motion: 3D", "3d", false, ""], "start");
    ok(T.loads === 1 && T.made === 1 && canvas() && canvas().nextElementSibling === d.querySelector("svg.works"), `loads ${T.loads}, made ${T.made}, canvas before svg.works`);
    press(); ok(btn.dataset.state === "2d", "lamp state"); frames(1); is(["Motion: 2D", "2d", false, ""], "2D");
    press(); is(["Motion: Off", "off", true, ""], "Off"); ok(rafQ.size === 0, "rAF in Off");
    press(); frames(1); is(["Motion: 3D", "3d", false, ""], "3D again");
    ok(T.made === 1 && T.disposed === 0 && T.loads === 1, "remounted or reloaded");
  });
  check("M3 3D -> 2D mid-scroll: no measure (no rect reads), no scrollTo, no setStill; works, page states and transforms and scrollY unchanged by the press; the swap lands in the next frame (2D -> 3D: M5 pending)", () => {
    Y = stopOf(3); frames(90);
    for (const want of ["2d"]) {
      Y += 40; frames(3); // moving
      const r0 = rectReads, s0 = scrolls, y0 = Y, wk = works(), pg = pagesT();
      press();
      ok(rectReads === r0 && scrolls === s0 && Y === y0 && !still(), `press read ${rectReads - r0} rects, ${scrolls - s0} scrollTo`);
      ok(works() === wk && pagesT() === pg, "the press changed the works or a page");
      ok(dm() !== want, "swapped before the frame");
      frames(1);
      ok(dm() === want && rectReads === r0 && scrolls === s0, `after the frame: ${dm()}, ${rectReads - r0} reads`);
    }
  });
  check("M8 card: 2D -> Off at a moving frame changes no works pixel (markup identical), governor held; Off -> 3D: the first frame moves nothing, then each train step ≤ one eased step and the flywheel eases in", () => {
    ok(dm() === "2d", "not 2D"); // M3 left it in 2D
    for (let i = 0; i < 20; i++) { Y += 25; frames(1); }
    const fly1 = rot("efly"); Y += 25; frames(1); const flyStep = Math.abs(fly1 - rot("efly"));
    const wk = works(), arm = rot("armL"), yMoving = Y; // ys lags just behind this scroll
    ok(arm > W.governor.phi[0] + .5, `not a moving frame: arm ${arm}`);
    press(); // 2D -> Off
    ok(still() && works() === wk, "the Off press changed the works");
    frames(60); ok(works() === wk, "Off frames changed the works");
    const k = d.querySelector(".works .spin").dataset.wk, ti = +/^t(\d+)g0$/.exec(k)[1], tr = W.trains[ti], g0 = layoutTrain(tr)[0];
    const yOf = (r, near) => { const per = 360 / Math.abs(tr.k * 180 / Math.PI * g0.ratio), y = (r * Math.PI / 180 - g0.phase) / (g0.ratio * tr.k);
      return y + per * Math.round((near - y) / per); };
    const r0 = rot(k), f0 = rot("efly");
    let ys = yOf(r0, yMoving);
    press(); frames(1); // Off -> 3D: the first frame steps dt 0
    ok(rot(k) === r0 && rot("efly") === f0, `the first frame after Off moved the train or flywheel: ${rot(k)} vs ${r0}`);
    ok(rot("armL") === arm, `the governor jumped: ${rot("armL")} vs ${arm}`);
    let worst = 0;
    const dt = 1 / 60, share = 1 - Math.exp(-dt / core.ease), flySteps = [];
    for (let i = 0; i < 20; i++) {
      const f0 = rot("efly"); frames(1);
      const y1 = yOf(rot(k), ys), step = Math.abs(y1 - ys), bound = share * Math.abs(Y - ys) + core.settle + .05;
      ok(step <= bound, `frame ${i}: train step ${step.toFixed(2)} px > one eased step ${bound.toFixed(2)} (Y ${Y}, ys ${ys.toFixed(1)} -> ${y1.toFixed(1)}, k ${tr.k}, ratio ${g0.ratio})`);
      worst = Math.max(worst, step / bound); ys = y1; flySteps.push(Math.abs(rot("efly") - f0) % 360);
    }
    ok(flySteps[0] <= flyStep + 1e-6, `flywheel resumed at ${flySteps[0]}°/frame > ${flyStep}° (no ease-in)`);
    return `train steps ≤ ${(worst * 100).toFixed(0)}% of an eased step; flywheel ${flySteps.slice(0, 3).map(s => s.toFixed(2)).join(", ")}°/frame`;
  });
  check("M4 Off: no rAF over 1.5 s, works unchanged, the renderer and canvas kept (no dispose); Off -> 3D needs no new renderer", () => {
    while (dm() !== "off") press();
    const wk = works(), m0 = T.made;
    frames(90);
    ok(rafQ.size === 0 && works() === wk && T.disposed === 0 && canvas(), `rAF ${rafQ.size}, disposed ${T.disposed}`);
    press(); frames(1);
    ok(dm() === "3d" && T.made === m0, "Off -> 3D rebuilt the view");
  });
  check("M6 webglcontextlost: disposed, canvas gone, 2D + note.gl (label stays 3D), no [data-gl] left; a later 3D press mounts once", () => {
    d.querySelectorAll(".works [data-label]")[0].setAttribute("data-gl", ""); // as C3 would mark a live pass
    const old = canvas();
    old.dispatchEvent(new w.Event("webglcontextlost")); frames(1);
    is(["Motion: 3D", "2d", false, T3.note.gl], "after loss");
    ok(T.disposed === 1 && !canvas() && !d.querySelector("[data-gl]"), `disposed ${T.disposed}, marks ${d.querySelectorAll("[data-gl]").length}`);
    old.dispatchEvent(new w.Event("webglcontextlost")); ok(T.disposed === 1, "a stale loss disposed again");
    const m0 = T.made;
    press(); frames(1); is(["Motion: 2D", "2d", false, ""], "2D"); ok(T.made === m0, "2D mounted");
    press(); press(); // Off, then 3D: the mount is async (M6b)
  });
  await acheck("M6b ... the 3D press after the loss: one new renderer, 3D shows, no note", async () => {
    await settle(); frames(1);
    is(["Motion: 3D", "3d", false, ""], "3D after loss");
    ok(T.made === 2 && T.loads === 1 && canvas(), `made ${T.made}, loads ${T.loads}`);
  });
  check("M7 print: beforeprint stops the loop (no rAF), afterprint resumes it in 3D", () => {
    w.dispatchEvent(new w.Event("beforeprint"));
    ok(rafQ.size === 0 && root.classList.contains("printing"), "loop still running while printing");
    w.dispatchEvent(new w.Event("afterprint")); frames(1);
    ok(rafQ.size === 1 && dm() === "3d", "not resumed");
  });  const W3 = await import(new URL("works3d.js", pub)), { three: T3c } = await import(new URL("cfg.js", pub));
  check("L1 3D with every pass live (stub builders): each pass's SVG twin carries data-gl, g.wk-steam and the engine group do not, every works [data-label] sits in a marked group; the view renders; a missing near builder drops near, gantry and engine back to SVG; no builders, no marks", () => {
    ok(dm() === "3d", "not 3D");
    const kinds = [...new Set(["train", "flywheel", ...W.plant.map(p => p.make), "mill", "pipes", ...W.sets.map(p => p.make), "gantry", "engine"])];
    const offs = kinds.map(k => [k, W3.register(k, { build(ctx) { ctx.env = () => null; return { root: new THREE.Group() }; } })]); // no PMREM in jsdom
    Y += 20; frames(2);
    const svg = d.querySelector("svg.works"), marked = el => !!el.closest("[data-gl]");
    const twins = p => p === "engine" ? [...svg.querySelector('[data-wk="engine"]').children].filter(el => !el.matches(".wk-steam, .lb-tag"))
      : p === "gantry" ? [...svg.querySelector('[data-wk="gantry"] > g').children]
      : (els => els.length ? [...els, svg.querySelector(`[data-wk="slide-${p}"] > use`)] : [])([...svg.querySelector(`#wk-${p}`).children, ...svg.querySelectorAll(`.wk-layer.${p} > [data-wk$="-vis"]`)]);
    const live = ["far", "mid", "near", "gantry", "engine"].filter(p => twins(p).length);
    ok(live.length >= 4 && live.every(p => twins(p).every(el => el.hasAttribute("data-gl"))), `unmarked: ${live.flatMap(p => twins(p).filter(el => !el.hasAttribute("data-gl")).map(el => `${p}:${el.tagName}`))}`);
    const steam = svg.querySelector("g.wk-steam"), eng = svg.querySelector('[data-wk="engine"]');
    ok(!marked(steam) && !eng.hasAttribute("data-gl"), "steam or the engine group marked");
    const labelled = [...svg.querySelectorAll("[data-label]")].filter(el => el !== eng);
    ok(labelled.length > 10 && labelled.every(marked), `unmarked labels: ${labelled.filter(el => !marked(el)).map(el => el.dataset.label)}`);
    const R = T.last; ok(R.renders > 0 && R.size?.[0] === VW, `renders ${R.renders}, size ${R.size}`);
    offs.find(([k]) => k === "deck")[1](); Y += 20; frames(1);
    const nearNow = ["near", "gantry", "engine"].every(p => twins(p).every(el => !el.hasAttribute("data-gl"))) && ["mid"].every(p => twins(p).every(el => el.hasAttribute("data-gl")));
    ok(nearNow && !marked(steam), "without the deck builder: near, gantry, engine should be SVG, mid GL");
    offs.forEach(([, f]) => f()); Y += 20; frames(1);
    ok(!svg.querySelector("[data-gl]"), "marks left with no builders");
    return `${live.join(", ")} live (far is empty at ${VW}), ${labelled.length} labelled groups, ${R.renders} renders`;
  });
  check("RG0 rig and map host mount (D3 C10): in 3D every stage has canvas.rig3d.back right before svg.rig.back and canvas.rig3d.front right before svg.rig.front, the map frame a canvas.map3d before its SVG; with no rig or map builder no second renderer is made and nothing in a rig or the map is marked data-gl; the CSS hides them outside 3D, in Off and in print, and stacks them with their SVGs", () => {
    if (dm() !== "3d") { press(); frames(1); if (dm() !== "3d") { press(); frames(1); } }
    ok(dm() === "3d", `not 3D: ${dm()}`);
    const made0 = T.made; Y += 20; frames(3);
    const stages = [...d.querySelectorAll(".stage")], bad = stages.filter(st => { const b = st.querySelector("svg.rig.back"), f = st.querySelector("svg.rig.front");
      return b?.previousElementSibling?.matches("canvas.rig3d.back") !== true || f?.previousElementSibling?.matches("canvas.rig3d.front") !== true; });
    ok(stages.length > 3 && !bad.length, `${bad.length}/${stages.length} stages without their canvases`);
    const mf = d.querySelector(".map-frame");
    ok(!mf || (mf.firstElementChild?.matches("canvas.map3d") && mf.firstElementChild.nextElementSibling?.tagName.toLowerCase() === "svg"), "map canvas not before the map SVG");
    ok(T.made === made0, `a renderer was made with no rig builder (${T.made - made0})`);
    ok(!d.querySelector(".rig [data-gl], .map-frame [data-gl], .persp [data-gl]"), "a rig or map element is marked data-gl");
    const css = ["base.css", "page.css", "map.css"].map(read).join("\n");
    for (const rule of [/html:not\(\[data-motion="3d"\]\) canvas\.rig3d, html\.still canvas\.rig3d, html\.printing canvas\.rig3d \{ display: none; \}/,
      /canvas\.rig3d, canvas\.map3d \{ display: none !important; \}/, /canvas\.rig3d\.back \{ z-index: 0; \}/, /canvas\.rig3d\.front \{ z-index: 2; \}/,
      /html:not\(\[data-motion="3d"\]\) canvas\.map3d, html\.still canvas\.map3d, html\.printing canvas\.map3d \{ display: none; \}/,
      /\.map-frame svg \{[^}]*position: relative; z-index: 1;/, /html\[data-motion="3d"\] svg\.rig text\.lb-tag \{ visibility: visible; \}/])
      ok(rule.test(css), `CSS rule missing: ${rule}`);
    return `${stages.length} stages, map ${mf ? "mounted" : "absent"}`;
  });
  check("RG0b the placer arm (D3 C12): card.js has registered it; put back, it goes GL on the pages with an arm: one rig renderer more (made once), only g.op-arm marked, nothing in the map or .persp; taken out again, no marks", () => {
    ok(PLB && typeof PLB.build === "function", "card.js didn't register a placer builder (placer3d.js)");
    if (dm() !== "3d") { press(); frames(1); if (dm() !== "3d") { press(); frames(1); } }
    ok(dm() === "3d", `not 3D: ${dm()}`);
    const off = R3.registerRig("placer", PLB), made0 = T.made, arms = d.querySelectorAll(".rig .op-arm").length;
    Y += 20; frames(3); Y -= 20; frames(2);
    const marked = [...d.querySelectorAll(".rig [data-gl], .map-frame [data-gl], .persp [data-gl]")], made = T.made - made0;
    off(); Y += 20; frames(2);
    const left = d.querySelectorAll(".rig [data-gl]").length;
    ok(marked.every(el => el.matches("g.op-arm")) && marked.length === arms, `${marked.length} marked (${marked.filter(el => !el.matches("g.op-arm")).length} not an arm), ${arms} arms`);
    ok(made === (arms ? 1 : 0), `${made} renderers made for ${arms} arms`);
    ok(left === 0, `${left} marks left after the builder went`);
    return `${arms} arms marked, ${made} rig renderer`;
  });
}

if (mode === "nogl") {
  check("M2 no WebGL: the switch reads 3D, 2D shows with note.gl; no load, no canvas; 2D and Off clear the note; 3D again shows the note again", () => {
    frames(2);
    is(["Motion: 3D", "2d", false, T3.note.gl], "start");
    ok(T.loads === 0 && !canvas(), "loaded or mounted");
    press(); frames(1); is(["Motion: 2D", "2d", false, ""], "2D");
    press(); is(["Motion: Off", "off", true, ""], "Off");
    press(); frames(1); is(["Motion: 3D", "2d", false, T3.note.gl], "3D again");
  });
}

if (mode === "load") {
  await settle();
  await acheck("M2 three.js fails to load: 2D + note.load; a later 3D press loads again and mounts", async () => {
    frames(2);
    is(["Motion: 3D", "2d", false, T3.note.load], "start");
    ok(T.loads === 1 && T.made === 0 && !canvas(), `loads ${T.loads}`);
    press(); frames(1); is(["Motion: 2D", "2d", false, ""], "2D");
    press(); press(); frames(1); is(["Motion: 3D", "2d", false, ""], "3D while loading again");
    await settle(); frames(1);
    is(["Motion: 3D", "3d", false, ""], "3D after the retry");
    ok(T.loads === 2 && T.made === 1, `loads ${T.loads}, made ${T.made}`);
  });
}

if (mode === "reduced") {
  check("M2/M8 reduced motion: starts Off, no rAF, no load; the first Off frame is the rest pose (needle -135, arm down); pressing goes to 3D and loads", () => {
    is(["Motion: Off", "off", true, ""], "start");
    ok(rafQ.size === 0 && T.loads === 0 && !canvas(), "moving or loading at start");
    ok(rot("needle") === -135 && Math.abs(rot("armL") - W.governor.phi[0]) < 1e-3, "not the rest pose");
  });
  await acheck("M2b reduced -> 3D: one load, mounted, 3D shows after the frame", async () => {
    press(); await settle(); frames(1);
    is(["Motion: 3D", "3d", false, ""], "3D");
    ok(T.loads === 1 && T.made === 1, `loads ${T.loads}, made ${T.made}`);
  });
}

if (mode === "pending") {
  await acheck("M5 presses during a pending load: 2D shows with no note; last press wins (2D: nothing mounts); one import; a later 3D press mounts from the same load", async () => {
    frames(1);
    is(["Motion: 3D", "2d", false, ""], "loading");
    press(); frames(1); // 3D -> 2D while loading
    T.gate(); await settle(); frames(1);
    is(["Motion: 2D", "2d", false, ""], "after the load");
    ok(T.made === 0 && T.loads === 1, `made ${T.made} while 2D was chosen`);
    press(); press(); await settle(); frames(1); // Off, then 3D
    is(["Motion: 3D", "3d", false, ""], "3D");
    ok(T.made === 1 && T.loads === 1, `made ${T.made}, loads ${T.loads}`);
  });
  await acheck("M3b 2D -> 3D when a load lands mid-scroll: a view swap in the next frame, no measure, no scrollTo, no setStill", async () => {
    d.querySelector("canvas.works3d").dispatchEvent(new w.Event("webglcontextlost")); frames(1); // back to 2D, renderer gone
    press(); frames(1); press(); frames(1); press(); frames(1); // 2D, Off, 3D: shows 2D while it mounts
    Y = stopOf(4); frames(60); Y += 30; frames(2);
    is(["Motion: 3D", "2d", false, ""], "before the remount"); // the mount waits on the (resolved) shared load
    const r0 = rectReads, s0 = scrolls, wk = works(), pg = pagesT();
    await settle();
    ok(rectReads === r0 && scrolls === s0 && works() === wk && pagesT() === pg && dm() === "2d", "the mount touched layout or swapped early");
    frames(1);
    ok(dm() === "3d" && rectReads === r0 && scrolls === s0 && !still() && T.loads === 1 && T.made === 2, `after the frame: ${dm()}, ${rectReads - r0} reads, ${scrolls - s0} scrollTo, loads ${T.loads}, made ${T.made}`);
  });
}

check("end: no console errors or exceptions, and card.js imported", () => ok(!errors.length && !loadError, [...errors, loadError?.message].filter(Boolean).join(" | ")));
console.error = origError;
process.exit(failed || !ran ? 1 : 0);
