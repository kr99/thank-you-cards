// D3 C10: the rig and map host (design/D3.md r4 §3 "Rigs and map", §6.6, §6.7). No rig or map builder lands here: C11–C17
// register them (registerRig / registerMap), and until a slot's GL prefix holds a part, its canvases stay blank and every
// SVG part shows, as on every interim publish (§9).
// - One offscreen renderer (the second and last WebGL context), shared by every page rig and the map. It draws one target
//   at a time into the top-left w×h of its own canvas, then the target's 2D canvas copies that region in the same task
//   (WebGL 1.0 §2.2: the drawing buffer is readable until it is presented).
// - Targets: per page, canvas.rig3d.back (before svg.rig.back) and canvas.rig3d.front (before svg.rig.front), the rig
//   SVGs' box (base.css); the map's canvas.map3d under its SVG (map.css). A target redraws when its page's drawn state,
//   size, parts or the builder table changed (card.js already skips a page whose p and state didn't change).
// - GL prefix (§3 "Depth order with the paper"): in a slot's 2D paint order, a machine part goes GL when it has a builder
//   and no earlier SVG element blocks it. A paper element, or a machine part kept SVG by cfg (the feed bed while
//   three.rig.feed is off) or by an overlap, blocks the later parts whose play boxes overlap it (a box not given counts as
//   overlapping everything); a machine part with no builder yet blocks every later part (interim publishes never invert
//   the order). In the front slot the carried items are skipped (they stay SVG and paint over GL there, RG2).
// - Group order (RG3): the GL parts render in paint order, each into a cleared target (depth cleared between groups) and
//   blended onto the slot with its group opacity through C3's compositor, as SVG group opacity.
// Corrections: instead of the rig renderer made at mount -> made on the first target with a GL part (deferred: tunable), so
//   a publish with empty rigs opens no second context; instead of the device pixel ratio alone -> capped so a tall stage
//   fits the context's viewport and renderbuffer limits (deferred: tunable).
import { three as T3 } from "./cfg.js";
import { camera, frame, materials, environment, relight, target, compositor, obliqueK } from "./kit3d.js";

// ---- builder tables (C11–C16 rigs by part name, C17 the map) ----
// builder = { build(ctx, { name, part, slot, pg }) -> { root, pose?(part), opacity?() -> 0..1, twin?() -> [SVG elements],
//             dispose?() } }
const rigs = new Map();
let rigVer = 0, mapB = null;
export function registerRig(name, builder) {
  rigs.set(name, builder); rigVer++;
  return () => { if (rigs.get(name) === builder) { rigs.delete(name); rigVer++; } };
}
export const rigBuilder = name => rigs.get(name);
export const rigNames = () => [...rigs.keys()];
// map builder = { build(ctx, { map, svg }) -> { root, pose?(scene), twin?() -> [SVG elements], dispose?() } }
export function registerMap(builder) { const was = mapB; mapB = builder; rigVer++; return () => { if (mapB === builder) { mapB = was; rigVer++; } }; }
export const mapBuilder = () => mapB;

// ---- slots and the GL prefix ----
// The machine parts of each slot in 2D paint order (card.js buildParts): back = feed, folder; front = placer arm, head,
// stamp arm. card.js hands each page's slots as pg.slots = { back: [{ name, part }], front: [...] }.
export const SLOTS = { back: ["feed", "folder"], front: ["placer", "head", "arm"] };
// A slot's elements in paint order. A part may list its own (C16's folder: machine, then its folding sheet as paper; the
// placer: arm, then its carried items) with part.glOrder() -> [{ name, role, box?, el? }]; otherwise it is one machine
// element named by its slot entry, its box from part.glBox() (not part.box: some parts already use that name for data).
// box: [x0, y0, x1, y1] in stage px over the whole play (RG1), or null (unknown).
export function slotEntries(list = []) {
  return list.flatMap(({ name, part }) => (part?.glOrder?.() ?? [{ name, role: "machine", box: part?.glBox?.() ?? null }])
    .map(e => ({ role: "machine", box: null, ...e, part })));
}
export const overlap = (a, b) => !a || !b || (a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]);
// -> { gl: [entry], svg: [{ name, role, why }] } (why: "paper", "carried", "cfg", "no builder", "behind <name>")
export function glPrefix(entries, { slot, has = n => rigs.has(n), overlaps = overlap, feed = T3.rig.feed } = {}) {
  const gl = [], svg = [], block = [];
  for (const e of entries) {
    if (e.role === "carried" && slot === "front") { svg.push({ name: e.name, role: e.role, why: "carried" }); continue; }
    if (e.role !== "machine") { svg.push({ name: e.name, role: e.role, why: "paper" }); block.push({ e, all: false }); continue; }
    if (e.name === "feed" && !feed) { svg.push({ name: e.name, role: e.role, why: "cfg" }); block.push({ e, all: false }); continue; }
    if (!has(e.name)) { svg.push({ name: e.name, role: e.role, why: "no builder" }); block.push({ e, all: true }); continue; }
    const by = block.find(b => b.all || overlaps(b.e.box, e.box));
    if (by) { svg.push({ name: e.name, role: e.role, why: `behind ${by.e.name}` }); block.push({ e, all: false }); continue; }
    gl.push(e);
  }
  return { gl, svg };
}

// ---- the host ----
export function createRig3d({ THREE, pages, figure = null, map = null, doc = pages[0]?.stage.ownerDocument ?? figure?.ownerDocument,
                              win = doc.defaultView, onLost = () => {} }) {
  const css = name => win.getComputedStyle(doc.documentElement).getPropertyValue(name).trim();
  const canvas = (cls, before) => { const c = doc.createElement("canvas"); c.className = cls; c.setAttribute("aria-hidden", "true");
    before.parentNode.insertBefore(c, before); return c; };
  const targets = [];
  for (const pg of pages) for (const slot of ["back", "front"])
    targets.push({ id: `${pg.i}|${slot}`, pg, slot, el: canvas(`rig3d ${slot}`, pg[slot]), insts: new Map(), key: "", blank: true, marked: [] });
  const mapFrame = figure?.querySelector(".map-frame");
  const mapT = mapFrame ? { id: "map", map, el: canvas("map3d", mapFrame.firstChild), insts: new Map(), key: "", blank: true, marked: [] } : null;
  if (mapT) targets.push(mapT);

  let gl = null; // { renderer, cam, comp, mats, scene, grp, ctx, W, H, max }
  let lost = false;
  const readDpr = () => { const d = win.devicePixelRatio || 1; return T3.dpr == null ? d : Math.min(T3.dpr, d); };
  function ensure() {
    if (gl) return gl;
    const c = doc.createElement("canvas"), renderer = new THREE.WebGLRenderer({ canvas: c, antialias: true, alpha: true });
    renderer.autoClear = false;
    renderer.setClearColor?.(0x000000, 0);
    c.addEventListener?.("webglcontextlost", () => { lost = true; onLost(); });
    const g = renderer.getContext?.(), vp = g?.getParameter?.(g.MAX_VIEWPORT_DIMS);
    const max = Math.min(vp?.[0] ?? 4096, vp?.[1] ?? 4096, g?.getParameter?.(g.MAX_RENDERBUFFER_SIZE) ?? 4096, renderer.capabilities?.maxTextureSize ?? 4096);
    const scene = new THREE.Scene(), mats = materials(THREE, css);
    relight(THREE, scene, css);
    if (T3.env.k > 0) { scene.environment = environment(THREE, renderer, css); scene.environmentIntensity = T3.env.k; }
    gl = { renderer, cam: camera(THREE), comp: compositor(THREE), mats, scene, grp: target(THREE, renderer), W: 0, H: 0, max, dpr: 0,
           ctx: { THREE, k: obliqueK(), css, mat: mats.get, rig: T3.rig } };
    return gl;
  }

  // ---- marks: the SVG twins of GL parts get data-gl (backdrop.css hides them in 3D; their tags stay, base.css) ----
  function mark(t, els) {
    for (const el of t.marked) if (!els.includes(el)) el.removeAttribute("data-gl");
    for (const el of els) if (!el.hasAttribute("data-gl")) el.setAttribute("data-gl", "");
    t.marked = els;
  }
  // ---- per target: the GL parts and their instances ----
  function sync(t) {
    if (t === mapT) {
      const want = mapB ? [{ name: "map", builder: mapB, part: t.map }] : [];
      return sync1(t, want, () => ({ map: t.map, svg: mapFrame.querySelector("svg") }));
    }
    const { gl: on } = glPrefix(slotEntries(t.pg.slots?.[t.slot]), { slot: t.slot });
    return sync1(t, on.map(e => ({ ...e, builder: rigs.get(e.name) })), e => ({ name: e.name, part: e.part, slot: t.slot, pg: t.pg }));
  }
  function sync1(t, want, arg) {
    const keep = new Set();
    for (const e of want) {
      const id = `${e.name}`;
      let rec = t.insts.get(id);
      if (rec && (rec.part !== e.part || rec.builder !== e.builder)) { rec.inst.dispose?.(); rec = null; }
      if (!rec) rec = { inst: e.builder.build(ensure().ctx, arg(e)), part: e.part, builder: e.builder };
      t.insts.set(id, rec); keep.add(id);
    }
    for (const [id, rec] of t.insts) if (!keep.has(id)) { rec.inst.dispose?.(); t.insts.delete(id); }
    mark(t, [...t.insts.values()].flatMap(r => r.inst.twin?.() ?? []));
    return [...t.insts.values()]; // paint order (Map keeps insertion order; want is in paint order)
  }
  const sizeOf = t => t === mapT ? (() => { const s = mapFrame.querySelector("svg")?.viewBox?.baseVal; return [s?.width || mapFrame.clientWidth, s?.height || mapFrame.clientHeight]; })()
    : [t.pg.G?.stageW ?? 0, t.pg.G?.stageH ?? 0];
  const stateOf = t => t === mapT ? (t.map?.scene ?? t.map?.state?.m ?? "") : `${t.pg.p}|${t.pg.md}|${t.pg.drawn}`;

  // ---- drawing (3D frames only: card.js calls draw() from its loop while 3D shows) ----
  function render(t, list, w, h) {
    const G = ensure(), { renderer, cam, comp, scene, grp } = G;
    // C10 review [should]: instead of the cap from this target's max(w, h) (a short target after a tall one lifted dpr back up
    // while the shared buffer stayed tall, so the buffer passed G.max) -> from the buffer's own size, max(G.W, w, G.H, h)
    const W2 = Math.max(G.W, w), H2 = Math.max(G.H, h), dpr = Math.min(readDpr(), G.max / Math.max(W2, H2));
    const cw = Math.round(w * dpr), ch = Math.round(h * dpr);
    if (t.el.width !== cw || t.el.height !== ch) { t.el.width = cw; t.el.height = ch; }
    if (dpr !== G.dpr || W2 !== G.W || H2 !== G.H) { G.dpr = dpr; G.W = W2; G.H = H2; renderer.setPixelRatio(dpr); renderer.setSize(G.W, G.H, false); }
    frame(THREE, cam, w, h, G.ctx.k);
    grp.setSize(cw, ch);
    renderer.setRenderTarget(null);
    renderer.setViewport(0, G.H - h, w, h); renderer.setScissor(0, G.H - h, w, h); renderer.setScissorTest(true);
    renderer.clear();
    for (const rec of list) { // paint order; each group alone in a cleared target (depth cleared between), then blended
      const { inst } = rec, o = inst.opacity?.() ?? 1;
      if (!inst.root || o <= 0) continue;
      inst.pose?.(rec.part);
      scene.add(inst.root);
      renderer.setRenderTarget(grp); renderer.clear(); renderer.render(scene, cam);
      scene.remove(inst.root);
      renderer.setRenderTarget(null);
      comp.blit(renderer, grp, o, true, null);
    }
    renderer.setScissorTest(false);
    const c2 = t.el.getContext("2d");
    if (!c2) return; // C12: no 2D context (jsdom without canvas): nothing to copy into
    c2.clearRect(0, 0, cw, ch);
    c2.drawImage(renderer.domElement, 0, 0, cw, ch, 0, 0, cw, ch); // same task as the render (WebGL 1.0 §2.2)
    t.blank = false;
  }
  function clear(t) {
    if (t.blank) return;
    t.el.getContext("2d")?.clearRect(0, 0, t.el.width, t.el.height);
    t.blank = true;
  }
  let drawnTargets = 0;
  function draw() {
    if (lost) return;
    drawnTargets = 0;
    for (const t of targets) {
      const list = sync(t), [w, h] = sizeOf(t);
      if (!list.length || !w || !h) { clear(t); t.key = ""; continue; }
      const key = `${stateOf(t)}|${w}x${h}|${readDpr()}|${rigVer}|${list.map(r => r.inst.opacity?.() ?? 1).join()}`;
      if (key === t.key && !t.blank) continue;
      t.key = key;
      render(t, list, w, h);
      drawnTargets++;
    }
  }

  return {
    draw, targets,
    get renderer() { return gl?.renderer ?? null; },
    get drawn() { return drawnTargets; },
    prefix: (pg, slot) => glPrefix(slotEntries(pg.slots?.[slot]), { slot }),
    dispose() {
      for (const t of targets) { for (const [, rec] of t.insts) rec.inst.dispose?.(); t.insts.clear(); mark(t, []); t.el.remove(); }
      if (gl) { gl.grp.dispose(); gl.comp.dispose(); gl.mats.dispose(); gl.scene.environment?.dispose?.(); gl.renderer.dispose(); gl = null; }
    }
  };
}
