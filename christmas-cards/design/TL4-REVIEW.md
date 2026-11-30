PASS (after fixes F1-F3; F5 declined as TL5 decision, kept as should)
# TL4 review (one round; reviewer is not the implementer)
Range: 21168a3..HEAD public/ + checks/ (5a5f967..HEAD only holds map.js 2 lines + machine-height; TL4 code is in 21168a3/75c01d6).
## Trace table
| row | code | check | how |
|---|---|---|---|
| bottomSpace (max over bars, ignore hidden, safe-area) | motion.js bottomSpace | core.check adapter bottomSpace | ran (pass) |
| usable centre enter / bottom counted (owner: buttons) | createTriggers view.bottom | core "bottom UI counted" | ran; mutant bottom:0 KILLED |
| vh-change-without-measure | card.js passes root.clientHeight | core row | ran |
| snap-class-per-stop | bind mark / unbind | core row | ran |
| measure keeps state, mutes Release | measure() muted=true | core "measure keeps the state" | ran; mutant SURVIVED (F1) |
| seed far current (hero) | trigger-core seedTriggers | trigger-core seed-far-current | ran; mutant `true ?` KILLED |
| maxY<0 clamp | targetY | trigger-core row | ran |
| still / print | setMode, before/afterPrint | core "adapter still" | ran |
| map Machine (setProgress, span, no own clock) | map.js | map.check | NOT RUN (no jsdom) |
| measure-animsize | none | none | MISSING (F2) |
| shot-390x844 map fully above bars at Stop | none | none | MISSING (F2) |
| print-still-measure | none | none | missing, [should] |
## Mutation tests (temp copy, reverted)
1. adapter bottom inset forced 0 -> core.check failed 2 (killed).
2. seed-far-current guard replaced by `true` -> trigger-core failed (killed).
3. extra: measure() `muted = true` removed -> core.check ALL PASS (survived, F1).
## Ran
timeline-director 25/25, timeline-invariants 6/6, timeline-still 4/4, trigger-core all, publish 4/4, core all passed, machine-height (Playwright, informational: pages 9 +23px and 10 +19px taller than usable at 390x844).
## Findings
- F1 [must] survived mutant: `measure()` mute is untested (armed:false already covers the checked path). Add a row where armed is true again before rest after measure and a Release-sized jump must NOT fire.
- F2 [must] owner-visible row unverified: spec lists measure-animsize and shot-390x844 (animation fully above the bottom bars at its Stop, incl. page end). Playwright works here (machine-height ran). Add to checks/ and run once for the map (wrapper contains drawn union; map box inside usable view at its Stop).
- F3 [should] `map.at` is dead (map.js never reads C.at; cfg.js:316 key, cfg.js:423 tune group + reload list text, tune.js:10 comment). Remove now (2 lines) or log at TL5/7; a dead knob misleads the owner in tuning.
- F4 [should] K's map stop (restOf on full vh) differs 28 px from the Director's usable centre; unify at TL5 `next()` (note kept). Not blocking.
- F5 [should, TL5 risk] machine-height shows pages 9 and 10 exceed usable view by 23/19 px: containment (bottom of box <= usable bottom) can never hold for them, so they would not enter when bound. Needs TL5 decision (owner Q2 scale-to-fit was "Not now"; maybe shrink or relax tol). Flag to orchestrator.
- F6 [nit] checks/out/smoke.log (250 lines) committed; generated artifact.
- F7 [nit] TRIGGER defaults live in motion.js (unconfirmed); move to cfg.js at TL5 as noted.
## Questions decided
- §4.3 vs §4.7 reseed: DESIGN CALL, not a bug. Implementer's choice (no reseed on measure) is right: resize/address bar would restart a playing machine. Fix = edit §4.7 text to say seed only at first frame and still->false. Do in design, later (TL5 doc pass).
- PENDING_WIRE removed: OK (grep clean, publish passes). No private terms found. No new glossary terms.
## NOT VERIFIED
map.check, map3d.check, smoke-v4 (no jsdom found), three-card/tune/perf, Playwright shot and measure-animsize (do not exist), device/VoiceOver/snap feel, print path in a browser, card.js wiring beyond reading (measure order, renderStill).
## Debate record
(filled below)
F1 must: fixed (reviewer re-ran: no-muted mutant now fails core.check).
F2 must: fixed (map-view.check 6/6 re-run, animsize p0/p1 + 390x844 Stop in usable view).
F3 should: fixed (map.at gone from cfg.js/tune.js, grep clean).
F4-F7: not sent (F4/F7 already noted by implementer; F5 flagged to orchestrator; F6 nit).
No second round. Escalated: none.
OWNER SEES: the map now starts only when it sits fully above the bottom buttons at rest (code counts the button space), but no browser check proves this yet, and pages 9 and 10 are 19-23 px taller than the usable view.

## Implementer outcomes
- F1 fixed: core.check "adapter measure-muted" (y nudged after measure so rest resets; Release up before rest must not reverse); mutant without `muted = true` now FAILS, real code passes.
- F2 fixed: checks/map-view.check.mjs (Playwright 390x844): measure-animsize p=0 and p=1 (union clipped by .map-frame inside figure.map +4px), hero idle, at Stop at rest plays and map fully above bars; screenshot checks/out/map-390x844.png; 6/6 pass. Page-end containment: the map is never the last Stop (clamp row in trigger-core covers the core rule).
- F3 fixed: map.at removed (cfg.js key, tune list, share/reload lists, tune.js comment). tune.check comments still mention it (heavy check not re-run).
- F5 declined as [must]: pages 9/10 are not bound in TL4 and their Stop box (.page 494/550) fits uh 788; only drawn overflow exceeds (+23/+19). Core rule for h>uh (band = tol, enters at the centred Stop, overflow accepted) was unchecked: added trigger-core row h>uh-centre. TL5: narrow +-2 px band relies on snap landing; decide then.
- F4/F7 noted (TL5), F6 left.
F5 should: declined: pages 9/10 unbound in TL4; TL5 decision.
