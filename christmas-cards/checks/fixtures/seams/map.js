// smoke-v4 seams fixture: M's surface as a spy (no plate, stopY null). M lands (2026-11-26): seed(frame) and
// update(frame, step) are logged in S.mapLog ("seed", "u1" for step true, "u0" for false); host.still is kept.
const S = globalThis.__seams ??= { log: [] };
export function createMap(figure, host) {
  S.figure = figure; S.mapHost = host; const L = S.mapLog = [];
  return { read() { S.log.push("map.read"); }, stopY: () => null, seed() { L.push("seed"); }, update(f, step) { L.push(step ? "u1" : "u0"); } };
}
