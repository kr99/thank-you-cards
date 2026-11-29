# TL2 impl notes (telegraphic)
## TL2 fixes + TL2b (built, awaiting review)
Built per TIMELINE r13 §4.1a/4.2/8.1a + TL2-REVIEW + R13 [must]. Files: public/trigger-core.js, checks/trigger-core.check.mjs (49 checks). Signatures now: seedTriggers(boxes, view, cfg, still), nextStop(boxes, view, cfg); view = {y,vh,top,bottom,maxY,p,ended,rest,muted,still}; state adds `armed`.
- armed: edge Release; re-arm each frame all modes; flip rows keep it; to() carries it; enter/seed set via |off|<=breakAway. Ping-pong fixed (checks armed-*).
- REVERSING+passed seek1, PLAYING+passed+muted stays, release NaN/undefined -> 5 (`Math.max(5,r)||5`), seed [] ok.
- TL2b: one targetY (centre on usable centre, clamp [0,maxY]); offsetOf/inBand/passed/seed/nextStop use it. uh = max(vh-top-bottom, floorFrac*vh) (floor = uh only, no explicit bottom rewrite). Band = min(enterFrac*uh/2, max(0,(uh-h)/2)+tol); clamped target adds containment unless h>uh. nextStop = first off > tol. cfg defaults tol 2, floorFrac .5 in core.
- R13 [must]: breakAway = max(cfg, band) per box; design text fixed §4.1a cfg line + §4.5 (one line each). should applied: re-arm every mode, portrait required, `fits` deleted, measure() recomputes armed. NOT applied: R13 should 2,3 (label wording, §0/§9 relabel) = designer pass; nit h>uh evidence.
- 8.1a gaps: `still-unchanged` nextStop-in-Off has no still input (core nextStop is mode-free) so covered by row11 only; `uh-floor` zero/absent rect inputs = TL4 adapter; `bottom-zero` golden = sweep vs inline r8 rule (h<=.5vh).
- measure()/bottomSpace/wrapper el = TL4 adapter, not built. Mutation: drop `!armed` -> armed-edge-release + armed-flip-while-far FAIL.
## Original TL2 notes (pre-fix; view shape / ping-pong questions below now resolved)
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
