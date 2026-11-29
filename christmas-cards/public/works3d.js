// D3 C3: the works' GL view (design/D3.md §3). backdrop.js stays the model and the SVG view; this reads its per-frame s,
// its placement (built.placed, built.pipes, the sets' x/A/rate/sc/vis) and the parts' poses, and draws the passes that
// are live onto canvas.works3d (card.js mounts it in 3D). Nothing here holds machine state, so modes can't drift apart.
// - Builder table: register(kind, builder) (kinds: train, flywheel, beam, boiler, pump, vessel, pipe, mill, pipes, crown,
//   deck, gantry, engine), so C5–C9 add files without editing this one. builder = { build(ctx, entry) -> { root?, pose?(s),
//   render?(renderer, rect, s), dispose?() }, needs?: [kinds] } (needs: the boiler unit's injected mill, ctx.builder(kind)).
//   Builders work in part-local CSS px with y up (x, −y_svg), front face at z = 0, depth to −z, riders ≤ three.stack in front.
// - Placement (here, once for every builder): a layer part as backdrop places it, translate (ox, y) scale s (depth scales
//   too), its mirror (translate (vw, dy) scale(−1, 1)) and the tile copy +T, each its own instance; the layer's slide group
//   at parallax(y, rate, T); pipes at their tile x; the gantry at scale gs; the engine at its corner box. Set pieces render
//   with their own camera into their layer's target, scissored to the set's box, while visible (the SVG writers' gate).
// - Live passes: bottom-up and whole. A pass is GL when every thing in it has a builder and every pass below is GL; the
//   rest stay SVG above the canvas. Each live pass's SVG twin gets data-gl (backdrop.css hides it in 3D; g.wk-steam and
//   label tags never do).
// - Resize: one ResizeObserver callback does setSize -> frame -> targets -> render (setSize clears the buffer), at
//   devicePixelRatio (cfg three.dpr caps it), re-read on a resolution change.
// - recolor(): materials and lights re-read tokens.css, the environments rebuild; run on a backdrop rebuild whose tokens differ.
import { works as W, three as T3 } from "./cfg.js";
import { parallax } from "./backdrop.js";
import { clamp } from "./svg.js";
import { glinted } from "./three-gears.js";
import { LAYERS, PASSES, obliqueK, camera, frame, materials, environment, relight, plan, target, compositor } from "./kit3d.js";

const table = new Map();
let version = 0;
// Returns a function that takes the builder out again (checks).
export function register(kind, builder) { table.set(kind, builder); version++; return () => { if (table.get(kind) === builder) { table.delete(kind); version++; } }; }
const has = kind => table.has(kind) && (table.get(kind).needs ?? []).every(k => table.has(k));
// D3 C5 hook (additive): the builder files' tables go in at load. The file can't call register() itself: works3d.js
// importing it would run it before `table` exists (a module cycle). C6, C7 and C9 add their own import and line here (C6, C7: below).
import { BUILDERS as TRAINS } from "./works3d-trains.js";
for (const [k, b] of Object.entries(TRAINS)) register(k, b);
import { BUILDERS as ENGINES } from "./plant3d-engines.js"; // D3 C6 hook (additive): mill, beam, pump
for (const [k, b] of Object.entries(ENGINES)) register(k, b);
import { BUILDERS as VESSELS } from "./plant3d-vessels.js"; // D3 C7 hook (additive): vessel, pipe, boiler (needs mill), throttle, ram
for (const [k, b] of Object.entries(VESSELS)) register(k, b);
import { BUILDERS as SETS } from "./three-gears.js"; // D3 C8 hook (additive): the set pieces crown (mid) and deck (near)
for (const [k, b] of Object.entries(SETS)) register(k, b);
import { BUILDERS as ENGINE } from "./engine3d.js"; // D3 C9 hook (additive): gantry (needs ram) and engine
for (const [k, b] of Object.entries(ENGINE)) register(k, b);

// What backdrop's part i is: its parts are the cfg trains, then the flywheel, then the plant (backdrop.js build()).
export const kindOf = i => i < W.trains.length ? "train" : i === W.trains.length ? "flywheel" : W.plant[i - W.trains.length - 1].make;

// Each pass's things from backdrop's state: { far: [{kind, at, item, key}], ..., gantry: [...], engine: [...] }.
export function contents(built, sets = []) {
  const c = Object.fromEntries(PASSES.map(k => [k, []]));
  for (const p of built.placed) c[p.layer].push({ kind: kindOf(p.i), at: "part", item: p, key: `p${p.i}` });
  built.pipes.forEach((p, j) => c[p.layer].push({ kind: "pipes", at: "pipe", item: p, key: `pipe${j}` }));
  for (const p of sets) c[p.spec.layer].push({ kind: p.spec.make, at: "set", item: p, key: p.key });
  c.gantry.push({ kind: "gantry", at: "gantry", key: "gantry" });
  c.engine.push({ kind: "engine", at: "engine", key: "engine" });
  return c;
}
export function livePasses(c, ok = has) {
  const live = [];
  for (const k of PASSES) { if (!c[k].every(e => ok(e.kind))) break; live.push(k); }
  return live;
}

// The SVG twin of each live pass: a layer's tile children and its tile copy (<use>), its set groups; the gantry's parts;
// the engine group's children except the steam. Label tags (text.lb-tag) are never marked.
export function marks(svg, live) {
  const want = new Set(), add = els => { for (const el of els) if (!el.matches(".lb-tag, .wk-steam")) want.add(el); };
  for (const k of LAYERS) if (live.includes(k)) {
    const tile = svg.querySelector(`#wk-${k}`);
    if (tile) add([...tile.children, ...[...tile.parentNode.children].filter(el => el.tagName.toLowerCase() === "use")]);
    add(svg.querySelectorAll(`.wk-layer.${k} > [data-wk$="-vis"]`));
  }
  if (live.includes("gantry")) add(svg.querySelector('[data-wk="gantry"] > g')?.children ?? []);
  if (live.includes("engine")) add(svg.querySelector('[data-wk="engine"]')?.children ?? []);
  for (const el of svg.querySelectorAll("[data-gl]")) if (!want.has(el)) el.removeAttribute("data-gl");
  for (const el of want) if (!el.hasAttribute("data-gl")) el.setAttribute("data-gl", "");
  return want.size;
}

export function createWorks3d({ THREE, canvas, renderer, backdrop, doc = canvas.ownerDocument, win = doc.defaultView }) {
  const svg = doc.querySelector("svg.works"), css = name => win.getComputedStyle(doc.documentElement).getPropertyValue(name).trim();
  const cam = camera(THREE), comp = compositor(THREE), mats = materials(THREE, css), k = obliqueK();
  const targets = Object.fromEntries([...PASSES, "layers", "sets"].map(p => [p, target(THREE, renderer)])); // sets: D3 C8 review
  const scenes = Object.fromEntries(PASSES.map(p => [p, new THREE.Scene()]));
  const envs = {};
  const ctx = { THREE, k, depth: T3.depth, stack: T3.stack, css, mat: mats.get, builder: kind => table.get(kind),
                env: (glint = 1) => envs[glint] ??= environment(THREE, renderer, css, glinted(glint)) };
  const insts = new Map(); // key|copy -> { inst, holder, sig }
  let built = null, sets = [], live = [], drawn = [], ver = -1, w = 0, h = 0, dpr = 1, tokens = "", cleared = true, mq = null;
  renderer.autoClear = false;
  renderer.setClearColor?.(0x000000, 0);
  const slides = {};
  for (const p of PASSES) {
    relight(THREE, scenes[p], css);
    if (LAYERS.includes(p)) { slides[p] = new THREE.Group(); scenes[p].add(slides[p]); }
  }
  const TOK = ["--bg", "--bg-deep", "--brass", "--brass-hi", "--brass-lo", "--copper", "--copper-lo", "--steel", "--steel-lo", "--iron", "--iron-hi", "--iron-lo"];
  const tokenSig = () => TOK.map(css).join();

  // ---- placement ----
  const group = (x = 0, y = 0, sx = 1, sy = sx, sz = sx) => { const g = new THREE.Group(); g.position.set(x, y, 0); g.scale.set(sx, sy, sz); return g; };
  // Each instance of entry e: copy name, holder (added to the tile or scene), inner (the root's parent), tile (0 | 1 | null).
  function holders(e) {
    const { item } = e, one = (copy, holder, tile, inner = holder) => ({ copy, holder, inner, tile });
    if (e.at === "part") return [0, 1].flatMap(t => {
      const m = group(built.vw, -item.dy, -1, 1, 1), mi = group(item.ox, -item.y, item.s); m.add(mi);
      return [one(`t${t}`, group(item.ox, -item.y, item.s), t), one(`t${t}m`, m, t, mi)];
    });
    if (e.at === "pipe") return [0, 1].map(t => one(`t${t}`, group(), t));
    if (e.at === "gantry") return [one("", group(0, 0, backdrop.state.geo.gs), null)];
    if (e.at === "engine") { const { x, y, size } = backdrop.state.geo.engine; return [one("", group(x, -y, size / 100), null)]; }
    return [one("", null, null)]; // a set: its own camera, no holder
  }
  const sigOf = e => JSON.stringify(e.at === "part" ? [e.item.part.box, e.item.s] : e.at === "pipe" ? e.item : e.at === "set" ? e.item.part.box : backdrop.state.geo);
  function place(c) {
    for (const p of LAYERS) { slides[p].clear(); for (const t of [0, 1]) slides[p].add(group(0, -t * built.T)); }
    for (const p of ["gantry", "engine"]) for (const ch of [...scenes[p].children]) if (ch !== scenes[p].userData.rig) scenes[p].remove(ch);
    const keep = new Set();
    for (const p of live) for (const e of c[p]) for (const { copy, holder, inner, tile } of holders(e)) {
      const id = `${p}|${e.kind}|${e.key}|${copy}`, sig = sigOf(e);
      let rec = insts.get(id);
      if (rec && rec.sig !== sig) { rec.inst.dispose?.(); rec = null; }
      if (!rec) rec = { inst: table.get(e.kind).build(ctx, { ...e, copy, ...(e.at === "gantry" && { item: { geo: backdrop.state.geo } }) }), sig }; // D3 C9: the gantry builds from backdrop's geometry
      rec.e = e; insts.set(id, rec); keep.add(id);
      if (!holder) continue;
      if (rec.inst.root) { rec.inst.root.removeFromParent(); inner.add(rec.inst.root); }
      (tile === null ? scenes[p] : slides[p].children[tile]).add(holder);
    }
    for (const [id, rec] of insts) if (!keep.has(id)) { rec.inst.dispose?.(); insts.delete(id); }
  }
  // The scene graph follows backdrop's build, the live passes and the builder table.
  function sync() {
    const st = backdrop.state;
    if (st.built === built && version === ver && st.sets === sets) return;
    const rebuilt = st.built !== built;
    built = st.built; sets = st.sets; ver = version;
    if (rebuilt && tokenSig() !== tokens) recolor();
    const c = contents(built, sets);
    live = livePasses(c);
    drawn = live.filter(p => c[p].length); // an empty pass (the far layer on phones) is live but draws nothing
    place(c);
    marks(svg, drawn);
  }

  // ---- drawing ----
  const setRect = (t, r) => { // a set's box in the target's px (y from the bottom)
    const x = r[0] * dpr, y = (h - r[3]) * dpr, rw = (r[2] - r[0]) * dpr, rh = (r[3] - r[1]) * dpr;
    t.viewport.set(x, y, rw, rh); t.scissor.set(x, y, rw, rh); t.scissorTest = true;
  };
  // The sets of pass p drawn into target t: own false, those drawn in their layer pass; own true, those a builder marks own
  // (D3 C8 review: the crown, so its glint shows as on the samples page: drawn on their own target, composited over the
  // layers at cfg three.setO, under the passes above their layer; see draw()).
  function renderSets(p, t, own, s) {
    let n = 0;
    for (const [, rec] of insts) {
      const { e, inst } = rec;
      if (e.at !== "set" || e.item.spec.layer !== p || !inst.render || !e.item.vis || e.item.hidden || !!inst.own !== own) continue;
      const q = e.item, [b0, b1, b2, b3] = q.part.box, Y = clamp(q.A - q.rate * s.y, q.lo, q.hi);
      setRect(t, [q.x + q.sc * b0, Y + q.sc * b1, q.x + q.sc * b2, Y + q.sc * b3]);
      renderer.setRenderTarget(t); renderer.clearDepth(); // the set draws over its layer, as its SVG group does
      inst.render(renderer, { w: (b2 - b0) * q.sc, h: (b3 - b1) * q.sc }, s);
      t.viewport.set(0, 0, t.width, t.height); t.scissorTest = false; n++;
    }
    return n;
  }
  function renderPass(p, s) {
    const t = targets[p];
    renderer.setRenderTarget(t); renderer.clear();
    renderer.render(scenes[p], cam);
    renderSets(p, t, false, s);
  }
  // The own sets over the layers: each layer's into the sets target, masked by the live layer passes above it.
  function ownSets(s) {
    const t = targets.sets;
    for (const p of LAYERS) {
      if (!drawn.includes(p)) continue;
      renderer.setRenderTarget(t); renderer.clear();
      if (!renderSets(p, t, true, s)) continue;
      // The mask: the live layer pass right above (mid's set under near). A far set would need far and mid merged; no
      // own set sits in far (cfg works.sets), so one mask holds.
      const above = LAYERS.slice(LAYERS.indexOf(p) + 1).filter(q => drawn.includes(q));
      comp.blit(renderer, t, T3.setO, true, null, above.length ? targets[above[0]] : null);
    }
  }
  function draw() {
    const s = backdrop.state.s;
    if (!s || !backdrop.state.built) return;
    sync();
    if (!w || !h) return;
    if (!drawn.length) { // nothing live to draw (no builders yet): keep the canvas clear
      if (!cleared) { renderer.setRenderTarget(null); renderer.clear(); cleared = true; }
      return;
    }
    for (const p of drawn) if (!scenes[p].environment && T3.env.k > 0) { scenes[p].environment = ctx.env(); scenes[p].environmentIntensity = T3.env.k; }
    for (const [, { inst }] of insts) inst.pose?.(s);
    for (const p of LAYERS) slides[p].position.y = -parallax(s.y, W.layers[p].rate, built.T);
    renderer.setRenderTarget(null); renderer.clear();
    let layersClear = false;
    for (const step of plan(s, built.narrow, drawn)) {
      if (step.into === "layers" && !layersClear) { renderer.setRenderTarget(targets.layers); renderer.clear(); layersClear = true; }
      if (step.pass !== "layers") renderPass(step.pass, s);
      comp.blit(renderer, targets[step.pass], step.o, step.enc, step.into === "layers" ? targets.layers : null);
      if (step.pass === "layers") ownSets(s); // D3 C8 review: right over the layers, under the gantry and engine
    }
    cleared = false;
  }

  // ---- size, pixel ratio, colours ----
  const readDpr = () => { const d = win.devicePixelRatio || 1; return T3.dpr == null ? d : Math.min(T3.dpr, d); };
  const shown = () => doc.documentElement.dataset.motion === "3d";
  function size() {
    w = canvas.clientWidth; h = canvas.clientHeight;
    if (!w || !h) return;
    dpr = readDpr();
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    frame(THREE, cam, w, h, k);
    for (const t of Object.values(targets)) t.setSize(Math.round(w * dpr), Math.round(h * dpr));
    cleared = false;
    if (shown()) draw(); // setSize cleared the buffer: draw now (in 2D / Off the canvas is hidden; the next 3D frame draws)
  }
  function watchDpr() { // MDN Window.devicePixelRatio, "Monitoring screen resolution or zoom level changes"
    mq?.removeEventListener?.("change", onDpr);
    mq = win.matchMedia?.(`(resolution: ${win.devicePixelRatio || 1}dppx)`);
    mq?.addEventListener?.("change", onDpr);
  }
  function onDpr() { watchDpr(); size(); }
  function recolor() {
    tokens = tokenSig();
    mats.recolor(css);
    for (const p of PASSES) relight(THREE, scenes[p], css);
    for (const g of Object.keys(envs)) { envs[g].dispose(); delete envs[g]; }
    for (const p of PASSES) scenes[p].environment = null; // rebuilt from the new --bg on the next draw (ctx.env)
  }
  const ro = new win.ResizeObserver(size);
  ro.observe(canvas);
  watchDpr();
  size();

  return {
    draw, size, recolor,
    get live() { return live.slice(); }, get drawn() { return drawn.slice(); }, camera: cam, targets, scenes, ctx,
    dispose() {
      ro.disconnect(); mq?.removeEventListener?.("change", onDpr);
      for (const [, rec] of insts) rec.inst.dispose?.();
      insts.clear();
      for (const t of Object.values(targets)) t.dispose();
      for (const g of Object.keys(envs)) envs[g].dispose();
      comp.dispose(); mats.dispose();
      for (const el of svg.querySelectorAll("[data-gl]")) el.removeAttribute("data-gl");
    }
  };
}
