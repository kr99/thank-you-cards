// smoke-v4 seams fixture: K's surface as a spy. Records the host and every cancel; glideOf jumps (the glide's wall time is not under test here).
const S = globalThis.__seams ??= { log: [] };
export const STUB = true;
export const glideOf = (y0, y1) => ({ span: () => .5, setProgress: p => scrollTo(0, y0 + (y1 - y0) * p) });
export function createContinue(mount, host) {
  S.host = host;
  return { cancel() { S.log.push("cancel"); S.cancels = (S.cancels ?? 0) + 1; } };
}
