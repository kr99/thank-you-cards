VERDICT: REVISE
# TIMELINE critique r2 (fresh critic; docs only; 2026-11-29)
Read: BRIEF, TIMELINE r2, AUDIT (§8), CRITIQUE r1, WORKFLOW; checked vs public/*.js. Lenses: codebase-design (depth/seam), Ousterhout. Honey-compressed. Tags [must]/[should]/[nit].
Overall: r2 answers r1 well and is much narrower. REVISE for 2 real behavior holes (3D redraw key, tune T) and 3 places where r2 breaks its own "only what an audited caller uses" rule. All small edits; no re-architecture.

## 1. r1 responses (10) verified
1 gantry p: SATISFIED. `END*clamp01(min(h.value,T)/T)` = playP (motion.js:24: `end` at T, flat through exit); card.js:254-255 builds plays; backdrop.js:245-248,306-315 keys on p/t0. Golden in TL3. (Caveat M2: T must be a snapshot.)
2 Promise->sync: SATISFIED. motion.js:47 is the sync play->printed; `f.done` replaces it; :45 skipped-past path stays. Cancel owners listed (need 8,22,23). Replay order matches card.js:280-286 (rebuild is first today; r2 puts cancel before it: correct).
3 dedupe: SATISFIED. card.js:96 (labels redraw), tune.js:129 `live->redraw`, card.js:326 verified. Caveat: TWO redraw hooks (card.js:96 labels, tune's), §5 names one; update both.
4 Off: SATISFIED. cancel not finish; renderStill (card.js:321-331) sole writer; rAF stopped :220; backdrop freeze draw-side backdrop.js:531-538 (hold/halt/`s = live`) verified. Single writer holds: renderStill never calls the rig, map `update f.still -> paint(1)` (map.js:197).
5 pilot ownership: SATISFIED. map.js:198-199 uses stepState(t:mt); legacy fns kept until TL3 (card.js:21,253-254, map.js:156,199 still import pOf/stepState). core.check imports stepState/pOf/playP (core.check.mjs:3,169,215): additive `f.done` leaves them green.
6 K: SATISFIED. continue.js:139,141-143 (drift, tau clamp, readback) stay in K; order card.js:206<209 verified; TL5 check "must".
7 width: PARTIAL. Groups/cues/thunks/live/meta/tag/seek/pause/Promise gone. But cut standard not applied to what remains (M3). Count "11 names" is wrong: createTimeline, advance, t, dt, play, drive, still (7) + value, t0, state, cancel, finish, onDone (6) = 13, plus 5 play opts.
8 wall clocks/checks: SATISFIED. restoreBy card.js:105,246,448; puffGate backdrop.js:544; frameNow card.js:223 all verified; backdrop.check frame seam kept (backdrop.js:546 fallback `gt += dt`).
9 last-p memory: SATISFIED (dropped; rig holds the one copy).
10 seek purity/p*dur: SATISFIED-with-rebuttal. Seek has no caller (grep: no scrub in public/*.js; replay = rebuild card.js:280-286). Seconds plays fix p*dur. Rebuttal has evidence.

## 2. Audit §8 spot-check (14 checked; 13 exact, 1 off by one)
OK: card.js:254-255 plays; motion.js:24 playP, :45 skipped, :47 play->printed, :54 pOf exact 1; card.js:96, :314-318 restartParts (no still branch), :326, :280-286; tune.js:129; backdrop.js:531-538, :544 puffGate, :545 `gt` (r2 also cites 546 for the gantryStep line, fine); continue.js:115-118 retarget, :138-146 K; card.js:105,246,448 restoreBy; :220 stop, :223 frameNow; map.js:143 exit:0, :152 mt, :156-157, :164 paint, :198-199; rig3d.js:128,147; labels.js:239; placer.js:430; card.js:416-419 print.
OFF BY ONE: continue.js:108 "Off = jump": the `host.still()` test is :107 (:108 is `nextStop`). Cosmetic [nit]. Also TIMELINE §6 says reseed card.js:357; that line is `if (!v) {...start()}`, `if (v) renderStill` is :356. [nit].

## 3. Ousterhout / codebase-design
Deep: createTimeline+advance+play hide clock, dtMax, fresh, exact-end, handle lifecycle; `advance(ms)` is a real seam (card rAF vs test clock); play-in-still = sync no-op defines an error out. Deletion test holds.
Shallow / special-purpose (what remains after the r2 cut rule):
- [must] M3 below: `from`, `onDone`, ease names `in/out/smooth`, `finish`, `halt`, `drive` have no audited caller in r2 itself. Only callers of play are page rig and map, both `{to:D,dur:D,ease:"linear"}` from 0 (§1, §2, §8). `from` existed for K retarget, but K is now a System. `onDone`: card polls `h.state` (need 1,20). `finish` only for skipped-past (need 22), which is redundant: card.js:254 draws a printed page via pOf=1 and jobP, so the final pose is written by draw anyway.
- [must] `drive` vs `play` split: not justified. Plays take a machine and a duration; `drive` is a one-caller callback list (K). K needs only dt: card can do `tl.advance(now,fresh); cont.step(tl.dt)` before ys easing (same order as card.js:206,209). `halt` is redundant: setStill->measure()->`cont.cancel()` (card.js:128) and beforePrint (:417) already stop K. Recommend cut `drive`/`halt`/System contract; K gains `step(dt)` instead of `tick(now)`. If kept, name a second caller. Saves 2 names + a contract + a TL5 ordering check (order is plain code).
- [should] Seconds-play special case ("when linear and to-from===dur, no divide") is a hidden branch keyed on argument equality: callers cannot see which maths they get. General form is already exact: `rate=(to-from)/dur` computed once (=1 exactly), `v=from+el*rate`, clamp to `to` at dur. One rule, no special case; drop the paragraph.
- [should] `h.t0` = identity+ordering key for gantry only; fine, but say so (leak is minimal and named).
- [nit] `tl.t`/`tl.dt` public: callers = gantry `frame.gt` and K/ys dt; justified.

## 4. New risks from cuts and changes
R1 [must] 3D redraw key. rig3d.js:128 `stateOf = ${pg.p}|${pg.md}|${pg.drawn}`; today md = jobDrop (card.js:254) and p flat through exit (motion.js:24). r2 moves drop into the rig (§2); if card stops computing/storing `pg.md`, the GL machine exit (drop) never redraws (p constant, md frozen). Fix: card keeps `pg.md` (rig exposes `drop`) or stateOf reads rig; add to TL3 gate (three-card.shot after play + during exit).
R2 [must] tune T. Need 14 says duration is fixed at start, but the rig as specified computes `ph=phasesAt(jobP(s))`, `drop=clamp01((s-T)/exit)` and `rig.repaint()` re-applies last s after a live edit (§5), all reading live `play.T` (motion.js:24,66). Mid-play T edit then jumps the pose and the end time disagrees with ph. Decide: rig snapshots T,exit,END at play start (and gantry `min(h.value,T)/T` uses the same snapshot); repaint uses the snapshot while running, live cfg when idle/done. Then "edit applies next play" is true; the "read play.T inside set" alternative in need 14 should be deleted (contradicts default).
R3 [must] `advance(now,fresh)`: card.js:207 zeroes dt when `!primed || fresh`; `primed=false` is set by resetMotion (:221). r2 passes only `fresh`. Spec: card passes `fresh || !primed`, and ys easing uses `tl.dt` (single dt) not its own computation, else two dt sources return (r1 C-clock problem).
R4 [should] print: handles stay "run" across print; afterPrint (card.js:421-428) -> restartParts (`pg.key=""`) + measure + start. Today wall t makes jobs jump to end on resume; r2 resumes mid-play after renderStill painted final pose. Specify: beforePrint cancels/finishes plays, afterPrint calls `rig.repaint()`; add check.
R5 [should] trigger frame. Today the frame a page starts draws p=0 at f.t (card.js:251-259). r2 `play()` is called from draw after advance; say play() writes `setProgress(from)` immediately (else first frame draws old pose). Also replay/start path sets `st.t0=NaN` filled in draw (card.js:251,285): list as a second start edge.
R6 [should] Off cancel vs renderStill: ok, but `pg.st.state` stays "play" while handle is cancelled; leaving Off reseeds (card.js:245-248, :356-357) so safe; add check "setStill(true) mid-play; setStill(false): no stale `pg.h` write, state reseeded".
R7 [nit] Cuts seek/pause/done: safe, no caller found (public/*.js, labels.js:239 and tune read h.value only). Re-add triggers present.
R8 [nit] pt.check J within 1e-9: accumulated clamped dt differs from `t-t0` on real clocks; fine only on exact-binary fake clocks as stated; keep the "exact at end" gate.

## 5. Migration order
TL1->TL2 (map pilot)->TL3->TL4->TL5->TL6 is sound; pilot has no exit/drop/rig3d/gantry, so it proves clock+state only; the risks R1/R2/R5 first appear in TL3, which is the largest step (rig + gantry p + md + legacy deletion + cfg core.play). [should] split TL3: 3a rig + gantry p + 3D key (legacy fns kept), 3b delete legacy. TL4 before TL5 fine. TL2 check list complete (core.check, map.check, pt.check J, TM1-TM4).

## 6. Must-fix (numbered)
1. R1: `pg.md`/drop reaches rig3d.js:128 stateOf; add 3D exit check.
2. R2: snapshot T/exit/END at play start; delete "read play.T in set" alternative; repaint uses snapshot.
3. M3: apply the r2 cut rule: cut `from`, `onDone`, `finish`, `halt`, unused ease names (or name callers); decide `drive` -> `cont.step(tl.dt)` (recommended) or add a second caller; fix name count (13).
4. R3: `fresh || !primed`; card uses `tl.dt` for ys.
5. §5: update both redraw hooks (card.js:96 labels, tune).
Should: R4 print resume, R5 trigger frame + replay NaN edge, R6 Off check, seconds-play rule (rate), split TL3, cite fixes (continue.js:107, card.js:356).
