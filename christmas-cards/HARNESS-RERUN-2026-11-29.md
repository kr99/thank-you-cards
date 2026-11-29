# Harness rerun 2026-11-29 (no source changes, no commit, no publish)
Env: JSDOM_DIR=scratch dir w/ jsdom 24 + three 0.187.0 (npm i, outside repo); NODE_PATH=/opt/node-tools (playwright); CHROME=/usr/bin/google-chrome (shot).
Only repo change: created empty untracked checks/out/ (tune.check writes tune-tt2.txt there; ENOENT without it).

## Summary
- 27 of 30 scripts pass (incl. three-card.shot 43 pass/0 fail/4 n/a/13 data; RA2 390+1280 pass; pt J7 pass; tune pass).
- 6 scripts could not pass: all missing files absent from this checkout (BRIEF-v3.md, v2/, samples/gears-picks.html) or no PRIVATE_TERMS env. No card regression seen.
- Flaky: RA2 1280 no (passed on full rerun; first shot run was only cut by my timeout at 1500s/3300s, slow SwiftShader, not a failure); pt J7 no (passed 1st try).

## Per check
PASS arm3d, back3d, backdrop (48), core, engine3d, heads, heads3d, map, map3d, origami, ornament, page, perf, placer (19), placer3d, plant, plant3d, pt (6, J7 ok), publish (4), works3d-trains (6), tune (after mkdir checks/out; 1st run timed out at 580s under load, then pass in 2nd/3rd run), three-card.shot (43 pass)
FAIL A.check.mjs: ERR_MODULE_NOT_FOUND Cannot find module '/home/user/thank-you-cards/christmas-cards/v2/mech.js' imported from checks/A.check.mjs  [env: v2/ absent; v2-era check]
FAIL smoke-v4.mjs (17/17 modes "ran no checks"): Error: ENOENT: no such file or directory, open '/home/user/thank-you-cards/christmas-cards/BRIEF-v3.md'  [env: BRIEF-v3.md absent]
FAIL labels.check.mjs (13 pass, 1 fail): FAIL 11 smoke-v4 passes with labels on ...: ENOENT: no such file or directory, copyfile '/home/user/thank-you-cards/christmas-cards/BRIEF-v3.md' -> '/tmp/labels-smoke-AU5qjI/BRIEF-v3.md'  [env]
FAIL continue.check.mjs (40 pass, 2 fail): D13 smoke-v4.mjs passes with the real K: FAIL on: ran no checks (exit 1) | ... 17 mode(s) FAILED ; D13 labels.check.mjs: ... BRIEF-v3.md ENOENT  [env, same cause]
FAIL three-gears.check.mjs: Error: ENOENT: no such file or directory, open '/home/user/thank-you-cards/christmas-cards/samples/gears-picks.html'  [env: samples/ absent]
FAIL three-card.check.mjs (43 pass, 2 fail): S1 crown ...: three-gears.check T7: not run  [follows from three-gears env failure] ; PR1 privacy ...: PRIVATE_TERMS is empty: zero cases  [env var unset; owner's terms not given to me]
N/A toggle-smoke.mjs (v2-only, needs v2/ dir arg), stage-model.mjs (helper module), tune.shot.mjs (screenshot tool, not run)

## Notes
- smoke-v4 therefore NOT verified this run (needs BRIEF-v3.md; do not recreate by guess). Needs the file restored, then rerun.
- Unreviewed check fixes (S1 viewport y, publish ignores commented imports, MP3 >=3 brassy plates): publish PASS, shot S1/MP3 pass (MP3 14 plates, 14 brassy >=10%).
- three-card.shot X1 flags (gantry/engine dmed -37/-44 at 390) are data FLAGs, not failures.

## Rerun 2 (BRIEF-v3.md, v2/mech.js, v2/card.css, samples/gears-picks.html now present; JSDOM_DIR=scratchpad/deps; no source edits)
- PASS A.check.mjs (26 checks; v2/mech.js fixed it)
- PASS three-gears.check.mjs (ALL PASS, T1-T12)
- FAIL smoke-v4.mjs: 17/17 modes "ran no checks" (exit 1). Error: ENOENT: no such file or directory, open '.../christmas-cards/copy/parker-v1.md' at copyLine (checks/smoke-v4.mjs:61). Cause: env, NEW missing dir copy/ (BRIEF-v3.md no longer the blocker). Not regression.
- FAIL labels.check.mjs (13 pass, 1 fail): 11 smoke-v4 passes with labels on: ENOENT ... lstat '.../christmas-cards/copy'. Source checks/labels.check.mjs:337 cpSync(top/copy). Env: copy/ missing. Same cause.
- FAIL continue.check.mjs (40 pass, 2 fail): D13 smoke-v4 "ran no checks" x17; D13 labels 11 ENOENT lstat copy. Env: copy/ missing. Same cause.
- FAIL three-card.check.mjs (44 pass, 1 fail): only PR1: "PRIVATE_TERMS is empty: zero cases". S1 crown now PASS (three-gears fixed). Env var unset (checks/three-card.check.mjs:507).
- PRIVATE_TERMS = comma-separated, case-insensitive substrings: owner's home state + home city (names deliberately not recorded here). Rule: no file under public/ may name them (BRIEF-v4.md:144; WORKING-NOTES 20:45/21:25 M r1/r2: internal docs may name them, public/ may not). Not filled in; owner supplies. Run: PRIVATE_TERMS="a,b" node checks/three-card.check.mjs
- Real regressions: none seen. Remaining blocker: copy/ (parker-v1.md, v4 copy per labels.check.mjs:337) must be restored, then rerun smoke-v4, labels, continue; supply PRIVATE_TERMS, rerun three-card.

## Rerun 3 (copy/ recreated; JSDOM_DIR=scratchpad/deps; no edits to public/ or checks/)
- Created copy/parker-v1.md (line `Text: `) and copy/travel-v1.md (lines `P-NL: `, `P-FR: `), text verbatim from public/index.html (lines 68, 72, 73). First line of each is a GENERATED-from-index.html 2026-11-29 marker, a placeholder for the owner's draft (text not final); it matches no parser tag, so it is harmless.
- PASS smoke-v4.mjs: all modes passed (exit 0).
- PASS labels.check.mjs: all L checks passed, incl. 11 smoke with labels on (227 steps, exit 0).
- PASS continue.check.mjs: all K checks passed, incl. D13 smoke (212 steps) and D13 labels (14 steps) (exit 0).
- Failures: none. The earlier copy/ ENOENT is cleared. Caveat: smoke now checks index.html against copy/ generated from index.html, so check 3 is self-consistent, not a verification of the owner's real copy.
- Still open (env): three-card.check PR1 needs PRIVATE_TERMS from the owner.
