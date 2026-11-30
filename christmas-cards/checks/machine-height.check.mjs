// machine-height: which printing Machines are taller than the usable view? Portrait 390x844 only (owner: "Landscape matters not.").
// usable = vh - bottomSpace, bottomSpace = vh - min(top of .controls, .lb-switch) (the fixed bottom UI); floor .5*vh (core cfg floorFrac).
// Per .page: scroll it to the usable centre, sample 10 s, union of every visible non-zero rect under its svg.rig = drawn extent (max over samples).
// Informational: prints a table and the machines over; exits 0 unless the page fails to load. Pages whose union exceeds usable are listed "OVER".
// Run: NODE_PATH=/opt/node-tools/node_modules node checks/machine-height.check.mjs   (CHROME=<path> overrides; 2D forced by --disable-webgl; slow, run once)
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import fs from "node:fs";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const PORT = 8137, VW = 390, VH = 844;
const pub = new URL("../public/", import.meta.url).pathname;
const srv = spawn("python3", ["-m", "http.server", String(PORT), "-d", pub], { stdio: "ignore" });
const exe = process.env.CHROME || ["/usr/bin/google-chrome", "/usr/bin/chromium"].find(p => fs.existsSync(p));
let code = 0;
try {
  await new Promise(r => setTimeout(r, 800));
  const b = await chromium.launch({ executablePath: exe, args: ["--disable-gpu", "--disable-webgl", "--no-sandbox"] });
  const pg = await (await b.newContext({ viewport: { width: VW, height: VH } })).newPage();
  await pg.goto(`http://localhost:${PORT}/index.html`, { waitUntil: "load" });
  await pg.waitForTimeout(1500);
  const bottom = await pg.evaluate(() => Math.max(0, ...[".controls", ".lb-switch"].map(s => document.querySelector(s)?.getBoundingClientRect()).filter(r => r && r.width > 0 && r.height > 0).map(r => innerHeight - r.top)));
  const usable = Math.max(VH - bottom, 0.5 * VH);
  const n = await pg.evaluate(() => document.querySelectorAll(".page").length);
  console.log(`viewport ${VW}x${VH}, bottomSpace ${bottom}, usable ${usable}, pages ${n}`);
  if (!n) throw new Error("no .page found (zero cases)");
  const over = [];
  for (let i = 0; i < n; i++) {
    await pg.evaluate(([i, usable]) => { const r = document.querySelectorAll(".page")[i].getBoundingClientRect(); scrollTo(0, scrollY + r.top + r.height / 2 - usable / 2); }, [i, usable]);
    let page = 0, union = 0;
    for (let t = 0; t < 40; t++) {
      await pg.waitForTimeout(250);
      const m = await pg.evaluate(i => {
        const P = document.querySelectorAll(".page")[i], rig = P.closest("section, .sheet, article") || P.parentElement;
        let lo = Infinity, hi = -Infinity;
        for (const el of rig.querySelectorAll("svg.rig, svg.rig *, canvas.rig3d")) {
          const r = el.getBoundingClientRect(); if (r.width <= 0 || r.height <= 0 || getComputedStyle(el).visibility === "hidden") continue;
          lo = Math.min(lo, r.top); hi = Math.max(hi, r.bottom);
        }
        return { page: P.getBoundingClientRect().height, union: hi > lo ? hi - lo : 0 };
      }, i);
      page = m.page; union = Math.max(union, m.union);
    }
    const d = Math.round(union - usable);
    console.log(`page ${i + 1}: page ${Math.round(page)}, union ${Math.round(union)}, over usable ${d > 0 ? "+" + d + " OVER" : d}`);
    if (d > 0) over.push(`${i + 1} (+${d})`);
  }
  console.log(over.length ? `Machines taller than the usable view: ${over.join(", ")}` : "no Machine taller than the usable view");
  await b.close();
} catch (e) { console.log("FAIL", e.message); code = 1; }
srv.kill();
process.exit(code);
