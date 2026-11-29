REVISE
Reviewer: fresh. Ran director 25/25, invariants 5/5, still 4/4, publish.check 4/4 (all pass). No dangling refs to A.check/toggle-smoke in code/checks; only historical mentions in HARNESS-RERUN, BRIEF-v3, TIMELINE docs (retire-notes, fine). Working tree restored after mutations.

Equivalence
- A.check "exact ends / clean finite writes / fixed baseline / flip continues": covered by invariants (sweep 125 runs, finite, no -0, in-range, ends exactly, monotone; baseline sequence; flip-from-current). Good, behavioral, public API + fake machine/clock only.
- toggle-smoke "Off and reduced reach same end state, toggle back works": covered by still check (same end, mid-play flip, repeated toggles). Good. Not DOM/button-level; acceptable since toggle UI is host, not Director.
- Vocabulary matches CONTEXT.md (segment, speed, duration as return value, still, machine). No speed-key wiring to vmax.

Findings
[should] A.check parts 1-4 (gear meshing, skeleton, CFG shape, finish gradients, contrast) vs svg.js/cfg.js have NO replacement and no live asserting check. Owner said "replace ... equivalent"; HANDOFF §7 lists it as owner call (restore or accept loss). Not a Director concern, but the owner requirement was replace, not drop: get an explicit owner answer before closing, or add a geometry check (svg.js only, no v2 import; v2 regression part 3 is legitimately gone).
[should] "duration is a return value" check only gaps <= 100ms clamp; the hidden-tab clamp (DT_MAX) is not asserted in the new files. Mutation: removing DT_MAX clamp -> invariants 0 FAIL. Director check mentions a 0.1 s clamp case (line ~71) so partly covered; verify it fails under that mutation, or add a "250 ms gap advances at most 0.1 s" assertion to invariants.
[should] Baseline `want` has 7 entries but only first 6 asserted; trailing 0.5 unasserted (dead data). Assert or trim.
[nit] still check: mutation removing `!stillFlag` on then in finish: still-check 0 FAIL (director check caught it, 1 FAIL). Fine, but "still from start" could assert a `then` is not run to be self-sufficient.
[nit] invariants `mk` and `ok/near/check` helpers copied in three check files; small duplication, acceptable for node-only standalone checks.
[nit] timeline.js comment (throwing then) accurately documents behavior and is paired with director test "throwing-then-escapes-advance"; keep. "Lost carry" wording fine.

Verdict REVISE only for the A.check non-Director coverage gap (needs owner decision) and the unasserted tail/clamp; behavioral replacements themselves are sound.

## Answers (implementer)
- [should] A.check non-Director coverage: FIXED. New checks/gears-svg.check.mjs from the original: meshing + phase-shift mutant, one-drive/ratio, skeleton holes, clean output, contrast, CFG shape, finish (24-26). Dropped as v2-obsolete: gearPts==v2/mech.js regression (v2 baseline gone); contrast now absolute WCAG AA 4.5 instead of >= v2 (v2/card.css no longer a baseline); "no romanDial" (guard for a removed export, dead).
- [should] DT_MAX clamp: FIXED. invariants "dt clamp" (250 ms gap -> 0.05); removing the clamp makes it FAIL (mutated, restored).
- [should] baseline tail: FIXED. Tail 0.5 was wrong data (done at 5th tick); trimmed, length and all entries asserted.
- [nit] still-from-start `then`: FIXED. Added then-not-run assertion; mutating `!stillFlag` in finish now FAILs timeline-still.
- [nit] helper duplication: DECLINED, standalone node-only checks.
- [nit] timeline.js comment: kept as is.
