// Publish gate (v3 nits; critique/adherence-r1 arch C4 and remedy 6): public/ is what gets published, so nothing in it
// may be a stub or exist only for the checks. Run before every publish (the suites run it with the rest):
//   node /mnt/project-files/xmas-card/checks/publish.check.mjs        (PUBLISH_ROOT=<dir> checks another folder)
// PG1 reach: every file in public/ is index.html or is reached from it (link href, script src, static and dynamic ES
//   imports, CSS @import and url(); comments are no reach); anything else (a leftover, a probe page, a check-only helper) fails.
// PG2 kinds: public/ holds only .html, .js and .css files: no folders, dotfiles, .mjs, .md, .json, .py, .txt or the like.
// PG3 no stubs: no public module exports STUB (the stub-adapter marker the B4/B4r seams and smoke-v4's fixtures use),
//   and none touches the check fixtures' globals (__seams, __cont).
// PG4 fixtures stay out: no public file is byte-identical to a file under checks/fixtures/, and none starts with a
//   fixture's header ("smoke-v4 seams fixture", "check fixture").
// A check that ran no case fails; the run fails if any check fails or none ran.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(process.env.PUBLISH_ROOT ?? path.join(here, "../public")), FIX = path.join(here, "fixtures");
let failed = 0, ran = 0;
const ok = (c, m) => { if (!c) throw new Error(m); };
function check(name, fn) {
  ran++;
  try { const r = fn(); console.log(`PASS ${name}${r ? `: ${r}` : ""}`); }
  catch (e) { failed++; console.log(`FAIL ${name}: ${e.message}`); }
}

const entries = fs.readdirSync(ROOT, { withFileTypes: true });
const files = entries.filter(e => e.isFile()).map(e => e.name).sort();
const read = f => fs.readFileSync(path.join(ROOT, f), "utf8");

// Relative references a page or module makes (absolute URLs, data: and fragments are not files in public/).
// Comments go first, so a commented-out import or link is no reach (v3 should 2, critique impl-remedies-v3). Strings
// are kept as they are: a "//" inside a quoted URL is not a comment.
function uncomment(name, text) {
  if (name.endsWith(".html")) return text.replace(/<!--[\s\S]*?-->/g, "");
  let out = "", i = 0, q = null;
  while (i < text.length) {
    const c = text[i], d = text[i + 1];
    if (q) { out += c; if (c === "\\") { out += d ?? ""; i += 2; continue; } if (c === q) q = null; i++; continue; }
    if (c === '"' || c === "'" || c === "`") { q = c; out += c; i++; continue; }
    if (c === "/" && d === "*") { const e = text.indexOf("*/", i + 2); i = e < 0 ? text.length : e + 2; out += " "; continue; }
    if (c === "/" && d === "/" && !name.endsWith(".css")) { const e = text.indexOf("\n", i); i = e < 0 ? text.length : e; continue; }
    out += c; i++;
  }
  return out;
}
function refsOf(name, raw) {
  const text = uncomment(name, raw), out = [], rel = s => !/^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(s) ? out.push(s.replace(/[?#].*$/, "")) : 0;
  if (name.endsWith(".html")) for (const m of text.matchAll(/\b(?:src|href)\s*=\s*["']([^"']+)["']/g)) rel(m[1]);
  if (name.endsWith(".js")) {
    for (const m of text.matchAll(/\b(?:import|export)\b[^"';]*?\bfrom\s*["']([^"']+)["']/g)) rel(m[1]);
    for (const m of text.matchAll(/\bimport\s*["']([^"']+)["']/g)) rel(m[1]);
    for (const m of text.matchAll(/\bimport\s*\(\s*["']([^"']+)["']\s*\)/g)) rel(m[1]);
  }
  if (name.endsWith(".css")) for (const m of text.matchAll(/(?:@import\s+(?:url\()?|url\()\s*["']?([^"')\s]+)/g)) rel(m[1]);
  return out;
}

// TL1/TL2 exemption (timeline.js, trigger-core.js): remove at TL4 (when map.js/card.js import it). Fails if the exempt file IS reached, so it cannot rot.
const PENDING_WIRE = ["timeline.js", "trigger-core.js"];
check("PG1 reach: every file in public/ is index.html or reached from it (HTML src/href, ES imports, CSS @import/url())", () => {
  ok(files.includes("index.html"), "no index.html");
  const seen = new Set(), q = ["index.html"], missing = [];
  while (q.length) {
    const f = q.pop(); if (seen.has(f)) continue;
    if (!files.includes(f)) { missing.push(f); continue; }
    seen.add(f);
    for (const r of refsOf(f, read(f))) q.push(path.posix.normalize(path.posix.join(path.posix.dirname(f), r)).replace(/^\.\//, ""));
  }
  const rotted = PENDING_WIRE.filter(f => seen.has(f));
  ok(!rotted.length, `PENDING_WIRE file now reached from index.html: remove it from PENDING_WIRE (TL4 done): ${rotted.join(", ")}`);
  const stray = files.filter(f => !seen.has(f) && !PENDING_WIRE.includes(f));
  ok(seen.size > 1, `only ${seen.size} file reached (zero cases)`);
  ok(!stray.length, `not reached from index.html (check-only or leftover): ${stray.join(", ")}`);
  ok(!missing.length, `referenced but missing: ${missing.join(", ")}`);
  return `${seen.size} of ${files.length} files reached`;
});

check("PG2 kinds: only .html, .js and .css files; no folders, dotfiles or other kinds", () => {
  const bad = entries.filter(e => !e.isFile() || e.name.startsWith(".") || !/\.(?:html|js|css)$/.test(e.name)).map(e => e.name + (e.isFile() ? "" : "/"));
  ok(entries.length > 0, "public/ is empty (zero cases)");
  ok(!bad.length, `not publishable here: ${bad.join(", ")}`);
  return `${entries.length} entries`;
});

check("PG3 no stubs: no public module exports STUB or reads the check fixtures' globals (__seams, __cont)", () => {
  const js = files.filter(f => f.endsWith(".js")), bad = [];
  ok(js.length > 0, "no .js files (zero cases)");
  for (const f of js) {
    const s = read(f);
    if (/\bexport\s+(?:const|let|var|function|class)\s+STUB\b|\bexport\s*\{[^}]*\bSTUB\b|\bexport\s+default\s+(?:\{[^}]*\b)?STUB\b/.test(s)) bad.push(`${f} exports STUB`);
    if (/\b__seams\b|\b__cont\b/.test(s)) bad.push(`${f} reads a fixture global`);
  }
  ok(!bad.length, bad.join("; "));
  return `${js.length} modules`;
});

check("PG4 fixtures stay out: no public file equals a checks/fixtures file or carries a fixture header", () => {
  const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
  const sha = b => crypto.createHash("sha256").update(b).digest("hex");
  const fix = new Map(walk(FIX).map(p => [sha(fs.readFileSync(p)), path.relative(here, p)]));
  ok(fix.size > 0 && files.length > 0, "no fixtures or no public files (zero cases)");
  const bad = [];
  for (const f of files) {
    const b = fs.readFileSync(path.join(ROOT, f)), twin = fix.get(sha(b));
    if (twin) bad.push(`${f} = ${twin}`);
    if (/^\s*(?:\/\/|\/\*).*\b(?:seams fixture|check fixture)\b/.test(b.toString("utf8").split("\n", 1)[0])) bad.push(`${f} has a fixture header`);
  }
  ok(!bad.length, bad.join("; "));
  return `${files.length} files against ${fix.size} fixtures`;
});

console.log(`${ran - failed}/${ran} checks passed`);
if (!ran || failed) { console.log("publish gate FAILED: do not publish"); process.exit(1); }
console.log("all publish checks passed");
