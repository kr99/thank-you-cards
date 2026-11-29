// smoke-v4 seams fixture: K's surface as a spy. Records the host, every tick and cancel; __seams.onTick(host) may scrollTo.
const S = globalThis.__seams ??= { log: [] };
export const STUB = true;
export function createContinue(mount, host) {
  S.host = host;
  return { tick(now) { S.log.push("tick"); S.onTick?.(host, now); }, cancel() { S.log.push("cancel"); S.cancels = (S.cancels ?? 0) + 1; } };
}
