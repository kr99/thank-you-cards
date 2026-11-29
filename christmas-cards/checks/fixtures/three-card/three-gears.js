// three-card.check fixture: public/three-gears.js with hasWebGL and the three.js import taken from globalThis.__t3, so jsdom
// (no WebGL, no network) can drive card.js's 3D path. Everything else is the real module.
import * as real from "../../../public/three-gears.js";
export * from "../../../public/three-gears.js";
export const hasWebGL = () => globalThis.__t3.gl;
export const open3D = o => real.open3D({ ...o, load: () => globalThis.__t3.load() });
