// Machine-rule grep gate (design/TIMELINE-B-callers-systems.md §6): Machine files take progress and dt, never scroll,
// clocks, triggers or the Director. Gate self-test on snippets, then the scope over public/. node checks/machine-rule.check.mjs
import { readFileSync, existsSync } from "node:fs";
const pub = new URL("../public/", import.meta.url);
// scope: heads, placer, ornament, origami, page, feed, paper, map machine, heads3d-*, placer3d, rig3d, works3d*, arm3d, back3d, kit3d, engine3d, map3d
const SCOPE = ["heads.js", "placer.js", "ornament.js", "origami.js", "page.js", "map.js", "heads3d-a.js", "heads3d-b.js", "placer3d.js",
  "rig3d.js", "works3d.js", "works3d-trains.js", "arm3d.js", "back3d.js", "kit3d.js", "engine3d.js", "map3d.js"];
const RULES = [
  ["scroll/viewport/DOM-event", /scrollY|scrollTo|innerHeight|getBoundingClientRect|IntersectionObserver|addEventListener\(\s*["'](scroll|wheel|touch|pointer|click|key)/],
  ["clock", /performance\.now|requestAnimationFrame|setTimeout|setInterval/],
  ["director/trigger", /stepState|stepTrigger|bind\(|TimelineDirector|timeline\.js|trigger-core/]
];
// Known exceptions, owed to a later move out of the Machine file (reported to the owner): the origami on/off switch lives in
// placer.js (a host control, not machine motion); map.js's tap-to-replay pointer listeners (host input, TL4 adapter).
const EXEMPT = { "placer.js": /btn\.addEventListener\("click"/, "map.js": /figure\.addEventListener\("pointer(down|up)"/ };
export const violations = (src, file = "") => {
  const out = [];
  src.split("\n").forEach((line, i) => {
    if (EXEMPT[file]?.test(line)) return;
    const code = line.replace(/\/\/.*$/, ""); // comments may name the banned words
    for (const [name, re] of RULES) if (re.test(code)) out.push(`${i + 1} ${name}: ${line.trim().slice(0, 80)}`);
  });
  return out;
};
let failed = 0, ran = 0;
const check = (name, fn) => { ran++; try { fn(); console.log(`PASS ${name}`); } catch (e) { failed++; console.log(`FAIL ${name}: ${e.message}`); } };
const ok = (c, m) => { if (!c) throw new Error(m); };

for (const s of ["window.scrollY", "el.getBoundingClientRect()", "new IntersectionObserver(f)", "document.addEventListener('wheel', f)", "performance.now()",
  "requestAnimationFrame(f)", "setTimeout(f, 1)", "setInterval(f, 1)", "stepTrigger(a)", "td.bind(x)", "import { createTimelineDirector }", "import \"./timeline.js\""])
  check(`gate flags: ${s}`, () => ok(violations(s).length === 1, "not flagged"));
for (const s of ["const p = clamp(dt * k, 0, 1)", "setProgress(p)", "// uses scrollY in a comment", "el.addEventListener('transitionend', f)", "span(a, b)"])
  check(`gate allows: ${s}`, () => ok(violations(s).length === 0, "flagged"));
check("exemptions are file-specific", () => ok(violations('btn.addEventListener("click", f)', "placer.js").length === 0 && violations('btn.addEventListener("click", f)', "heads.js").length === 1, "exemption leaks"));
for (const f of SCOPE) check(`scope clean: ${f}`, () => {
  if (!existsSync(new URL(f, pub))) return;
  const v = violations(readFileSync(new URL(f, pub), "utf8"), f); ok(!v.length, v.slice(0, 4).join(" | "));
});
console.log(`${ran - failed}/${ran} passed`); process.exit(failed ? 1 : 0);
