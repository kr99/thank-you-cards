# TL5 impl notes (delta only; built, awaiting review; checks NOT all green, see Open)
Files: public/{card,continue,motion,cfg,trigger-core}.js; checks/{core,smoke-v4}.check, fixtures/seams/continue.js.
## Choices (DESIGN-level, unconfirmed)
- Page Machine: q 0..1 over T+exit (span = |b-a|*(T+exit)); motion.js `pagePose`, `pageSpan`; lift stays scroll-driven (`stepLift`, `liftOf`; TL8 moves it). A seek write (no dt) lands the lift caught; a natural end eases it.
- Stop box = `.page` box (pg.box), bound el = the sheet (`.stop`/snap class sits on the sheet; sheet vs page centre not measured: check on device).
- F4: Continue and setStill use `stopY` (usable centre), same fn as the triggers; K's full-vh stop is gone.
- F5: pages 9/10 DO start: their Stop box (494/550 px) fits the usable view; the 19-23 px drawn overflow (rig beyond the page box) is accepted, not scaled (owner Q2 "Not now"). OWNER-LEVEL: owner wording "machines in view" is not met for those 19-23 px; flag.
- F7: TRIGGER moved to cfg.js `trigger`, still DEFAULT/unconfirmed (re-exported from motion.js).
- Continue = `td.next(onArrive)` in motion.js: plain next Stop, glide Machine from continue.js `glideOf` (drift cancels via onDrift), arrival counts as rest, retarget on a second press, Off = instant seek. At the end: nothing; "Back to top" text, host.stops/start/replay/tick, K `nextStop`, `stopsOf`, `stepState/seedState/pOf/jobP/jobDrop/startsAt/triggered`, cfg `play.at/lead`, `core.stopEps`, `cont.ahead` removed. Late-restore window kept only to reset the eased scroll.
- Plain-next side effect: pages clamped to the same maxY at the card's end are not reachable by Continue (target not > y+tol); they enter by position.
- A play's start frame writes p 0, so a seeded/entered page shows "idle" (knob "Print") for one frame.
## Open
- Not green: smoke-v4 S1 (page 1 already done when Continue arrives, test order), S4 (s.host.replay), 7 jump (partly visible page above not "passed" -> idle: test expectation), R1, 11b REST wait; fixtures/cont/continue.js and continue.check Part D/U (U1, U1b, U7, D*) and pt.check J1/J3/J4 still use removed APIs: NOT rewritten. tune.check expects core.play.lead. No Playwright run (map-view page Stops), no three-card.shot, no p=0 paper frame check.
