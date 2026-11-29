// D3 C15: the GL stamp arm (public/arm3d.js) against ornament.js's pose seam and its SVG. Run from /home/user:
//   JSDOM_DIR=/home/user node /mnt/project-files/xmas-card/checks/arm3d.check.mjs
// (a folder whose node_modules has jsdom and three@cfg; JSDOM_DIR, else the cwd).
// RP1 arm (D3 §8.1): the writer rebuilt on `pose` puts the same DOM as before the refactor: the seeded trace of
//   fixtures/three-card/arm-trace.mjs (5 pages × 200 ph) equals arm-poses.json, recorded before C15.
// AA0 build: rig3d.js has "arm" registered; meshes in the SVG's paint order (renderOrder rising, depth cleared before
//   each); z in [−stampDepth, 0]; opacity() = pose.o; twin = every arm element but filigree, rivets and knurl; dispose
//   frees every geometry; a part with no rig builds nothing.
// SC1 arm (D3 §8.1): every primitive's projected silhouette (its vertices through the oblique camera) lies inside its 2D
//   outline to .05 px at 50 posed samples a page.
// RA1 (D3 §8.2): the GL hand pose = 2D's at 50 samples a page (hand at P, elbow gear at E turned by the link's angle, links
//   S–E–T, the rise dy); at orn.arm.contact the die's silhouette bottom (the stamp edge) meets the mark's projected bottom
//   edge to .05 px.
// A check that ran no case fails; the run fails if any check fails or none ran.
import fs from "node:fs";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

const DIR = process.env.JSDOM_DIR ?? process.cwd(), pub = new URL("../public/", import.meta.url);
const { JSDOM } = createRequire(`${DIR}/`)("jsdom");
const THREE = await import(pathToFileURL(`${DIR}/node_modules/three/build/three.module.js`));
const A3 = await import(new URL("arm3d.js", pub)), R3 = await import(new URL("rig3d.js", pub));
const { rigGeom } = await import(new URL("page.js", pub));
const { createArm, handGeom } = await import(new URL("ornament.js", pub));
const { gearPts, gearGeom } = await import(new URL("svg.js", pub));
const { materials, obliqueK } = await import(new URL("kit3d.js", pub));
const { three: T3, orn: OR } = await import(new URL("cfg.js", pub));
const { measure } = await import(new URL("../checks/stage-model.mjs", pub));
const { trace, CASES } = await import(new URL("fixtures/three-card/arm-trace.mjs", import.meta.url));

let failed = 0, ran = 0;
const ok = (c, m) => { if (!c) throw new Error(m); };
async function check(name, fn) {
  const t = Date.now(); ran++;
  try { const note = await fn(); console.log(`PASS ${name}${note ? ` (${note})` : ""} [${((Date.now() - t) / 1000).toFixed(1)} s]`); }
  catch (e) { failed++; console.log(`FAIL ${name}: ${e.message}`); }
}
const k = obliqueK(), D = T3.rig.stampDepth, TOL = .05, c = OR.arm.contact;
const ctx = { THREE, k, css: () => "#a07a3a", mat: materials(THREE, () => "#a07a3a").get, rig: T3.rig };
function page([vw, vh, H, feed]) {
  const d = new JSDOM(`<!doctype html><body><svg></svg><span class="mark"></span></body>`).window.document, front = d.querySelector("svg");
  const part = createArm(front, rigGeom(measure(vw, vh, H), feed), { mark: d.querySelector(".mark") });
  return { tag: `${vw}x${vh} H${H} ${feed}`, part, front };
}
const PAGES = CASES.map(page);
function* samples(part) {
  let seed = 5; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
  for (let i = 0; i < 50; i++) {
    const ph = { feed: 1, print: 1, turn: 0, fold: 0, stamp: i === 0 ? 0 : i === 1 ? c : i === 49 ? 1 : rnd(), drop: i % 7 === 6 ? rnd() * .3 : 0 };
    part.update(ph); yield ph;
  }
}
const proj = v => [v.x - v.z * k[0], -v.y - v.z * k[1]];
function vertsOf(me) {
  me.updateWorldMatrix(true, false);
  const p = me.geometry.attributes.position, v = new THREE.Vector3(), out = [];
  for (let i = 0; i < p.count; i++) out.push({ s: proj(v.fromBufferAttribute(p, i).applyMatrix4(me.matrixWorld)), z: v.z });
  return out;
}
const segD = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy, u = L2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2)) : 0;
  return Math.hypot(p[0] - a[0] - u * dx, p[1] - a[1] - u * dy); };
const capsule = (a, b, r) => p => segD(p, a, b) - r, circle = (cc, r) => p => Math.hypot(p[0] - cc[0], p[1] - cc[1]) - r;
const rrect = ([x0, y0, x1, y1], r) => p => { const cx = Math.max(x0 + r, Math.min(x1 - r, p[0])), cy = Math.max(y0 + r, Math.min(y1 - r, p[1]));
  return r ? Math.hypot(p[0] - cx, p[1] - cy) - r : Math.max(x0 - p[0], p[0] - x1, y0 - p[1], p[1] - y1); };
function polygon(pts) {
  return p => { let inside = false, dm = Infinity;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i], [xj, yj] = pts[j];
      if ((yi > p[1]) !== (yj > p[1]) && p[0] < (xj - xi) * (p[1] - yi) / (yj - yi) + xi) inside = !inside;
      dm = Math.min(dm, segD(p, pts[i], pts[j]));
    }
    return inside ? -dm : dm; };
}
function outlines(part) { // the SVG's outlines at the part's pose (stage px, the root's rise included)
  const { rig, pose: a, narrow } = part, { S, b, sc } = rig, w = narrow ? 1 : 0, H = handGeom(rig), dy = a.dy;
  const up = ([x, y]) => [x, y + dy], at = ([x, y]) => [x + a.P[0], y + a.P[1] + dy], Su = up(S), Eu = up(a.E), Tu = up(a.T);
  const link = wd => p => Math.min(capsule(Su, Eu, wd / 2)(p), capsule(Eu, Tu, wd / 2)(p));
  const cs = Math.cos(a.ang), sn = Math.sin(a.ang), gp = gearPts(10, 1.1 * sc).map(([x, y]) => [Eu[0] + x * cs - y * sn, Eu[1] + x * sn + y * cs]);
  const hubR = gearGeom(10, 1.1 * sc).hub, gearO = p => Math.min(polygon(gp)(p), circle(Eu, hubR)(p)); // the SVG's gear and its hub circle (r 4 > rf on this small gear)
  return { plate: rrect([Su[0] - b / 2, Su[1] - b / 2, Su[0] + b / 2, Su[1] + b / 2], 2), link: link(A3.LINK_W.lo[w]), "link hi": link(A3.LINK_W.hi[w]),
           elbow: gearO, "elbow hub": gearO, "die side": polygon(H.side.map(at)), die: polygon(H.top.map(at)),
           lip: capsule(at(H.bl), at(H.br), A3.LIP_W / 2), handle: rrect([...at([-H.hw, -H.hh]), ...at([H.hw, H.y0])], H.hw / 2),
           "hand pivot": circle(at([0, -H.hh]), 2.2 * sc), pivot: circle(Su, 3.2 * sc) };
}
const ORDER = ["plate", "link", "link", "link hi", "link hi", "elbow", "elbow hub", "die side", "die", "lip", "handle", "hand pivot", "pivot"];

await check("RP1 arm: the writer on the pose seam equals the pre-refactor trace (5 pages × 200 seeded ph)", async () => {
  const want = JSON.parse(fs.readFileSync(new URL("fixtures/three-card/arm-poses.json", import.meta.url), "utf8")), got = await trace(pub, DIR);
  let n = 0; const bad = [];
  for (const [key, hs] of Object.entries(want)) { ok(got[key]?.length === hs.length, `${key}: ${got[key]?.length} states`); hs.forEach((h, i) => { n++; if (got[key][i] !== h) bad.push(`${key} #${i}`); }); }
  ok(n >= 1000, `${n} states`); ok(!bad.length, `${bad.length} differ: ${bad.slice(0, 4).join("; ")}`);
  return `${n} states, ${new Set(Object.values(want).flat()).size} distinct, 0 differ`;
});

await check("AA0 build: registered; SVG paint order, depth cleared before each; z in [−stampDepth, 0]; opacity = pose.o; twin = the arm but filigree, rivets, knurl; dispose; no rig -> no root", () => {
  ok(R3.rigBuilder("arm") === A3.RIG, "rig3d has no arm builder from arm3d.js");
  ok(A3.buildArm(ctx, { part: {} }).root === null && A3.buildArm(ctx, { part: null }).root === null, "a part without a rig builds a root");
  let n = 0;
  for (const { tag, part } of PAGES) {
    part.update({ stamp: 0, drop: 0 });
    const inst = A3.buildArm(ctx, { part });
    ok(JSON.stringify(inst.meshes.map(m => m.name)) === JSON.stringify(ORDER), `${tag}: order ${inst.meshes.map(m => m.name)}`);
    ok(inst.meshes.every((m, i) => m.renderOrder === i && typeof m.onBeforeRender === "function"), `${tag}: renderOrder / depth clear`);
    let cl = 0; inst.meshes[4].onBeforeRender({ clearDepth: () => cl++ }); ok(cl === 1, `${tag}: no depth clear`);
    for (const ph of samples(part)) {
      inst.pose(part);
      ok(Math.abs(inst.opacity() - part.pose.o) < 1e-12 && Math.abs(+part.root.getAttribute("opacity") - part.pose.o) <= .005, `${tag}: opacity`);
      for (const me of inst.meshes) for (const { z } of vertsOf(me)) { n++; ok(z <= 1e-6 && z >= -D - 1e-6, `${tag}: ${me.name} z ${z}`); }
    }
    const tw = inst.twin(), all = [...part.root.querySelectorAll("*")];
    ok(tw.length && tw.every(el => !el.closest(".filigree, .rivet, .orn-knurl") && !el.querySelector(".filigree, .rivet, .orn-knurl")), `${tag}: twin holds decor`);
    for (const sel of [".plate-fe", ".orn-link", ".orn-link.hi", ".orn-elbow", ".orn-die-side", ".orn-die", ".orn-lip", ".orn-handle", ".orn-hand .orn-pivot", ":scope > .orn-pivot"])
      ok(part.root.querySelectorAll(sel).length && [...part.root.querySelectorAll(sel)].every(el => tw.some(t => t === el || t.contains(el))), `${tag}: ${sel} not in the twin`);
    ok(all.some(el => el.matches(".filigree")) && all.some(el => el.matches(".rivet")) && all.some(el => el.matches(".orn-knurl")), `${tag}: decor missing from the SVG`);
    let freed = 0; const gs = new Set(inst.meshes.map(m => m.geometry)); for (const g of gs) g.addEventListener("dispose", () => freed++);
    inst.dispose(); ok(freed === gs.size, `${tag}: dispose freed ${freed}/${gs.size}`);
  }
  return `${PAGES.length} pages, ${n} vertices`;
});

await check("SC1 arm: every primitive's projected silhouette inside its 2D outline (≤ .05 px), 50 posed samples a page", () => {
  const worst = {}; let n = 0; const bad = [];
  for (const { tag, part } of PAGES) {
    const inst = A3.buildArm(ctx, { part });
    for (const ph of samples(part)) {
      inst.pose(part);
      const O = outlines(part);
      for (const me of inst.meshes) for (const { s } of vertsOf(me)) {
        const e = O[me.name](s); n++; worst[me.name] = Math.max(worst[me.name] ?? -Infinity, e);
        if (e > TOL && bad.length < 4) bad.push(`${tag} stamp ${ph.stamp.toFixed(3)} ${me.name} (${s.map(v => v.toFixed(2))}) ${e.toFixed(3)} px out`);
      }
    }
    inst.dispose();
  }
  ok(n > 0, "no vertex checked"); ok(!bad.length, bad.join("; "));
  return `${n} vertices; most outside: ${Object.entries(worst).map(([p, v]) => `${p} ${v.toFixed(3)}`).join(", ")}`;
});

await check("RA1 stamp arm: the GL hand pose = 2D's at 50 samples a page; at orn.arm.contact the die's silhouette bottom meets the mark's projected bottom edge (≤ .05 px)", () => {
  let n = 0, worstEdge = 0;
  for (const { tag, part } of PAGES) {
    const inst = A3.buildArm(ctx, { part }), by = nm => inst.meshes.filter(m => m.name === nm), q = s => part.root.querySelector(s);
    for (const ph of samples(part)) {
      inst.pose(part); n++;
      const a = part.pose, num = s => [...s.matchAll(/-?[\d.]+(?:e-?\d+)?/g)].map(m => +m[0]);
      const [hx, hy] = num(q(".orn-hand").getAttribute("transform")), hand = by("die")[0].parent;
      ok(Math.abs(hand.position.x - hx) <= .006 && Math.abs(-hand.position.y - hy) <= .006, `${tag}: hand ${hand.position.x},${-hand.position.y} vs ${hx},${hy}`);
      const [ex, ey, deg] = num(q(".orn-elbow").getAttribute("transform")), gw = by("elbow")[0].parent.parent.parent; // mesh < rotor < wrap < outer
      ok(Math.abs(gw.position.x - ex) <= .006 && Math.abs(-gw.position.y - ey) <= .006 && Math.abs(-by("elbow")[0].parent.rotation.z * 180 / Math.PI - deg) <= .002, `${tag}: elbow`);
      const L = num(q(".orn-link").getAttribute("d")), segs = by("link").map(m => m.userData.seg.flat());
      const want = [[L[0], L[1], L[2], L[3]], [L[2], L[3], L[4], L[5]]];
      ok(segs.every((sg, i) => sg.every((v, j) => Math.abs(v - want[i][j]) <= .006)), `${tag}: links ${JSON.stringify(segs)} vs ${L}`);
      const [, dy] = num(part.root.getAttribute("transform")); ok(Math.abs(-inst.root.position.y - dy) <= .006, `${tag}: rise`);
    }
    // the stamp edge at contact
    part.update({ stamp: c, drop: 0 }); inst.pose(part);
    const ys = by("die side").flatMap(vertsOf).map(v => v.s[1]), bottom = Math.max(...ys), face = part.rig.face, want = Math.max(face[2][1], face[3][1]);
    worstEdge = Math.max(worstEdge, Math.abs(bottom - want));
    ok(Math.abs(bottom - want) <= TOL, `${tag}: stamp edge ${bottom.toFixed(3)} vs the mark's ${want.toFixed(3)}`);
    inst.dispose();
  }
  return `${n} poses on ${PAGES.length} pages; stamp edge off the mark by ${worstEdge.toFixed(3)} px at most`;
});

if (!PAGES.length) { failed++; console.log("FAIL no page built"); }
console.log(failed ? `${failed} arm3d check(s) FAILED` : `all arm3d checks passed (${ran})`);
process.exit(failed || !ran ? 1 : 0);
