# FACTCHECK: HANDOFF-TIMELINE.md + docs/adr/*.md (2026-11-29, independent checker)
Sources: repo files at check time, git log/status, owner-quotes.md (session scratchpad, not in repo). No commit.

## Runs
- timeline-director.check: 23/23 PASS. core.check: all PASS. publish.check: 4/4 PASS (PG1 passes via PENDING_WIRE exemption).
- git status clean; HEAD 573275c; TL1 commit 11cd609 22:24:43 UTC confirmed.

## Claim table (summary)
| area | claims | OK | fixed | UNVERIFIED |
|---|---|---|---|---|
| file paths exist (design/, docs/, checks/, copy/, WORKFLOW, HARNESS, BRIEF-v4) | ~40 | all | 0 | 0 |
| line cites TIMELINE.md/CONTEXT.md/WORKFLOW.md/HARNESS/checks | ~70 | all | 0 | 0 |
| line cites in public/*.js | ~30 | 28 | 2 | 0 |
| counts (lines, checks, scripts, names=18) | 8 | 5 | 3 | 0 |
| state (review exists, uncommitted mods, PG1, copy/, checks/out) | 7 | 2 | 5 | 0 |
| OWNER-STATED labels | 14 | 11 | 3 | 1 |
| ADR statuses | 6 | 6 | 0 | 0 |

## Corrections made (in place)
1. Handoff §2: timeline.js 126->130 lines, check 151->162; check count 22->23 (24 `check(` greps = 23 + the definition).
2. Handoff §2: "TL1-REVIEW.md NOT PRESENT" -> exists, REVISE (small), fixes in 573275c; re-review UNVERIFIED.
3. Handoff §2: "tracked files modified uncommitted" -> git clean, all in 573275c.
4. Handoff §2/§3/§4/§8: "PG1 fails until TL4" -> passes via PENDING_WIRE (publish.check.mjs:60); remove at TL4. PG1 cite :59 -> :61.
5. Handoff §2: file-name deviation timeline-director.js -> RESOLVED (TIMELINE.md:118 now timeline.js).
6. Handoff §3: checks/out/ "UNVERIFIED if present" -> present.
7. Handoff §6: Off/reduced motion removed from OWNER-STATED list: no owner quote; TIMELINE.md:177 calls mode handling design choice. "SIMPLE interface" cited to the nearest real quote.
8. Handoff §6: "verbatim owner wording not in repo" -> owner answers were multiple-choice labels (listed).
9. Handoff §8: "designers invented (owner: only if needed)" was wrong: owner said "Sure if needed" (TIMELINE.md:171 says so). Reworded.
10. ADR-0001, -0002: provenance labelled OWNER but cited glossary text (CONTEXT.md:43, :6); added raw owner quote, labelled glossary wording.
11. ADR-0003: plant.js:313-315 is a velocity-driven pressure lag, not a p-chase: replaced by map.js:165-166. Status clarified: only speed-in/duration-out/hidden smoothing is owner; no ease/dur/per-machine keys is design choice (G16).
12. ADR-0004: backdrop.js:144 is gear SVG, not velocity integration: cite reduced to :540-547.

## Embellishment check (owner quotes)
- No owner-stated claim exceeds quotes except: Off/reduced motion (fixed, #7); ADR-0001/-0002 "OWNER:" lines were glossary paraphrase (fixed, #10).
- "Release up reverses / down at >=5x": quotes support (reverse paraphrase + "like 5x or more speed").
- "Continue goes to the next animation and starts it": verbatim.
- "speed multiplier is probably the thing" is tentative; ADR-0003 status notes it.

## ADRs added (criteria: hard to reverse, surprising, real trade-off)
- 0007 reload end-state: YES (owner-visible, real trade-off). 0008 `at`/overlap removed: YES (contradicts CONTEXT.md:30 wording; owner chose A).
- Skipped: Continue = plain next Stop / nothing at card end (trivial, reversible; §6 + TIMELINE §9.8); `then` natural-completion-only (small reversible semantics, TIMELINE.md:27). Judgment call.
- 0007 "alternatives rejected": the option list shown to owner is not recorded; marked UNVERIFIED in the ADR.

## UNVERIFIED
- Off/reduced motion as owner-stated (CONTEXT.md:50, TIMELINE.md:6 "OWNER" label): no quote. Outside my edit scope; owner/designer to confirm or relabel.
- Fresh re-review of TL1 fixes happened.
- Per-script JSDOM_DIR list (handoff §3), heavy/3D checks not run (skipped slow shots; not re-run).
- "Honey skill skipped by designers" (relayed, no repo evidence).
- CONTEXT.md:30 vs `at`; TIMELINE.md cites card.js:358 for Off->on (line 358 is a closing brace; not rechecked in context, out of scope).

## Privacy grep (case-insensitive, all files under christmas-cards/, counts only)
- Term 1: 0 files. Term 2: 2 files (internal docs HANDOFF.md, BRIEF-v4.md; 0 in public/, 0 in HANDOFF-TIMELINE.md, docs/, design/). Term 3: 0. Term 4: 0.
- Internal docs may name terms per WORKING-NOTES/BRIEF-v4:144 rule; public/ clean. Not touched.
