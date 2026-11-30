// continue.check fixture: the real K (copied beside it as continue.real.js in the temp copy), with a spy on the host's next() calls and on every cancel B makes.
// State on globalThis.__cont; the harness sets __cont.frame each frame.
import * as real from "./continue.real.js";
export * from "./continue.real.js";
const S = globalThis.__cont ??= { nexts: [], hostCancels: 0, frame: 0 };
export function createContinue(mount, host) {
  S.host = host;
  const spy = { ...host, next: onArrive => { const r = host.next(a => { S.arrivals.push({ machine: a, frame: S.frame }); onArrive(a); }); S.nexts.push({ r, frame: S.frame }); return r; } };
  S.arrivals = [];
  const inst = S.inst = real.createContinue(mount, spy);
  return { cancel: r => { S.hostCancels++; inst.cancel(r); }, get state() { return inst.state; } };
}
