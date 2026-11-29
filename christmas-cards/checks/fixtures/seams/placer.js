// smoke-v4 seams fixture: O's surface as a spy (signature part(layers, G, spec), O landing). on() follows __seams.origamiOn; off sets html.no-origami (as O will).
const S = globalThis.__seams ??= { log: [] };
export const STUB = true;
export const laneOf = () => null;
export const headroom = () => 0; // (O r2.4) origami.js imports it (E4's above spot); without it the seams/jump modes ran nothing
export function createOrigami(mount, onChange) {
  S.origamiOn = true;
  S.parts = 0;
  S.setOrigami = v => { S.origamiOn = v; document.documentElement.classList.toggle("no-origami", !v); onChange(); };
  return { on: () => S.origamiOn, write(vw) { S.log.push(`write ${vw}`); }, lane: () => null,
           part(layers, G, spec) { S.parts++; S.layers = layers; return null; } }; // layers {back, front, persp} (O §3.2)
}
