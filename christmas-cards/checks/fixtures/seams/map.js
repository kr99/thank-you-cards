// smoke-v4 seams fixture: M's surface as a spy (no plate). TL4: the map is a Machine on the Director; read(width) and each
// setProgress(p) are logged in S.mapLog ("read", "p<value>"); host.play is the replay request.
const S = globalThis.__seams ??= { log: [] };
export function createMap(figure, host) {
  S.figure = figure; S.mapHost = host; const L = S.mapLog = [];
  return { read() { S.log.push("map.read"); L.push("read"); }, setProgress(p) { L.push(`p${p}`); }, span: () => 1 };
}
