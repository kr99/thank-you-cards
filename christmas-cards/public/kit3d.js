// D3 C3: the GL kit (design/D3.md §3, §6.2). The works' camera, look, pass plan and compositor; works3d.js composes them.
// Everything takes a THREE namespace (the checks pass the npm copy of cfg three.version) and holds no machine state.
// - Camera: oblique orthographic in CSS px. World x = CSS x, y = −CSS y, z toward the viewer; a front face at z = 0 lands
//   on its SVG px, and a point d behind it shows (d·kx, d·ky) px down-right, k from S's 2D walls, so a three.depth rim
//   reads as the 2D walls do. The shear lives in the projection (a scene shear would bend the normals): frame() rebuilds
//   the bounds, then multiplies SHEAR in, after every updateProjectionMatrix() (which drops it).
// - Look: three-gears.js's lights(), room() and metal(), unchanged, so the works keep r5's measured brightness; colours by
//   tone from tokens.css (svg.js TONE), re-read by recolor().
// - Passes, bottom to top: far, mid, near (each × its works.layers o, composited into one "layers" target), layers × dim,
//   gantry × gdim (× opacity.narrow on phones), engine × engineO: the SVG writers' numbers (plan()). Each pass renders
//   linear into its own target; the compositor turns it into sRGB and blends premultiplied, so a pass's opacity acts on the
//   group as SVG group opacity does (no teeth showing through teeth), in the same colour space.
import { three as T3, works as W, gear as A } from "./cfg.js";
import { TONE } from "./svg.js";
import { lights, room, metal } from "./three-gears.js";

export const LAYERS = Object.keys(W.layers); // far, mid, near
export const PASSES = [...LAYERS, "gantry", "engine"]; // svg.works's order, bottom to top

// px on screen per px of depth: (walls.n·walls.dx, walls.n·walls.dy) / three.depth = (.4, .57)
export const obliqueK = (w = A.finish.walls, depth = T3.depth) => [w.n * w.dx / depth, w.n * w.dy / depth];

// The camera sits on three.flat.view (up-left of the faces, as the approved flat sample's camera) and looks back along it,
// so the shading (the sun's specular and the room's reflections, which three.js takes from an orthographic camera's
// direction) is the sample's; the projection undoes that turn, so the screen mapping is the oblique one above.
// Correction (C3, measured, impl/D3-report.md): instead of a camera looking straight down −z (every face then mirrors the
// fill panel head on: brassy median 205 vs the sample's 138) -> the camera on three.flat.view.
const Z = 1000; // camera distance (world px); near 1 .. far 2Z brackets every part's depth and stack
export function camera(THREE, view = T3.flat.view) {
  const c = new THREE.OrthographicCamera(0, 1, 0, -1, 1, 2 * Z), v = new THREE.Vector3(...view).normalize();
  c.position.copy(v).multiplyScalar(Z); c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), v); c.updateMatrixWorld();
  return c;
}
// The one place the camera's projection is set: bounds in CSS px and the depth shear as for a camera at (0, 0, Z) looking
// down −z (view space, z0 = −Z, the world z = 0 plane): x' = x − kx·(z − z0), y' = y + ky·(z − z0); then × the camera's
// own matrixWorld, so clip = that projection of the world point whatever way the camera faces.
export function frame(THREE, cam, w, h, [kx, ky] = obliqueK()) {
  Object.assign(cam, { left: 0, right: w, top: 0, bottom: -h });
  cam.updateProjectionMatrix(); // bounds (it drops any earlier shear); the shear and turn are re-applied below
  cam.updateMatrixWorld();
  const z0 = -Z, straight = new THREE.Matrix4().makeTranslation(0, 0, -Z);
  cam.projectionMatrix.multiply(new THREE.Matrix4().set(1, 0, -kx, kx * z0, 0, 1, ky, -ky * z0, 0, 0, 1, 0, 0, 0, 0, 1))
    .multiply(straight).multiply(cam.matrixWorld);
  cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
  return cam;
}

// Materials by tone ("" brass, cu, st, fe as svg.js) or token name ("--brass-lo"), with metal() overrides; one per
// (colour, overrides), shared by every mesh. recolor(css) re-reads each one's token in place.
export function materials(THREE, css) {
  const memo = new Map();
  const get = (tone = "", o = {}) => {
    const token = tone.startsWith("--") ? tone : TONE[tone] ?? TONE[""], key = `${token}|${JSON.stringify(o)}`;
    let m = memo.get(key);
    if (!m) { m = metal(THREE, css(token), o); m.userData.token = token; memo.set(key, m); }
    return m;
  };
  return { get, all: () => [...memo.values()], recolor: c => { for (const m of memo.values()) m.color.set(c(m.userData.token)); },
           dispose: () => { for (const m of memo.values()) m.dispose(); memo.clear(); } };
}

// The metal's reflections, as three-gears.js mount(): PMREM of room(), with cfg env (glint for the crown, Q2).
export function environment(THREE, renderer, css, e = T3.env) {
  const pm = new THREE.PMREMGenerator(renderer), tex = pm.fromScene(room(THREE, css, e), .04).texture;
  pm.dispose();
  return tex;
}
// A pass scene's light: three-gears.js's fixed sun, hemisphere and ambient (as the sample's scenes), in their own group so
// a recolour swaps them; the environment is set by the caller (scene.environment, intensity cfg env.k).
export function relight(THREE, scene, css) {
  if (scene.userData.rig) scene.remove(scene.userData.rig);
  const rig = new THREE.Group();
  lights(THREE, rig, css);
  scene.add(rig); scene.userData.rig = rig;
  return scene;
}

// The steps that draw the live passes for frame s, as the SVG writers' opacities (backdrop.js: wk-layer o, "layers" ×
// dim, "gantry" × gdim, × opacity.narrow on phones; .wk-engine .85 = engineO). into: "layers" (the layers target) or
// "screen"; enc: the source is a linear pass target (true) or the layers target, already sRGB (false).
export function plan(s, narrow, live = PASSES) {
  const n = narrow ? W.opacity.narrow : 1, steps = [], on = k => live.includes(k);
  for (const k of LAYERS) if (on(k)) steps.push({ pass: k, into: "layers", o: W.layers[k].o, enc: true });
  if (LAYERS.some(on)) steps.push({ pass: "layers", into: "screen", o: s.dim * n, enc: false });
  if (on("gantry")) steps.push({ pass: "gantry", into: "screen", o: s.gdim * n, enc: true });
  if (on("engine")) steps.push({ pass: "engine", into: "screen", o: T3.engineO, enc: true });
  return steps;
}

// A pass target: half float where the context can render to it (keeps the linear darks), MSAA as cfg three.msaa.
export function target(THREE, renderer, w = 1, h = 1) {
  const type = renderer.extensions?.has?.("EXT_color_buffer_float") ? THREE.HalfFloatType : THREE.UnsignedByteType;
  return new THREE.WebGLRenderTarget(w, h, { type, samples: T3.msaa, depthBuffer: true });
}

// Blits a target onto the bound target or the canvas with one opacity: premultiplied over (ONE, ONE_MINUS_SRC_ALPHA).
// A pass target holds linear premultiplied colour (normal blending over a clear of 0); enc turns it into sRGB first.
// D3 C8 review (additive): mask, a pass target whose coverage (alpha) hides the source, as a layer drawn over it would:
// the crown set piece drawn at full opacity over the layers stays under the near pass (works3d.js, own sets).
export function compositor(THREE) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { map: { value: null }, o: { value: 1 }, enc: { value: true }, mask: { value: null }, masked: { value: false } },
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }",
    fragmentShader: `uniform sampler2D map; uniform float o; uniform bool enc; uniform sampler2D mask; uniform bool masked; varying vec2 vUv;
      vec3 oetf(vec3 c) { return mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)); }
      void main() { vec4 t = texture2D(map, vUv); vec3 c = t.a > 0. ? t.rgb / t.a : vec3(0.);
        if (enc) c = oetf(clamp(c, 0., 1.)); float k = o * (masked ? 1. - texture2D(mask, vUv).a : 1.);
        gl_FragColor = vec4(c * t.a * k, t.a * k); }`,
    transparent: true, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor });
  const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  quad.frustumCulled = false; scene.add(quad);
  return {
    mat,
    blit(renderer, from, o, enc, into = null, mask = null) {
      const u = mat.uniforms; u.map.value = from.texture; u.o.value = o; u.enc.value = enc; u.mask.value = mask?.texture ?? null; u.masked.value = !!mask;
      renderer.setRenderTarget(into); renderer.render(scene, cam);
    },
    dispose() { quad.geometry.dispose(); mat.dispose(); }
  };
}
