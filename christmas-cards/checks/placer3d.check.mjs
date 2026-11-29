// D3 C12: the GL placer arm (public/placer3d.js) against placer.js's pose seam and its SVG. Run from /home/user:
//   JSDOM_DIR=/home/user node /mnt/project-files/xmas-card/checks/placer3d.check.mjs
// (a folder whose node_modules has jsdom and three@cfg; JSDOM_DIR, else the cwd).
// RP1 placer (D3 §8.1): the writer rebuilt on `pose` puts the same DOM as before the refactor: the seeded trace of
//   fixtures/three-card/placer-trace.mjs (5 pages × 200 (ph, tp)) equals placer-poses.json, recorded before C12.
// PA0 build: rig3d.js has "placer" registered; one mesh per primitive in the SVG's paint order (renderOrder rising, depth
//   cleared before each); front faces at z = 0, nothing in front, nothing deeper than armDepth; opacity() = pose.op as the
//   SVG's; twin() = g.op-arm; dispose frees every geometry; a part with no rig builds nothing.
// SC1 placer (D3 §8.1): every primitive's projected 3D silhouette (its vertices, front and back, through the oblique
//   camera) lies inside its 2D outline to .05 px, at 50 posed samples a page: rects (screw, foot, gearbox, clamp, rounded
//   as the SVG), thread in the screw, gear in its toothed outline, link in its round-capped stroke, boss and pin in their
//   circles, stem in its round-capped stroke, bellows in its pleated polygon (puffed), cup in its trapezoid.
// PA1 pose: the GL arm's posed points are the SVG's: gear angle, carriage y, link ends, claw at the tip, bellows scale.
// SP1 silhouetteParts (P18-3D's input) holds every primitive's projected vertices (≤ .05 px) and lies inside partsOf's.
// A check that ran no case fails; the run fails if any check fails or none ran.
import fs from "node:fs";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

const DIR = process.env.JSDOM_DIR ?? process.cwd(), pub = new URL("../public/", import.meta.url);
const { JSDOM } = createRequire(`${DIR}/`)("jsdom");
const THREE = await import(pathToFileURL(`${DIR}/node_modules/three/build/three.module.js`));
const P3 = await import(new URL("placer3d.js", pub)), R3 = await import(new URL("rig3d.js", pub));
const { rigGeom } = await import(new URL("page.js", pub));
const { laneOf, createOrigami, partsOf } = await import(new URL("placer.js", pub));
const { gearPts } = await import(new URL("svg.js", pub));
const { materials, obliqueK } = await import(new URL("kit3d.js", pub));
const { three: T3, origami: O, core } = await import(new URL("cfg.js", pub));
const { measure } = await import(new URL("../checks/stage-model.mjs", pub));
const { trace, CASES } = await import(new URL("fixtures/three-card/placer-trace.mjs", import.meta.url));

let failed = 0, ran = 0;
const ok = (c, m) => { if (!c) throw new Error(m); };
async function check(name, fn) {
  const t = Date.now(); ran++;
  try { const note = await fn(); console.log(`PASS ${name}${note ? ` (${note})` : ""} [${((Date.now() - t) / 1000).toFixed(1)} s]`); }
  catch (e) { failed++; console.log(`FAIL ${name}: ${e.message}`); }
}
const A = O.arm, T = core.play.T, k = obliqueK(), d = T3.rig.armDepth, TOL = .05, NAMES = ["crane", "boat", "heart"];
const ctx = { THREE, k, css: () => "#a07a3a", mat: materials(THREE, () => "#a07a3a").get, rig: T3.rig };
function page([vw, kind, feed, H, n]) {
  const dom = new JSDOM(`<!doctype html><body><nav class="controls"><button class="motion-toggle"></button></nav><svg><g class="back"></g><g class="front"></g></svg><div class="persp"></div></body>`, { url: "https://card.test/" });
  const doc = dom.window.document, front = doc.querySelector(".front");
  const Og = createOrigami(doc.querySelector(".controls"), () => {});
  Og.write(vw);
  const G = rigGeom(measure(vw, 900, H, { lane: laneOf(vw) }), feed);
  const part = Og.part({ back: doc.querySelector(".back"), front, persp: doc.querySelector(".persp") }, G, { machine: kind, folds: NAMES.slice(0, n) });
  return { tag: `${vw} ${kind} ${feed} H${H} n${n}`, part, front };
}
const PAGES = CASES.map(page).filter(p => p.part?.rig);
// samples: 50 a page, seeded, a few outside [0, T] and with a fading drop
function* samples(part) {
  let seed = 7; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
  for (let i = 0; i < 50; i++) {
    const tp = i === 0 ? 0 : i === 49 ? T : i % 17 === 16 ? T + .2 : rnd() * T;
    const ph = { feed: 1, print: 1, stamp: 1, turn: 0, fold: rnd(), drop: i % 9 === 8 ? rnd() * .1 : 0 };
    part.update(ph, tp); yield { ph, tp };
  }
}
// projection: world (x, −y, z) -> stage px (a point z behind the front face shows −z·k down-right)
const proj = v => [v.x - v.z * k[0], -v.y - v.z * k[1]];
function vertsOf(me) {
  me.updateWorldMatrix(true, false);
  const p = me.geometry.attributes.position, v = new THREE.Vector3(), out = [];
  for (let i = 0; i < p.count; i++) out.push({ s: proj(v.fromBufferAttribute(p, i).applyMatrix4(me.matrixWorld)), z: v.z });
  return out;
}
// 2D outlines (stage px): signed distance outside (≤ 0 inside)
const segD = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy, u = L2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2)) : 0;
  return Math.hypot(p[0] - a[0] - u * dx, p[1] - a[1] - u * dy); };
const capsule = (a, b, r) => p => segD(p, a, b) - r;
const circle = (c, r) => p => Math.hypot(p[0] - c[0], p[1] - c[1]) - r;
const rrect = (b, r = 0) => p => { // rounded rect: distance outside
  const cx = Math.max(b.left + r, Math.min(b.right - r, p[0])), cy = Math.max(b.top + r, Math.min(b.bottom - r, p[1]));
  const qx = Math.abs(p[0] - cx), qy = Math.abs(p[1] - cy);
  return r ? Math.hypot(qx, qy) - r : Math.max(b.left - p[0], p[0] - b.right, b.top - p[1], p[1] - b.bottom); };
function polygon(pts) { // even-odd inside -> 0 - edge distance, else + edge distance
  return p => { let inside = false, dm = Infinity;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i], [xj, yj] = pts[j];
      if ((yi > p[1]) !== (yj > p[1]) && p[0] < (xj - xi) * (p[1] - yi) / (yj - yi) + xi) inside = !inside;
      dm = Math.min(dm, segD(p, pts[i], pts[j]));
    }
    return inside ? -dm : dm; };
}
function outlines(part) { // the SVG's outlines at the part's pose
  const { rig, lane, pose: { P, gear } } = part, { g } = rig, B = partsOf(rig, P, lane), [tx, ty] = P.tip, f = 1 + .15 * (P.puff ?? 0);
  const bw = g.cup * .6 / 2, y0 = g.stem, y1 = g.stem + g.bellows - 1.5, pl = [0, 1, 2, 3, 4, 5, 6].map(i => [i % 2 ? .7 * bw : bw, y0 + (y1 - y0) * i / 6]);
  const bel = [...pl.map(([x, y]) => [tx - x * f, ty + y]), ...pl.slice().reverse().map(([x, y]) => [tx + x * f, ty + y])];
  const cup = [[tx - bw, ty + y1], [tx + bw, ty + y1], [tx + g.cupR, ty + y1 + 1.5], [tx - g.cupR, ty + y1 + 1.5]];
  const a = gear * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  const gp = gearPts(A.head.teeth, A.head.mod[g.w]).map(([x, y]) => [B.headC[0] + x * c - y * s, B.headC[1] + x * s + y * c]);
  return { screw: rrect(B.screw), thread: rrect(B.screw), foot: rrect(B.foot, .6), gearbox: rrect(B.head, 1), gear: polygon(gp), clamp: rrect(B.carriage, 1),
           link: capsule([g.colX, P.yc], P.tip, g.link / 2), boss: circle([g.colX, P.yc], g.link * .8), stem: capsule([tx, ty], [tx, ty + g.stem], .75),
           bellows: polygon(bel), cup: polygon(cup), pin: circle(P.tip, g.pinR) };
}
const ORDER = ["screw", "thread", "foot", "gearbox", "gear", "clamp", "link", "boss", "stem", "bellows", "cup", "pin"];

await check("RP1 placer: the writer on the pose seam equals the pre-refactor trace (5 pages × 200 seeded (ph, tp))", async () => {
  const want = JSON.parse(fs.readFileSync(new URL("fixtures/three-card/placer-poses.json", import.meta.url), "utf8")), got = await trace(pub, DIR);
  let n = 0, bad = [];
  for (const [key, hs] of Object.entries(want)) { ok(got[key]?.length === hs.length, `${key}: ${got[key]?.length} states, want ${hs.length}`);
    hs.forEach((h, i) => { n++; if (got[key][i] !== h) bad.push(`${key} #${i}`); }); }
  ok(n >= 1000 && Object.keys(want).length === CASES.length, `${n} states over ${Object.keys(want).length} pages`);
  ok(!bad.length, `${bad.length} differ: ${bad.slice(0, 4).join("; ")}`);
  return `${n} states, ${new Set(Object.values(want).flat()).size} distinct, 0 differ`;
});

await check("PA0 build: registered; one mesh per primitive in SVG paint order, depth cleared before each; z in [−armDepth, 0]; opacity = pose.op; twin = g.op-arm; dispose; no rig -> no root", () => {
  ok(R3.rigBuilder("placer") === P3.RIG, "rig3d has no placer builder from placer3d.js");
  ok(P3.buildPlacer(ctx, { part: {} }).root === null && P3.buildPlacer(ctx, { part: null }).root === null, "a part without a rig builds a root");
  let n = 0;
  for (const { tag, part } of PAGES) {
    part.update({ fold: 0, drop: 0 }, 0);
    const inst = P3.buildPlacer(ctx, { part, name: "placer", slot: "front" });
    ok(JSON.stringify(inst.meshes.map(m => m.name)) === JSON.stringify(ORDER), `${tag}: order ${inst.meshes.map(m => m.name)}`);
    ok(inst.meshes.every((m, i) => m.renderOrder === i && typeof m.onBeforeRender === "function"), `${tag}: renderOrder / depth clear`);
    let cleared = 0; inst.meshes[3].onBeforeRender({ clearDepth: () => cleared++ }); ok(cleared === 1, `${tag}: onBeforeRender doesn't clear depth`);
    for (const { ph } of samples(part)) {
      inst.pose(part);
      ok(Math.abs(inst.opacity() - part.pose.op) < 1e-12 && Math.abs(+part.root.getAttribute("opacity") - part.pose.op) <= .005, `${tag}: opacity ${inst.opacity()} vs ${part.pose.op}`);
      for (const me of inst.meshes) for (const { z } of vertsOf(me)) { n++; ok(z <= 1e-6 && z >= -d - 1e-6, `${tag}: ${me.name} z ${z}`); }
    }
    const tw = inst.twin(); ok(tw.length === 1 && tw[0] === part.root && tw[0].matches("g.op-arm"), `${tag}: twin`);
    let freed = 0; for (const m of inst.meshes) m.geometry.addEventListener("dispose", () => freed++);
    inst.dispose(); ok(freed === inst.meshes.length, `${tag}: dispose freed ${freed}/${inst.meshes.length}`);
  }
  ok(n > 0, "no vertex checked");
  return `${PAGES.length} pages, ${n} vertices`;
});

await check("SC1 placer: every primitive's projected silhouette inside its 2D outline (≤ .05 px), 50 posed samples a page", () => {
  const worst = Object.fromEntries(ORDER.map(p => [p, -Infinity])); let n = 0, bad = [];
  for (const { tag, part } of PAGES) {
    const inst = P3.buildPlacer(ctx, { part });
    for (const { tp } of samples(part)) {
      inst.pose(part);
      const O2 = outlines(part);
      for (const me of inst.meshes) for (const { s } of vertsOf(me)) {
        const e = O2[me.name](s); n++; worst[me.name] = Math.max(worst[me.name], e);
        if (e > TOL && bad.length < 4) bad.push(`${tag} tp ${tp.toFixed(3)} ${me.name} (${s.map(v => v.toFixed(2))}) ${e.toFixed(3)} px out`);
      }
    }
    inst.dispose();
  }
  ok(n > 0, "no vertex checked");
  ok(!bad.length, bad.join("; "));
  return `${n} vertices; most outside: ${ORDER.map(p => `${p} ${worst[p].toFixed(3)}`).join(", ")}`;
});

await check("PA1 pose: the GL arm's gear angle, carriage y, link ends, claw and bellows scale are the SVG's", () => {
  let n = 0;
  for (const { tag, part, front } of PAGES) {
    const inst = P3.buildPlacer(ctx, { part }), by = nm => inst.meshes.find(m => m.name === nm), [sx, sy] = P3.shear(d, k);
    for (const { tp } of samples(part)) {
      inst.pose(part); n++;
      const { P } = part.pose, q = s => front.querySelector(s), num = (el, a) => +el.getAttribute(a);
      const rot = +(q(".op-head").getAttribute("transform").match(/rotate\(([-\d.e]+)\)/)?.[1] ?? NaN);
      ok(Math.abs(-by("gear").parent.rotation.z * 180 / Math.PI - rot) <= .006, `${tag} ${tp}: gear ${-by("gear").parent.rotation.z * 180 / Math.PI} vs ${rot}`);
      const cy = +(q(".op-carriage").getAttribute("transform").match(/translate\(0 ([-\d.e]+)\)/)?.[1]);
      ok(Math.abs(-by("clamp").parent.position.y - cy) <= .006, `${tag}: carriage ${-by("clamp").parent.position.y} vs ${cy}`);
      const L = q(".op-link"), link = by("link"), a = [link.position.x + sx / 2, -link.position.y + sy / 2];
      const z = [a[0] + link.scale.x * Math.cos(-link.rotation.z), a[1] + link.scale.x * Math.sin(-link.rotation.z)];
      ok(Math.hypot(a[0] - num(L, "x1"), a[1] - num(L, "y1")) <= .01 && Math.hypot(z[0] - num(L, "x2"), z[1] - num(L, "y2")) <= .01, `${tag}: link ${a} ${z}`);
      const claw = by("pin").parent, ct = q(".op-claw").getAttribute("transform").match(/translate\(([-\d.e]+) ([-\d.e]+)\)/);
      ok(Math.abs(claw.position.x - +ct[1]) <= .006 && Math.abs(-claw.position.y - +ct[2]) <= .006, `${tag}: claw`);
      const bt = q(".op-bellows").getAttribute("transform"), bs = bt ? +bt.match(/scale\(([-\d.e]+)/)[1] : 1;
      ok(Math.abs(by("bellows").scale.x - bs) <= .006, `${tag}: bellows ${by("bellows").scale.x} vs ${bs}`);
    }
    inst.dispose();
  }
  return `${n} poses on ${PAGES.length} pages`;
});

await check("SP1 silhouetteParts: holds each primitive's projected vertices (≤ .05 px) and lies inside partsOf's boxes", () => {
  let n = 0; const bad = [], MAP = { stem: "stem", bellows: "bellows", cup: "cup", pin: "pin", screw: "screw", foot: "foot", gearbox: "head", clamp: "carriage" };
  for (const { tag, part } of PAGES) {
    const inst = P3.buildPlacer(ctx, { part });
    for (const { tp } of samples(part)) {
      inst.pose(part);
      const { rig, lane, pose: { P } } = part, S = P3.silhouetteParts(rig, P, lane), B = partsOf(rig, P, lane);
      for (const [mesh, key] of Object.entries(MAP)) {
        const b = S[key], c = B[key];
        if (!(b.left >= c.left - 1e-9 && b.right <= c.right + 1e-9 && b.top >= c.top - 1e-9 && b.bottom <= c.bottom + 1e-9) && bad.length < 4) bad.push(`${tag} ${key} outside partsOf`);
        for (const { s } of vertsOf(inst.meshes.find(m => m.name === mesh))) {
          n++; const e = Math.max(b.left - s[0], s[0] - b.right, b.top - s[1], s[1] - b.bottom);
          if (e > TOL && bad.length < 4) bad.push(`${tag} tp ${tp.toFixed(3)} ${mesh} ${e.toFixed(3)} px outside its silhouette box`);
        }
      }
    }
    inst.dispose();
  }
  ok(n > 0, "no vertex checked");
  ok(!bad.length, bad.join("; "));
  return `${n} vertices on ${PAGES.length} pages`;
});

if (!PAGES.length) { failed++; console.log("FAIL no placer page built"); }
console.log(failed ? `${failed} placer3d check(s) FAILED` : `all placer3d checks passed (${ran})`);
process.exit(failed || !ran ? 1 : 0);
