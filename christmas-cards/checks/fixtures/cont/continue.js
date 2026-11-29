// continue.check fixture: the real K (copied beside it as continue.real.js in the temp copy), with a spy on the host's
// start/replay calls and on every cancel B makes. State on globalThis.__cont; the harness sets __cont.frame each frame.
import * as real from "./continue.real.js";
export * from "./continue.real.js";
const S = globalThis.__cont ??= { starts: [], replays: [], hostCancels: 0, frame: 0 };
export function createContinue(mount, host) {
  S.host = host;
  const spy = { ...host, start: i => { S.starts.push({ i, frame: S.frame }); host.start(i); }, replay: i => { S.replays.push(i); host.replay(i); } };
  const inst = S.inst = real.createContinue(mount, spy);
  return { tick: now => inst.tick(now), cancel: r => { S.hostCancels++; inst.cancel(r); }, get state() { return inst.state; } };
}
