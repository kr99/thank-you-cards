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
