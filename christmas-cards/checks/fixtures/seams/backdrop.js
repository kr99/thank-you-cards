// smoke-v4 seams fixture: wraps G's real backdrop and records every scene and frame it is drawn with.
import { createBackdrop as real } from "../../../public/backdrop.js";
const S = globalThis.__seams ??= { log: [] };
export * from "../../../public/backdrop.js";
export function createBackdrop(svg) {
  const b = real(svg);
  S.scenes = [];
  return { ...b, draw(frame, scene) { S.log.push("draw"); S.scenes.push({ frame, scene }); return b.draw(frame, scene); } };
}
