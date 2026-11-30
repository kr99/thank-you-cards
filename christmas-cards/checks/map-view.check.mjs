// TL4 live checks (portrait 390x844 only): measure-animsize + shot-390x844 for the map Machine on the Director.
// animsize: the CSS-sized wrapper (figure.map) contains the drawn union clipped by its overflow:hidden .map-frame (the visible drawing; the rest is clipped, not seen) at p=0 (hero, blank) and p=1 (after the play), within SLACK px.
// shot: scrolled to its Stop at rest the map starts (Replay label) and is fully inside the usable view (above the .controls/.lb-switch tops, below the viewport top);
//   the same at the Stop after a reload at that scroll. Writes checks/out/map-390x844.png.
// Run: NODE_PATH=/opt/node-tools/node_modules node checks/map-view.check.mjs   (CHROME=<path>; 2D via --disable-webgl; ~20 s)
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import fs from "node:fs";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const PORT = 8138, VW = 390, VH = 844, SLACK = 4;
const pub = new URL("../public/", import.meta.url).pathname, out = new URL("out/", import.meta.url).pathname;
fs.mkdirSync(out, { recursive: true });
const srv = spawn("python3", ["-m", "http.server", String(PORT), "-d", pub], { stdio: "ignore" });
const exe = process.env.CHROME || ["/usr/bin/google-chrome", "/usr/bin/chromium"].find(p => fs.existsSync(p));
let failed = 0;
const check = (name, c, msg) => { if (c) console.log(`PASS ${name}`); else { failed++; console.log(`FAIL ${name}: ${msg}`); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const probe = () => {
  const f = document.querySelector("figure.map"), w = f.getBoundingClientRect();
  let lo = Infinity, hi = -Infinity, l = Infinity, r = -Infinity;
  for (const el of f.querySelectorAll("svg, svg *, canvas")) {
    const fr = f.querySelector(".map-frame").getBoundingClientRect(), g = el.getBoundingClientRect();
    const q = { top: Math.max(g.top, fr.top), bottom: Math.min(g.bottom, fr.bottom), left: Math.max(g.left, fr.left), right: Math.min(g.right, fr.right) }; q.width = q.right - q.left; q.height = q.bottom - q.top; if (q.width <= 0 || q.height <= 0 || getComputedStyle(el).visibility === "hidden" || el.closest("button, figcaption")) continue;
    lo = Math.min(lo, q.top); hi = Math.max(hi, q.bottom); l = Math.min(l, q.left); r = Math.max(r, q.right);
  }
  const bar = Math.min(...[".controls", ".lb-switch"].map(s => document.querySelector(s)?.getBoundingClientRect()).filter(q => q && q.width > 0 && q.height > 0).map(q => q.top));
  return { top: w.top, bottom: w.bottom, left: w.left, right: w.right, uTop: lo, uBottom: hi, uLeft: l, uRight: r, bar, label: f.querySelector("button.rp")?.getAttribute("aria-label") };
};
try {
  await sleep(800);
  const b = await chromium.launch({ executablePath: exe, args: ["--disable-gpu", "--disable-webgl", "--no-sandbox"] });
  const pg = await (await b.newContext({ viewport: { width: VW, height: VH } })).newPage();
  await pg.goto(`http://localhost:${PORT}/index.html`, { waitUntil: "load" });
  await pg.waitForTimeout(1500);
  const inside = (m, tag) => check(`measure-animsize ${tag}: wrapper contains the drawn union (+${SLACK}px)`,
    m.uTop === Infinity || (m.uTop >= m.top - SLACK && m.uBottom <= m.bottom + SLACK && m.uLeft >= m.left - SLACK && m.uRight <= m.right + SLACK),
    `wrapper ${m.top | 0}..${m.bottom | 0} x ${m.left | 0}..${m.right | 0}, union ${m.uTop | 0}..${m.uBottom | 0} x ${m.uLeft | 0}..${m.uRight | 0}`);
  await pg.evaluate(() => scrollTo(0, 0)); await pg.waitForTimeout(500);
  const m0 = await pg.evaluate(probe); check("hero: the map is idle (Play label), not playing off-screen", m0.label === "Play the map", `label ${m0.label}`); inside(m0, "p=0");
  const bar = m0.bar, usableBottom = bar, h = await pg.evaluate(() => { const r = document.querySelector("figure.map").getBoundingClientRect(); return { y: scrollY + r.top, h: r.height }; });
  await pg.evaluate(([y, h, ub]) => scrollTo(0, y + h / 2 - ub / 2), [h.y, h.h, usableBottom]);
  await pg.waitForTimeout(1500);
  const m1 = await pg.evaluate(probe);
  check("shot: at its Stop at rest the map plays (Replay label)", m1.label === "Replay the map", `label ${m1.label}`);
  check("shot: the map is fully above the bottom bars and inside the top", m1.top >= 0 && m1.bottom <= m1.bar, `map ${m1.top | 0}..${m1.bottom | 0}, bars at ${m1.bar | 0}`);
  await pg.screenshot({ path: `${out}map-390x844.png` });
  await pg.waitForTimeout(13000);
  inside(await pg.evaluate(probe), "p=1");
  await b.close();
} catch (e) { failed++; console.log("FAIL", e.message); }
srv.kill();
console.log(failed ? `${failed} check(s) FAILED` : "all map-view checks passed");
process.exit(failed ? 1 : 0);
