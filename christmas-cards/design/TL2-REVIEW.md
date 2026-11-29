REVISE
# TL2 review (fresh reviewer). Scope: HEAD 5fd931f public/trigger-core.js, checks/trigger-core.check.mjs, publish.check PENDING_WIRE. Docs only.

Run: trigger-core all pass; timeline-director 25/25; invariants 6/6; still 4/4; publish all pass. Mutations (restored, `git diff public` clean): (1) drop RELEASE floor `Math.max(5,..)` -> row4b + 1 more FAIL; (2) drop `flip ||` in REVERSING -> row5, row5b, story FAIL. Checks bite.

## Verified OK
- One behavioral check per §4.2 row (1-11, plus 1b/1c, 4b, 5b, 6b, 7b, 8b); transit, rest, seed (incl. Off), nextStop, Director story. Rules match design: Release direction/offset sign, RELEASE floor 5, flip only in REVERSING/FINISHING, passed = fully above, DONE inert, still seeks 1 once.
- Pure: no DOM/clock/globals/mutation of inputs. No speed keys to vmax (`speed` = Segment multiplier only). No new glossary terms (band/rest/transit are design §4 words). PENDING_WIRE += trigger-core.js ok; rot guard intact; remove both at TL4.

## Findings
[must] Release is level-triggered, design table says event ("Release up/down" = a crossing). Repro (script run): PLAYING, reader scrolls up past breakAway -> REVERSING; keeps scrolling down 8px+ while still beyond breakAway -> flip PLAYING; next frame off>breakAway -> REVERSING again; observed `REVERSING PLAYING REVERSING PLAYING REVERSING PLAYING`, a play() every few frames, so owner rule "flips instantly and continues" yields flicker and 1x/5x thrash. Fix in TL2: Release fires only on crossing from within breakAway (state carries `armed`: re-arm when |off| <= breakAway; flip rows do not re-arm), plus a check. The story check does not catch it because it flips at off=1200-690-400=110 only ~10 past breakAway; add a flip-while-far case.
[should] Untested branch: REVERSING + passed -> seek 1 (and PLAYING passed while muted stays). Add one row each, whichever way the design call below lands.
[should] `Math.max(5, cfg.release)` with cfg.release undefined/NaN yields NaN speed. Check/validate cfg in the TL4 adapter or default `?? 5`; one-liner.
[nit] Exports are checks/TL4-adapter only per notes, but header does not say so; add 1 line. `stay` re-spread vs `to` helper fine. No dead code found (`dir` already dropped).
[nit] seedTriggers with `boxes=[]`: `Math.min()` = Infinity, cur -1, returns [] (ok); add a one-line check or note.

## Implementer's 4 design questions
1. view shape {y,vh,p,ended,rest,muted,still} vs §4.1 {y,vh,dir,rest}: DESIGN CALL for designer: amend §4.1 (p, ended, muted, still are needed for a pure fn; dir derived from state.lastY). Not a code bug; accept as built.
2. Level-triggered Release ping-pong after flip: TL2 BUG, fix now (see [must]). Edge semantics is what the table states; no owner input needed.
3. REVERSING passed -> seek 1: DESIGN CALL for designer (table silent). Reviewer view: box is fully off-screen so no visible pop, and the end state matches the transit rule; accept, add row to §4.2/§4.3 and a check.
4. band half-width <= breakAway: TL3 (values come from the prototype) but cheap guard now: designer notes the invariant in §4.5; TL4 adapter/cfg check asserts `enterFrac*vh/2 <= breakAway` over device sizes (vh varies: band scales with vh, breakAway is global px, so it can break on tall viewports; TL3 must pick breakAway as vh fraction or clamp). Not a TL2 code bug.

No owner-level items touched.
