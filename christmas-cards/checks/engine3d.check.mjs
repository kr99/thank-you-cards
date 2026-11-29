// D3 C9: the engine unit and the gantry as GL builders (public/engine3d.js) against the SVG they twin, and heads.js
// iconParts. node checks/engine3d.check.mjs, run from a folder whose node_modules has jsdom and three@cfg (JSDOM_DIR, else
// the cwd). The real backdrop draws a delivery (and a replaced one, for the ghost); after each draw the GL view poses from
// the same s and every posed group is compared with its SVG element as drawn (the attribute the writer set).
// E0 load: works3d.js's C9 hook registers gantry (needs ram) and engine; at 1280 and 390 all five passes are live with no
//   stub; the gantry's SVG children and the engine's children but the steam are marked; every gantry data-label has its GL
//   group; the engine root carries "works · engine".
// E1 (D3 §8.1) gantry meshes at gantryPose: trolley (X), pinion (thP), drum (thD), cable and hook (c), magazine (m), the ram
//   head (s.job), each slot's opacity, the carried machine (kind, mt(X, c), o) and the ghost (kind, place, o) equal the SVG's.
// E1i iconParts -> headIcon markup unchanged (the six D4 strings' sha256; an independent serializer of iconParts gives
//   headIcon; frozen; four primitive kinds); E1x every primitive is extruded where it is drawn (a ray down at its point
//   meets the icon at or in front of its own front; its footprint is its drawn box), bodies 3 px deep, lines and rings 1.2.
// E2 engine: flywheel (s.fly), governor arms (±phi), sleeve, needle equal their SVG groups over a moving run.
// EB budget: every gantry and engine mesh between −depth and +stack in its root's px.
// A check that ran no case fails; the run fails if any check fails or none ran.
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { createHash } from "node:crypto";

const DIR = process.env.JSDOM_DIR ?? process.cwd(), pub = new URL("../public/", import.meta.url);
const { JSDOM } = createRequire(`${DIR}/`)("jsdom");
const THREE = await import(pathToFileURL(`${DIR}/node_modules/three/build/three.module.js`));
const W3 = await import(new URL("works3d.js", pub)), EG = await import(new URL("engine3d.js", pub));
const { createBackdrop, KINDS } = await import(new URL("backdrop.js", pub));
const { iconParts, headIcon, HEADS } = await import(new URL("heads.js", pub));
const { works: W, three: T3 } = await import(new URL("cfg.js", pub));
const { RAD, fx, pathOf } = await import(new URL("svg.js", pub));
const GN = W.gantry;

let failed = 0, ran = 0;
function check(name, fn) {
  try { const n = fn(); if (!n) throw new Error("ran no case"); ran++; console.log(`PASS ${name} (${n})`); }
  catch (e) { failed++; console.log(`FAIL ${name}: ${e.message}`); }
}
const ok = (c, m) => { if (!c) throw new Error(m); };
const near = (a, b, e = 1e-6) => Math.abs(a - b) <= e;

const TOKENS = { "--bg": "#111c18", "--bg-deep": "#0a120f", "--brass": "#c9a24a", "--brass-hi": "#f1d894", "--brass-lo": "#6e531f",
  "--copper": "#b8693e", "--copper-lo": "#6a361c", "--steel": "#8a9692", "--steel-lo": "#3b4643", "--iron": "#1c2622", "--iron-hi": "#3a4541", "--iron-lo": "#0f1512",
  "--paper": "#f1e6c9", "--ink": "#24150a", "--wk-red": "#b3262c", "--wk-steam": "#e8e2d2", "--hd-iron": "#46524d" };
class Renderer { setSize() {} setPixelRatio() {} render() {} setRenderTarget() {} clear() {} clearDepth() {} setClearColor() {} dispose() {} }

function view(vw, vh) {
  const dm = new JSDOM(`<!doctype html><html data-motion="3d"><body><main></main></body></html>`), win = dm.window, doc = win.document;
  for (const [k, v] of Object.entries(TOKENS)) doc.documentElement.style.setProperty(k, v);
  win.ResizeObserver = class { observe() {} disconnect() {} };
  const svg = doc.createElementNS("http://www.w3.org/2000/svg", "svg"), canvas = doc.createElement("canvas");
  svg.setAttribute("class", "works"); doc.body.append(canvas, svg);
  Object.defineProperty(canvas, "clientWidth", { get: () => vw }); Object.defineProperty(canvas, "clientHeight", { get: () => vh });
  const bd = createBackdrop(svg); bd.build(vw, vh);
  const v = W3.createWorks3d({ THREE, canvas, renderer: new Renderer(), backdrop: bd, doc, win });
  v.ctx.env = () => null; // PMREM needs WebGL
  const draw = (f, plays = [], focus = 0) => {
    bd.draw({ t: 10, dt: 1 / 60, y: 0, vel: 0, vh, vw, still: false, ...f }, { focus, plays });
    v.draw(); for (const sc of Object.values(v.scenes)) sc.updateMatrixWorld(true);
  };
  const root = p => { let r = null; v.scenes[p].traverse(o => { if (o.userData?.twin && o.userData.parts) r = o; }); return r; };
  return { doc, svg, bd, v, draw, root };
}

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
// The element data-wk=key as drawn: the chain from inside `top` down to it, its own transform included.
function chain(svg, top, key) {
  const el = svg.querySelector(`[data-wk="${key}"]`);
  ok(el, `no SVG element ${key}`);
  const up = [];
  for (let a = el; a && a !== top; a = a.parentNode) up.unshift(a.getAttribute("transform") ?? "");
  return { el, M: up.reduce((m, t) => mul(m, parse(t)), [1, 0, 0, 1, 0, 0]) };
}
const local = (root, obj, p) => new THREE.Vector3(...p).applyMatrix4(obj.matrixWorld).applyMatrix4(root.matrixWorld.clone().invert());
const TOL = .006; // the writers' rounding: fx .01 px (± .005), deg .001°
function same(r, top, root, key, g, what) {
  const { M } = chain(r.svg, top, key);
  for (const q of key === "gn-cable" ? [[0, 0], [1, 0], [0, 1]] : [[0, 0], [10, 0], [0, 10]]) { // the cable: a unit path scaled to c (scale rounded .01)
    const [x, y] = apply(M, q), v = local(root, g, [q[0], -q[1], 0]);
    ok(near(v.x, x, TOL) && near(v.y, -y, TOL), `${what} ${key} at ${q}: GL ${v.x.toFixed(4)}, ${(-v.y).toFixed(4)} vs SVG ${x.toFixed(4)}, ${y.toFixed(4)}`);
  }
}
const play = (o = {}) => ({ i: 0, kind: KINDS[1], p: 0, t0: 1, bed: [200, 900], top: 400, ...o });

check("E0 load: the C9 hook registers gantry (needs ram) and engine; all five passes live at 1280 and 390 with no stub; the gantry's SVG children and the engine's children but the steam carry data-gl; every gantry data-label has its GL group; the engine root is \"works · engine\"", () => {
  ok(EG.BUILDERS.gantry.needs?.join() === "ram", "gantry does not need ram");
  for (const k of ["gantry", "engine"]) { const c = W3.contents({ placed: [], pipes: [] }); c.far = []; c.mid = []; c.near = []; ok(W3.livePasses(c).includes(k), `${k} not registered`); }
  let n = 0;
  for (const [vw, vh] of [[1280, 800], [390, 844]]) {
    const r = view(vw, vh); r.draw({ y: 300, vel: 300 }, [], .4);
    ok(r.v.live.join() === "far,mid,near,gantry,engine", `${vw}: live ${r.v.live}`);
    const gtop = r.svg.querySelector('[data-wk="gantry"] > g'), eng = r.svg.querySelector('[data-wk="engine"]');
    ok([...gtop.children].every(el => el.hasAttribute("data-gl")), `${vw}: a gantry child unmarked`);
    ok([...eng.children].every(el => el.hasAttribute("data-gl") === !el.matches(".wk-steam")), `${vw}: engine marks (steam must stay SVG)`);
    const g = r.root("gantry"), e = r.root("engine"), labels = g.userData.parts.labels;
    for (const el of gtop.querySelectorAll("[data-label]")) { const lb = el.getAttribute("data-label"); ok(labels[lb]?.isObject3D, `${vw}: no GL group for "${lb}"`); n++; }
    ok(e.userData.label === "works · engine" && g.userData.twin.key === "gantry", `${vw}: labels`);
  }
  return `${n} gantry labels at 1280 + 390`;
});

check("E1 (D3 §8.1) gantry meshes at gantryPose: over a delivery, its return and a replaced job (ghost), trolley, pinion, drum, cable, hook, magazine, ram head, slots, carried machine and ghost equal the SVG as drawn (point maps ± .006 px, opacities ± .005, the shown kind = the use's href)", () => {
  let n = 0;
  const seen = { carry: 0, ghost: 0, fade: 0, ram: 0, moved: new Set() };
  for (const [vw, vh] of [[1280, 800], [390, 844]]) {
    const r = view(vw, vh), top = r.svg.querySelector('[data-wk="gantry"] > g'), frames = [];
    for (let i = 0; i < 150; i++) { // a delivery of KINDS[1], replaced at i 60 by KINDS[3] (the ghost), then served and returned
      const t = 1 + i / 30, a = play({ kind: KINDS[1], p: Math.min(i / 120, 1) * GN.serve, bed: [vw * .4, vh], top: .9 * vh - 2 * i });
      const b = play({ i: 1, kind: KINDS[3], t0: 3, p: Math.min(Math.max(0, i - 60) / 50, 1) * GN.serve, bed: [vw * .6, vh], top: .8 * vh });
      frames.push({ f: { t, dt: 1 / 30 }, plays: i < 60 ? [a] : i < 115 ? [a, b] : [] });
    }
    let last = null;
    for (const { f, plays } of frames) {
      r.draw(f, plays);
      const g = r.root("gantry"), G = g.userData.parts.groups, gn = r.bd.state.s.gn;
      for (const key of ["gn-trolley", "gn-pinion", "gn-drum", "gn-cable", "gn-hook", "gn-mag", "gn-ram.head", ...KINDS.map((_, j) => `gn-slot${j}`)]) {
        same(r, top, g, key, G[key], vw); n++;
        const now = r.svg.querySelector(`[data-wk="${key}"]`).getAttribute("transform");
        if (last && last[key] !== now) seen.moved.add(key);
        (last ??= {})[key] = now;
      }
      KINDS.forEach((k, j) => {
        const o = +r.svg.querySelector(`[data-wk="gn-slot${j}"]`).getAttribute("opacity"), ic = g.userData.parts.slots[j];
        ok(near(ic.o, o, .005) && ic.group.visible === o > 0, `${vw} slot ${j}: GL ${ic.o} vs SVG ${o}`);
        // C11 (C9 nit), C13 (C11 nit): the depth-only copies show exactly while the icon fades, write no colour, and pair with
        // their colour meshes in the transparent list in paint order (slots: copy 10, colour 11)
        ok(ic.pre.length === ic.mats.length && ic.pre.every(z => z.visible === ic.o < 1 && z.renderOrder === 10 && z.material.colorWrite === false && z.material.transparent)
           && ic.group.children.filter(c => c.name !== "icon-depth").every(c => c.renderOrder === 11), `${vw} slot ${j}: depth copies at o ${ic.o}`);
        if (o > 0 && o < 1) seen.fade++;
      });
      if (+r.svg.querySelector('[data-wk="gn-ram.head"]').getAttribute("transform").match(/[\d.-]+/)[0] > 0) seen.ram++;
      for (const [key, part] of [["gn-carry", "carry"], ["gn-ghost", "ghost"]]) {
        const el = r.svg.querySelector(`[data-wk="${key}"]`), o = +el.getAttribute("opacity"), shown = Object.values(g.userData.parts[part]).filter(ic => ic.group.visible);
        if (o > 0) {
          ok(G[key].visible && shown.length === 1 && `#gn-i-${shown[0].kind}` === el.getAttribute("href") && near(shown[0].o, o, .005), `${vw} ${key}: GL ${shown.map(ic => `${ic.kind} ${ic.o}`)} vs ${el.getAttribute("href")} ${o}`);
          same(r, top, g, key, G[key], vw); seen[part]++; n++;
          const ord = 10 + 2 * EG.ICON_ORD[part]; // C13 (C11 nit): carry and ghost pair after the slots, in paint order
          ok(shown[0].pre.every(z => z.renderOrder === ord) && shown[0].group.children.every(c => c.renderOrder === (c.name === "icon-depth" ? ord : ord + 1)), `${vw} ${key}: render order`);
        } else ok(!G[key].visible || shown.every(ic => ic.o <= .005), `${vw} ${key}: GL shows ${shown.map(ic => `${ic.kind} ${ic.o}`)} at SVG opacity 0`); // fx rounds below .005 to 0
      }
      ok(!!gn, "no s.gn");
    }
  }
  ok(seen.carry > 10 && seen.ghost > 0 && seen.fade > 0 && seen.ram > 0, `not every pose exercised: carry ${seen.carry}, ghost ${seen.ghost}, slot fades ${seen.fade}, ram out ${seen.ram}`);
  const still = ["gn-trolley", "gn-pinion", "gn-drum", "gn-cable", "gn-hook", "gn-mag", "gn-ram.head"].filter(k => !seen.moved.has(k));
  ok(!still.length, `never moved: ${still}`);
  return `${n} group maps over 300 frames (carry ${seen.carry}, ghost ${seen.ghost}, slot fades ${seen.fade})`;
});

check("E1i iconParts -> headIcon markup unchanged: the six D4 strings (sha256), an independent serializer of iconParts, frozen parts of four kinds, unknown kinds throw", () => {
  const all = Object.keys(HEADS).map(k => `${k}\n${headIcon(k)}`).join("\n");
  ok(createHash("sha256").update(all).digest("hex") === "8cc47a4c3e53e8ba485e4dc1769dcd048df9b2d171394670c59e626ad1ea4be3", "headIcon markup changed from D4");
  const num = (p, k) => p.lit?.includes(k) ? String(p[k]) : fx(p[k]);
  let n = 0;
  for (const k of Object.keys(HEADS)) {
    const ps = iconParts(k);
    ok(Object.isFrozen(ps) && ps.every(Object.isFrozen) && iconParts(k) === ps, `${k}: not frozen or not memoised`);
    const s = ps.map(p => { n++; ok(["rect", "circle", "line", "poly"].includes(p.t), `${k}: kind ${p.t}`);
      return p.t === "rect" ? `<rect class="${p.cls}" x="${num(p, "x")}" y="${num(p, "y")}" width="${num(p, "w")}" height="${num(p, "h")}"${p.rx ? ` rx="${fx(p.rx)}"` : ""}/>`
        : p.t === "circle" ? `<circle class="${p.cls}" cx="${num(p, "x")}" cy="${num(p, "y")}" r="${num(p, "r")}"/>`
        : `<path class="${p.cls}" d="${p.t === "poly" ? pathOf(p.pts) : p.segs.map(q => pathOf(q, false)).join("")}"/>`; }).join("");
    ok(s === headIcon(k), `${k}: iconParts does not serialize to headIcon`);
  }
  let threw = false; try { iconParts("lathe"); } catch { threw = true; }
  ok(threw, "unknown kind accepted");
  return `${n} primitives in 6 icons`;
});

check("E1x icons extruded where drawn: a ray down the screen's z at each primitive's point meets the icon no deeper than that primitive's front; each primitive's footprint is its drawn box (lines and rings ± w/2); bodies reach front − 3, lines and rings front − 1.2; tones --hd-iron and --steel (the eye)", () => {
  const F = 1, ray = new THREE.Raycaster();
  let n = 0;
  for (const k of Object.keys(HEADS)) {
    const sol = EG.iconSolids(THREE, k, F), ms = Object.entries(sol).map(([t, g]) => Object.assign(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), { name: t }));
    ok(Object.keys(sol).sort().join() === "--hd-iron,--steel", `${k}: tones ${Object.keys(sol)}`);
    const ps = iconParts(k), zmin = Math.min(...ms.map(m => m.geometry.boundingBox.min.z)), zmax = Math.max(...ms.map(m => m.geometry.boundingBox.max.z));
    const lo = Math.min(...ps.map((p, i) => F + i * T3.wk.eps - (p.t === "line" || EG.ICON.w[p.cls] ? EG.ICON.line : EG.ICON.body)));
    ok(near(zmin, lo, 1e-4) && near(zmax, F + (ps.length - 1) * T3.wk.eps, 1e-4), `${k}: z ${zmin}..${zmax} vs ${lo}..`);
    ps.forEach((p, i) => {
      const f = F + i * T3.wk.eps, w = EG.ICON.w[p.cls];
      const at = p.t === "rect" ? [p.x + p.w / 2, p.y + p.h / 2] : p.t === "circle" ? (w && p.r - w / 2 > .05 ? [p.x + p.r, p.y] : [p.x, p.y])
        : p.t === "poly" ? [p.pts.reduce((a, q) => a + q[0], 0) / p.pts.length, p.pts.reduce((a, q) => a + q[1], 0) / p.pts.length]
        : [(p.segs[0][0][0] + p.segs[0][1][0]) / 2, (p.segs[0][0][1] + p.segs[0][1][1]) / 2];
      ray.set(new THREE.Vector3(at[0], -at[1], 50), new THREE.Vector3(0, 0, -1));
      const hit = ray.intersectObjects(ms)[0];
      ok(hit && hit.point.z >= f - 1e-4, `${k} #${i} ${p.t}: ${hit ? `front ${hit.point.z.toFixed(3)} < ${f.toFixed(3)}` : "no solid"} at ${at}`);
      // depth: this primitive reaches its own back
      const d = p.t === "line" || w ? EG.ICON.line : EG.ICON.body, deep = ray.intersectObjects(ms).filter(h => h.object.name === EG.ICON.tone[p.cls]).map(h => h.point.z);
      ok(deep.some(z => near(z, f - d, 1e-3)), `${k} #${i} ${p.t}: no back face at ${(f - d).toFixed(3)} (${deep.map(z => z.toFixed(2))})`);
      // its footprint: the drawn primitive's box (rect, disc, polygon; a ring r ± w/2; a line's points ± w/2 with round caps)
      const bb = new THREE.Box3(); for (const gg of EG.primSolids(THREE, p, f)) { gg.computeBoundingBox(); bb.union(gg.boundingBox); }
      const pts = p.t === "rect" ? [[p.x, p.y], [p.x + p.w, p.y + p.h]] : p.t === "poly" ? p.pts : p.t === "line" ? p.segs.flat() : [[p.x - p.r, p.y - p.r], [p.x + p.r, p.y + p.r]];
      const pad = p.t === "line" || (p.t === "circle" && w) ? w / 2 : 0, xs = pts.map(q => q[0]), ys = pts.map(q => q[1]);
      const want = [Math.min(...xs) - pad, Math.max(...xs) + pad, -Math.max(...ys) - pad, -Math.min(...ys) + pad], got = [bb.min.x, bb.max.x, bb.min.y, bb.max.y];
      ok(want.every((v, j) => near(v, got[j], .02)), `${k} #${i} ${p.t}: footprint ${got.map(v => v.toFixed(2))} vs ${want.map(v => v.toFixed(2))}`);
      n++;
    });
  }
  return `${n} primitives`;
});

check("E2 engine: flywheel, governor arms, sleeve and needle equal their SVG groups over a moving run (and a still frame)", () => {
  let n = 0;
  const moved = new Set();
  for (const [vw, vh] of [[1280, 800], [390, 844]]) {
    const r = view(vw, vh), top = r.svg.querySelector('[data-wk="engine"]');
    let last = {};
    for (let i = 0; i < 80; i++) {
      r.draw({ t: 1 + i / 60, y: 40 * i, vel: i < 50 ? 2800 : 0, still: i === 79 }, [], .3);
      const e = r.root("engine"), G = e.userData.parts.groups;
      for (const key of ["efly", "armL", "armR", "sleeve", "needle"]) {
        same(r, top, e, key, G[key], vw); n++;
        const t = r.svg.querySelector(`[data-wk="${key}"]`).getAttribute("transform");
        if (last[key] != null && last[key] !== t) moved.add(key);
        last[key] = t;
      }
    }
  }
  ok(moved.size === 5, `never moved: ${["efly", "armL", "armR", "sleeve", "needle"].filter(k => !moved.has(k))}`);
  return `${n} group maps`;
});

check("EB budget: every gantry and engine mesh between −depth and +stack in its root's px (posed: carry and ghost shown)", () => {
  let n = 0;
  for (const [vw, vh] of [[1280, 800], [390, 844]]) {
    const r = view(vw, vh);
    for (let i = 0; i < 40; i++) r.draw({ t: 1 + i / 30, dt: 1 / 30 }, [play({ p: i / 40 * GN.serve, top: .8 * vh })]);
    for (const p of ["gantry", "engine"]) {
      const root = r.root(p), inv = root.matrixWorld.clone().invert();
      root.traverse(m => {
        if (!m.isMesh || !m.geometry) return;
        const b = new THREE.Box3(); m.geometry.computeBoundingBox();
        if (m.isInstancedMesh) { const M = new THREE.Matrix4(); for (let j = 0; j < m.count; j++) { m.getMatrixAt(j, M); b.union(m.geometry.boundingBox.clone().applyMatrix4(M)); } b.applyMatrix4(m.matrixWorld.clone().premultiply(inv)); }
        else b.copy(m.geometry.boundingBox).applyMatrix4(m.matrixWorld.clone().premultiply(inv));
        ok(b.min.z >= -T3.depth - 1e-3 && b.max.z <= T3.stack + 1e-3, `${vw} ${p} ${m.parent?.name || m.name}: z ${b.min.z.toFixed(3)}..${b.max.z.toFixed(3)}`);
        n++;
      });
    }
  }
  return `${n} meshes`;
});

console.log(`${ran} passed, ${failed} failed`);
process.exit(failed || !ran ? 1 : 0);
