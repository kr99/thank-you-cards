# Handoff: effect state model + ADR compliance (live; updated 2026-11-20)

Resume: read this file. Skills: kr:orchestrator, grill-with-docs, tdd, honey.
Shell: prefix every command with `rtk ` (agent-contract hook rewrite otherwise blocks auto mode; agents' shell calls fail otherwise).
Transcripts (user msgs = design input): `C:\Users\kimba\.claude\projects\C--projects-thank-you-cards\` 40597dd4-78ab-4fe9-8ad4-e9ebff59497a.jsonl, d6681c6b-e798-4127-8b85-e551076e6327.jsonl.

## State (links, not copies)
- Local commits, not pushed (agent-made; git author is Kimball, trailer Opus 5.5). 2150ba7: deleted 34 audit-marked plan files (user: "fold-and-delete step: yes please"), trimmed DESIGN/state-map to ADR links. d6ac81e: wrote resolutions file. Design: `docs/adr/` (0001-0038; gaps 0029/0030 = check ledger), `plans/design-audit-2026-11-19.md`, `plans/undecidable-resolutions-2026-11-20.md` (evidence + confidence per item), `plans/adr-sources/decision-ledger.md`.
- Linter: `node scripts/adr-lint.mjs [--counts]`; self-test `node --test scripts/adr-lint.test.mjs`. Scope v2/ + docs/adr (user 2026-11-20: ADRs yes, temporary design files no; clean them up when done). Baseline 608 violations = refactor to-do: `plans/adr-lint-baseline.md`.
- Tests: `plans/timeline-design/requirements.test.jsx` has 4 describe blocks exist (parallax, revealMsg left, slidingLanes repeat, ordering); 3 red recorded (parallax present, slidingLanes repeat blocked, +1 unnamed). Ordering test "tightSpacing after reveal is refused" encodes ADR 0005, contradicts 0033/item 1; fix when state ADR lands.
- ADR 0004: 16-chip cap = inherited guess.

## Decided, not acted
1. Effect state (user "I agree with answers 1-6" 2026-11-20 03:18, 40597dd4; answers 1-6 table lives only in transcript, details below are those agent defaults; user corrected row 5: "state per *message*"): per **Message** (not Lane). reveal locks face only; decode = reveal but letters settle one at a time; fadeDice one-way, only dice->flat switch; lettersRotate = diceRotate setting; tightSpacing exclusive of dice shape, not of reveal (ADR 0033 beats 0005). -> agent plan (not user-stated): write state-model ADR superseding 0005; fix Lane-for-state in glossary/ADRs/code.
2. Rename cubes -> dice in code (user: "cubesRotate->diceRotate", ADR 0015). Share key `cubes` -> `dice`, no compat: USER decided (2026-11-19): "v2 is already breaking things, and is not released. So this is OK."
3. v1 stays supported in own folder, exempt from compliance.
4. Repeatable in one Lane (user 11-20 00:07 "I can add slidingRows/slidingLanes in multiple times"; rest = default row accepted at 03:18): only slidingRows/slidingLanes; others one per Lane.
5. Parallax: remove from code (test requires); keep archive (ADR 0010).
6. Review `plans/timeline-design/review-2026-11-19.md`: audit says fix H1 (remove-chip control, user-wanted), M3, M4, then `git rm` it. H2 (CI skips node tests) = agent default, not user-decided.
7. Rename `docs/adr/0014-snapping.md` -> `0014-snap-magnetic-0.25s-alt-off.md` (+ DESIGN.md link). All ADR names need semantic labels.
8. Cosmetic: v2/circuit-bg.js:448 "die inner fine grid" comment.
9. Rejected-drop feedback committed 335c5a7; not seen in Chrome. Demo GIF never saved (target `plans/timeline-design/demo-2026-11-19.gif`; gif_creator records only on computer/navigate actions; palette drag needs real DragEvents).
10. User asked tests: parallax removed, drag revealMsg left, add slidingRows/Lanes repeatedly, ordering after drop/drag (tightSpacing vs reveal etc). All four exist (see State).

## Open questions for user (defaults in undecidable-resolutions)
- Stacking slide + rotate/wave: default allow, combined by ADR 0035 step.
- Face effects while locked: default transient allowed, permanent blocked.
- Live message edit: 250 ms debounce, jump to finished (never user-approved).
- 16-chip cap: user said "may have to be relaxed"; no data. Relax? Needs URL-size test (ADR 0004).
- TERM-PHASE linter noise: proposed glossary "motion phase", narrow rule to retired Phase boxes.

## Next steps (order)
1. DONE f8f39b9 (`plans/lint-zero-rules-check-2026-11-20.md`, baseline 658). Open risk: `HISTORY_ALLOW` whole-line exemption may hide violations.
2. DONE 5db985f (ledger: 4 passes, last 0 new; conflicts C1-C7 at ledger bottom need user). ADR text lint=0 (28dfe24); 0014 name pending user (A handoff name vs B agent name), stale `0014-snapping` links. v2 rename agent BLOCKED (Bash denied by rtk hook rewrite); not started. Was: Finish ADR mining: subagent jsonl (167), pass 2 with new terms, cubes->dice original source; loop until a pass finds 0 new.
3. State-model ADR + Lane->Message terminology.
4. Tests (agent A) then impl (agent B, separate) until linter = 0 and suites green (vitest, timeline-design, v2).
5. Ordering lint checks after state ADR.

## Pending skill (not acted), user's words verbatim
"I need a handoff wrapper skill. kr:handoff needs to become a skill that wraps and overrides some of the matt pocock skill. When run locally it needs a different mode than in the cloud sandbox mode. It always needs to create the handoff but not in tmp, it always needs to double check after the file creation for uncaptured decisions, especially e.g. where confused before. It always needs to track decisions not acted on yet (extending or editing existing handoffs), and to cull the handoff of context that has been acted or decided upon and is no longer needed. The two phase pass with gap analysis should iterate with more detail (smaller chunks to think about in each substep) until nothing more is found. Use my wording or very close to it, clarified and capturing my intent no more no less. Actually, just apply this approach right now to the handoff so far, to be sure it is complete."

## Standing user intent
- "I don't want to have to review/approve things a second time. Do the work to figure out what superceded what and why."
- Permanent design files comply + minimal, non-duplicated; transient ones cleaned up.

## Deferred
- handoff-protocol skill fixes (no editable source; diagnosis in d6681c6b last agent report). User: "forego updating the handoff skill at this time." (reason: handoff-protocol "ended up with a LOT MORE duplication"). Revisit only if user asks.

## Pass log
- Pass 1: capture, whole handoff + audit + resolutions; rewrote, culled done items (commits, session status).
- Pass 2: gap check per user message (~20 msgs, one decision each); +4 new (items 9, 10, 16-cap question, 0029/0030 gap).
- Pass 3: per decision re-check vs resolutions file; 0 new.

## Review 2026-11-20
- (a) item 2 no-compat: marked agent inference.
- (a) linter scope timeline-design code: marked agent inference vs user "v2 only".
- (a) item 1: answers 1-6 are agent defaults the user accepted; state ADR = agent plan.
- (a) item 6 H2: marked agent default.
- (b) skill quote: added user's omitted tail (wording instruction + apply-now).
- (b) added Standing user intent; added 2150ba7/d6ac81e authorship + deletion note.
- (c) "do not pursue" -> user's "forego ... at this time".
- (c) item 10 / tests line: 4 test blocks exist; ordering test contradicts 0033.
- (d) none found. Verified OK: hashes 335c5a7/2150ba7/d6ac81e, TERM-PHASE open, 657 baseline.
- Fix (manager): cubes share-key rename IS a user decision (quote on line 15); review agent missed the mid-turn reply.
