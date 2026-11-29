# TL2 impl notes (telegraphic)
Files: public/trigger-core.js (NEW; timeline.js untouched: TL1 stays clock-only, stepTrigger needs no Director state), checks/trigger-core.check.mjs (one check per §4.2 row + transit, rest, seed incl. Off, nextStop, one Director-driven story). publish.check PENDING_WIRE += trigger-core.js (rot guard unchanged; remove both at TL4).
Exports (checks + TL4 adapter only, not caller interface): stepTrigger, stepRest, seedTriggers, nextStop. No new glossary terms; no speed keys.
Ambiguities, choices (DESIGN-level, unconfirmed):
- §4.1 view = {y,vh,dir,rest}; built: per-machine view {y,vh,p,ended,rest,muted,still}. p = Director record (act needs `from:p`), ended = that machine's segment ended this frame (no other way for pure fn to know), muted = geometry/restore mute, still = row 11. `dir` replaced by dy derived from state.lastY (hysteresis needs successive y anyway).
- state = {mode,lastY,run}; run = px of travel against the heading (REVERSING heading up, FINISHING heading down); same-direction travel resets, dy 0 keeps. Flip at run >= flipPx.
- box = {top,h} document px. Offset = box centre - view centre. In band: |offset| <= enterFrac*vh/2. Release: |offset| > breakAway (up = machine moves down = offset>0). Needs band half-width <= breakAway, else entering IDLE at band edge releases at once. TL3 sets values.
- Passed = box fully above view (top+h < y). Applies to IDLE and REVERSING (REVERSING passed: seek 1; table silent). PLAYING/FINISHING passed: Release rows only. Passed upward (box below): no change.
- REVERSING "back at Stop at rest" = row 7, same rule as enter (rest + band); table row 68 merged with row 5 mode.
- Release rows skipped while muted. Mute lifetime (until next rest) is the caller's: `muted` is an input.
- stepRest(state,now,y,cfg,segEnd): rest = y unchanged restMs on advance clock; segEnd counts as rest (§4.3).
- seedTriggers: current Stop = nearest box centre to view centre (ties: earlier); above = DONE seek 1; current = PLAYING + play(0,1) at once; below IDLE; still = all DONE (Off reload/restore end state). §4.7 says "current Stop" undefined: this is my reading.
- nextStop: first Stop with stop-y (centre - vh/2) strictly > y; -1 = do nothing. Off-instant scroll and retarget are TL5.
- Not in TL2 (needs Director scroll segment, TL5): E1 only-target-enters during a scroll segment; Continue left-behind machine gets Release once; scroll-segment cancel.
- Acts: {kind:"none"|"play"|"seek"}; Director adapter (TL4) executes seek as play({from:p,to:p}).
Owner/design questions: none new needing owner. Design: (1) is the `view` shape above OK to amend in §4.1? (2) REVERSING passed -> seek 1 OK? (3) band/breakAway relation constraint.
DESIGN QUESTION (found by the story check): after a flip (REVERSING/FINISHING -> PLAYING) the reader may still be beyond breakAway; as built, PLAYING re-releases next frame (flip ping-pong). Table row 2/row 5 silent. Options: Release = crossing event (needs prev offset in state) vs flip rows require being back within breakAway. Not decided; built = level-triggered.
