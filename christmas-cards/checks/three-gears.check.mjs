// T3 checks (public/three-gears.js, cfg three, samples r4). Run: JSDOM_DIR=/home/user node checks/three-gears.check.mjs
// JSDOM_DIR: a dir outside public/ whose node_modules has jsdom and three (the exact cfg.three.version); the scene and DOM
// checks are skipped without it. PUB=<a copy of public/> runs against a mutant copy. Expected values are worked out here.
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import fs from "node:fs";

const pub = process.env.PUB ? pathToFileURL(process.env.PUB.replace(/\/?$/, "/")) : new URL("../public/", import.meta.url);
const M = await import(new URL("three-gears.js", pub)), { three: T3, plant: P, core } = await import(new URL("cfg.js", pub));
const { crownDrive } = await import(new URL("plant.js", pub));
const src = f => fs.readFileSync(new URL(f, pub), "utf8");
const page = fs.readFileSync(new URL("../samples/gears-picks.html", import.meta.url), "utf8");

let failed = 0;
async function check(name, fn) {
  try { const note = await fn(); console.log(`PASS ${name}${note ? ` (${note})` : ""}`); }
  catch (e) { failed++; console.log(`FAIL ${name}: ${e.message}`); }
}
const ok = (cond, msg) => { if (!cond) throw new Error(msg); };
const skip = (name, why) => console.log(`SKIP ${name} (${why})`);
const TAU = Math.PI * 2, mod = (a, n) => ((a % n) + n) % n;
const dir = process.env.JSDOM_DIR;
const THREE = dir ? await import(pathToFileURL(`${dir.replace(/\/$/, "")}/node_modules/three/build/three.module.js`)).catch(() => null) : null;
const css = k => ({ "--brass": "#c9a24a", "--brass-hi": "#f1d894", "--brass-lo": "#6e531f", "--iron-hi": "#3a4541", "--steel": "#8a9692", "--bg-deep": "#0a120f", "--bg": "#111c18" })[k];

await check("T1 version pinned exactly; URL on cdn.jsdelivr.net/npm", () => {
  ok(/^\d+\.\d+\.\d+$/.test(T3.version), `version ${T3.version} is not exact`);
  ok(M.THREE_URL === `https://cdn.jsdelivr.net/npm/three@${T3.version}/build/three.module.js`, M.THREE_URL);
  if (THREE) ok(THREE.REVISION === T3.version.split(".")[1], `local three r${THREE.REVISION} ≠ cfg ${T3.version}`);
  return T3.version;
});

await check("T2 crown ratio = N/Np, same as the 2D crown drive", () => {
  const c = M.crownMesh(), r = P.crown.N / P.crown.pinion.N;
  ok(Math.abs(c.ratio - r) < 1e-12, `ratio ${c.ratio} ≠ ${r}`);
  ok(Math.abs(crownDrive("t").geo.ratio - c.ratio) < 1e-12, "2D ratio differs");
  let threw = false; try { M.crownMesh({ ...P.crown, rp: 50 }); } catch { threw = true; }
  ok(threw, "mismatched pitches accepted");
  return `ratio ${c.ratio}`;
});

await check("T3 motion states: 3D → 2D → Off → 3D; reduced motion sets only the start", () => {
  ok(M.STATES.join() === "3d,2d,off", M.STATES.join());
  ok(M.nextState("3d") === "2d" && M.nextState("2d") === "off" && M.nextState("off") === "3d", "cycle");
  ok(M.startState({ reduced: true }) === "off" && M.startState({ reduced: false }) === "3d", "start");
  ok(M.animates("3d") && M.animates("2d") && !M.animates("off"), "animates");
  ok(page.match(/prefers-reduced-motion/g)?.length === 1 && !/addEventListener\("change"/.test(page), "page reads reduced motion more than once");
});

await check("T4 fallback: no WebGL or a failed load shows 2D with a one-line note", async () => {
  const a = M.shown("3d", false), b = M.shown("3d", false, "load"), c = M.shown("2d", false), d = M.shown("3d", true);
  ok(a.state === "2d" && a.note === T3.note.gl && b.note === T3.note.load && !/\n/.test(a.note + b.note), "3d fallback");
  ok(c.state === "2d" && !c.note && d.state === "3d" && !d.note, "no fallback needed");
  const r1 = await M.open3D({ gl: false, load: () => { throw new Error("must not load"); } });
  const r2 = await M.open3D({ gl: true, load: () => Promise.reject(new Error("404")) });
  const r3 = await M.open3D({ gl: true, load: async () => ({ REVISION: "x" }) });
  ok(r1.THREE === null && r1.why === "gl" && r2.THREE === null && r2.why === "load" && r3.THREE.REVISION === "x" && !r3.why, "open3D");
});

await check("T5 drive eases in and a 30 s frame moves at most one clamped step", () => {
  const st = { w: 0, run: 0 }; M.driveStep(st, 1.2, 1 / 60);
  ok(st.w > 0 && st.w < .1, `first frame w ${st.w}`);
  for (let i = 0; i < 600; i++) M.driveStep(st, 1.2, 1 / 60);
  ok(Math.abs(st.w - 1.2) < .01, `settled w ${st.w}`);
  const r0 = st.run; M.driveStep(st, 1.2, 30);
  ok(st.run - r0 <= 1.2 * core.dtMax + 1e-9, `jump ${st.run - r0}`);
  M.driveStep(st, 1.2, -5); ok(Number.isFinite(st.run), "negative dt");
});

await check("T6 page: imports the module, builds no geometry, has 3 states", () => {
  ok(/from "\.\/public\/three-gears\.js"/.test(page), "no import of three-gears.js");
  ok(!/new THREE\.|Geometry|three\.module/.test(page), "geometry or three.js on the page");
  for (const s of M.STATES) ok(new RegExp(`data-state="${s}"`).test(page), `no ${s} button`);
  ok(!/prefers-reduced-motion/.test(src("three-gears.js")), "module reads reduced motion");
});

await check("T6b page: Off freezes in place (no reset of the drive's run, no redraw to rest)", () => {
  const off = page.slice(page.indexOf("async function setMotion"), page.indexOf("// Live tuning"));
  ok(off && !/s\.run = 0|D\.run = 0|still = true|\bdraw\(\)/.test(off), "setMotion resets or redraws");
  ok(/still: false/.test(page), "s.still starts true somewhere");
});

if (!THREE) { for (const n of ["T7", "T8", "T9", "T10", "T11", "T12"]) skip(n, "JSDOM_DIR with three unset"); }
else {
  // World geometry, as drawn: for each crown angle, every pinion tooth within 1.2 pitches of the contact sits over a crown gap.
  const residual = (v, phc) => {
    v.pose(phc); v.scene.updateMatrixWorld(true);
    const { R, p } = v.mesh, t = M.crownMesh(), al = P.crown.alpha * Math.PI / 180, W = new THREE.Vector3();
    const tang = new THREE.Vector3(-Math.sin(al), 0, Math.cos(al)), down = new THREE.Vector3(0, -1, 0);
    const k0 = v.teeth[0].localToWorld(new THREE.Vector3(0, 0, 0)), th0 = Math.atan2(k0.z, k0.x);
    const c = v.spin.localToWorld(new THREE.Vector3(0, 0, T3.crown.face / 2)); let worst = 0, n = 0;
    for (let j = 0; j < P.crown.pinion.N; j++) {
      const a = TAU * j / P.crown.pinion.N, tip = v.spin.localToWorld(W.set(R * Math.cos(a), R * Math.sin(a), T3.crown.face / 2)).sub(c);
      const d = Math.atan2(tip.dot(tang), tip.dot(down));
      if (Math.abs(R * d) > 1.2 * p) continue;
      const e = Math.abs(mod(R * d - P.crown.rp * (th0 - al), p) - p / 2); worst = Math.max(worst, e); n++;
    }
    return { worst: worst / t.p, n };
  };
  await check("T7 crown mesh as drawn: pinion teeth sit over crown gaps at the contact", () => {
    const v = M.buildCrown(THREE, css); let worst = 0;
    for (let i = 0; i < 97; i++) { const r = residual(v, TAU * i / 97); ok(r.n >= 2, `only ${r.n} teeth near contact`); worst = Math.max(worst, r.worst); }
    ok(worst < .01, `worst ${worst.toFixed(4)} pitch`);
    const bad = M.buildCrown(THREE, css, P.crown, T3.crown, { ...M.crownMesh(), ph0: M.crownMesh().ph0 + TAU / P.crown.pinion.N / 4 });
    ok(residual(bad, .3).worst > .2, "a quarter-pitch mutant passes");
    return `worst ${worst.toFixed(4)} pitch`;
  });
  await check("T8 crown heights: pinion tips clear the disc, its root clears the crown's tips", () => {
    const v = M.buildCrown(THREE, css), m = P.crown.pinion.m, y = v.pin.position.y, R = v.mesh.R;
    ok(y - (R + m) > 0, `tips at ${y - R - m} below the disc top`);
    ok(y - (R - 1.25 * m) > 2.25 * m, "root meets crown tips");
    const r = Math.hypot(v.pin.position.x, v.pin.position.z) - T3.crown.face / 2;
    ok(Math.abs(r - P.crown.rp) < 1e-9, `pinion centred at r ${r}`);
  });
  await check("T9 flat gear: outline and spoke holes from svg.js; sun fixed in the scene", async () => {
    const { gearHoles, gearGeom } = await import(new URL("svg.js", pub)), o = T3.flat, f = M.buildFlat(THREE, css);
    ok(M.gearShape(THREE, o.N, o.m).holes.length === gearHoles(o.N, o.m).length, "holes");
    const b = new THREE.Box3().setFromObject(f.spin.children[0]), ra = gearGeom(o.N, o.m).ra;
    ok(Math.abs(b.max.x - ra) < 1 && Math.abs(b.max.z - b.min.z - o.depth) < 1.3, `box ${b.max.x}, ${b.max.z - b.min.z}`);
    ok(f.sun.parent === f.scene, "sun not in the scene");
    const p0 = f.sun.position.clone(); f.pose(2); f.camera.aspect = .5; f.fit();
    ok(f.sun.position.equals(p0) && Math.abs(f.spin.rotation.z + 2) < 1e-12, "sun moved or pose wrong");
  });
  await check("T11 crown eye height = asin(plant.crown.S) to the disc centre; disc top h/w ≈ S (2D)", () => {
    const out = [];
    for (const [a, S] of [[2.6, P.crown.S], [358 / 340, P.crown.S], [2.6, .3]]) {
      const S0 = P.crown.S; P.crown.S = S;
      const v = M.buildCrown(THREE, css); v.camera.aspect = a; v.fit(); P.crown.S = S0;
      const c = v.camera.position, el = Math.atan2(c.y, Math.hypot(c.x, c.z));
      ok(Math.abs(el - Math.asin(S)) < .5 * Math.PI / 180, `elevation ${(el * 180 / Math.PI).toFixed(2)}° at S ${S}`);
      const q = Array.from({ length: 72 }, (_, i) => new THREE.Vector3(P.crown.disc * Math.cos(i * TAU / 72), 0, P.crown.disc * Math.sin(i * TAU / 72)).project(v.camera));
      const span = f => Math.max(...q.map(f)) - Math.min(...q.map(f)), hw = span(p => p.y) / (span(p => p.x) * a);
      ok(Math.abs(hw - S) < .03, `disc h/w ${hw.toFixed(3)} at S ${S}, aspect ${a.toFixed(2)}`); out.push(hw.toFixed(3));
    }
    return `h/w ${out.join(", ")}`;
  });
  await check("T12 reflections: the room's key panel sits on the sun's fixed direction", () => {
    const r = M.room(THREE, css), key = r.children[1].position.clone().normalize(), sun = new THREE.Vector3(...T3.sun.dir).normalize();
    ok(T3.env.k > 0 && key.distanceTo(sun) < 1e-9, "key panel off the sun");
    const f = M.buildFlat(THREE, css); f.pose(1.3); ok(f.scene.environment === null, "builder sets env (mount does, once, in world)");
  });
  await check("T10 jsdom: no WebGL there, so 3D falls back", async () => {
    const { JSDOM, VirtualConsole } = createRequire(`${dir.replace(/\/$/, "")}/`)("jsdom");
    const doc = new JSDOM("", { virtualConsole: new VirtualConsole() }).window.document;
    ok(M.hasWebGL(doc) === false, "jsdom reported WebGL");
    ok(M.shown("3d", M.hasWebGL(doc)).state === "2d", "no fallback");
  });
}

console.log(failed ? `${failed} FAILED` : "ALL PASS");
process.exitCode = failed ? 1 : 0;
