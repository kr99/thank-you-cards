// D3 C4: headless-Chrome screenshot harness (design/D3.md §8.2, X1–X12 on the passes live at each publish; X13 and RA2 (C12) for the rig
// and map host since C10, with empty rigs and a probe builder).
// Chrome (SwiftShader WebGL) is driven over the DevTools protocol with Node's own WebSocket (no puppeteer install here);
// public/ is served from 127.0.0.1 and the three.js CDN URL is answered from JSDOM_DIR's node_modules/three (as r5).
// Pixels are read back in a blank lab tab (canvas getImageData), so the harness needs no PNG decoder.
//   node checks/three-card.shot.mjs            all checks; CHROME=<path> overrides the binary
// Each check reports pass / fail / data / n/a. n/a (nothing live to measure yet) never counts as a pass, and the run
// fails if any check fails or if no check ran a case. X6 writes checks/out/three-frames.json.
// Deviations (C4): instead of X12 by pixels across the press -> the works SVG's transforms are equal across the press
//   (read in the same task as the click) and the pixels are equal 1 s later; a screenshot can't land between frames.
//   instead of X2/X3 now -> n/a until a pass is live (C5 gives the first; it adds the GL-part-to-twin link they need);
//   X9 needs the crown in the card (C8; added there as data). instead of X7 "GPU and software GL disabled" -> also --disable-webgl, because
//   SwiftShader still gives WebGL with --disable-gpu --disable-software-rasterizer in this Chrome.
//   instead of X12 under DevTools' emulated devicePixelRatio -> a Chrome started with --force-device-scale-factor (the
//   size's DPR, no emulated scale): under Emulation.setDeviceMetricsOverride's deviceScaleFactor the compositor re-rasters
//   unchanged tiles, so two shots of a frozen page differed by 0–214 px (±1 per channel; strips up to 60 px under GPU
//   raster) with no page activity (0 rAF, no animations, no DOM writes; a script-free copy of the DOM did it too); with a
//   real DPR it was 0 px in 50 of 50 pairs, GPU or software raster. So X12 hold is diff 0 (tol 8 withdrawn).
//   instead of X10 by scrollWidth -> a sideways wheel moves scrollX (body's
//   overflow-x: clip leaves scrollWidth 784 at 390 in 2D as well, and the reader can't scroll there).
//   instead of X6 frames gated -> data only (fails only when it measured < 2 frames). instead of X6 stops at 5 s -> it holds the end until
//   3 frames are in (≤ 30 s), so a loaded machine still yields gaps.
//   instead of X6 3 frames and a gate at < 2 -> (critique impl-D3-C5-C8 N3) it samples until X6_N frame gaps are in (the
//   eased 5 s scroll, then held at the end, ≤ 120 s) and fails only on 0 gaps (broken); speed and a short count are data.
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { readFileSync, readdirSync, existsSync, mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { join, dirname, extname } from "node:path";
import { tmpdir, homedir } from "node:os";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), ".."), PUB = join(ROOT, "public");
const JSDOM_DIR = process.env.JSDOM_DIR ?? "/home/user";
const THREE_FILE = join(JSDOM_DIR, "node_modules/three/build/three.module.js");
const findChrome = () => {
  if (process.env.CHROME) return process.env.CHROME;
  const base = join(homedir(), ".cache/puppeteer/chrome");
  for (const v of existsSync(base) ? readdirSync(base).sort().reverse() : []) {
    const p = join(base, v, "chrome-linux64/chrome");
    if (existsSync(p)) return p;
  }
  throw new Error("shot: no Chrome (set CHROME)");
};
const sleep = ms => new Promise(r => setTimeout(r, ms));
const withTimeout = (p, ms, what) => Promise.race([p, sleep(ms).then(() => { throw new Error(`shot: timeout ${what}`); })]);

// ---- static server ----
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml",
                ".png": "image/png", ".json": "application/json", ".woff2": "font/woff2" };
function serve() {
  const srv = createServer((req, res) => {
    const p = join(PUB, decodeURIComponent(new URL(req.url, "http://x").pathname).replace(/^\/+/, "") || "index.html");
    if (!p.startsWith(PUB) || !existsSync(p)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { "content-type": TYPES[extname(p)] ?? "application/octet-stream" });
    res.end(readFileSync(p));
  });
  return new Promise(r => srv.listen(0, "127.0.0.1", () => r(srv)));
}

// ---- Chrome over CDP ----
async function launch(extra = []) {
  const dir = mkdtempSync(join(tmpdir(), "shot-"));
  const proc = spawn(findChrome(), ["--headless=new", "--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader",
    "--hide-scrollbars", "--no-first-run", "--disable-background-timer-throttling", "--disable-renderer-backgrounding",
    "--disable-backgrounding-occluded-windows", "--remote-debugging-port=0", `--user-data-dir=${dir}`, ...extra, "about:blank"], { stdio: "ignore" });
  const portFile = join(dir, "DevToolsActivePort");
  for (let i = 0; i < 200 && !existsSync(portFile); i++) await sleep(50);
  const [port, path] = readFileSync(portFile, "utf8").trim().split("\n");
  const ws = new WebSocket(`ws://127.0.0.1:${port}${path}`);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let id = 0; const wait = new Map(), on = new Map();
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (m.id) { const w = wait.get(m.id); wait.delete(m.id); m.error ? w.j(new Error(`${w.method}: ${m.error.message}`)) : w.r(m.result); }
    else for (const f of on.get(`${m.sessionId ?? ""}|${m.method}`) ?? []) f(m.params);
  };
  const send = (method, params = {}, sessionId) => new Promise((r, j) => {
    wait.set(++id, { r, j, method }); ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
  });
  const listen = (sid, ev, f) => { const k = `${sid ?? ""}|${ev}`; on.set(k, [...on.get(k) ?? [], f]); };
  return { send, listen, close() { try { ws.close(); } catch {} proc.kill("SIGKILL"); try { rmSync(dir, { recursive: true, force: true, maxRetries: 5 }); } catch {} } };
}

// Probe run before the card: rAF count and gaps, page errors, ResizeObserver calls on canvas.works3d.
const PROBE = `(() => {
  const P = window.__probe = { raf: 0, ts: [], keep: false, errors: [], ro: 0 };
  const raf = window.requestAnimationFrame.bind(window);
  // P.fix (X9): while a number, every rAF callback gets that time, so the card redraws one frozen pose (dt 0) each frame
  window.requestAnimationFrame = cb => raf(t => { P.raf++; if (P.keep && P.ts.at(-1) !== t) P.ts.push(t); cb(P.fix ?? t); });
  addEventListener("error", e => P.errors.push(String(e.message)));
  addEventListener("unhandledrejection", e => P.errors.push(String(e.reason)));
  const RO = window.ResizeObserver;
  window.ResizeObserver = class extends RO { constructor(cb) { super((es, o) => {
    if (es.some(e => e.target.classList?.contains("works3d"))) P.ro++; cb(es, o); }); } };
})();`;

async function tab(B, base, { w = 1280, h = 800, dpr = 2, block = false, query = "", page = "index.html" } = {}) {
  const { targetId } = await B.send("Target.createTarget", { url: "about:blank" });
  const { sessionId: s } = await B.send("Target.attachToTarget", { targetId, flatten: true });
  const cdp = (m, p) => B.send(m, p, s), errors = [];
  await cdp("Page.enable"); await cdp("Runtime.enable");
  B.listen(s, "Runtime.exceptionThrown", p => errors.push(p.exceptionDetails?.exception?.description ?? p.exceptionDetails?.text));
  await cdp("Fetch.enable", { patterns: [{ urlPattern: "https://cdn.jsdelivr.net/*" }] });
  B.listen(s, "Fetch.requestPaused", p => block
    ? cdp("Fetch.failRequest", { requestId: p.requestId, errorReason: "BlockedByClient" })
    : cdp("Fetch.fulfillRequest", { requestId: p.requestId, responseCode: 200, body: readFileSync(join(dirname(THREE_FILE), new URL(p.request.url).pathname.split("/").pop())).toString("base64"),
        responseHeaders: [{ name: "content-type", value: "text/javascript" }, { name: "access-control-allow-origin", value: "*" }] }));
  await cdp("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: dpr, mobile: false });
  await cdp("Page.addScriptToEvaluateOnNewDocument", { source: PROBE });
  const loaded = new Promise(r => B.listen(s, "Page.loadEventFired", r));
  await cdp("Page.navigate", { url: `${base}/${page}${query}` });
  await withTimeout(loaded, 30000, "load");
  const T = {
    w, h, dpr, errors, cdp,
    async ev(expr) {
      const r = await cdp("Runtime.evaluate", { expression: `(async () => (${expr}))()`, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) throw new Error(`eval: ${r.exceptionDetails.exception?.description ?? r.exceptionDetails.text}`);
      return r.result.value;
    },
    frames: (n = 2) => T.ev(`new Promise(r => { let k = ${n}; const f = () => --k ? requestAnimationFrame(f) : r(1); requestAnimationFrame(f); })`),
    async shot() { return (await cdp("Page.captureScreenshot", { format: "png" })).data; },
    // Press the Motion switch until it reads st (at most 3 presses); 3D waits for the canvas or a fallback note.
    async motion(st) {
      for (let i = 0; i < 3 && await T.ev(`document.querySelector(".motion-toggle").dataset.state`) !== st; i++)
        await T.ev(`document.querySelector(".motion-toggle").click()`);
      if (await T.ev(`document.querySelector(".motion-toggle").dataset.state`) !== st) throw new Error(`motion: can't reach ${st}`);
      if (st === "3d") for (let i = 0; i < 100; i++) {
        if (await T.ev(`!!document.querySelector("canvas.works3d") || !!document.querySelector(".motion-note")?.textContent`)) break;
        await sleep(100);
      }
      await T.frames(3);
    },
    close: () => B.send("Target.closeTarget", { targetId })
  };
  if (page !== "index.html") return T;
  await T.ev(`document.fonts.ready.then(() => 1)`);
  await T.frames(3);
  return T;
}

// ---- pixels (decoded in a lab tab) ----
const LAB = `window.px = async b64 => { const bm = await createImageBitmap(await (await fetch("data:image/png;base64," + b64)).blob());
  const c = new OffscreenCanvas(bm.width, bm.height), g = c.getContext("2d"); g.drawImage(bm, 0, 0);
  return { w: bm.width, h: bm.height, d: g.getImageData(0, 0, bm.width, bm.height).data }; };
window.stats = async (b64, [x0, y0, x1, y1]) => { const { w, d } = await px(b64), L = [];
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = 4 * (y * w + x), r = d[i], g = d[i + 1], b = d[i + 2];
    if (r > 80 && r > b + 30) L.push(.2126 * r + .7152 * g + .0722 * b); }
  L.sort((a, b) => a - b); const n = L.length;
  return n ? { n, mean: Math.round(L.reduce((a, b) => a + b, 0) / n), med: Math.round(L[n >> 1]), p90: Math.round(L[Math.floor(.9 * n)]),
               hi: +(100 * L.filter(l => l > 235).length / n).toFixed(2) } : { n: 0 }; };
// cmp (X9): within one box, the share of brassy px (as stats) changed between two shots beyond tol, and the mean luma change
window.cmp = async (a, b, [x0, y0, x1, y1], tol = 2) => { const A = await px(a), Bp = await px(b); if (A.w !== Bp.w || A.h !== Bp.h) return null;
  let n = 0, ch = 0, dl = 0; const lum = (d, i) => .2126 * d[i] + .7152 * d[i + 1] + .0722 * d[i + 2];
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = 4 * (y * A.w + x), r = A.d[i], bb = A.d[i + 2];
    if (!(r > 80 && r > bb + 30)) continue; n++; dl += lum(Bp.d, i) - lum(A.d, i);
    if (Math.abs(A.d[i] - Bp.d[i]) > tol || Math.abs(A.d[i + 1] - Bp.d[i + 1]) > tol || Math.abs(A.d[i + 2] - Bp.d[i + 2]) > tol) ch++; }
  return n ? { n, changed: +(100 * ch / n).toFixed(2), dLum: +(dl / n).toFixed(2) } : { n: 0 }; };
window.diff = async (a, b, skip, tol = 0) => { const A = await px(a), Bp = await px(b); if (A.w !== Bp.w || A.h !== Bp.h) return -1; let n = 0;
  for (let y = 0; y < A.h; y++) for (let x = 0; x < A.w; x++) { if (skip && x >= skip[0] && x < skip[2] && y >= skip[1] && y < skip[3]) continue;
    const i = 4 * (y * A.w + x); if (Math.abs(A.d[i] - Bp.d[i]) > tol || Math.abs(A.d[i + 1] - Bp.d[i + 1]) > tol || Math.abs(A.d[i + 2] - Bp.d[i + 2]) > tol) n++; } return n; };`;

// ---- checks ----
const results = [];
const rec = (id, status, detail, cases = 1) => { results.push({ id, status, detail, cases }); console.log(`${status.padEnd(4)} ${id}: ${detail}`); };
const ok = (id, cond, detail, cases = 1) => rec(id, cond ? "pass" : "fail", detail, cases);
const SIZES = [{ name: "390", w: 390, h: 844, dpr: 3 }, { name: "1280", w: 1280, h: 800, dpr: 2 }];

async function main() {
  const srv = await serve(), base = `http://127.0.0.1:${srv.address().port}`;
  let B = await launch(), Bs = null;
  try {
    const lab = await tab(B, base, { w: 400, h: 300, dpr: 1, page: "favicon.ico" }); // a blank 404 tab
    await lab.ev(`(eval(${JSON.stringify(LAB)}), 1)`);
    const frames = { note: "SwiftShader software GL: not phone numbers (D3 §8.2 X6)", runs: [] };

    for (const S of SIZES) {
      const T = await tab(B, base, S);
      // devicePixelRatio and a working 3D view (WebGL through SwiftShader, three from the local copy)
      await T.motion("3d");
      const v3 = await T.ev(`({ canvas: !!document.querySelector("canvas.works3d"), mode: document.documentElement.dataset.motion,
        note: document.querySelector(".motion-note")?.textContent ?? "" })`);
      ok(`3D view ${S.name}`, v3.canvas && v3.mode === "3d" && !v3.note, JSON.stringify(v3));

      // X10: no horizontal scroll in 3D
      // A reader's sideways wheel (scrollWidth and scrollTo() see content that body's overflow-x: clip hides from the reader).
      if (S.w === 390) {
        await T.cdp("Input.dispatchMouseEvent", { type: "mouseWheel", x: 195, y: 400, deltaX: 300, deltaY: 0 }); await sleep(400);
        const sx = await T.ev(`scrollX`);
        ok("X10 390 no h-scroll (3D)", sx === 0, `scrollX after a 300 px sideways wheel: ${sx}`);
      }

      // Live passes: the works groups marked data-gl are the drawn passes' SVG twins (works3d marks()).
      const marked = await T.ev(`[...document.querySelectorAll("svg.works [data-gl]")].map(el => { const r = el.getBoundingClientRect();
        return { layer: el.closest(".wk-layer")?.classList[1] ?? el.closest("[data-wk=gantry],[data-wk=engine]")?.dataset.wk ?? "?",
                 r: [r.left, r.top, r.right, r.bottom] }; })`);

      // X11: labels on in 3D: every works tag visible, its data-gl group hidden, steam shows.
      const T2 = await tab(B, base, { ...S, query: "?labels=1" });
      await T2.motion("3d");
      const lb = await T2.ev(`(() => { const tags = [...document.querySelectorAll("svg.works text.lb-tag")];
        const vis = el => getComputedStyle(el).visibility;
        return { tags: tags.length, shown: tags.filter(t => vis(t) === "visible").length,
                 marked: document.querySelectorAll("svg.works [data-gl]").length,
                 hiddenGroups: [...document.querySelectorAll("svg.works [data-gl]")].filter(g => vis(g) === "hidden").length,
                 steam: document.querySelectorAll("svg.works .wk-steam").length,
                 steamShown: [...document.querySelectorAll("svg.works .wk-steam")].filter(s => vis(s) === "visible").length }; })()`);
      ok(`X11 tags ${S.name}`, lb.tags > 0 && lb.shown === lb.tags, `${lb.shown}/${lb.tags} works tags visible`, lb.tags);
      ok(`X11 steam ${S.name}`, lb.steam > 0 && lb.steamShown === lb.steam, `${lb.steamShown}/${lb.steam} steam groups visible`, lb.steam);
      if (lb.marked) ok(`X11 groups ${S.name}`, lb.hiddenGroups === lb.marked, `${lb.hiddenGroups}/${lb.marked} data-gl groups hidden`, lb.marked);
      else rec(`X11 groups ${S.name}`, "n/a", "no pass is live, so nothing is marked data-gl", 0);
      await T2.close();

      // X1: 2D vs 3D brightness per live pass region (reported; flagged outside ±15). No live pass: the 2D works baseline.
      const regions = {};
      for (const m of marked) { const r = regions[m.layer] ??= [1e9, 1e9, -1e9, -1e9];
        r[0] = Math.min(r[0], m.r[0]); r[1] = Math.min(r[1], m.r[1]); r[2] = Math.max(r[2], m.r[2]); r[3] = Math.max(r[3], m.r[3]); }
      const box = r => r.map((v, i) => Math.round(Math.max(0, Math.min(i % 2 ? S.h : S.w, v)) * S.dpr));
      // C8 review: instead of shooting 3D right after the X11 tab closes -> the card's tab brought to the front and given frames
      // first. Shot at once, the 1280 capture was a stale compositor image (the top-left 390×220 of the works tiled over the
      // whole page: no paper, every region "darker" by 41–53); critique impl-D3-C5-C8 N1. X1 still only reports.
      await T.cdp("Page.bringToFront"); await T.frames(3); await sleep(500); await T.frames(2);
      const shot3 = await T.shot();
      await T.motion("2d"); const shot2 = await T.shot();
      if (marked.length) for (const [k, r] of Object.entries(regions)) {
        const a = await lab.ev(`stats(${JSON.stringify(shot2)}, ${JSON.stringify(box(r))})`), b = await lab.ev(`stats(${JSON.stringify(shot3)}, ${JSON.stringify(box(r))})`);
        const dm = b.med - a.med, dp = b.p90 - a.p90;
        rec(`X1 ${k} ${S.name}`, "data", `2D ${JSON.stringify(a)} 3D ${JSON.stringify(b)} Δmed ${dm} Δp90 ${dp}${Math.abs(dm) > 15 || Math.abs(dp) > 15 ? " FLAG outside ±15" : ""}`);
      } else {
        const a = await lab.ev(`stats(${JSON.stringify(shot2)}, ${JSON.stringify(box([0, 0, S.w, S.h]))})`);
        rec(`X1 ${S.name}`, "n/a", `no pass is live; 2D viewport baseline ${JSON.stringify(a)}`, 0);
      }
      for (const id of ["X2", "X3"]) rec(`${id} ${S.name}`, "n/a", marked.length ? "waits for the GL-part-to-twin link (C5)" : "no pass is live", 0);
      // X9 (D3 C8 hook, additive; replaces the n/a line): the crown's glint as data, % luma > 235 (stats().hi) of the brassy px
      // in the crown set's box, 3D at the top of the page, at cfg three.glint 0 and 1 (set live on the page's own cfg module:
      // the set reads it at each render, works3d's ctx.env keeps one environment per glint). Gated since the C8 review; the gate
      // now compares glint on and off on one frozen frame (below).
      {
        await T.motion("3d"); await T.ev(`(scrollTo(0, 0), 1)`); await sleep(400); await T.frames(3);
        // shown: the SVG writer's own gate (its visibility attribute; in 3D the twin is data-gl, so CSS hides it) and on screen
        const where = `(() => { const v = document.querySelector('[data-wk="set-crown-vis"]'), g = document.querySelector('[data-wk="set-crown"]');
          if (!v || !g) return null; const r = g.getBoundingClientRect();
          return { shown: v.getAttribute("visibility") !== "hidden" && r.bottom > 0 && r.top < innerHeight && r.width > 0, r: [r.left, r.top, r.right, r.bottom] }; })()`;
        const c = await T.ev(where);
        if (!c?.shown) rec(`X9 ${S.name}`, "n/a", `the crown set isn't on screen at the top of the page (${JSON.stringify(c)})`, 0);
        else {
          // C10 (critique impl-D3-C4-PT [should]: X9 couldn't tell the glint from the sun alone): instead of two shots of a
          // turning crown, gated on glint 1 having any px > 235 -> one frozen frame (the probe's P.fix holds rAF's time, so
          // the card redraws the same pose, dt 0), shot at glint 0, glint 1, then glint 0 again. Gate: the repeat is the
          // same picture (the frame really is frozen: ≤ .5% of the box's brassy px changed), and glint 1 against glint 0 on
          // that frame changes ≥ 1% of them and raises their mean luma (> .5). % > 235 stays as data.
          const glint = async g => { await T.ev(`import(new URL("cfg.js", location.href)).then(m => (m.three.glint = ${g}, 1))`); await T.frames(3); return T.shot(); };
          const g9 = await T.ev(`import(new URL("cfg.js", location.href)).then(m => m.three.glint)`); // restored after
          await T.ev(`(__probe.fix = performance.now(), 1)`); await T.frames(3);
          let a, b, a2;
          try { a = await glint(0); b = await glint(1); a2 = await glint(0); }
          finally { await T.ev(`import(new URL("cfg.js", location.href)).then(m => (m.three.glint = ${g9}, __probe.fix = null, 1))`); await T.frames(2); }
          const bx = JSON.stringify(box(c.r)), g0 = await lab.ev(`stats(${JSON.stringify(a)}, ${bx})`), g1 = await lab.ev(`stats(${JSON.stringify(b)}, ${bx})`);
          const same = await lab.ev(`cmp(${JSON.stringify(a)}, ${JSON.stringify(a2)}, ${bx})`), on = await lab.ev(`cmp(${JSON.stringify(a)}, ${JSON.stringify(b)}, ${bx})`);
          ok(`X9 ${S.name}`, same?.n && on?.n && same.changed <= .5 && on.changed >= 1 && on.dLum > .5,
            `crown box ${box(c.r)}, one frozen frame: glint 1 vs 0 ${JSON.stringify(on)}; 0 vs 0 again ${JSON.stringify(same)}; % > 235 at 0 ${g0.hi}, at 1 ${g1.hi} (r5 ≈ .7% at 1)`);
        }
      }

      // X13 (D3 C10, empty rigs): the rig and map host. No rig builder lands in C10, so: in 3D each stage's two canvas.rig3d
      // sit on their rig SVG's box (± 1 px) and are blank, the map's canvas.map3d fills its frame, nothing in a rig or the map
      // is marked data-gl, and in 2D and Off they don't display. The copy path is then driven by a probe builder for the
      // front slot's parts that this check registers and removes (rig3d.registerRig, the page's own module): a brass box at
      // a known stage px on the first page's front canvas; the canvas holds its pixels at that box (≤ 2 px plus the rim
      // shear depth·k), and they show on screen there. Removing the probe clears the canvas and its marks.
      // C12 (the placer arm is GL): instead of empty rigs -> "X13 marks": only g.op-arm is marked (the map nothing), and a
      // rig canvas has pixels only where its stage holds a marked arm; the probe takes the head and stamp arm alone (the
      // builders there before it are put back after), is magenta unlit, and its pixels are the magenta ones (the arm may
      // share the canvas); after it is gone no magenta is left and the marks are the arm's again.
      // C13/C14 (the heads are GL too): the marks may also be a g.head's children (its twins, heads3d-a.js twinOf), and a
      // rig canvas may hold pixels where its stage holds a marked arm or head. C15: and the stamp arm's (g.orn-arm's, arm3d.js
      // twinOf).
      // C13 review [should] (narrowed): only the front canvas may hold px where its stage has a marked arm or head (the back
      // canvas has no builder yet, so any px there is stray); every stage with a head has head marks; rivets and the
      // filigree brackets (they stay SVG) are never marked.
      // C16 (the folder machine is GL, back slot): a back canvas may hold px only where its stage has marked folder machine
      // elements; the folder's marks are its machine elements alone (back3d.js twinOf: base plate, train, table, post, eject),
      // never its sheets, rivets or hopper; with a folder on the card, some are marked.
      // C17 (the map is GL): the map's marks are exactly its twins (map3d.js twinOf: rect.mp-sea, g.mp-grat, every use.mp-sh,
      // the four rod groups, every g.mp-pl), all of them, and nothing else in the map; canvas.map3d holds px.
      {
        await T.motion("3d");
        await T.ev(`(() => { const p = document.querySelectorAll(".sheet")[0], r = p.getBoundingClientRect(); scrollTo(0, scrollY + r.top + r.height / 2 - innerHeight / 2); return 1; })()`);
        await sleep(600); await T.frames(3);
        const geom = `(() => { const st = [...document.querySelectorAll(".stage")], d = el => getComputedStyle(el).display, R = el => { const r = el.getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; };
          const off = (a, b) => Math.max(...a.map((v, i) => Math.abs(v - b[i])));
          const rows = st.map(s => ["back", "front"].map(k => { const c = s.querySelector("canvas.rig3d." + k), g = s.querySelector("svg.rig." + k);
            return c && g ? { off: off(R(c), R(g)), shown: d(c) !== "none", before: c.nextElementSibling === g } : null; })).flat();
          const blank = [...document.querySelectorAll("canvas.rig3d")].filter(c => c.width && c.height).map(c => { const g = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < g.length; i += 4) if (g[i]) n++; return n; });
          const mc = document.querySelector("canvas.map3d"), mf = document.querySelector(".map-frame");
          return { n: rows.length, missing: rows.filter(r => !r).length, worst: Math.max(0, ...rows.filter(Boolean).map(r => r.off)), notShown: rows.filter(r => r && !r.shown).length,
            order: rows.filter(r => r && !r.before).length, painted: blank.reduce((a, b) => a + b, 0),
            stray: [...document.querySelectorAll("canvas.rig3d")].filter(c => c.width && c.height && (c.classList.contains("back") ? !c.closest(".stage")?.querySelector(".of-folder [data-gl]") : !c.closest(".stage")?.querySelector(".op-arm[data-gl], .head > [data-gl], .orn-arm [data-gl]"))).map(c => { const g = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < g.length; i += 4) if (g[i]) n++; return n; }).reduce((a, b) => a + b, 0),
            arms: document.querySelectorAll(".rig .op-arm[data-gl]").length, heads: document.querySelectorAll(".rig .head > [data-gl]").length, headless: st.filter(s => s.querySelector(".rig .head") && !s.querySelector(".rig .head > [data-gl]")).length,
            headDeco: document.querySelectorAll(".rig .head > [data-gl].rivet, .rig .head > [data-gl]:has(.filigree)").length,
            folders: document.querySelectorAll(".rig .of-folder [data-gl]").length, anyFolder: !!document.querySelector(".rig .of-folder"),
            folderBad: document.querySelectorAll(".rig .of-folder [data-gl]:not(.plate-fe, .spin, .of-table, .of-post, .of-sleeve, .of-ram, .of-lip)").length, stamps: document.querySelectorAll(".rig .orn-arm [data-gl]").length, notArm: document.querySelectorAll(".rig [data-gl]:not(.op-arm):not(.head > *):not(.orn-arm *):not(.of-folder *), .map-frame [data-gl]:not(rect.mp-sea, g.mp-grat, use.mp-sh, g.mp-pl, g[data-label^='map · rod'])").length,
            mapTwins: document.querySelectorAll(".map-frame [data-gl]").length, mapWant: document.querySelectorAll(".map-frame :is(rect.mp-sea, g.mp-grat, use.mp-sh, g.mp-pl, g[data-label^='map · rod'])").length,
            mapPx: mc && mc.width && mc.height ? (() => { const g = mc.getContext("2d").getImageData(0, 0, mc.width, mc.height).data; let n = 0; for (let i = 3; i < g.length; i += 4) if (g[i]) n++; return n; })() : 0,
            map: mc ? { off: off(R(mc), R(mf)), shown: d(mc) !== "none", first: mf.firstElementChild === mc } : null,
            marked: document.querySelectorAll(".rig [data-gl], .map-frame [data-gl]").length }; })()`;
        const g3 = await T.ev(geom);
        ok(`X13 mount ${S.name}`, g3.n > 0 && !g3.missing && g3.worst <= 1 && !g3.notShown && !g3.order && (!g3.map || (g3.map.off <= 1 && g3.map.shown && g3.map.first)),
          JSON.stringify({ ...g3, painted: undefined, marked: undefined, mapPx: undefined }), g3.n);
        ok(`X13 marks ${S.name}`, g3.stray === 0 && g3.notArm === 0 && g3.headless === 0 && g3.headDeco === 0 && g3.folderBad === 0 && (g3.folders > 0 || !g3.anyFolder) && (!g3.map || (g3.mapTwins === g3.mapWant && g3.mapWant === 2 + 4 + 2 * 14 && g3.mapPx > 0)), `map: ${g3.mapTwins}/${g3.mapWant} twins marked (want 34), ${g3.mapPx} px on canvas.map3d; ${g3.headless} stages with a head and no head marks, ${g3.headDeco} head rivets/filigree marked; ${g3.folders} folder machine elements marked (${g3.folderBad} not machine); the placer arm, heads and stamp arm alone are GL: ${g3.arms} g.op-arm, ${g3.heads} head parts and ${g3.stamps} stamp arm parts marked, ${g3.notArm} other rig/map elements marked; ${g3.painted} px on the rig canvases, ${g3.stray} stray (back canvases on stages with no marked folder, front canvases on stages with no marked arm, head or stamp arm)`);
        const hid = {};
        for (const st of ["2d", "off"]) { await T.motion(st); hid[st] = await T.ev(`[...document.querySelectorAll("canvas.rig3d, canvas.map3d")].filter(c => getComputedStyle(c).display !== "none").length`); }
        ok(`X13 hidden ${S.name}`, hid["2d"] === 0 && hid.off === 0, `canvases displayed: 2D ${hid["2d"]}, Off ${hid.off}`);
        // the copy path, with the probe
        await T.motion("3d"); await sleep(300); await T.frames(2);
        const PB = [30, 20, 110, 60]; // the probe's box in stage px (x0, y0, x1, y1), from the stage's top-left (the rig's origin)
        await T.ev(`import(new URL("rig3d.js", location.href)).then(m => { const offs = window.__x13 = [];
          for (const name of ["head", "arm"]) { const was = m.rigBuilder(name), off = m.registerRig(name, { build: ctx => {
            if (name !== "head") return { root: null };
            const T = ctx.THREE, mesh = new T.Mesh(new T.BoxGeometry(${PB[2] - PB[0]}, ${PB[3] - PB[1]}, 4), new T.MeshBasicMaterial({ color: 0xff00ff }));
            mesh.position.set(${(PB[0] + PB[2]) / 2}, -${(PB[1] + PB[3]) / 2}, -2); const root = new T.Group(); root.add(mesh); return { root, dispose: () => mesh.geometry.dispose() }; } });
            offs.push(() => was ? m.registerRig(name, was) : off()); }
          return 1; })`);
        let probe;
        try {
          await sleep(300); await T.frames(4);
          probe = await T.ev(`(() => { const c = document.querySelector(".stage canvas.rig3d.front"), d = c.width / c.getBoundingClientRect().width;
            const g = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let n = 0, x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
            const mg = i => g[i + 3] > 128 && g[i] > 180 && g[i + 1] < 90 && g[i + 2] > 180; // the probe's magenta
            for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (mg(4 * (y * c.width + x))) { n++; x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x + 1); y1 = Math.max(y1, y + 1); }
            const r = c.getBoundingClientRect(); return { n, box: n ? [x0, y0, x1, y1].map(v => +(v / d).toFixed(2)) : null, rect: [r.left, r.top], dpr: +d.toFixed(3) }; })()`);
          probe.shot = await T.shot();
        } finally { await T.ev(`(window.__x13 ?? []).forEach(f => f()), 1`); }
        const rim = Math.hypot(...(await T.ev(`import(new URL("kit3d.js", location.href)).then(m => m.obliqueK())`)).map(k => 4 * k)); // the probe's 4 px depth sheared
        const pOff = probe.box ? Math.max(...probe.box.map((v, i) => Math.abs(v - PB[i]))) : Infinity;
        await sleep(300); await T.frames(3);
        let onScreen = null;
        if (probe.n) { // the probe on screen: its box (inset 4 px), the shot with it against the shot after it is gone
          const sb = [PB[0] + probe.rect[0] + 4, PB[1] + probe.rect[1] + 4, PB[2] + probe.rect[0] - 4, PB[3] + probe.rect[1] - 4].map(v => Math.round(v * S.dpr));
          // every px counted (cmp counts only brassy px, and the box without the probe may hold none)
          onScreen = await lab.ev(`(async () => { const A = await px(${JSON.stringify(probe.shot)}), B = await px(${JSON.stringify(await T.shot())}), [x0, y0, x1, y1] = ${JSON.stringify(sb)}; let n = 0, all = 0;
            for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = 4 * (y * A.w + x); all++; if (Math.abs(A.d[i] - B.d[i]) + Math.abs(A.d[i + 1] - B.d[i + 1]) + Math.abs(A.d[i + 2] - B.d[i + 2]) > 24) n++; }
            return +(100 * n / all).toFixed(1); })()`);
        }
        const after = await T.ev(`(() => { const c = document.querySelector(".stage canvas.rig3d.front"), g = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let n = 0;
          for (let i = 0; i < g.length; i += 4) if (g[i + 3] > 128 && g[i] > 180 && g[i + 1] < 90 && g[i + 2] > 180) n++;
          return { n, marked: document.querySelectorAll(".rig [data-gl]:not(.op-arm):not(.head > *):not(.orn-arm *):not(.of-folder *)").length }; })()`);
        ok(`X13 copy ${S.name}`, probe.n > 0 && pOff <= 2 + rim && onScreen >= 50 && after.n === 0 && after.marked === 0,
          `probe box ${PB} on the first front canvas: ${probe.n} px at ${probe.box} (off ${pOff === Infinity ? "-" : pOff.toFixed(2)} ≤ ${(2 + rim).toFixed(2)}), dpr ${probe.dpr}; after removing it ${after.n} px, ${after.marked} marked; on screen ${onScreen}% of its box changed (≥ 50)`);
      }

      // MP3 (D3 C17, design/D3.md §8 MP3): the GL map's plates show. In 3D the map is centred and its play started; once
      // its knob reads half way (--rp ≥ .5 turn, or done), or after 120 s while it plays, the probe freezes rAF's time (P.fix: dt 0, the map's
      // clock holds); shot in 3D, then in 2D at the same pose (the boxes equal), then the time is let go. Per plate, in g.mp-pl's box (clipped to the
      // frame and viewport): the brassy share (stats(): r > 80 and r > b + 30) in 3D is ≥ 2D's − 5 points (deferred:
      // tunable). The sea: of the frame's px (inset 10 px) that are 2D's --iron-lo (± 2 a channel), ≥ 90% are --iron-lo
      // (± 3) in 3D too (deferred: tunable; the graticule's 1-device-px GL lines and antialiased edges differ). Fails if the
      // map has no GL twins (GL off), or fewer than 3 plate boxes are ≥ 10% brassy in 2D (a freeze too early to prove anything).
      // The card's tab is brought to the front first (a background tab gets no rAF, so the map's clock would not run).
      {
        await T.cdp("Page.bringToFront"); await T.motion("3d");
        const y0 = await T.ev(`scrollY`); // put back at the end: RA2 next starts from here (its first page is near; the eased
        // scroll is held while it freezes time, so a page reached by a jump from the map would still read as off screen)
        await T.ev(`(() => { const f = document.querySelector("figure.map"), r = f.getBoundingClientRect(); scrollTo(0, scrollY + r.top + r.height / 2 - innerHeight / 2); return 1; })()`);
        // instead of waiting for the end (m = 1) -> frozen mid-play: under SwiftShader on a loaded host a frame can take
        // seconds, and the clock's dt is clamped per frame, so 12 s of map time may take minutes
        const rp = `(() => { const b = document.querySelector("figure.map button.rp"); return b.classList.contains("rp-done") ? 1 : b.classList.contains("rp-play") ? parseFloat(b.style.getPropertyValue("--rp")) || 0 : -1; })()`;
        let at = -1;
        for (let i = 0; i < 240 && at < .5; i++) { await sleep(500); at = await T.ev(rp); }
        await T.ev(`(__probe.fix = Math.round(performance.now()), 1)`); await T.frames(3); await sleep(400); await T.frames(2);
        const atFrozen = await T.ev(rp);
        const mgeo = `(() => { const sv = document.querySelector(".map-frame svg"), f = document.querySelector(".map-frame").getBoundingClientRect(), R = el => { const r = el.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; };
          return { sea: getComputedStyle(sv.querySelector(".mp-sea")).fill, frame: [f.left, f.top, f.right, f.bottom], boxes: [...sv.querySelectorAll("g.mp-pl")].map(R),
            twins: document.querySelectorAll(".map-frame [data-gl]").length }; })()`;
        const m3 = await T.ev(mgeo), mshot3 = await T.shot();
        await T.motion("2d"); await sleep(300); await T.frames(3);
        const m2 = await T.ev(mgeo), mshot2 = await T.shot(), at2 = await T.ev(rp);
        await T.ev(`(__probe.fix = undefined, 1)`);
        const clip = r => [Math.max(r[0], m3.frame[0], 0), Math.max(r[1], m3.frame[1], 0), Math.min(r[2], m3.frame[2], S.w), Math.min(r[3], m3.frame[3], S.h)].map(v => Math.round(v * S.dpr));
        // each shot decoded once, every box counted in that one call (stats()'s brassy test)
        const bxs = m3.boxes.map((r, i) => ({ i, b: clip(r) })).filter(({ b }) => b[2] - b[0] >= 2 && b[3] - b[1] >= 2);
        const brassy = shot => lab.ev(`(async () => { const { w, d } = await px(${JSON.stringify(shot)}); return ${JSON.stringify(bxs.map(x => x.b))}.map(([x0, y0, x1, y1]) => { let n = 0;
          for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = 4 * (y * w + x); if (d[i] > 80 && d[i] > d[i + 2] + 30) n++; } return n; }); })()`);
        const n2 = await brassy(mshot2), n3 = await brassy(mshot3);
        const rows = bxs.map(({ i, b }, j) => { const area = (b[2] - b[0]) * (b[3] - b[1]); return { i, s2: 100 * n2[j] / area, s3: 100 * n3[j] / area }; });
        const sea = (m2.sea.match(/\d+/g) ?? []).map(Number), fb = [m3.frame[0] + 10, m3.frame[1] + 10, m3.frame[2] - 10, m3.frame[3] - 10].map((v, i) => Math.round(Math.max(0, Math.min(i % 2 ? S.h : S.w, v)) * S.dpr));
        const sm = await lab.ev(`(async () => { const A = await px(${JSON.stringify(mshot2)}), B = await px(${JSON.stringify(mshot3)}), c = ${JSON.stringify(sea)}, [x0, y0, x1, y1] = ${JSON.stringify(fb)}; let n = 0, same = 0, sum = [0, 0, 0];
          const is = (d, i, t) => Math.abs(d[i] - c[0]) <= t && Math.abs(d[i + 1] - c[1]) <= t && Math.abs(d[i + 2] - c[2]) <= t;
          for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = 4 * (y * A.w + x); if (!is(A.d, i, 2)) continue; n++; if (is(B.d, i, 3)) same++; for (let j = 0; j < 3; j++) sum[j] += B.d[i + j]; }
          return { n, same: n ? +(100 * same / n).toFixed(1) : 0, mean3: sum.map(v => n ? Math.round(v / n) : 0) }; })()`);
        const worst = rows.length ? rows.reduce((w, r) => r.s3 - r.s2 < w.s3 - w.s2 ? r : w) : null;
        const samePose = JSON.stringify(m2.boxes) === JSON.stringify(m3.boxes);
        // v3 should 3 (critique impl-D3-C17): instead of passing on any measured box (an early freeze left boxes 0% brassy in
        // both, so s3 ≥ s2 − 5 held trivially) -> at least 3 boxes whose 2D brassy share is ≥ 10% (deferred: tunable).
        const real = rows.filter(r => r.s2 >= 10).length;
        ok(`MP3 plates ${S.name}`, atFrozen > 0 && atFrozen === at2 && samePose && m3.twins > 0 && real >= 3 && rows.every(r => r.s3 >= r.s2 - 5),
          `frozen at knob ${atFrozen} (2D ${at2}; > 0: the map played), same pose in 2D ${samePose}, ${m3.twins} map twins in 3D; ${rows.length} plate boxes (${real} with 2D brassy ≥ 10%, want ≥ 3), brassy share 3D − 2D worst ${worst ? (worst.s3 - worst.s2).toFixed(1) : "-"} points (plate ${worst?.i}: 2D ${worst?.s2.toFixed(1)}%, 3D ${worst?.s3.toFixed(1)}%); mean 2D ${rows.length ? (rows.reduce((a, r) => a + r.s2, 0) / rows.length).toFixed(1) : "-"}%, 3D ${rows.length ? (rows.reduce((a, r) => a + r.s3, 0) / rows.length).toFixed(1) : "-"}%`, rows.length);
        ok(`MP3 sea ${S.name}`, m3.twins > 0 && sea.length === 3 && sm.n > 1000 && sm.same >= 90,
          `--iron-lo ${m2.sea}: ${sm.n} sea px in 2D, ${sm.same}% the same in 3D (mean there ${sm.mean3})`, sm.n);
        await T.motion("3d"); await T.ev(`(scrollTo(0, ${y0}), 1)`); await sleep(1500); await T.frames(20); // frames: the eased scroll settles per frame
      }

      // RA2 (D3 C12): every placer job draws the GL arm. In 3D, each page with a placer arm is centred, the probe freezes rAF's
      // time (P.fix), the page's replay knob restarts it (its clock starts at the frozen time), and for each job k the time
      // is set to its set end (g.op-arm.__setEnds[k], placer.js); the page's front canvas then holds GL px (alpha > 128) in
      // the claw's box (the tip from the SVG twin's g.op-claw, x ± cup/2, y from the pin to the cup's foot, + the rim).
      {
        await T.motion("3d"); await sleep(300);
        const nPg = await T.ev(`[...document.querySelectorAll(".sheet")].filter(s => s.querySelector(".op-arm")).length`);
        const jobs = [], miss = []; let waitMax = 0, triesMax = 1;
        // v3 nits (a46c8: RA2 1280 flaky under load, "no canvas or claw" / "n 0" on a slow frame): instead of fixed sleeps
        // and frame counts -> wait (≤ 10 s) until the page has stopped moving (≤ .5 px between two reads 2 frames apart; not
        // for the canvas: rig3d sizes a front canvas only when it first draws, and a long wait lets the page play out), and re-read a job's box after more frames (≤ 8 tries, rAF time frozen, so the pose is
        // the same each try) before calling it a miss. A missing arm still misses on every try; the waits are reported.
        const PG = `[...document.querySelectorAll(".sheet")].filter(s => s.querySelector(".op-arm"))`;
        for (let i = 0; i < nPg; i++) {
          await T.ev(`(() => { const s = ${PG}[${i}], r = s.getBoundingClientRect();
            scrollTo(0, scrollY + r.top + r.height / 2 - innerHeight / 2); return 1; })()`);
          await sleep(500); await T.frames(2);
          { const t0 = Date.now(); let prev = null;
            for (;;) {
              const st = await T.ev(`(() => { const s = ${PG}[${i}], r = s.getBoundingClientRect(), c = s.querySelector("canvas.rig3d.front");
                return { off: r.top + r.height / 2 - innerHeight / 2, c: !!(c && c.width) }; })()`);
              if (prev != null && Math.abs(st.off - prev) <= .5) break; // still over two reads (pages at the card's end can't centre)
              if (Date.now() - t0 > 10000) break; // measured anyway: a page that never settles shows up as a miss
              prev = st.off; await T.frames(2);
            }
            waitMax = Math.max(waitMax, Date.now() - t0); }
          const F0 = await T.ev(`(__probe.fix = Math.round(performance.now()), __probe.fix)`); await T.frames(2);
          try {
            await T.ev(`[...document.querySelectorAll(".sheet")].filter(s => s.querySelector(".op-arm"))[${i}].querySelector("button.rp").click(), 1`);
            await T.frames(3);
            const sets = await T.ev(`[...[...document.querySelectorAll(".sheet")].filter(s => s.querySelector(".op-arm"))[${i}].querySelectorAll(".op-arm")].at(-1).__setEnds ?? null`);
            if (!sets?.length) { miss.push(`page ${i}: no set times`); continue; }
            for (const [k, tset] of sets.entries()) {
              await T.ev(`(__probe.fix = ${F0} + ${Math.round(tset * 1000) - 1}, 1)`); await T.frames(4); // 1 ms before the set's end: the cup still down
              const bad = r => r.err || !r.gl || !r.shown || r.op < .99 || r.n < Math.max(8, .1 * r.of);
              let r, tries = 0;
              do { if (tries) await T.frames(4); tries++; r = await T.ev(`(() => { const s = [...document.querySelectorAll(".sheet")].filter(s => s.querySelector(".op-arm"))[${i}], arm = [...s.querySelectorAll(".op-arm")].at(-1);
                const c = s.querySelector("canvas.rig3d.front"), m = arm.querySelector(".op-claw").getAttribute("transform")?.match(/translate\\(([-\\d.e]+) ([-\\d.e]+)\\)/); // (escaped: this runs from a template)
                if (!c || !m || !c.width) return { err: "no canvas or claw" };
                const d = c.width / c.getBoundingClientRect().width, tx = +m[1], ty = +m[2], cup = arm.querySelector(".op-cup").getBBox(), pin = arm.querySelector(".op-pin").getBBox();
                const bx = [tx + cup.x, ty + pin.y, tx + cup.x + cup.width + 1.5, ty + cup.y + cup.height + 1.5].map(v => Math.round(v * d)), g = c.getContext("2d").getImageData(bx[0], bx[1], bx[2] - bx[0], bx[3] - bx[1]).data;
                let n = 0; for (let j = 3; j < g.length; j += 4) if (g[j] > 128) n++;
                return { n, of: g.length / 4, gl: arm.hasAttribute("data-gl"), shown: getComputedStyle(c).display !== "none", op: +(arm.getAttribute("opacity") ?? 1), tip: [tx, ty] }; })()`);
              } while (bad(r) && tries < 8);
              triesMax = Math.max(triesMax, tries);
              jobs.push({ page: i, k, tries, ...r });
              if (bad(r)) miss.push(`page ${i} job ${k} (${tries} tries): ${JSON.stringify(r)}`);
            }
          } finally { await T.ev(`(__probe.fix = null, 1)`); await T.frames(2); }
        }
        if (!nPg) rec(`RA2 ${S.name}`, "n/a", "no page has a placer arm (origami off?)", 0);
        else ok(`RA2 ${S.name}`, jobs.length > 0 && !miss.length, `${nPg} pages, ${jobs.length} jobs; GL px in the claw box: min ${Math.min(...jobs.map(j => j.n ?? 0))} of ${Math.min(...jobs.map(j => j.of ?? 0))}; settle wait max ${(waitMax / 1000).toFixed(1)} s, reads max ${triesMax}, jobs re-read ${jobs.filter(j => j.tries > 1).length}${miss.length ? `; missing: ${miss.slice(0, 4).join("; ")}` : ""}`, jobs.length);
      }

      // X4: mid-scroll switching at page 4 centred: scroll and page rects unchanged; train/flywheel angles within one step.
      await T.motion("3d");
      await T.ev(`(() => { const p = document.querySelectorAll(".sheet")[3], r = p.getBoundingClientRect();
        scrollTo(0, scrollY + r.top + r.height / 2 - innerHeight / 2); return 1; })()`);
      await sleep(1500); await T.frames(3);
      const pose = `(() => ({ y: scrollY, rects: [...document.querySelectorAll(".sheet")].map(p => { const r = p.getBoundingClientRect(); return [r.left, r.top + scrollY, r.width, r.height].map(v => Math.round(v * 10) / 10); }),
        ang: [...document.querySelectorAll("svg.works .spin")].slice(0, 24).map(g => { const m = /rotate\\(([-\\d.e]+)/.exec(g.getAttribute("transform") ?? ""); return m ? +m[1] : null; }) }))()`;
      const track = async n => { const a = []; for (let i = 0; i < n; i++) { a.push(await T.ev(pose)); await T.frames(1); } return a; };
      const step = (a, b) => Math.max(0, ...a.ang.map((v, i) => v === null || b.ang[i] === null ? 0 : Math.abs(((b.ang[i] - v + 540) % 360) - 180)));
      const before = await track(6), normal = Math.max(...before.slice(1).map((p, i) => step(before[i], p)));
      const p0 = before.at(-1);
      await T.motion("2d"); const p1 = await T.ev(pose);
      await T.motion("3d"); const p2 = await T.ev(pose);
      const same = (a, b) => a.y === b.y && JSON.stringify(a.rects) === JSON.stringify(b.rects);
      ok(`X4 scroll/rects ${S.name}`, same(p0, p1) && same(p0, p2) && p0.rects.length >= 4, `scrollY ${p0.y}/${p1.y}/${p2.y}, ${p0.rects.length} pages`);
      // Each swap waits for frames (motion() runs ≥ 3), so the allowance is that many normal steps plus one.
      const jump = Math.max(step(p0, p1), step(p1, p2)), allow = 6 * normal + .5, angs = p0.ang.filter(v => v !== null).length;
      ok(`X4 angles ${S.name}`, angs > 0 && jump <= allow, `${angs} spinning parts; swap step ${jump.toFixed(2)}° ≤ ${allow.toFixed(2)}° (normal ${normal.toFixed(2)}°/frame)`, angs);

      // X6: frame time during a scripted 5 s eased scroll, 2D and 3D (data), sampled to X6_N gaps (held at the end, ≤ 120 s).
      const X6_N = 12;
      for (const st of ["2d", "3d"]) {
        await T.motion(st);
        await T.ev(`(scrollTo(0, 0), 1)`); await sleep(300);
        const r = await T.ev(`new Promise(res => { const P = __probe, ro0 = P.ro, H = document.documentElement.scrollHeight - innerHeight, t0 = performance.now();
          P.ts = []; P.keep = true;
          const f = () => { const u = Math.min(1, (performance.now() - t0) / 5000); scrollTo(0, H * (u < .5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2));
            if (u < 1 || P.ts.length < ${X6_N} + 1 && performance.now() - t0 < 120000) requestAnimationFrame(f); else { P.keep = false; res({ ts: P.ts, ro: P.ro - ro0 }); } };
          requestAnimationFrame(f); })`);
        const gaps = r.ts.slice(1).map((t, i) => t - r.ts[i]).sort((a, b) => a - b), q = f => gaps.length ? +gaps[Math.min(gaps.length - 1, Math.floor(f * gaps.length))].toFixed(1) : null;
        const long = (await import(`${PUB}/cfg.js`)).perf.long;
        const row = { size: S.name, motion: st, frames: gaps.length, median: q(.5), p95: q(.95), long: gaps.filter(g => g > long).length, longMs: long, resizeObserverCalls: r.ro };
        frames.runs.push(row);
        rec(`X6 ${st} ${S.name}`, gaps.length ? "data" : "fail", JSON.stringify({ ...row, want: X6_N }), gaps.length ? 0 : 1); // 0 gaps: broken
      }

      // X12: 2D -> Off at a moving frame, mid-page and at the page end: on-screen works elements keep their transforms and
      // opacities across the press; the pixels hold over 1 s once the Off repaint has settled.
      Bs = await launch([`--force-device-scale-factor=${S.dpr}`]); // X12: a real DPR (see the header), so a frozen page shoots the same twice
      const TS = await tab(Bs, base, { ...S, dpr: 0 });
      const realDpr = await TS.ev(`devicePixelRatio`);
      const ctl = await TS.ev(`(() => { const r = document.querySelector(".controls").getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(v => Math.round(v * ${S.dpr})); })()`);
      for (const [where, y] of [["mid", ".3"], ["end", "1"]]) {
        await TS.motion("2d");
        await TS.ev(`(scrollTo(0, document.documentElement.scrollHeight * ${y}), 1)`); await sleep(1500);
        const press = await TS.ev(`new Promise(res => requestAnimationFrame(() => { const els = [...document.querySelectorAll("svg.works [transform], svg.works [opacity]")];
          const snap = () => els.map(e => (e.getAttribute("transform") ?? "") + "|" + (e.getAttribute("opacity") ?? ""));
          const on = els.map(e => { const r = e.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth; });
          const a = snap(); document.querySelector(".motion-toggle").click(); const st = document.querySelector(".motion-toggle").dataset.state;
          requestAnimationFrame(() => requestAnimationFrame(() => { const b = snap(), moved = a.map((v, i) => v !== b[i] && on[i] ? [els[i].getAttribute("data-wk") ?? els[i].tagName, v, b[i]] : null).filter(Boolean);
            res({ st, still: document.documentElement.classList.contains("still"), onScreen: on.filter(Boolean).length, moved: moved.slice(0, 3), nMoved: moved.length }); })); }))`);
        ok(`X12 press ${where} ${S.name}`, realDpr === S.dpr && press.st === "off" && press.still && press.onScreen > 0 && !press.nMoved, JSON.stringify({ dpr: realDpr, ...press }), press.onScreen);
        await sleep(1000); const o1 = await TS.shot(); await sleep(500); const o2 = await TS.shot(); await sleep(500); const o3 = await TS.shot();
        const dOff = [await lab.ev(`diff(${JSON.stringify(o1)}, ${JSON.stringify(o2)}, ${JSON.stringify(ctl)})`), await lab.ev(`diff(${JSON.stringify(o2)}, ${JSON.stringify(o3)}, ${JSON.stringify(ctl)})`)];
        ok(`X12 hold ${where} ${S.name}`, dOff[0] === 0 && dOff[1] === 0, `${dOff.join(" + ")} px changed over 1 s in Off (controls row excluded)`);
      }
      await TS.close(); Bs.close(); Bs = null;

      // X5: Off: 0 rAF over 1.5 s, canvas hidden, no page errors.
      await T.motion("off");
      const n0 = await T.ev(`__probe.raf`); await sleep(1500); const n1 = await T.ev(`__probe.raf`);
      const cv = await T.ev(`(() => { const c = document.querySelector("canvas.works3d"); return c ? getComputedStyle(c).display + "/" + getComputedStyle(c).visibility : "none"; })()`);
      const perr = await T.ev(`__probe.errors`);
      ok(`X5 Off ${S.name}`, n1 - n0 === 0 && /^(none|none\/.*|.*\/hidden)$/.test(cv) && !perr.length && !T.errors.length,
        `rAF ${n1 - n0} in 1.5 s; canvas ${cv}; errors ${JSON.stringify([...perr, ...T.errors])}`);

      // X8: print in 3D equals print in 2D (no canvas).
      await T.motion("3d"); await T.ev(`(scrollTo(0, 0), 1)`); await sleep(300);
      await T.cdp("Emulation.setEmulatedMedia", { media: "print" }); await sleep(300);
      const pr3 = await T.shot(), cvp = await T.ev(`(() => { const c = document.querySelector("canvas.works3d"); return c ? getComputedStyle(c).display : "none"; })()`);
      await T.cdp("Emulation.setEmulatedMedia", { media: "" });
      await T.motion("2d"); await T.ev(`(scrollTo(0, 0), 1)`); await sleep(300);
      await T.cdp("Emulation.setEmulatedMedia", { media: "print" }); await sleep(300);
      const pr2 = await T.shot();
      await T.cdp("Emulation.setEmulatedMedia", { media: "" });
      const dPr = await lab.ev(`diff(${JSON.stringify(pr3)}, ${JSON.stringify(pr2)}, ${JSON.stringify(ctl)})`);
      ok(`X8 print ${S.name}`, cvp === "none" && dPr === 0, `canvas display ${cvp} in print; ${dPr} px differ 3D vs 2D print (controls row excluded)`);
      await T.close();
    }

    // X7: three URL blocked -> 2D + note.load.
    const { three: T3 } = await import(`${PUB}/cfg.js`);
    const tb = await tab(B, base, { w: 1280, h: 800, dpr: 1, block: true });
    await tb.motion("3d"); await tb.ev(`new Promise(r => { const t0 = Date.now(), f = () => document.querySelector(".motion-note")?.textContent || Date.now() - t0 > 20000 ? r(1) : setTimeout(f, 100); f(); })`);
    const fb = await tb.ev(`({ mode: document.documentElement.dataset.motion, note: document.querySelector(".motion-note")?.textContent ?? "", canvas: !!document.querySelector("canvas.works3d") })`);
    ok("X7 load blocked", fb.mode === "2d" && fb.note === T3.note.load && !fb.canvas, JSON.stringify(fb));
    await tb.close();
    B.close();
    // X7: no GPU, no software GL -> 2D + note.gl.
    B = await launch(["--disable-gpu", "--disable-software-rasterizer", "--disable-webgl"]);
    const tg = await tab(B, base, { w: 1280, h: 800, dpr: 1 });
    await tg.motion("3d"); await tg.ev(`new Promise(r => { const t0 = Date.now(), f = () => document.querySelector(".motion-note")?.textContent || Date.now() - t0 > 20000 ? r(1) : setTimeout(f, 100); f(); })`);
    const fg = await tg.ev(`({ mode: document.documentElement.dataset.motion, note: document.querySelector(".motion-note")?.textContent ?? "", canvas: !!document.querySelector("canvas.works3d") })`);
    ok("X7 no WebGL", fg.mode === "2d" && fg.note === T3.note.gl && !fg.canvas, JSON.stringify(fg));
    await tg.close();

    mkdirSync(join(ROOT, "checks/out"), { recursive: true });
    writeFileSync(join(ROOT, "checks/out/three-frames.json"), JSON.stringify(frames, null, 1));
  } finally { B.close(); Bs?.close(); srv.close(); }

  const fail = results.filter(r => r.status === "fail"), ran = results.filter(r => r.status === "pass").reduce((a, r) => a + r.cases, 0);
  const na = results.filter(r => r.status === "n/a").length;
  console.log(`three-card.shot: ${results.filter(r => r.status === "pass").length} pass, ${fail.length} fail, ${na} n/a, ${results.filter(r => r.status === "data").length} data`);
  if (fail.length || !ran) { console.log(ran ? "FAIL" : "FAIL: no check ran a case"); process.exit(1); }
  console.log("all three-card shots passed");
}
export { serve, launch, tab, LAB };
if (!process.env.SHOT_LIB) main().catch(e => { console.error(e); process.exit(1); });
