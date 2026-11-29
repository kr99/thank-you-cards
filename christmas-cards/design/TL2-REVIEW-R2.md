PASS
# TL2 review R2 (fresh reviewer). Scope: HEAD d5854ad public/trigger-core.js, checks/trigger-core.check.mjs. Docs only.

Run: trigger-core all pass (49); timeline-director 25/25; invariants 6/6; still 4/4; gears-svg all; publish 4/4. Mutations (restored, `git diff public` clean): (1) rawY centres on vh/2 (ignores bottom UI) -> 8 FAIL; (2) nextStop tol dropped -> nextstop-usable FAIL. Checks bite.

## Round-1 fixes verified
- [must] edge Release: `armed` = state.armed || |off|<=ba every frame/mode; Release only when armed, sets false; flip rows keep it; enter/seed set it. Checks armed-edge-release, armed-flip-while-far (far flip, no ping-pong), armed-rearm, seed-armed.
- shoulds: REVERSING+passed seek1 and PLAYING+passed+muted stay (reversing-passed-seek1); release NaN/undefined -> 5 (`Math.max(5,r)||5`); seed [] ; header says exports checks/TL4 only.

## Usable-view rule vs design §4.1a (matches)
- One targetY (centre on usable centre, clamp [0,maxY]); offsetOf, inBand, passed (vs y+top), seed, nextStop (first off > tol) all use it. uh = max(vh-top-bottom, floorFrac*vh) with LIVE vh. band = min(enterFrac*uh/2, max(0,(uh-h)/2)+tol); h>uh collapses to tol, containment skipped; clamped target ANDs containment. breakAway = max(cfg, band) per box, so enter implies armed (breakaway-ge-band over device heights). Bottom UI: box 28px lower than the full-vh centre does not enter, clipped-under-buttons does not enter (usable-centre-enter, band-but-clipped, clamped).
- Pure (no DOM/clock/globals/input mutation); no dead code (clamp, tolOf, seek all used; `fits` gone); no new glossary terms ("usable view", "animation size" plain words).
- Checks behavioral, one line per behaviour, names track §8.1a.

## Findings
[should] §8.1a `vh-change-without-measure` has no row: core uses live view.vh with cached top/bottom so it likely holds, but nothing asserts uh = vh-top-bottom after vh changes. Add one row (same box, vh 800 -> 700, same top/bottom -> uh 644 centre).
[nit] `clamp(v,0,maxY)` with maxY<0 (page shorter than vh) returns a negative y; use Math.max(0,maxY) (or adapter guarantees maxY>=0; note it).
[nit] containment tests `y+top+uh(+t)`, design text says `y+vh-bottom+t`; identical unless the floor applies, where code is the consistent one. Designer: align the §4.1a wording.
[nit] Notes list uh-floor "zero/absent rect inputs" and measure() recompute of armed as TL4 adapter: fine, keep on the TL4 list.

No owner-level items. Gantry-under-buttons scope (§9.15 Q3) remains the designer's open note.
