// D3 C16: the GL back slot (public/back3d.js, the folder machine) against origami.js's pose seam and its SVG. Run from
// /home/user:   JSDOM_DIR=/home/user node /mnt/project-files/xmas-card/checks/back3d.check.mjs
// (a folder whose node_modules has jsdom and three; JSDOM_DIR, else the cwd).
// RP1 folder (D3 §8.1): the writer rebuilt on `pose` puts the same DOM as before the refactor: the seeded trace of
//   fixtures/three-card/folder-trace.mjs (8 pages × 200 (ph)) equals folder-poses.json, recorded before C16; and the
//   handle's pose is frozen plain numbers.
// FB0 build: rig3d.js has "folder" registered (back3d.js's RIG); one mesh per machine element in the SVG's paint order
//   (renderOrder rising, depth cleared before each); z in [−depth, 0]; opacity() = pose.o = the SVG root's opacity;
//   twin() = exactly the machine elements (not rivets, sheets or hopper); dispose frees every geometry; no rig -> no root.
// RG1 back (D3 §8.1): per page, rig3d's GL prefix on the real back slot (feed, folder): the feed stays SVG (three.rig.feed
//   off), the folder is GL exactly when its machine box misses the feed's box, and the sheets and hopper stay SVG; the
//   feed's glBox holds its bed and roller tips (read from the DOM); the folder's machine box holds every GL silhouette point
//   over the play. Fails if no page puts the folder in GL.
// SC1 folder (D3 §8.1): every machine element's projected 3D silhouette (vertices and edge midpoints, front and back)
//   lies inside its 2D outline to .05 px at 50 posed samples a page; outlines from the SVG itself: each element's own
//   rect, circle or path, through the transforms on it and its ancestors (parsed here), gears from svg.js gearPts and holes.
// FV visible: every machine element with a 2D area over 1 px² has a visible mesh (201 samples a page).
// A check that ran no case fails; the run fails if any check fails or none ran.
import fs from "node:fs";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

const DIR = process.env.JSDOM_DIR ?? process.cwd(), pub = new URL("../public/", import.meta.url);
const { JSDOM } = createRequire(`${DIR}/`)("jsdom");
const THREE = await import(pathToFileURL(`${DIR}/node_modules/three/build/three.module.js`));
const B3 = await import(new URL("back3d.js", pub)), R3 = await import(new URL("rig3d.js", pub));
const { rigGeom, createFeed } = await import(new URL("page.js", pub));
const { laneOf } = await import(new URL("placer.js", pub));
const { createFolder, SHAPES } = await import(new URL("origami.js", pub));
const { HEADS } = await import(new URL("heads.js", pub));
const { gearPts, gearHoles, gearGeom } = await import(new URL("svg.js", pub));
const { materials, obliqueK } = await import(new URL("kit3d.js", pub));
const { three: T3, fold: E, cycle: C } = await import(new URL("cfg.js", pub));
const { measure } = await import(new URL("../checks/stage-model.mjs", pub));
const { trace } = await import(new URL("fixtures/three-card/folder-trace.mjs", import.meta.url));

let failed = 0, ran = 0;
const ok = (c, m) => { if (!c) throw new Error(m); };
async function check(name, fn) {
  const t = Date.now(); ran++;
  try { const note = await fn(); console.log(`PASS ${name}${note ? ` (${note})` : ""} [${((Date.now() - t) / 1000).toFixed(1)} s]`); }
  catch (e) { failed++; console.log(`FAIL ${name}: ${e.message}`); }
}
const TAU = 2 * Math.PI, k = obliqueK(), DEPTH = T3.rig.depth, TOL = .05;
const ctx = { THREE, k, css: () => "#a07a3a", mat: materials(THREE, () => "#a07a3a").get, rig: T3.rig };
const NAMES = Object.keys(SHAPES);

// pages: screens × heights × machines/feeds, with O's lane and without; every folder spot and both gates among them
const PAGES = [];
for (const vw of [360, 390, 800, 1280]) for (const H of [160, 300, 450]) for (const kind of ["crank", "clamshell", "typewheel"]) for (const wl of [true, false]) {
  const feeds = HEADS[kind].feeds ?? Object.keys(C.feeds), feed = feeds[(vw + H) % feeds.length];
  const d = new JSDOM(`<svg><g class="back"></g></svg>`).window.document, back = d.querySelector(".back");
  const lane = wl ? laneOf(vw) : null, G = rigGeom(measure(vw, 900, H, { lane }), feed), n = 1 + (vw + H) % 3;
  const feedP = createFeed(back, G), part = createFolder(back, G, { shapes: Array.from({ length: n }, (_, i) => NAMES[(i + vw) % NAMES.length]), kind, lane });
  if (!part.box) continue;
  PAGES.push({ tag: `${vw} ${kind} ${feed} H${H} n${n}${wl ? "" : " nolane"} ${part.box.spot}/${part.box.gate}`, part, feedP, back });
}
function* samples(part, N = 50) {
  let seed = 5; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
  for (let i = 0; i < N; i++) {
    const ph = { feed: 1, print: 1, stamp: 1, turn: 0, fold: i === 0 ? 0 : i === N - 1 ? 1 : N > 50 ? i / (N - 1) : rnd(), drop: N <= 50 && i % 9 === 8 ? rnd() * .5 : 0 };
    part.update(ph); yield ph;
  }
}
const proj = v => [v.x - v.z * k[0], -v.y - v.z * k[1]];
function pointsOf(me) { // unique vertices and unique triangle-edge midpoints, projected; with z
  me.updateWorldMatrix(true, false);
  const g = me.geometry, p = g.attributes.position, idx = g.index, v = new THREE.Vector3(), id = new Map(), W = [], ix = [];
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const key = `${v.x.toFixed(5)} ${v.y.toFixed(5)} ${v.z.toFixed(5)}`;
    if (!id.has(key)) { id.set(key, W.length); v.applyMatrix4(me.matrixWorld); W.push([v.x, v.y, v.z]); } ix.push(id.get(key)); }
  const out = W.map(w => ({ s: proj({ x: w[0], y: w[1], z: w[2] }), z: w[2] })), tri = idx ? Array.from(idx.array, i => ix[i]) : ix, seen = new Set();
  for (let t = 0; t + 2 < tri.length; t += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) {
    const i = Math.min(tri[t + a], tri[t + b]), j = Math.max(tri[t + a], tri[t + b]), key = i * 1e6 + j;
    if (i === j || seen.has(key)) continue; seen.add(key);
    const A = W[i], Bq = W[j]; out.push({ s: proj({ x: (A[0] + Bq[0]) / 2, y: (A[1] + Bq[1]) / 2, z: (A[2] + Bq[2]) / 2 }), z: (A[2] + Bq[2]) / 2 });
  }
  return out;
}

// ---- the SVG's own geometry: transforms parsed from the attributes (element and ancestors up to g.back) ----
const mul = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
function parseT(str) {
  let M = [1, 0, 0, 1, 0, 0];
  for (const [, fn, args] of (str ?? "").matchAll(/(\w+)\(([^)]*)\)/g)) {
    const v = args.trim().split(/[\s,]+/).map(Number);
    const T = fn === "translate" ? [1, 0, 0, 1, v[0], v[1] ?? 0] : fn === "scale" ? [v[0], 0, 0, v[1] ?? v[0], 0, 0] : fn === "matrix" ? v
      : fn === "rotate" ? (a => [Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), 0, 0])(v[0] * Math.PI / 180) : null;
    ok(T, `transform ${fn}`); M = mul(M, T);
  }
  return M;
}
const ctm = el => { let M = [1, 0, 0, 1, 0, 0]; for (let e = el; e && !e.classList?.contains("back"); e = e.parentNode) M = mul(parseT(e.getAttribute?.("transform")), M); return M; };
const inv = m => { const d = m[0] * m[3] - m[1] * m[2]; return [m[3] / d, -m[1] / d, -m[2] / d, m[0] / d, (m[2] * m[5] - m[3] * m[4]) / d, (m[1] * m[4] - m[0] * m[5]) / d]; };
const ap = (m, [x, y]) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
const segD = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy, u = L2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2)) : 0;
  return Math.hypot(p[0] - a[0] - u * dx, p[1] - a[1] - u * dy); };
function rings(R) { // even-odd over rings: inside -> −(depth to the nearest edge in its y band), else +edge distance
  const E = R.flatMap(pts => pts.map((a, i) => [a, pts[(i + 1) % pts.length]])), ys = E.flatMap(([a, b]) => [a[1], b[1]]);
  const y0 = Math.min(...ys), y1 = Math.max(...ys), NB = Math.max(1, Math.min(512, E.length >> 2)), h = (y1 - y0) / NB || 1;
  const band = Array.from({ length: NB }, () => []), bi = y => Math.max(0, Math.min(NB - 1, Math.floor((y - y0) / h)));
  for (const e of E) for (let b = bi(Math.min(e[0][1], e[1][1])); b <= bi(Math.max(e[0][1], e[1][1])); b++) band[b].push(e);
  const dist = p => { let dm = Infinity; for (const [a, b] of E) dm = Math.min(dm, segD(p, a, b)); return dm; };
  return p => {
    if (p[1] < y0 || p[1] > y1) return dist(p);
    let inside = false, dm = Infinity;
    for (const e of band[bi(p[1])]) { const [[xi, yi], [xj, yj]] = e; dm = Math.min(dm, segD(p, e[0], e[1]));
      if ((yi > p[1]) !== (yj > p[1]) && p[0] < (xj - xi) * (p[1] - yi) / (yj - yi) + xi) inside = !inside; }
    return inside ? -dm : dist(p);
  };
}
const arc = (r, a0, a1, n = 64) => Array.from({ length: n + 1 }, (_, i) => [r * Math.cos(a0 + (a1 - a0) * i / n), r * Math.sin(a0 + (a1 - a0) * i / n)]);
const GEARS = {}; // gear N -> its outline in its own frame (built once)
const num = (el, a, d = 0) => el.hasAttribute(a) ? +el.getAttribute(a) : d;
// an element's outline in its own frame (signed distance in its units) and its 2D area there
function localShape(el, gearN) {
  const tag = el.tagName.toLowerCase();
  if (tag === "rect") {
    const x = num(el, "x"), y = num(el, "y"), w = num(el, "width"), h = num(el, "height"), r = Math.min(num(el, "rx"), w / 2, h / 2);
    return { area: w * h - (4 - Math.PI) * r * r, f: p => { const cx = Math.max(x + r, Math.min(x + w - r, p[0])), cy = Math.max(y + r, Math.min(y + h - r, p[1]));
      return r ? Math.hypot(p[0] - cx, p[1] - cy) - r : Math.max(x - p[0], p[0] - x - w, y - p[1], p[1] - y - h); } };
  }
  if (tag === "circle") { const c = [num(el, "cx"), num(el, "cy")], r = num(el, "r"); return { area: Math.PI * r * r, f: p => Math.hypot(p[0] - c[0], p[1] - c[1]) - r }; }
  if (el.classList.contains("gear")) return { area: Infinity, f: GEARS[gearN] ??= (m => rings([gearPts(gearN, m), ...gearHoles(gearN, m).map(({ ri, ro, a }) => [...arc(ro, a[1], a[2]), ...arc(ri, a[3], a[0])])]))(E.train.m) };
  if (el.classList.contains("of-crank")) { // "M0 0L<x> 0", round caps, stroke 2.2 (origami.css)
    const v = el.getAttribute("d").match(/-?[\d.]+/g).map(Number), a = [v[0], v[1]], b = [v[2], v[3]];
    return { area: Infinity, f: p => segD(p, a, b) - 1.1 };
  }
  throw new Error(`no outline for ${el.outerHTML.slice(0, 60)}`);
}
// the SVG element each mesh stands for (by back3d.js's keys)
function elOf(root, key) {
  const spins = [...root.querySelectorAll(".of-art .spin")], rams = root.querySelectorAll(".of-ram");
  const [kind, i] = key.split(" ");
  return { plate: root.querySelector(".plate-fe"), table: root.querySelector(".of-table"), post: root.querySelector(".of-post"), sleeve: root.querySelector(".of-sleeve"),
           lip: root.querySelector(".of-lip"), crank: root.querySelector(".of-crank"), knob: root.querySelector(".of-knob"),
           gear: spins[+i]?.querySelector(".gear"), hub: spins[+i]?.querySelector(".hub") }[kind] ?? (key === "ram rod" ? rams[0] : key === "ram block" ? rams[1] : null);
}
function outline(part, me) {
  const el = elOf(part.root, me.name); ok(el, `no SVG element for ${me.name}`);
  const M = ctm(el), Mi = inv(M), sc = Math.sqrt(Math.abs(M[0] * M[3] - M[1] * M[2]));
  const gi = me.name.startsWith("gear") ? +me.name.split(" ")[1] : 0, S = localShape(el, part.rig.train[gi].N);
  return { f: p => S.f(ap(Mi, p)) * sc, area: S.area * sc * sc };
}

await check("RP1 folder: the writer on the pose seam equals the pre-refactor trace (8 pages × 200 seeded ph); pose frozen plain numbers", async () => {
  const want = JSON.parse(fs.readFileSync(new URL("fixtures/three-card/folder-poses.json", import.meta.url), "utf8")), got = await trace(pub, DIR);
  let n = 0; const bad = [];
  for (const [key, hs] of Object.entries(want)) { ok(Array.isArray(hs) && got[key]?.length === hs.length, `${key}: ${got[key]?.length} states, want ${hs.length}`);
    hs.forEach((h, i) => { n++; if (got[key][i] !== h) bad.push(`${key} #${i}`); }); }
  ok(n >= 1000, `${n} states`);
  ok(!bad.length, `${bad.length} differ: ${bad.slice(0, 4).join("; ")}`);
  for (const { tag, part } of PAGES.slice(0, 6)) for (const ph of samples(part, 10)) {
    const q = part.pose;
    ok(Object.isFrozen(q) && Object.isFrozen(q.items) && q.items.every(Object.isFrozen), `${tag}: pose not frozen`);
    ok(["o", "lip", "ram", "theta"].every(a => Number.isFinite(q[a])) && q.items.every(it => Number.isFinite(it.u) && typeof it.active === "boolean"), `${tag}: pose not plain numbers`);
    ok(Math.abs(+part.root.getAttribute("opacity") - q.o) <= .005, `${tag}: opacity ${part.root.getAttribute("opacity")} vs ${q.o}`);
  }
  return `${n} states, ${new Set(Object.values(want).flat()).size} distinct, 0 differ`;
});

await check("FB0 build: registered; one mesh per machine element in SVG paint order, depth cleared; z in [−depth, 0]; opacity = pose.o; twin = the machine elements; dispose; no rig -> no root", () => {
  ok(R3.rigBuilder("folder") === B3.RIG, "rig3d has no folder builder from back3d.js");
  ok(B3.RIG.build(ctx, { part: { box: null, update() {} } }).root === null && B3.RIG.build(ctx, { part: null }).root === null, "a folder without a rig builds a root");
  let n = 0;
  for (const { tag, part } of PAGES) {
    part.update({ fold: 0, drop: 0 });
    const inst = B3.RIG.build(ctx, { part, name: "folder", slot: "back" });
    // paint order: the SVG elements' document order
    const els = inst.meshes.slice().sort((a, b) => a.renderOrder - b.renderOrder).map(m => elOf(part.root, m.name));
    ok(els.every(Boolean) && new Set(els).size === els.length, `${tag}: meshes don't map one to one onto elements`);
    ok(els.every((el, i) => !i || (els[i - 1].compareDocumentPosition(el) & 4)), `${tag}: GL order ${inst.meshes.map(m => m.name)} is not the SVG's`);
    let cleared = 0; inst.meshes.forEach(m => m.onBeforeRender({ clearDepth: () => cleared++ })); ok(cleared === inst.meshes.length, `${tag}: depth not cleared before each`);
    const tw = inst.twin(), want = [...part.root.querySelectorAll(".of-art .plate-fe, .of-art .spin, .of-table, .of-post, .of-eject > *")];
    ok(tw.length === 9 && tw.every((el, i) => el === want[i]), `${tag}: twin ${tw.length}`);
    ok(!tw.some(el => el.matches(".rivet, .of-sheet, .of-sheet *, .of-hopper, .of-slot, .filigree") || el.querySelector(".rivet, .filigree")), `${tag}: twin holds a rivet, sheet or hopper part`);
    ok(els.every(el => tw.some(t => t === el || t.contains(el))), `${tag}: a GL element's SVG is not hidden`);
    for (const ph of samples(part)) {
      inst.pose(part);
      ok(Math.abs(inst.opacity() - part.pose.o) < 1e-12, `${tag}: opacity`);
      for (const me of inst.meshes) if (me.visible) for (const { z } of pointsOf(me)) { n++; ok(z <= 1e-6 && z >= -DEPTH - 1e-6, `${tag}: ${me.name} z ${z}`); }
    }
    const geos = new Set(); inst.root.traverse(o => o.geometry && geos.add(o.geometry)); let freed = 0; for (const g of geos) g.addEventListener("dispose", () => freed++);
    inst.dispose(); ok(freed === geos.size, `${tag}: dispose freed ${freed}/${geos.size}`);
  }
  ok(n > 0, "no vertex checked");
  return `${PAGES.length} pages (${[...new Set(PAGES.map(p => `${p.part.box.spot}/${p.part.box.gate}`))].join(", ")}), ${n} points`;
});

await check("RG1 back: feed SVG (cfg); folder GL exactly when its machine box misses the feed's; sheets and hopper SVG; feed glBox holds its bed and rollers; folder box holds its GL silhouette", () => {
  let gl = 0, behind = 0; const bad = [];
  const has = n => n === "folder";
  for (const { tag, part, feedP, back } of PAGES) {
    const E2 = R3.slotEntries([{ name: "feed", part: feedP }, { name: "folder", part }]), { gl: on, svg } = R3.glPrefix(E2, { slot: "back", has, feed: false });
    const fb = feedP.glBox(), mb = part.glOrder()[0].box, hit = R3.overlap(fb, mb);
    ok(svg.find(e => e.name === "feed")?.why === "cfg", `${tag}: feed ${JSON.stringify(svg.find(e => e.name === "feed"))}`);
    ok(on.map(e => e.name).join() === (hit ? "" : "folder"), `${tag}: GL ${on.map(e => e.name)} (feed box ${hit ? "overlaps" : "misses"} the folder's)`);
    ok(["sheets", "hopper"].every(nm => svg.some(e => e.name === nm)), `${tag}: sheets/hopper not SVG`);
    if (hit) { behind++; ok(svg.find(e => e.name === "folder")?.why === "behind feed", `${tag}: folder not behind feed`); } else gl++;
    // the feed's box holds its drawing: the bed's corners and every roller's tip circle
    const bed = back.querySelector(".feed-bed").getAttribute("d").match(/-?[\d.]+/g).map(Number), pts = [];
    for (let i = 0; i + 1 < bed.length; i += 2) pts.push([bed[i], bed[i + 1]]);
    for (const sp of back.querySelectorAll(".feed .spin")) { // each roller: its centre (the spin's CTM) and its tip radius (its path's outline)
      const M = ctm(sp), xs = sp.querySelector(".gear").getAttribute("d").match(/M[^A]*/)[0].match(/-?[\d.]+/g).map(Number);
      let r = 0; for (let i = 0; i + 1 < xs.length; i += 2) r = Math.max(r, Math.hypot(xs[i], xs[i + 1]));
      pts.push([M[4] - r, M[5] - r], [M[4] + r, M[5] + r]); }
    const RND = .01; // the SVG's coordinates are written to .01 px (svg.js fx)
    const out = pts.find(([x, y]) => !(x >= fb[0] - RND && x <= fb[2] + RND && y >= fb[1] - RND && y <= fb[3] + RND));
    if (out && bad.length < 4) bad.push(`${tag}: feed drawing (${out.map(v => v.toFixed(2))}) outside its glBox ${fb.map(v => v.toFixed(2))}`);
    const inst = B3.RIG.build(ctx, { part });
    for (const ph of samples(part, 20)) { inst.pose(part); for (const me of inst.meshes) if (me.visible) for (const { s } of pointsOf(me)) if ((s[0] < mb[0] - TOL || s[0] > mb[2] + TOL || s[1] < mb[1] - TOL || s[1] > mb[3] + TOL) && bad.length < 4) bad.push(`${tag} fold ${ph.fold.toFixed(3)}: ${me.name} (${s.map(v => v.toFixed(1))}) outside the folder's box`); }
    inst.dispose();
  }
  ok(!bad.length, bad.join("; "));
  ok(gl > 0, "no page puts the folder in GL");
  return `${PAGES.length} pages: folder GL on ${gl}, behind the feed bed on ${behind}`;
});

await check("SC1 folder: every machine element's projected 3D silhouette inside its 2D outline (≤ .05 px), 50 posed samples a page", () => {
  const worst = {}; let n = 0; const bad = [];
  for (const { tag, part } of PAGES) {
    const inst = B3.RIG.build(ctx, { part });
    for (const ph of samples(part)) {
      inst.pose(part);
      for (const me of inst.meshes) {
        if (!me.visible) continue;
        const { f } = outline(part, me), key = me.name.replace(/ \d$/, "");
        for (const { s } of pointsOf(me)) {
          const e = f(s); n++; worst[key] = Math.max(worst[key] ?? -Infinity, e);
          if (e > TOL && bad.length < 4) bad.push(`${tag} fold ${ph.fold.toFixed(3)} ${me.name} (${s.map(v => v.toFixed(2))}) ${e.toFixed(3)} px out`);
        }
      }
    }
    inst.dispose();
  }
  ok(n > 0, "no point checked");
  ok(!bad.length, bad.join("; "));
  return `${n} points; most outside: ${Object.entries(worst).map(([a, v]) => `${a} ${v.toFixed(3)}`).join(", ")}`;
});

await check("FV visible: every machine element with a 2D area over 1 px² has a visible GL mesh (201 samples a page)", () => {
  let n = 0, hid = 0; const bad = [];
  for (const { tag, part } of PAGES) {
    const inst = B3.RIG.build(ctx, { part });
    for (const ph of samples(part, 201)) {
      inst.pose(part);
      for (const me of inst.meshes) {
        const { area } = outline(part, me); n++;
        if (!me.visible && area <= 1) hid++;
        if (!me.visible && area > 1 && bad.length < 4) bad.push(`${tag} fold ${ph.fold.toFixed(3)}: ${me.name} hidden, 2D area ${area.toFixed(1)} px²`);
      }
    }
    inst.dispose();
  }
  ok(n > 0, "no mesh checked");
  ok(!bad.length, bad.join("; "));
  return `${n} mesh states; ${hid} hidden with a 2D area ≤ 1 px² (the ram rod at rest)`;
});

if (!PAGES.length) { failed++; console.log("FAIL no folder page built"); }
console.log(failed ? `${failed} back3d check(s) FAILED` : `all back3d checks passed (${ran})`);
process.exit(failed || !ran ? 1 : 0);
