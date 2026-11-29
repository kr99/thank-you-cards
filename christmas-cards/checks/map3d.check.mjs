// D3 C17: the GL map (public/map3d.js) against map.js's drawn scene and its SVG. Run from /home/user:
//   JSDOM_DIR=/home/user node /mnt/project-files/xmas-card/checks/map3d.check.mjs
// (a folder whose node_modules has jsdom and three; JSDOM_DIR, else the cwd).
// MB0 build: rig3d.js has map3d.js's builder registered (registerMap); one object per SVG element it stands for, in the
//   SVG's paint order (renderOrder rising, depth cleared before each); every material transparent (one three.js list);
//   map.js's `scene` is a new frozen object on each paint whose text ("m|W", rig3d's redraw key) changes with m and W;
//   the plate face is 2D's url(#mp-g) (a strip texture from --brass-hi to --brass-lo, uv = the bbox diagonal) on the lids,
//   the walls 2D's mp-w1..3 fills by depth (3 texels, uv = −z/D); no scene -> the root hidden; dispose frees every geometry and the map's own materials.
// MT1 twins: twin() = exactly rect.mp-sea, g.mp-grat, every use.mp-sh, the four rod groups and every g.mp-pl (the SVG's own
//   elements); nothing else in the SVG (routes, leaders, marks, dots, callouts, bezel, rule, rivets, compass, tags).
// MP1 plates (D3 §8, MP1): at 20 values of the map's own clock (its 12 s play, driven through update()), at 390 (W 344)
//   and 1280 (W 620): each GL plate's projected front outline equals 2D's plate outline (the face path through g.mp-pl's
//   transform, parsed from the SVG) to .5 px both ways, and its projected back outline equals 2D's deepest wall (use.mp-w3
//   and its translate) to .5 px, i.e. the wall offset is 2D's at every a (reported: the distinct a values seen). Also the
//   engraving (use.mp-eng in g.mp-pl), the face's .9 px outline stroke (centred on 2D's outline, .9 px × miter wide), the shadows (use.mp-sh), the graticule's transform and the rods' ends (path.mp-rod)
//   to .5 px.
// MP2 contents (MP2): the GL scene holds only sea, graticule, shadows, rods (cylinder and socket) and plates (body and
//   engraving): no marks, no pin, no callout, route or dot; every object's name from that list.
// A check that ran no case fails; the run fails if any check fails or none ran.
import fs from "node:fs";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

const DIR = process.env.JSDOM_DIR ?? process.cwd(), pub = new URL("../public/", import.meta.url);
const { JSDOM } = createRequire(`${DIR}/`)("jsdom");
const THREE = await import(pathToFileURL(`${DIR}/node_modules/three/build/three.module.js`));
const R3 = await import(new URL("rig3d.js", pub)), M3 = await import(new URL("map3d.js", pub)), Mm = await import(new URL("map.js", pub));
const { materials, obliqueK } = await import(new URL("kit3d.js", pub));
const { map: C, three: T3 } = await import(new URL("cfg.js", pub));
const { PL } = Mm;

let failed = 0, ran = 0;
const ok = (c, m) => { if (!c) throw new Error(m); };
async function check(name, fn) {
  const t = Date.now(); ran++;
  try { const note = await fn(); console.log(`PASS ${name}${note ? ` (${note})` : ""} [${((Date.now() - t) / 1000).toFixed(1)} s]`); }
  catch (e) { failed++; console.log(`FAIL ${name}: ${e.message}`); }
}
const k = obliqueK(), TOL = .5, css = t => ({ "--iron-lo": "#1d2126", "--iron-hi": "#3a4048", "--bg-deep": "#0b0d10", "--brass-lo": "#6e5222" })[t] ?? "#a07a3a";
const ctx = { THREE, k, css, mat: materials(THREE, css).get, rig: T3.rig };
const SIZES = [{ name: "390", W: 344 }, { name: "1280", W: 620 }];

// ---- a mounted map (as map.check.mjs: index.html's figure in jsdom, the figure's box stubbed) ----
function mount(W) {
  const html = fs.readFileSync(new URL("index.html", pub), "utf8"), fig = html.match(/<figure class="map"[\s\S]*?<\/figure>/)[0];
  const dom = new JSDOM(`<!doctype html><body><main id="message">${fig}</main></body>`), d = dom.window.document, f = d.querySelector("figure.map");
  Object.defineProperty(d.documentElement, "clientHeight", { value: 844, configurable: true });
  Object.defineProperty(d.documentElement, "scrollHeight", { value: 9000, configurable: true });
  f.getBoundingClientRect = () => ({ top: 2000, height: W * C.aspect, width: W, left: 16 });
  const M = Mm.createMap(f, { still: () => false });
  M.read();
  return { M, svg: f.querySelector(".map-frame > svg"), d };
}
const fr = (t, y, dt = 1 / 60) => ({ t, dt, y, vh: 844, vw: 390, vel: 0, still: false });
// the map's own clock: started at its threshold, then 20 samples spread over the 12 s play (and its end)
function* clock(M, n = 20) {
  const y = 2000 - C.at * 844, steps = Math.ceil(C.T * 60) + 4, every = Math.floor(steps / (n - 1));
  M.seed(fr(0, 0)); M.update(fr(0, 0), true); M.update(fr(2, y), true);
  let t = 2, got = 0;
  for (let i = 0; got < n; i++) {
    if (i % every === 0 || i >= steps) { got++; yield M.scene; }
    M.update(fr(t += 1 / 60, y), true);
  }
}

// ---- SVG geometry: transforms parsed from the attributes ----
const mul = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
function parseT(str) {
  let M = [1, 0, 0, 1, 0, 0];
  for (const [, fn, args] of (str ?? "").matchAll(/(\w+)\(([^)]*)\)/g)) {
    const v = args.trim().split(/[\s,]+/).map(Number);
    const T = fn === "translate" ? [1, 0, 0, 1, v[0], v[1] ?? 0] : fn === "scale" ? [v[0], 0, 0, v[1] ?? v[0], 0, 0] : fn === "matrix" ? v : null;
    ok(T, `transform ${fn}`); M = mul(M, T);
  }
  return M;
}
const ap = (M, [x, y]) => [M[0] * x + M[2] * y + M[4], M[1] * x + M[3] * y + M[5]];
const pathPts = d => [...d.matchAll(/[ML]\s*([-\d.e]+)[\s,]+([-\d.e]+)/g)].map(m => [+m[1], +m[2]]);
const proj = v => [v.x - v.z * k[0], -v.y - v.z * k[1]];
function vertsOf(me, which) { // unique projected vertices of a mesh's front (local z 0) or back (local z < 0) face
  me.updateWorldMatrix(true, false);
  const p = me.geometry.attributes.position, v = new THREE.Vector3(), out = new Map();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); if ((which === "front") !== (Math.abs(v.z) < 1e-6)) continue;
    v.applyMatrix4(me.matrixWorld); const s = proj(v); out.set(`${s[0].toFixed(3)} ${s[1].toFixed(3)}`, s); }
  return [...out.values()];
}
const near = (A, B) => Math.max(0, ...A.map(a => Math.min(...B.map(b => Math.hypot(a[0] - b[0], a[1] - b[1])))));
const both = (A, B) => Math.max(near(A, B), near(B, A));

await check("MB0 build: registered, SVG order, transparent, scene key, dispose", () => {
  ok(R3.mapBuilder() === M3.MAP, "rig3d has no map builder from map3d.js");
  const { M, svg } = mount(344);
  const inst = M3.buildMap(ctx, { map: M, svg });
  ok(inst.root && !inst.root.visible, "a map with no scene yet shows");
  const keys = [];
  for (const sc of clock(M, 4)) { ok(Object.isFrozen(sc) && sc.s && sc.W === 344, "scene not frozen or W"); keys.push(`${sc}`); }
  ok(new Set(keys).size === keys.length && keys.every(t => /^[\d.e-]+\|344$/.test(t)), `scene keys ${keys}`);
  inst.pose(M); ok(inst.root.visible, "root hidden with a scene");
  const objs = []; inst.root.traverse(o => { if (o.isMesh || o.isLine) objs.push(o); });
  ok(objs.length === inst.meshes.length, "meshes list");
  const want = 2 + PL.length + 2 * 4 + 3 * PL.length;
  ok(objs.length === want, `objects ${objs.length} != ${want}`);
  const ro = objs.map(o => o.renderOrder); ok(ro.every((r, i) => !i || r > ro[i - 1]), "renderOrder not rising in tree order");
  // tree order = the SVG's: sea, graticule, shadows, rods (socket, rod), plates (body, engraving)
  const names = objs.map(o => o.name), expect = ["sea", "graticule", ...PL.map(p => `shadow ${p.id}`),
    ...M3.RODS.flatMap(s => [`rod ${s} socket`, `rod ${s}`]), ...PL.flatMap(p => [`plate ${p.id}`, `plate ${p.id} outline`, `plate ${p.id} engraving`])];
  ok(JSON.stringify(names) === JSON.stringify(expect), `order ${names.slice(0, 6)}…`);
  ok(objs.every(o => typeof o.onBeforeRender === "function" && /clearDepth/.test(String(o.onBeforeRender))), "depth not cleared before each");
  const matsOf = o => [o.material].flat();
  ok(objs.every(o => matsOf(o).every(m => m.transparent)), "an opaque material (would draw before the transparent list)");
  const seaC = objs[0].material.color.getHexString(); ok(`#${seaC}` === css("--iron-lo"), `sea ${seaC}`);
  // the face: 2D's url(#mp-g) on the lids (group 0), u = the bbox diagonal's t; the walls (group 1): mp-w1..3 by depth
  const body = objs.find(o => o.name === `plate ${PL[0].id}`), [fm, wm] = matsOf(body), tx = fm.map, td = tx?.image?.data, wd = wm.map?.image?.data;
  ok(fm.isMeshBasicMaterial && td && wm.isMeshBasicMaterial && wd?.length === 12, "face/wall materials");
  const mix = f => "#" + [1, 3, 5].map(i => Math.round(f * parseInt(css("--brass").slice(i, i + 2), 16) + (1 - f) * parseInt(css("--bg-deep").slice(i, i + 2), 16)).toString(16).padStart(2, "0")).join("");
  const whex = j => "#" + [0, 1, 2].map(c => wd[4 * j + c].toString(16).padStart(2, "0")).join("");
  ok([.6, .45, .3].every((f, j) => whex(j) === mix(f)), `wall fills ${[0, 1, 2].map(whex)} want ${[.6, .45, .3].map(mix)}`);
  ok(body.geometry.groups.length === 2 && body.geometry.groups.every(g => g.materialIndex === (g.start === 0 ? 0 : 1)), "lid/wall groups");
  const hex = i => "#" + [0, 1, 2].map(c => td[4 * i + c].toString(16).padStart(2, "0")).join("");
  ok(hex(0) === css("--brass-hi") && hex(td.length / 4 - 1) === css("--brass-lo"), `gradient ends ${hex(0)} ${hex(td.length / 4 - 1)}`);
  const pa = body.geometry.attributes.position, ua = body.geometry.attributes.uv, [bx0, by0, bx1, by1] = PL[0].bb; let uvOff = 0;
  const wg = body.geometry.groups.find(g => g.materialIndex === 1), Dp = M3.depthOf(k);
  for (let i = 0; i < pa.count; i++) { const wall = i >= wg.start && i < wg.start + wg.count;
    uvOff = Math.max(uvOff, Math.abs(ua.getX(i) - (wall ? -pa.getZ(i) / Dp : ((pa.getX(i) - bx0) / (bx1 - bx0) + (-pa.getY(i) - by0) / (by1 - by0)) / 2))); }
  ok(uvOff < 1e-5, `uv off (face: the bbox diagonal, walls: the depth) by ${uvOff}`);
  let tfreed = 0; tx.addEventListener("dispose", () => tfreed++); wm.map.addEventListener("dispose", () => tfreed++);
  const geos = new Set(objs.map(o => o.geometry)), mats = new Set(objs.flatMap(matsOf)); let freed = 0, mfreed = 0;
  for (const g of geos) g.addEventListener("dispose", () => freed++);
  for (const m of mats) m.addEventListener("dispose", () => mfreed++);
  inst.dispose();
  ok(freed === geos.size && mfreed === mats.size && tfreed === 2, `dispose freed ${tfreed}/2 fill textures, ${freed}/${geos.size} geometries, ${mfreed}/${mats.size} materials`);
  return `${objs.length} objects, keys ${keys.length}, ${geos.size} geometries, ${mats.size} materials`;
});

await check("MT1 twins: exactly sea, graticule, shadows, rod groups, plates", () => {
  const { M, svg } = mount(620), inst = M3.buildMap(ctx, { map: M, svg }), tw = inst.twin();
  const want = [svg.querySelector("rect.mp-sea"), svg.querySelector("g.mp-grat"), ...svg.querySelectorAll("use.mp-sh"),
    ...[...svg.querySelectorAll("path.mp-rod")].map(p => p.parentNode), ...svg.querySelectorAll("g.mp-pl")];
  ok(want.every(Boolean) && want.length === 2 + 2 * PL.length + 4, `wanted ${want.length}`);
  ok(tw.length === want.length && tw.every((e, i) => e === want[i]), `twins ${tw.length} != ${want.length} or out of order`);
  const bad = tw.filter(e => e.closest(".mk, .mp-dot, .co, .cmp, .map-tagpt") || /route|leaders|pin|windmill|tower|callout/.test(e.getAttribute("data-label") ?? ""));
  ok(!bad.length, `marks among the twins: ${bad.length}`);
  inst.dispose();
  return `${tw.length} twins`;
});

await check("MP1 plates: projected outline = 2D's, walls = 2D's deepest wall (20 clock values, 390 and 1280)", () => {
  let cases = 0, worst = 0, worstWall = 0, worstSh = 0, worstRod = 0, worstGrat = 0, worstEng = 0, worstRing = 0, rodsOn = 0;
  const as = new Set(), [n] = C.walls;
  for (const S of SIZES) {
    const { M, svg } = mount(S.W), inst = M3.buildMap(ctx, { map: M, svg }), objs = new Map();
    inst.root.traverse(o => objs.set(o.name, o));
    const pls = [...svg.querySelectorAll("g.mp-pl")], shs = [...svg.querySelectorAll("use.mp-sh")], rods = [...svg.querySelectorAll("path.mp-rod")];
    let samples = 0;
    for (const sc of clock(M, 20)) {
      samples++; inst.pose(M);
      PL.forEach((p, i) => {
        const T = parseT(pls[i].getAttribute("transform")), face = pathPts(svg.querySelector(`#mp-${p.id}`).getAttribute("d"));
        ok(pls[i].querySelector("use.mp-face"), "no face use");
        const wall = pls[i].querySelector(`use.mp-w${n}`), WT = mul(T, parseT(wall.getAttribute("transform")));
        const body = objs.get(`plate ${p.id}`), f2 = face.map(v => ap(T, v)), b2 = face.map(v => ap(WT, v));
        const dF = both(vertsOf(body, "front"), f2), dB = both(vertsOf(body, "back"), b2);
        worst = Math.max(worst, dF); worstWall = Math.max(worstWall, dB); as.add(T[0].toFixed(2));
        ok(dF <= TOL, `${S.name} m ${sc.m.toFixed(3)} ${p.id}: front off ${dF.toFixed(3)}`);
        ok(dB <= TOL, `${S.name} m ${sc.m.toFixed(3)} ${p.id}: back off ${dB.toFixed(3)} (wall)`);
        const ET = mul(T, parseT(pls[i].querySelector("use.mp-eng").getAttribute("transform")));
        const dE = both(vertsOf(objs.get(`plate ${p.id} engraving`), "front"), face.map(v => ap(ET, v)));
        worstEng = Math.max(worstEng, dE); ok(dE <= TOL, `${S.name} ${p.id}: engraving off ${dE.toFixed(3)}`);
        const ring = objs.get(`plate ${p.id} outline`), rp = ring.geometry.attributes.position, { mit } = ring.geometry.userData;
        ring.updateWorldMatrix(true, false);
        const wp = i => proj(new THREE.Vector3().fromBufferAttribute(rp, i).applyMatrix4(ring.matrixWorld));
        f2.forEach((v, j) => { const o = wp(2 * j), q = wp(2 * j + 1), mid = [(o[0] + q[0]) / 2, (o[1] + q[1]) / 2];
          const dm = Math.hypot(mid[0] - v[0], mid[1] - v[1]), dw = Math.abs(Math.hypot(o[0] - q[0], o[1] - q[1]) - M3.STROKE * Math.hypot(...mit[j]));
          worstRing = Math.max(worstRing, dm, dw); ok(dm <= TOL && dw <= .01, `${S.name} ${p.id}: outline stroke off ${dm.toFixed(3)} / width off ${dw.toFixed(3)}`); });
        const dS = both(vertsOf(objs.get(`shadow ${p.id}`), "front"), face.map(v => ap(parseT(shs[i].getAttribute("transform")), v)));
        worstSh = Math.max(worstSh, dS); ok(dS <= TOL, `${S.name} ${p.id}: shadow off ${dS.toFixed(3)}`);
        cases++;
      });
      const g = objs.get("graticule"), GT = parseT(svg.querySelector("g.mp-grat").getAttribute("transform"));
      const dG = Math.max(Math.abs(g.scale.x - GT[0]), Math.abs(g.position.x - GT[4]), Math.abs(-g.position.y - GT[5]) / 1);
      worstGrat = Math.max(worstGrat, dG); ok(dG <= .01 * Math.max(1, GT[0]) + .01, `graticule off ${dG}`);
      M3.RODS.forEach((s, i) => {
        const d = rods[i].getAttribute("d"), gr = objs.get(`rod ${s}`).parent, rod = objs.get(`rod ${s}`);
        if (d === "M0 0") { ok(!gr.visible, `rod ${s} shown with no 2D rod`); return; }
        ok(gr.visible, `rod ${s} hidden`); rodsOn++;
        const pts = pathPts(d), base = pts[pts.length - 2], top = pts[pts.length - 1];
        rod.updateWorldMatrix(true, false);
        const ends = [-.5, .5].map(y => { const v = new THREE.Vector3(0, y, 0).applyMatrix4(rod.matrixWorld); v.z -= -M3.ROD_R; return proj(v); }); // the axis at z 0
        const dR = Math.min(Math.max(Math.hypot(ends[0][0] - base[0], ends[0][1] - base[1]), Math.hypot(ends[1][0] - top[0], ends[1][1] - top[1])),
          Math.max(Math.hypot(ends[1][0] - base[0], ends[1][1] - base[1]), Math.hypot(ends[0][0] - top[0], ends[0][1] - top[1])));
        worstRod = Math.max(worstRod, dR); ok(dR <= TOL, `rod ${s} ends off ${dR.toFixed(3)}`);
      });
    }
    ok(samples === 20, `${S.name}: ${samples} clock samples`);
    inst.dispose();
  }
  ok(cases > 0 && as.size >= 2, `cases ${cases}, a values ${as.size}`);
  ok(rodsOn > 0, "no rod was ever up: zero rod cases");
  return `${cases} plate cases; front ≤ ${worst.toFixed(3)}, wall ≤ ${worstWall.toFixed(3)} over ${as.size} values of a (${[...as].sort((a, b) => a - b).slice(0, 3).join(", ")}…); engraving ≤ ${worstEng.toFixed(3)}, outline stroke ≤ ${worstRing.toFixed(3)} (centre; width .9 px × miter to .01), shadows ≤ ${worstSh.toFixed(3)}, graticule ≤ ${worstGrat.toFixed(4)}, rods ≤ ${worstRod.toFixed(3)} (${rodsOn} up)`;
});

await check("MP2 contents: only sea, graticule, shadows, rods and plates (no marks, no pin)", () => {
  let n = 0;
  for (const S of SIZES) {
    const { M, svg } = mount(S.W), inst = M3.buildMap(ctx, { map: M, svg });
    for (const sc of clock(M, 3)) { inst.pose(M);
      inst.root.traverse(o => {
        if (o === inst.root) return;
        n++;
        ok(/^(sea|graticule|shadow \w+|rod \w+( socket)?|plate \w+( outline| engraving)?)$/.test(o.name), `object "${o.name}"`);
        ok(!/pin|mark|dot|route|callout|tower|mill|tag|leader|compass|bezel/i.test(o.name), `mark-like object ${o.name}`);
        if (/^shadow|^plate \w+$/.test(o.name)) ok(PL.some(p => o.name.endsWith(` ${p.id}`)), `unknown plate ${o.name}`);
      }); }
    inst.dispose();
  }
  ok(n > 0, "zero objects");
  return `${n} objects over 6 poses`;
});

console.log(`${ran - failed}/${ran} checks passed`);
if (!ran || failed) process.exit(1);
