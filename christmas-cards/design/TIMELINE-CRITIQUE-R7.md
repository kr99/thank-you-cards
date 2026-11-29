# TIMELINE r7 critique (round 7; docs only; T§ = TIMELINE.md r7, C§ = R6 critique, G§ = gap review)
Verdict: **REVISE** (local; 7 must-fix). TL1 is GO after must-fix 1 and 6 (plus B0). Triggers (TL2+) wait for 2-5.

## 1. Prior must-fix check (no restatement)
- C1-C7, G1-G17: satisfied or validly rebutted. Rebuttals that hold: gantry = System (backdrop.js:276-330 history state); E7 rejected (Continue goes next; knob replays, card.js:287-299). `stage.T` floor (cfg.js:178) and `:260` cap verified.
- G4 partly: `stepTrigger` pure, but `rest` and "first user input" (T§4.3, 4.7) need DOM events (`scrollend`, pointer/key). Source of both is unnamed (4 below).
- G2/G10 partly: `seed` has no caller in the 18 names (4 below).
- G5 partly: gantry gets only `[machine,p]` (T§1:27). G§5 asked `{id,kind,p,dir}`; "newest play wins by t0" (backdrop.js:316-322) needs a play-START signal. Infer from p jumping from 0? Fragile [should].
- G12 baseline: listed as B0, owner-dependent. Open, correctly gated.

## 2. CONTEXT.md conformance, invented rules
- OWNER label not backed by CONTEXT.md: T§0:6 "Duration query only if needed (not needed)" (not in CONTEXT; T§10 last row calls it "an owner statement this round": cite the message or relabel). Same for "Off: Continue still scrolls to next, instantly" (CONTEXT:50 says only no motion, end state). Relayed by coordinator? Then cite it.
- Unlabelled design choices stated as rules: enter requires rest + Stop reached (T§4.3; CONTEXT says "plays when it scrolls into view"); REVERSING-at-p0 -> IDLE "re-entry replays"; Continue never glides to top. Add to §9.
- `at` removal contradicts CONTEXT TimelineDirector entry: relative timing "together, in sequence, **overlapping**". `all` + `then` express no overlap. YAGNI is a fair design call but it is a narrowing of an owner term: move from §1 "decision" to §9 DESIGN CHOICE, owner confirm. Cheapest honest form if ever needed: `then` stays; overlap = `at` = seconds after group start (T§1:22 already says this). Do not smuggle it as a 4th key on `then`.

## 3. Ousterhout on 18 names
- Deep where it counts: `bind` hides enter/hold/release/flip/finish (one call, one box). `next` one global control: right. `then` is the smallest sequencing form (a callback/array `seq` costs more names; `then` by FINISH is the correct non-time coupling). Keep.
- Clean split: `stepTrigger` pure / `measure` cached DOM / `bind` adapter / `next` = scroll Segment. Good. Leaks:
  1. `measure()` is a protocol the host must remember (stale boxes after font load, 3D/2D swap card.js:205). A pull-after-change call is a classic leak; acceptable only if stated as the ONE host duty and checked (stale-box check in TL4).
  2. No name for reseed (bfcache card.js:449, afterPrint :420-425, restore :246). Hidden coupling to `still` toggle? Decide: `td.still = false` always seeds, or `measure()` seeds when `fresh`. Say which.
  3. `then` runs for a SUPERSEDED parent (T§1:25). Release-up supersedes a PLAYING page with a reverse; its `then` (stage next / lift) then fires with p=.5 heading to 0. Rule: `then` = natural completion only; supersede/cancel drops it. Trigger plays carry no `then` (C§E8 already) [must].
  4. Handle `state` values undefined in r7 (R6 had run/done): list them; add cancelled.

## 4. Edge-trace (state machine; Stop k, rest = scroll idle)
| # | scenario | r7 outcome | defect |
|---|---|---|---|
| 1 | reload, restored at Stop 3 | 1-2 seek 1; 3 IDLE; triggers muted until first input (T§4.7) | 3 shows blank paper until reader touches: "starts normally" contradicts mute. Seed must fire enter for current Stop at once; mute only Release classification |
| 2 | Release up at p .5, reader flips down | REVERSING -> flip row "FINISHING-or-REVERSING"; speed 1 for PLAYING, 5 for FINISHING (T§4.2:64) | flip out of REVERSING goes to which state? a small peek-up then return replays at 5x, owner meant "continues from current progress". Write 4 explicit rows: REVERSING+flip -> PLAYING (1x, to 1); FINISHING+flip -> REVERSING (1x, to 0). Missing row: REVERSING/IDLE-in-view + back at Stop at rest -> PLAYING |
| 3 | Continue from Stop 2 (p .4) | 2 gets Release-down once (5x); glide; 3 enters | "rest" never defined for a scroll-segment end; say segment end = rest. "Next = nearest not DONE" skips animations the reader scrolled past (reader at Stop 1, 2 and 3 DONE -> jumps to 4). OWNER: "next animation". Use plain next Stop (T§9.3 default flipped) |
| 4 | Off, press Continue | all DONE (T§4.2 any/still) so "not DONE" finds none -> end-of-card "do nothing" (T§4.4:76) | contradicts OWNER (Off: Continue still scrolls). Another reason for plain next Stop in 3 [must] |
| 5 | fling down over 4 Stops, Stop 2 PLAYING, lands between Stops (no snap hit) | 2 follows Release rows; 3,4 seek 1; rest between Stops: no Stop "reached" | nothing enters; machine in view stays blank. Enter must also fire at rest when box centre is in `enterFrac` band for ANY Stop, not only clamped/tall (T§4.2:60). Also say WHEN "passed" is judged: when fully above view (motion.js:45), not on the frame it is still visible (no mid-fling pop) |
| 6 | tab hidden during FINISHING, reader scrolled elsewhere, return | dt 0; scroll segment cancelled | `scrollend` fallback timeout is throttled when hidden: derive rest from `advance`'s own clock (y unchanged for `restMs`), no event, no timer: pure + testable. Off mid-play: in-flight `then`s on `still`: run or drop? say (with 3: drop) |
Also: seed on Off->on un-prints Stops below the reader (card.js:358 same today): fine, state it.

## 5. TL1 readiness (pure core, fake clock)
Implementable now after must-fix 1 and 6. Checks list (T§8:113) is good. Missing, add to spec before coding:
- Fake machine: records `[p,dt]` per call; `span` constant.
- `then` firing frame and carry: runs same advance, overshoot time carried or dropped? Pick (carry = exact timings).
- Duration 0 (from===to) and speed <= 0 / NaN: handle done sync? `then` sync or next frame (re-entrancy when `then` calls `play` inside `advance`).
- Group semantics: member superseded -> group ends? `all` with unequal speed; group duration = longest.
- `still` set mid-play: write `to` for every active play, once; `play` while still: immediate `to`; `then` fate (3 above).
- Director p record: needs a test-only read or the `[machine,p]` list (state which).
- `advance(now,y,vh)` in TL1: y/vh ignored; say so. TL2 pure checks need a table-row-per-test (list 4.2 rows, with the 4 flip rows above, seed, rest, fling, geometry mute).

## Numbered must-fix
1. `then` = natural completion only; define handle states, 0-duration, re-entrancy, overshoot, `still` + `then` (3.3, 5).
2. Seed fires enter for the current Stop; mute only Release (row 1); name the reseed caller (3.2).
3. Flip rows explicit, speeds per target state, add REVERSING + back-at-Stop-at-rest -> PLAYING (row 2).
4. Continue = plain next Stop below current y, also in Off; keep "end of card: do nothing" (PENDING a) (rows 3, 4).
5. Enter at rest by band for any Stop; define "passed" and scroll-segment end as rest; derive rest from the `advance` clock (rows 5, 6).
6. TL1 spec additions above (Section 5).
7. Relabel: Duration-query and Off-Continue citations; `at`-removal, rest-gated enter, replay-after-reverse go to §9 as DESIGN CHOICE; gantry feed needs a play-start signal or declare the p-jump inference (1).
