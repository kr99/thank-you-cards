VERDICT: REVISE
# TIMELINE critique r3 (fresh critic; docs only; 2026-11-29)
Read: TIMELINE r3 + response table, AUDIT, CRITIQUE-R2, WORKFLOW; checked vs public/*.js. Lenses: codebase-design, Ousterhout, honey-compressed. Tags [must]/[should]/[nit].
Overall: all five r2 must-fixes are satisfied and the rebuttal holds. REVISE for 2 small spec holes (cancelled handle vs f.done; owner-ask deviation unresolved) plus should-fixes. No re-architecture.

## 1. r2 must-fixes verified
M1 3D key: SATISFIED. rig3d.js:128 stateOf = `pg.p|pg.md|pg.drawn`; today md = jobDrop (card.js:254). r3 keeps `pg.md = rig.drop` after rig.set + three-card.shot during exit gate (TIMELINE §2). OK.
M2 snapshot: SATISFIED. motion.js:24 playP and jobDrop read live play.T; r3 snapshots {T,exit,END}, rig/repaint/gantry read it, "read play.T in set" deleted. Residual S1 below.
M3 cut rule: SATISFIED. grep play callers: page rig and map only, both `{to:D,dur:D}`; K not a play; counted names = 10 (createTimeline, advance, t, dt, play, still, value, t0, state, cancel) + opts to/dur: correct.
M4 `fresh || !primed`: SATISFIED. card.js:207 `dt = primed && !fresh ? min(..) : 0`; resetMotion sets primed=false (:221). r3 passes both and ys uses tl.dt. OK.
M5 both hooks: SATISFIED. card.js:96 (labels redraw) + tune.js:129; §5 names both.
Rebuttal (N1): CONFIRMED. Source: card.js:356 `if (v) renderStill()`, :357 `if (!v) { seeded = false; start(); }`. Reseed is :357. The r2 critic was wrong; designer right. Also continue.js:107 `host.still()` fixed, verified.
Should-fixes S1-S5 of r2: all incorporated (print need 12, setProgress(0) §1, Off need 23, rate rule §1, TL3a/b §0).

## 2. Ousterhout / codebase-design: remaining shallow parts
- Deep: advance+play+handle hide clock, dtMax, fresh, exact end, Off (still no-op, cancel). advance(ms) = real seam (card rAF + fake clock). Deletion test holds (C1,C3,C4,C6 clocks return).
- [should] `to` is redundant. Every caller is `to === dur` (page rig `{to:T+exit,dur:T+exit}`, map `{to:C.T,dur:C.T}`), so rate is always exactly 1 and `to/dur` machinery is dead code: play = "call m.setProgress(elapsed) until dur". Either say so (`play(m, {dur})`, v in seconds, `to` removed) or keep `to` for the owner ask. Currently the interface has a knob whose every use is its degenerate value.
- [should] TL1 "needs svg.js (`smoother`, `clamp01`)" (§0): `smoother` is used by nothing in a linear-only timeline (svg.js:19); drop it from needs, or it is a hidden dependency for a cut feature.
- [nit] `h.t0` is a leak for the gantry only (named; fine). `tl.t`/`tl.dt` justified (gantry `frame.gt`, K, ys).
- [nit] Machine `setProgress(v)` exists nowhere in public/*.js (grep: 0 hits); machines expose `update(ph,tp)` (card.js draw) and map `paint(m)`. The "machines already dedupe" cites (heads.js:349 etc.) describe their update keys, not a setProgress. The page rig is the sole adapter; say it is new contract, not existing.
- [nit] `pg.snap` name collides in grep with cfg `lift.snap` (cfg.js:33) and plant `P.snap`; rename `pg.job` / `pg.frozen`.

## 3. Owner's original ask vs the cut
Ask: `play(machine,{from:.1,to:.2,ease:smooth,dur:.25})`, arrays with overlap/sequence.
Owner loses today: (a) sub-range `from`, (b) easing, (c) normalised 0..1 progress (r3 plays are seconds), (d) arrays/overlap/sequence, (e) seek/pause. None has a caller now (verified: all page/map plays linear 0..D; handoffs are `h.state` polls, K own tau continue.js:138-146).
- Honest verdict: not too aggressive for what ships, but it is a spec deviation and the doc says so only for seek ("owner may veto"). The owner's sketch IS the stated future caller; "second caller" triggers are circular against an owner who asked for the feature.
- [must] Owner must be asked once (like §9) with the exact loss list (a-d). Cheap middle: keep `from` and `ease` in `play` opts (+2 optional keys, ~6 lines, `smoother` already exists svg.js:19, v = from+(to-from)*ease(u)), keep dead-simple linear default. Cost: two untested-by-callers paths; benefit: owner sketch literal for one machine. Designer's call after owner answer; do not leave it silent.
- Triggers adequate? ease/from/onDone/finish/halt/drive share ONE row "second caller for any": too coarse. Give each its own: ease = first non-linear machine motion (a tuned feel); from = first retargeted/partial play; arrays/sequence = a caller that today polls `h.state` to start another play (two such polls = add `after`); seek = scrubber UI. Also add: "owner explicitly wants it".

## 4. New risks
R1 [must] cancelled handle vs f.done. need 12/22: print and skipped-past cancel plays, state "cancelled". Spec says `f.done = h.state==="done"` (need 1). If any path leaves `pg.st.state==="play"` with a cancelled handle and no reseed, stepState (motion.js:47) never leaves "play": page stuck mid-play, paper p stuck. Print resume (card.js:421-428) calls restartParts + start: no reseed today of st. Define `f.done = state !== "run"` (cancel also ends the play) OR spec the reseed to "printed" at afterPrint (need 12 says so; make it a TL3a check "print mid-play, resume: st printed, no stuck play"). Pick one; I recommend the first (defines the stuck case out).
R2 [should] pg.snap ownership. Snapshot lives on card's pg and the rig reads it: rig depends on card state. Create the rig per play (`makeRig(pg, snap)`) or give it `begin(snap)`; repaint uses cfg only when idle. Else a replay mid-play (card.js:280-286) must remember to refresh snap before the new play.
R3 [should] frame-rate invariant. motion.js:23 comment: "a function of t, so every frame rate agrees". r3 clamps dt .1 (§9 A frames this as hidden-tab only): below 10 fps jobs also slow down vs wall time; today they do not. State in §9 that A changes low-fps behaviour (phones), or give page rig dtMax larger. Owner decision stays.
R4 [should] play() writes setProgress(0) inside draw: card.js draw runs stepState after advance; play() then writes rig.set(0) before the paper/dedupe block (`p === pg.p` continue, card.js:256). rig.set(0) must not set `pg.p`; confirm paper still draws p=0 on the trigger frame. Add to TL3a gate (trigger frame draws exactly one p=0 frame).
R5 [should] Off during play. setStill: setMode(v) (first) then stop/restartParts/measure/renderStill (card.js:350-357). `tl.still=true` must come in setMode so cancel runs BEFORE restartParts rebuilds parts (else a cancelled-late rig writes to rebuilt parts). On leaving Off, restartParts (:353) runs while rig exists but no handle: `rig.repaint()` safe. Ensure order in the spec: setMode -> tl.still -> restartParts.
R6 [nit] TL3a/3b order sound: 3a keeps legacy, green; 3b deletes. Both edit motion.js and card.js: serialise (stated). Add to 3a: core.check legacy cases still import playP/jobP (core.check.mjs:3,169,215), so 3b must edit the check in the same step.
R7 [nit] TL2 pilot map has no exit/rig3d/gantry; first proof of rig is TL3a. Accepted, 3a gates cover it.

## 5. Must-fix (numbered)
1. R1: define `f.done` for cancelled (`state !== "run"`) or specify the print/skip reseed with a stuck-play check.
2. §3: put the owner-ask deviation to the owner explicitly (loss list a-d); optionally keep `from`+`ease` opts; split the single re-add trigger row per feature (+ "owner asks").
Should: `to` redundancy, drop `smoother` from TL1 needs, pg.snap ownership (per-play rig), dtMax low-fps note in §9, trigger-frame check, Off call order, rename `snap`, setProgress-is-new note.
