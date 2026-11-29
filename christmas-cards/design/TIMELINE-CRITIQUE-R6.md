# TIMELINE r6 critique (round 6 critic; docs only; refs TIMELINE.md "T§", AUDIT "A§")
Verdict: **REVISE** (not a rewrite; 7 must-fix, all local). Lenses: CONTEXT.md verbatim, codebase-design (deep module), Ousterhout, edge-case walk.

## 1. CONTEXT.md conformance
OK: no `ease`/`dur` params (T§1:17); `speed` only multiplier; duration = `h.duration` return + machine `span` (CONTEXT: "machine knows how long it should take"); smoothing machine-side (T§2:32); scroll classified, never mapped to p (T§4:51); machines grep-gated off scroll/events/clock (T§6:81-83); Keyframe/Offset never named by Director.
Violations / invented:
- V1 `at` (seconds delay, T§1:19) is a caller timing parameter on a Segment; CONTEXT: speed multiplier is "the only timing parameter a caller gives a segment". Director owns "relative timing" (together/sequence/overlap) so a relation is defensible, but T§9.7 cites an owner "keeps at" not in CONTEXT. Also `at` now means 3 things: Segment delay, cfg `core.play.at` .95 view threshold (T§4:67), and glossary **Offset** (keyframe %). Rename 2 of 3.
- V2 Still/Off contradiction: T§1:21 "still: ranged plays write nothing" vs T§4:65 "machines go straight to end state" (CONTEXT) vs r5 "cancel, NOT finish" (appendix :140). CONTEXT wins: still => each play writes `setProgress(to)` once. (see §5 click bug)
- V3 Invented (needs "owner decision" label, not rule): DONE+Release-up reverses (T§4:64, flagged); FINISHING+flip -> REVERSING at normal `speed` (T§4:61; CONTEXT only says "flips instantly", speed after flip unspecified); user input cancels scroll segment (T§4:68); `breakAway` numeric; `releaseSpeed` = max(speed,5) (floor, owner said "5x or more": OK); `lead` .6 chaining (T§9.5). Only DONE/flip-speed are unflagged in §9: add.
- V4 Glossary: Progress is "a percentage (0 to 100%)"; r6 uses 0..1. Fine if stated once (T§1:16 does). "Handle", "still", "bind" are non-glossary names: acceptable as code, keep out of CONTEXT.

## 2. Duration-caller verification (public/*.js read)
- backdrop.js:325 CONFIRMED distance-derived, BUT it is the **stage** run only (`type:"stage"`, :324): `T = max(GN.stage.T, 1.875*L/(vmax*(PH.carry-PH.lift)))`. So cfg.js:178 `stage.T` is the floor of that same call, not a separate "fixed" caller; T§3 rows "gantry stage" and "gantry carry" are one caller.
- backdrop.js:260 WRONG as listed. `carry(...,dur)` takes a duration and caps displacement: `cap = GN.vmax*dur/1.875` (position clamp). Job runs use fixed `geo.serveT = GN.serve*core.play.T/PRINT_END` (:240,:264,:267,:271), so job-run vmax is a distance cap in fixed time, same species as placer.
- continue.js:33 CONFIRMED: `D = min(|y1-y0|/C.fast, C.maxS)`, :37 `dur = D+(ei+eo)/2`.
- cfg.js:33 CONFIRMED fixed (`play.T 6.6, exit 1`); map.js:143 `P={...core.play,T:C.T,exit:0}` with cfg.js:316 `map.T 12` CONFIRMED fixed.
- placer.js:86 `dTravel = vmax*J.travel*(1-ramp)`: J.travel is seconds (cfg.js:274 "seconds for each step"), so vmax*seconds = px: a **distance cap**, not a speed. CONFIRMED. A§104 and the tune note (T§3:48) call it a speed edit: wrong. Tuning vmax 0.5-2x changes `reachOf` geometry feasibility (placer.js:88-), not time.
- Corrected count: distance-derived duration = **2 callers** (stage run :325, K glide continue.js:33). Fixed = page, map (+ stage.T as floor). Distance-cap-in-fixed-time (vmax, not a duration, NOT a speed multiplier) = placer arm + gantry job runs. Fix AUDIT line 104 and T§3 rows 42-45/47; `speed.<machine>` tune key must not be wired to vmax (placer or gantry-job).

## 3. Ousterhout / depth
Names 19 -> 26 is real, mostly from `bind` (+6) and exposing machine internals via `stop`. Minimal set (target <= 18):
- Director: createTimelineDirector, advance(now), play, bind, still (5). Cut: public `t`/`dt` (K retired; r6 only needs `td.t` for gantry run id: make that `h` identity); `fresh` (fold into `advance`: gap>dtMax or first frame => dt 0, no flag); `dtMax` ctor option -> cfg constant (CONTEXT: hidden tab pauses; no knob).
- Handle (3): `duration`, `state` ("run"/"done"), `cancel`. Cut `elapsed` (tune readout only; derive in tune.js from state+duration, or keep only if tune.check needs it).
- Segment (7 -> 6 or 7): machine, all, from, to, speed, then, (+ `at`: owner call V1).
- bind (6 -> 3): `{machine, el, click}`. `stop.y` is derivable (machine fully in view at its stop = centred box from `el`; CONTEXT "Stop"); `breakAway` is one global cfg tuning value, not per-bind. `setProgress`'s dt arg and `span` are machine contract, not caller interface; list them only in §2.
- Result: 5+3+7+3 = 18. If `at` goes: 17.
Depth: trigger state machine IS deep inside `bind` (one call hides enter/hold/release/flip/finish/scroll segment): good. Leaks: (a) `stop:{y,breakAway}` exposes hold mechanism; (b) "Director reads p through h's last value" (T§4:52) is duplicated state (machine owns p, Director shadows it): after Off/cancel/seek the shadow desyncs; Director should own "current p of each bound machine" as its single record, written only by its own plays; (c) callers poll `h.state` for lift/staging "done" (T§4:62): better as `then`, so they need no polling; (d) hold-on-stop (T§4:69) is a second mechanism inside the same interface: make it an internal detail with zero public keys.

## 4. Unresolved: scroll-velocity things (flywheel/governor/puff/trains/plant shafts)
Facts: flywheel `run += k*vs*dt` (backdrop.js:543) from `smoothVel(vs, frame.vel,...)` (:540); puff gate on `vs` (:544); governor `hold` (:547); trains `s.y` (:144). State is an integral of scroll velocity; no progress exists; they cannot be set to p.
Options: (A) not Machines: frame-fed Systems outside the playback model (as r6 recommends); (B) time-driven idle machines (loses scroll response; visible change); (C) Director injects a generic scalar `drive` (they receive a number, but it is scroll velocity renamed: a machine "understanding scrolling" by another name, and Director then runs continuous scroll->motion, contradicting "Trigger ... starts or redirects a segment").
**Recommend (A), tightened**: CONTEXT defines Machine as "can be set to specific progress points"; these have none, so they are not Machines and owe nothing to Segment/Trigger/Progress rules. They stay a frame-fed layer (existing `frame` seam, backdrop.js:536-547); Director neither knows nor drives them; they freeze in Off (frame.still, :532) and hidden tab (dt clamp). State the boundary as a rule: "anything that has a Progress is a Machine and obeys the gate; anything that integrates input is a System". Cost: backdrop.js now hosts Machine (gantry: pure in p, :276-280) and Systems; gate by function/file split (gantry to its own module) or the grep gate cannot cover it. Do not use (C).

## 5. Edge cases
E1 Click glide across pages: during a Director scroll segment, intermediate machines pass "enters view" (T§4:55) then Release (:58/59) = flicker/restart. Rule needed: while a scroll segment runs, only the target Stop's machine receives enter; passed-over machines get Release-down (finish) once, no enter.
E2 Still + click: Director scroll segment is a ranged play; "writes nothing in still" (T§1:21) => Continue does nothing under Off. Scroll segment in still = jump to end (seek).
E3 Flip detection (T§4:67 "sign of scroll delta"): touch/inertia jitter flips it every frame; needs hysteresis (>= a few px or velocity sign over N ms) or machine ping-pongs; "instant" must still hold for deliberate reversals. Also flip only exists while REVERSING/FINISHING; define flip in PLAYING/HELD (nothing: ignored).
E4 FINISHING reached p=1 (DONE) off-screen, reader scrolls back up: DONE+enter undefined (T§9.4). Recommend: DONE stays done (matches "printed"), re-enter does nothing; Release-up on DONE does nothing. Cheapest, no flicker, no un-printing; owner confirm.
E5 REVERSING to p=0 while partially visible (reader parked between stops, no snap): machine un-prints on screen. With CSS snap this cannot persist; without snap it can. Another reason for snap (below).
E6 Hidden tab: clock pause via dtMax (T§9.10) OK; scroll segment pauses too, but user may scroll meanwhile; on return `fresh` dt 0 plus stale scroll segment target: segment must cancel on visibilitychange (it is "input").
E7 Click while PLAYING/DONE undefined (T§4 table only has IDLE+click). Add: click at own Stop = no-op; click on DONE = scroll to next Stop.
E8 Supersede during FINISHING->REVERSING with `speed` vs 5x: stated, fine. `then` chains from a superseded play still fire (T§1:21): trigger-created plays must not carry `then` that restage the next machine twice.
**Snap/resistance risk**: T§4.3 recommends (b) JS resistance (non-passive wheel/touch, `preventDefault`). I reject: kills native momentum, keyboard/scrollbar/find-in-page, Chrome passive warnings, and CONTEXT never asks for resistance ("snaps back" = snap). Recommend (a'): CSS `scroll-snap-type: y proximity|mandatory` + **observe-only** Release (position beyond `breakAway`, via scroll events read in the Director), snap disabled by class during the Director's own scroll segment. Prototype-gate either way (T§9.2).

## Numbered must-fix
1. Resolve still: play writes `setProgress(to)` (machines to end state), incl. scroll segment (E2); delete "cancel, not finish" and "ranged writes nothing" (V2).
2. AUDIT/T§3 corrections: :260 is a cap not a duration; stage.T is the :325 floor; placer vmax AND gantry-job vmax are distance caps, excluded from `speed.<machine>` tune (§2).
3. `at` triple meaning: rename view threshold and Offset clash; decide `at` vs owner "only timing parameter" (V1); mark in §9 as owner call.
4. Cut names to <= 18 (§3): drop public t/dt/fresh/dtMax/elapsed, bind -> {machine, el, click}; breakAway global cfg.
5. Replace Director shadow-of-p (T§4:52) by single Director-owned record; trigger plays use `then`, no `h.state` polling.
6. Add E1 glide rule and E3 hysteresis, E4/E7 decisions to §4 table; flag FINISHING+flip speed and DONE rows as owner decisions in §9.
7. Adopt §4 option (A) as an explicit rule (Machine = has Progress; System = integrates input) and split gantry from backdrop Systems for the grep gate; replace JS-resistance recommendation with CSS snap + observe-only Release.
