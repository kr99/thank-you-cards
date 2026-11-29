// D3 C5 checks (design/D3.md §8.1 W1–W4) for public/works3d-trains.js: the gear trains (chain, cam), flywheel and pipes.
// Run from /home/user: JSDOM_DIR=/home/user node <abs path>/checks/works3d-trains.check.mjs
// Each check runs the real builders through works3d.js's placement (the npm three of cfg three.version, a logging stand-in
// renderer, as three-card.check's view3d); every other kind gets a stub builder, so the passes the trains sit in are live
// (C5 alone makes no pass live: the far pass also needs C6's beam). The SVG twin is read from the same backdrop's markup.
// W5 (added with C5): the depth budget, every mesh between −depth and +stack (riders ≤ three.stack, §3).
// A check that ran no case fails; the run fails if any check fails or none ran.
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

const DIR = process.env.JSDOM_DIR ?? process.cwd(), pub = new URL("../public/", import.meta.url);
const { JSDOM } = createRequire(`${DIR}/`)("jsdom");
const THREE = await import(pathToFileURL(`${DIR}/node_modules/three/build/three.module.js`));
const W3 = await import(new URL("works3d.js", pub)), TR = await import(new URL("works3d-trains.js", pub));
const { createBackdrop, chainLoop } = await import(new URL("backdrop.js", pub));
const { works: W, three: T3 } = await import(new URL("cfg.js", pub));
const { layoutTrain, gearAngle, gearGeom, fx, polar, mod, TAU, RAD } = await import(new URL("svg.js", pub));

let failed = 0, ran = 0;
function check(name, fn) {
  try { const n = fn(); if (!n) throw new Error("ran no case"); ran++; console.log(`PASS ${name} (${n})`); }
  catch (e) { failed++; console.log(`FAIL ${name}: ${e.message}`); }
}
const ok = (c, m) => { if (!c) throw new Error(m); };
const near = (a, b, e = 1e-6) => Math.abs(a - b) <= e;
let seed = 11;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

const TOKENS = { "--bg": "#111c18", "--bg-deep": "#0a120f", "--brass": "#c9a24a", "--brass-hi": "#f1d894", "--brass-lo": "#6e531f",
  "--copper": "#b8693e", "--copper-lo": "#6a361c", "--steel": "#8a9692", "--steel-lo": "#3b4643", "--iron": "#1c2622", "--iron-hi": "#3a4541", "--iron-lo": "#0f1512" };
const MINE = Object.keys(TR.BUILDERS);
const OTHERS = [...new Set([...W.plant.map(p => p.make), "mill", ...W.sets.map(p => p.make), "gantry", "engine"])].filter(k => !MINE.includes(k));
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
  return { doc, svg, bd, v, move, roots, renderer };
}
const offs = OTHERS.map(k => W3.register(k, { build: () => ({ root: new THREE.Group() }) }));
const tr = (s, re = /translate\((-?[\d.]+) (-?[\d.]+)\)(?: scale\((-?[\d.]+)(?: (-?[\d.]+))?\))?/) => { const m = re.exec(s ?? ""); return m ? m.slice(1).filter(Boolean).map(Number) : null; };
const svgPt = ([x, y], a = 0) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]; // SVG rotate(a)
// A root's point (root-local y-up) in its slide tile's px (y down): undoes the layer's parallax and the tile copy.
const tilePx = (root, p) => {
  let o = root; while (o.parent && !o.parent.parent?.isScene) o = o.parent; // o: the tile group (child of the slide)
  const v = new THREE.Vector3(...p).applyMatrix4(root.matrixWorld).applyMatrix4(o.matrixWorld.clone().invert());
  return [v.x, -v.y];
};

check("W0 load: works3d.js's C5 hook registers train, flywheel and pipes at import; with the other kinds stubbed, the far, mid and near passes are live at 1280 and every train/flywheel/pipe instance is a real build", () => {
  const r = view(1280, 800); r.move(400);
  ok(["far", "mid", "near"].every(p => r.v.live.includes(p)), `live ${r.v.live}`);
  const kinds = r.roots().map(o => o.name);
  ok(r.roots().length === 4 * r.bd.state.built.placed.filter(p => p.i <= W.trains.length).length + 2 * r.bd.state.built.pipes.length, `${r.roots().length} roots`);
  return `${kinds.length} roots`;
});

check("W1 one GL group per shown SVG part (+ mirror, + tile copy) with its data-label; translate/scale/mirror dy/parallax/tile equal the SVG's numbers to .01 px; gear, sprocket, cam and follower centres equal the model's; pipes on wide widths only (none at 390)", () => {
  let n = 0;
  for (const [vw, vh] of [[1280, 800], [390, 844]]) {
    const r = view(vw, vh); r.move(777);
    const b = r.bd.state.built, all = r.roots(), s = r.bd.state.s;
    const mine = b.placed.filter(p => p.i <= W.trains.length);
    ok(mine.length, `${vw}: no train shown`);
    for (const p of mine) {
      const set = all.filter(o => o.userData.twin.id === `wk-p${p.i}`), el = r.svg.querySelector(`#wk-p${p.i}`), lab = el.parentNode.getAttribute("data-label");
      ok(set.length === 4 && new Set(set.map(o => `${o.userData.twin.tile}${o.userData.twin.mirror}`)).size === 4, `${p.label}: ${set.length} instances`);
      ok(set.every(o => o.userData.label === lab && lab === p.label), `${p.label}: label ${set[0].userData.label} vs ${lab}`);
      const [ox, y, sc] = tr(el.getAttribute("transform")), mg = tr(el.nextElementSibling.getAttribute("transform"));
      for (const o of set) {
        const hold = o.parent, mir = o.userData.twin.mirror;
        ok(near(hold.position.x, ox, .01) && near(-hold.position.y, y, .01) && near(hold.scale.x, sc, .01) && near(hold.scale.z, sc, .01), `${p.label}: holder ${hold.position.x}, ${-hold.position.y}, ${hold.scale.x} vs ${ox}, ${y}, ${sc}`);
        if (mir) ok(near(hold.parent.position.x, mg[0], .01) && near(-hold.parent.position.y, mg[1], .01) && hold.parent.scale.x === -1, `${p.label}: mirror ${hold.parent.position.x}, ${-hold.parent.position.y} vs ${mg}`);
        // centres: each gear (and the flywheel) at its translate in the part, through the whole chain
        // the GL objects' own origins (spins, sprocket 2, cam disc, follower) vs the model's SVG px for them
        const P = o.userData.parts, spec = W.trains[p.i], gs = p.i < W.trains.length ? layoutTrain(spec) : null, pts = [];
        if (gs) gs.forEach((g, j) => pts.push([P.spins[j].spin, g.x, g.y]));
        else pts.push([P.spin, 0, 0]);
        if (P.chain) { const h = gs[W.chain.on[1]]; pts.push([P.chain.s2, h.x + P.chain.loop.C2[0], h.y + P.chain.loop.C2[1]]); }
        if (P.cam) { const h = gs[W.cam.on[1]], th = gearAngle(h, spec.k * s.y);
          pts.push([P.spins[W.cam.on[1]].spin.children.at(-1), h.x + W.cam.e * Math.cos(th), h.y + W.cam.e * Math.sin(th)], [P.cam.rodG, h.x, h.y - W.cam.R + W.cam.e * Math.sin(th)]); }
        for (const [obj, gx, gy] of pts) {
          const loc = new THREE.Vector3().applyMatrix4(obj.matrixWorld).applyMatrix4(o.matrixWorld.clone().invert());
          const at = tilePx(o, loc.toArray()), x = p.ox + p.s * gx, yy = p.y + p.s * gy, want = mir ? [vw - x, yy + p.dy] : [x, yy];
          ok(near(at[0], want[0]) && near(at[1], want[1]), `${p.label} ${o.userData.twin.tile}${mir ? "m" : ""}: centre ${at} vs ${want}`);
          n++;
        }
      }
    }
    for (const k of ["far", "mid", "near"]) { // the layer's slide and tile copy
      const sl = r.v.scenes[k].children.find(c => c.isGroup && c !== r.v.scenes[k].userData.rig), st = tr(r.svg.querySelector(`[data-wk="slide-${k}"]`).getAttribute("transform"));
      const T = +r.svg.querySelector(`[data-wk="slide-${k}"] > use`).getAttribute("y");
      ok(near(-sl.position.y, st[1], .01) && near(-sl.children[1].position.y, T, .01), `${k}: slide ${-sl.position.y} vs ${st[1]}, tile ${-sl.children[1].position.y} vs ${T}`);
    }
    const pipes = all.filter(o => o.userData.twin.key.startsWith("pipe")), want = b.narrow ? 0 : 2 * W.pipes.length;
    ok(pipes.length === want && b.pipes.length === (b.narrow ? 0 : W.pipes.length), `${vw}: ${pipes.length} GL pipes, want ${want}`);
    const ds = [...r.svg.querySelectorAll("path.wk-pipe")].map(e => e.getAttribute("d")).filter(d => /V/.test(d) && / 0V/.test(d));
    for (const o of pipes) {
      const run = o.userData.parts.run, x = run.position.x, j = +o.userData.twin.key.slice(4);
      ok(ds.some(d => d.startsWith(`M${fx(x)} 0V`)) && near(x, b.pipes[j].x), `${vw}: pipe x ${x} has no SVG twin`);
      n++;
    }
  }
  return `${n} centres and pipes at 1280 and 390`;
});

check("W2 rotation.z = −gearAngle(g, k·y) for random y, equal to the SVG writer's rotate to .001°; gear and tooth points land where the SVG draws them (mirrors too); meshing pairs keep a tooth in a gap (fA + fB ≡ ½); sprocket 2 at −(ph2 + θ·r1/r2)", () => {
  const r = view(1280, 800); let n = 0;
  for (let it = 0; it < 25; it++) {
    const y = rnd() * 6000 - 500; r.move(y);
    const b = r.bd.state.built;
    for (const o of r.roots().filter(o => o.name.startsWith("works · gear train"))) {
      const p = b.placed.find(q => `wk-p${q.i}` === o.userData.twin.id), spec = W.trains[p.i], gs = layoutTrain(spec), mir = o.userData.twin.mirror;
      o.userData.parts.spins.forEach(({ g, spin }, j) => {
        const th = gearAngle(g, spec.k * y), dom = +/rotate\((-?[\d.]+)\)/.exec(r.svg.querySelector(`[data-wk="t${p.i}g${j}"]`).getAttribute("transform"))[1];
        ok(g === gs[j] || (g.x === gs[j].x && g.phase === gs[j].phase), "layout");
        ok(near(spin.rotation.z, -th, 1e-9) && near(-spin.rotation.z / RAD, dom, .001), `t${p.i}g${j}: ${spin.rotation.z} vs ${-th}, DOM ${dom}°`);
        for (const a of [0, .4, 2.1]) { // a point on the tip circle, as the SVG rotates it
          const q = polar(g.r + spec.m, a), qs = svgPt(q, th), loc = [q[0], -q[1], 0];
          const at = tilePx(o, new THREE.Vector3(...loc).applyMatrix4(spin.matrixWorld).applyMatrix4(o.matrixWorld.clone().invert()).toArray());
          const x = p.ox + p.s * (g.x + qs[0]), yy = p.y + p.s * (g.y + qs[1]), want = mir ? [vw(r) - x, yy + p.dy] : [x, yy];
          ok(near(at[0], want[0]) && near(at[1], want[1]), `t${p.i}g${j} ${mir ? "mirror" : ""}: tooth point ${at} vs ${want}`);
        }
        if (j && !mir) { // world angles (y up): tooth 0 at rotation.z
          const A = o.userData.parts.spins[j - 1], dir = Math.atan2(-(g.y - A.g.y), g.x - A.g.x);
          const fA = mod((dir - A.spin.rotation.z) * A.g.N / TAU, 1), fB = mod((dir + Math.PI - spin.rotation.z) * g.N / TAU, 1);
          ok(near(mod(fA + fB, 1), .5, 1e-6), `t${p.i}g${j - 1}/g${j}: fA ${fA} + fB ${fB}`);
        }
        n++;
      });
      const c = o.userData.parts.chain;
      if (c) {
        const host = gs[W.chain.on[1]], th = gearAngle(host, spec.k * y), dom = +/rotate\((-?[\d.]+)\)/.exec(r.svg.querySelector(`[data-wk="t${p.i}s2"]`).getAttribute("transform"))[1];
        ok(near(c.s2.rotation.z, -(c.loop.ph2 + th * c.r1 / c.r2), 1e-9) && near(-c.s2.rotation.z / RAD, dom, .001), `sprocket 2: ${c.s2.rotation.z}, DOM ${dom}`);
        n++;
      }
    }
  }
  return `${n} gear poses over 25 y`;
  function vw(rr) { return rr.bd.state.built.vw; }
});

check("W3 chain: link j's centre at link/2 + j·p − off along chainLoop (to float32's 1e-4 px), off = the writer's stroke-dashoffset (to its .01 rounding); links on a sprocket sit on its teeth; link count = the loop's n; cam follower at e·sin θ (the writer's translate)", () => {
  const r = view(1280, 800); let n = 0;
  const M = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3();
  for (let it = 0; it < 20; it++) {
    const y = rnd() * 6000 - 500; r.move(y);
    for (const o of r.roots().filter(o => o.userData.parts.chain || o.userData.parts.cam)) {
      const ti = +o.userData.twin.id.slice(4), spec = W.trains[ti], gs = layoutTrain(spec), c = o.userData.parts.chain;
      if (c) {
        const host = gs[W.chain.on[1]], th = gearAngle(host, spec.k * y), off = mod(c.loop.off0 - c.r1 * th, c.p);
        const dom = +r.svg.querySelector(`[data-wk="t${ti}chain"]`).getAttribute("stroke-dashoffset");
        ok(near(c.offset, off, 1e-9) && (near(off, dom, .006) || near(Math.abs(off - dom), c.p, .006)), `offset ${c.offset} vs ${off}, DOM ${dom}`);
        ok(c.links.count === c.loop.n && near(c.loop.n * c.p, c.loop.L, 1e-6), `${c.links.count} links, n ${c.loop.n}`);
        const th2 = c.loop.ph2 + th * c.r1 / c.r2, C2 = c.loop.C2;
        let on1 = 0, on2 = 0;
        for (let j = 0; j < c.loop.n; j++) {
          c.links.getMatrixAt(j, M); M.decompose(P, Q, S);
          const u = c.link / 2 + j * c.p - off, pt = c.loop.pointAt(u);
          ok(near(P.x, pt.xy[0], 1e-4) && near(-P.y, pt.xy[1], 1e-4), `link ${j}: ${P.x}, ${-P.y} vs ${pt.xy}`);
          if (pt.on === 1) { on1++; ok(near(mod((Math.atan2(pt.xy[1], pt.xy[0]) - th) * W.chain.teeth[0] / TAU + .5, 1), .5, 1e-6), `link ${j} off sprocket 1's teeth`); }
          if (pt.on === 2) { on2++; ok(near(mod((Math.atan2(pt.xy[1] - C2[1], pt.xy[0] - C2[0]) - th2) * W.chain.teeth[1] / TAU + .5, 1), .5, 1e-6), `link ${j} off sprocket 2's teeth`); }
          n++;
        }
        ok(on1 && on2, `links on sprockets: ${on1}, ${on2}`);
      }
      const k = o.userData.parts.cam;
      if (k) {
        const sh = gs[W.cam.on[1]], v = W.cam.e * Math.sin(gearAngle(sh, spec.k * y)), dom = tr(r.svg.querySelector(`[data-wk="t${ti}rod"]`).getAttribute("transform"), /translate\(0 (-?[\d.]+)\)/)[0];
        ok(near(k.rodG.position.y - k.base, -v, 1e-9) && near(v, dom, .006), `follower ${-(k.rodG.position.y - k.base)} vs ${v}, DOM ${dom}`);
        n++;
      }
    }
  }
  return `${n} link and follower poses over 20 y`;
});

check("W4 mirrored instances: every mesh's matrixWorld.determinantAffine() < 0 (three 0.187.0 then draws it frontFaceCW, three.module.js:17027), every unmirrored one > 0", () => {
  let n = 0;
  for (const [vw, vh] of [[1280, 800], [390, 844]]) {
    const r = view(vw, vh); r.move(321);
    for (const o of r.roots()) o.traverse(m => {
      if (!m.isMesh) return;
      const d = m.matrixWorld.determinantAffine();
      ok(o.userData.twin.mirror ? d < 0 : d > 0, `${o.name} ${o.userData.twin.mirror ? "mirror" : ""}: det ${d}`);
      n++;
    });
  }
  return `${n} meshes`;
});

check("W5 depth budget: in its part's px every mesh lies between −depth and +stack (riders ≤ three.stack); gear bodies span exactly −depth..0 inside their tip circle (the bevel is inset); pipes' runs front at 0", () => {
  const r = view(1280, 800); r.move(0); let n = 0;
  const box = new THREE.Box3();
  for (const o of r.roots().filter(o => !o.userData.twin.mirror)) {
    const inv = o.matrixWorld.clone().invert(), pipe = o.userData.twin.key.startsWith("pipe");
    o.traverse(m => {
      if (!m.isMesh) return;
      m.geometry.computeBoundingBox(); box.copy(m.geometry.boundingBox);
      if (m.isInstancedMesh) { box.min.x = box.min.y = -1e9; box.max.x = box.max.y = 1e9; } // links: z only
      box.applyMatrix4(m.matrixWorld.clone().premultiply(inv));
      ok(box.max.z <= T3.stack + 1e-6, `${o.name}: front ${box.max.z}`);
      ok(pipe || box.min.z >= -T3.depth - 1e-6, `${o.name}: back ${box.min.z}`);
      n++;
    });
    for (const { g, spin } of o.userData.parts.spins ?? []) {
      const body = spin.children[0], bb = body.geometry.boundingBox ?? (body.geometry.computeBoundingBox(), body.geometry.boundingBox), ra = g.r + W.trains[+o.userData.twin.id.slice(4)].m;
      ok(near(bb.min.z, -T3.depth, 1e-6) && near(bb.max.z, 0, 1e-6) && Math.max(-bb.min.x, bb.max.x, -bb.min.y, bb.max.y) <= ra + 1e-6, `gear N${g.N}: z ${bb.min.z}..${bb.max.z}, xy ${bb.max.x} vs ra ${ra}`);
      n++;
    }
    if (pipe) { const run = o.userData.parts.run; ok(near(run.position.z + run.geometry.parameters.radiusTop, 0), "pipe front"); n++; }
  }
  return `${n} meshes and bodies`;
});

offs.forEach(f => f());
console.log(failed || !ran ? `works3d-trains: ${failed} FAILED` : `works3d-trains: all ${ran} passed`);
process.exit(failed || !ran ? 1 : 0);
