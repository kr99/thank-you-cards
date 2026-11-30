# TIMELINE-D-decisions: §9, §10, owner corrections log (moved from TIMELINE.md r13; §11/§12/r9-r13 critique-response tables dropped, in git history; see DECISIONS-TIMELINE.md). Read only if cited.

## 9. Open choices (PENDING = owner default given; DESIGN CHOICE = designer)
1. dt to machines: optional `setProgress` arg (recommended) vs injected `ctx.dt` vs CSS. DESIGN CHOICE.
2. Snap mechanism and `breakAway`/`flipPx` values: CSS proximity + observe-only (recommended), prototype-gated (TL3). DESIGN CHOICE.
3. ~~"Next" = nearest not-DONE~~ -> plain next Stop below current y (OWNER wording; R7§4 rows 3,4). Closed.
4. DONE + enter/Release does nothing (vs re-un-print). DESIGN CHOICE, owner confirm.
5. Speed after a flip: PLAYING 1, FINISHING RELEASE. DESIGN CHOICE.
6. Mid-carry reverse of a page: carried machine ghosts out. DESIGN CHOICE, owner confirm (G5).
7. Page lift becomes trigger Segment (visible change). OWNER CONFIRMED 2026-11-29 (migrates last).
8. **(a) Continue at the card's end: stop, do nothing. OWNER CONFIRMED 2026-11-29.**
9. **(b) On reload/scroll restore/back-forward: passed machines start in END state, current starts normally. OWNER CONFIRMED 2026-11-29.**
10. Systems vs Machines rule and gantry as System. DESIGN CHOICE (resolves C§4 vs G5 in G5's favour: gantry reads history/y data, not p).
11. User input/visibility cancel of the scroll segment, K carry-over. DESIGN CHOICE (existing behaviour).
13. **DESIGN CHOICE, owner confirm**: (i) "duration query only if needed (not needed)" and (ii) "Off: Continue still scrolls to next, instantly" were relayed, not in CONTEXT.md; (iii) `at` removal narrows CONTEXT's "overlapping". OWNER CHOSE A 2026-11-29 (keep removal, 18 names; overlap added later only if a caller needs it). Options were: **A** keep removal, 18 names; **B** `overlap` seconds key on `then` (negative offset, 19 names); **C** `at` (seconds after group start, 19).
14. DESIGN CHOICE, owner confirm: enter needs rest + box centre in `enterFrac` band; REVERSING-at-p0 -> IDLE and re-entry replays; Continue never glides to top.
15. **OWNER-STATED visible behaviour (2026-11-29, verbatim)**: "The animations happen just outside view because of buttons and things. Make sure the machines are in view for the animations, and be sure to count the space of buttons at bottom and the animation size." Realised by §4.1a. Mechanism (measured fixed bottom UI, CSS-sized wrapper, one target fn) is DESIGN CHOICE. **Owner questions (r13: Q1/Q3 = DEFAULT chosen under owner delegation, revisable; Q2 moot, Q2a "Not now" OWNER CONFIRMED):** Q1 the buttons sit bottom-right only; count the full width (recommended, conservative) or only when the machine overlaps the buttons horizontally? Q2 OWNER-STATED (r12, verbatim): "If a machine is too big, I want to scale it down to fit until the paragraph page lifts up to view (and see it in normal size). Hopefully this is unnecessary and not even having to be implemented. But it's a future design consideration if it comes up" = Variant B (scale-to-fit), CONDITIONAL and DEFERRED: only if design/MACHINE-HEIGHTS.md shows a real problem for the printing animation (owner: "Make sure it's a real problem for the printing animation, not page lift."); else not implemented. Variant A declined. UNCLEAR, asked not guessed: Q2a what threshold counts as a "real problem" (MACHINE-HEIGHTS.md: only landscape 844x390 flagged)? Q2b exactly when does "until the page lifts up to view" end (TL8 Segment start, or page in view)? Q2c does the scale apply to the rig only or the whole animation extent? Q3 Gantry/Systems are excluded from animation size and may still sit under the buttons: include them? Default in force: Q1 full row (both bars always count).
12. CONTEXT.md holds glossary only; the 4.2 table lives here, not there.

Terms (r10): no new glossary term; "usable view" and "animation size" are plain words (owner: "animation size"); "extent" dropped. NOT in CONTEXT.md unless the owner wants a term.

## 10. Reviewer decisions
| item | verdict | why / evidence |
|---|---|---|
| C must-fix 1 / V2 still | ACCEPT, extended (G2, G10, E2) | still = each play writes `to` once; bound machines end state; scroll segment = seek; "cancel, not finish" deleted |
| C must-fix 2 durations | ACCEPT | backdrop.js:260 cap, :325 stage with cfg.js:178 floor, placer.js:86 reach cap (verified in source); §3 |
| C must-fix 3 `at` | ACCEPT; DECIDED remove | §1 |
| C must-fix 4 names | ACCEPT; DISPUTE `stop.y derivable` (G4) and keep `measure` | boxes from cached measure (card.js:116), not per-frame rects; 18 names |
| C must-fix 5 shadow p | ACCEPT | single Director record; `then` not polling |
| C must-fix 6 E1/E3/E4/E7 | E1 widened (G3), E3 ACCEPT, E4 ACCEPT, E7 REJECT (G1, G13: Continue goes to next; knob replays) | §4 |
| C must-fix 7 option A, gantry split | option A ACCEPT; "gantry pure in p" REBUT (backdrop.js:276-330, history state); gantry = System | §5 |
| C snap | ACCEPT no JS resistance; G9 narrows to `proximity` | §4.5 |
| G1-G5 must | ACCEPT | §4.4, 4.7, 4.3, 4.1, 5 |
| G6 one Stop = one composite Machine | ACCEPT | §2 |
| G7, G8, G10, G13, G17 | ACCEPT | §4.3, 4.2, 4.7, 4.4 |
| G11 build table, G12 baseline | ACCEPT | §8 |
| G14, G15, G16, cut lead / HELD / per-machine speed keys / r5 appendix | ACCEPT | removed; appendix moved to TIMELINE-HISTORY.md |
| R7 must-fix 1-7 | ACCEPT all; verified: CONTEXT:50 lacks Off-Continue, CONTEXT:23-30 lacks duration-query; r7 :25,:27,:64,:76 were the defects | §1, 4.2-4.4, 4.7, 8.1, 9 |
| G15 invented "(owner: only if needed)" | PARTLY: it IS an owner statement this round ("duration query only if needed (not needed)"); r6 had it uncited; now cited in §0 | |

## Owner corrections log (earlier wrong statement, then the correction)
- (a) ~~machines are pose-setters only, no easing~~ -> machines can be set to specific points and may understand easing / smooth transitions (owner: "Machines can understand easing, or rather smooth transitions.").
- (b) ~~timeline owns easing (`ease` option, `smoother` in the timeline)~~ -> the orchestrator does not care how easing works (owner: "the orchestrator should not really care or understand about HOW easing works at all"); `ease` and the curve library removed from the timeline; smooth lives in the machine (§1).
- (c) ~~mode / hidden-tab / reduced-motion / Continue are the orchestrator's by owner rule~~ -> design choices, not owner rules (§1b D3); only the hidden-tab pause itself is an owner decision.
- (d) ~~stepState is the trigger layer; two-module split (owner hard rule)~~ -> design choice; the owner only says the orchestrator handles scrolling and triggers; the timeline/trigger-layer split is optional (§1b D2).
- (e) ~~16 names~~ -> 18 including `dtMax` and `fresh` (r4 critique), and 19 after r5 (`ease` dropped, step keys `m` and `all` added; §1).
- (f) ~~scroll drives progress / scroll-position-controlled playback~~ -> triggers only: the TimelineDirector watches scroll and click; a trigger starts or redirects a segment; scroll never sets progress (CONTEXT; §4-§5).
- (g) ~~timeline `ease`~~ and ~~duration as a parameter (`dur`)~~ -> speed multiplier in, Duration out (return value `h.duration`; machine knows its natural duration via `span`) (§1, §3).
- (h) ~~tween~~ -> segment.
- (i) ~~orchestrator / timeline module~~ -> TimelineDirector (also ~~stepState trigger layer~~ -> `bind` trigger state machine).
- (j) ~~easing/smoothing as a timeline concern~~ -> Smoothing is machine-owned and hidden (already (b); now a glossary term).
- (k) ~~r6 interface of 26 names (t, dt, fresh, dtMax, elapsed, at, stop{y,breakAway}, click)~~ -> 18 names (§7); clock internal; `at` removed; `click` replaced by global `td.next()`.
- (l) ~~Continue is a per-machine `bind({click})`~~ -> Continue is one global `td.next()`: "goes to the next animation and starts it" (OWNER); at the end of the card it does nothing (PENDING).
- (m) ~~still: ranged plays write nothing / cancel, not finish~~ -> no motion, every play and bound machine writes the end state once; Continue still scrolls, instantly.
- (n) ~~`at` = 3 meanings (segment delay, view threshold .95, Offset)~~ -> removed; threshold is cfg `enterFrac`.
- (o) ~~backdrop.js:260 a duration; placer vmax a speed; gantry stage.T a separate caller; `speed.<machine>` tune keys over vmax~~ -> :260 and placer.js:86 are distance/position caps; cfg.js:178 is the :325 floor; no speed keys, never wired to vmax (§3).
- (p) ~~every machine starts IDLE; no seed or transit rule~~ -> seed rule (§4.7) and transit/rest rule (§4.3).
- (q) ~~JS wheel/touch resistance recommended for Stop hold~~ -> CSS proximity snap plus observe-only Release, prototype-gated (§4.5).
- (r) ~~gantry and flywheel as Machines or "pure in p"~~ -> gantry and velocity integrators are Systems (§2, §5); `lead`, HELD, r5 appendix removed.
- (s) ~~Director shadows machine p; callers poll `h.state` for done~~ -> single Director record; `then`.
- (t) ~~`then` runs for a superseded parent; Next = nearest not-DONE; one flip speed; enter only at a reached Stop~~ -> `then` on natural completion only; plain next Stop; explicit flip rows; enter by band at rest (r8).
- (u) r9 owner statement (visible behaviour): the animations were happening just outside view because of the buttons; machines must be in view for their animation, counting the bottom buttons' space and the animation size (§4.1a, §9.15). Earlier design used full `vh` and the `el` box only.
