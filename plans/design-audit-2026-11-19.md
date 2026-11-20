# Design audit 2026-11-19 (plans/ vs docs/adr + glossary)

Source of truth: `docs/adr/*.md`, `v2/GLOSSARY.md`. Classes: PERM = permanent, TC = transient-captured, TU = transient-uncaptured (folded into the ADR named), DUP = duplicate.
Execution status: ADR additions done (7ced14c). Session 3 (2026-11-20): glossary edit, `CODE_SCOPE` change, DESIGN.md/state-map.md trims, ledger ADR# fix, and all "delete" rows removed (34 files; see handoff "Session 3 status"). Rows marked "keep until fixed" (review-2026-11-19.md) remain.

| file | class | evidence | superseded by / why | action |
|---|---|---|---|---|
| plans/adr-lint-baseline.md | PERM | generated linter baseline | - | refresh after scope change |
| plans/adr-sources/decision-ledger.md | PERM | provenance index; ADR# column planned 0021-0030/0032 | 0022 -> 0003, 0027 -> 0007 (merged) | update ADR# column |
| plans/adr-sources/effect-states.md | PERM | input to open state-model ADR | - | keep |
| plans/adr-sources/user-prompts-raw.txt | PERM | raw user text, cited by ledger | - | keep |
| plans/main-handoff-effect-states-2026-11-19.md | PERM (live) | active handoff | - | untouched |
| plans/circuitboard-design.md | PERM | module doc for v2/circuitboard*.js; ADR 0021 links it | - | keep |
| plans/lanes-algorithm-spec-v2.md | PERM | algorithm spec for `planLanes4`; ADRs 0016-0018, 0034 | - | keep |
| plans/research/wave-research.md | PERM | Wave still pending (0024) | - | keep |
| parallax archive: parallax-brainstorm.md, parallax-brainstorm/1-4, research/parallax-research.md, user-intent-parallax-wave-composition.md, demos/* (4) | PERM (archive) | ADR 0010: files kept, revive conditions | - | keep; linter exempt |
| plans/timeline-design/DESIGN.md | PERM | ops/invariants reference; ADR 0001 cites | stale: title "gantt" (0031), "Needs decision" answered (0002, 0005), cubesRotate | trim: link ADRs, drop answered items |
| plans/timeline-design/state-map.md | PERM | state/coverage tables for tests | CONFIRMED block now in 0014, 0002, 0036, 0037 | replace CONFIRMED block with links |
| plans/timeline-design/ code + config (20 files: timeline.js, timeline-rules.js, player.js, src/*, tests, vite/vitest/package) | PERM | live prototype; must comply | - | add to `CODE_SCOPE`; baseline = refactor to-do |
| plans/lanes-algorithm-spec.md | DUP | v1 (lanes3); header says v3; v2 supersedes | lanes-algorithm-spec-v2.md (2026-11-05) | delete |
| plans/parallax-design.md | DUP | self-labeled SUPERSEDED | parallax-brainstorm.md | delete |
| plans/backlog-user-features-2026-11-07.md | TU | B1-B3, B8 backgrounds; parallax revive text | 0021, 0010, 0003 | delete |
| plans/composition-contract.md | TU | offsets contract, user "let's go with it" | 0035 | delete |
| plans/lanes-user-quotes.md | TU | Quotes 1-4: no crossing, anonymous, fills at end | 0034 | delete |
| plans/lanes4-integration-plan.md | TU | 2026-11-07 user decisions: fresh only, visible/hidden params | 0034 | delete |
| plans/lanes4-card-wiring-notes.md | TU | `ln` payload decision | 0034 | delete |
| plans/layout-decisions.html | TU | Share, Seed, Loop, chips, sliders, Wave, Sub-message lane | 0006, 0007, 0023-0028 | delete |
| plans/layout-impl-report.md | TU | smells + guard ideas | 0038 | delete |
| plans/user-request-audit.md | TU | request #22 fade order; status table stale | 0022 | delete |
| plans/timeline-design/main-handoff-2026-11-19.md | TU | stack, no zoom, player rules | 0036, 0037 | delete |
| plans/timeline-design/review-2026-11-19.md | TU | open defects H1 (no remove UI), M3, M4 are work items, not decisions | 0012, 0036 cite | keep until fixed, then delete |
| plans/lanes-context-digest.md | TC | stale lanes3 code facts | lanes4 shipped (0034) | delete |
| plans/lanes-v2-critique.md | TC | questions answered in integration plan | 0034 | delete |
| plans/layout-variants-plan.md, plans/layouts/README.md, plans/layouts/design-1..5 (untracked) | TC | layouts 0-5 rejected | 0007, 0038 | commit once, then delete |
| plans/ux-bottom-dock.md, plans/ux-settings-layout.md | TC | dock rejected | 0007 (live-edit debounce: undecided) | delete |
| plans/main-handoff-2026-11-05.md | TC | header: superseded, stale | 0034, 0001 | delete |
| plans/motion-phases-design.md, motion-phases-critic.md | TC | Phase grammar retired | 0001 | delete |
| plans/timeline-gantt-brief.md | TC | all decisions in 0001, 0005, 0008, 0009, 0011, 0013, 0019, 0020; "snap=no" stale | 0014 (2026-11-19) | delete |
| plans/timeline-design/impl-round5.md, impl-round6.md, tests-round5.md, tests-round6.md, verify-round6.md (tests/verify untracked) | TC | round logs; decisions in 0002, 0032, 0036 | - | commit once, then delete |
| plans/timeline-design/browser-test-2026-11-19.md, -r2.md, -r6.md | TC | evidence logs; result in 0032 | - | delete |

Counts (files): PERM 41 (8 core + 11 parallax archive + 2 timeline docs + 20 code/config), DUP 2, TU 10, TC 23.

## Contradictions (later wins; why)

| earlier | later | resolution |
|---|---|---|
| brief "snap=no" (2026-11-11, 58c1:190) | ADR 0014 (2026-11-19, 0.25 s, Alt) | 0014; user answer e6e1:52 |
| ADR 0009 one row per Chip (2026-11-19 12:37) | Track per Effect (`529f81d` 13:14, `71ee2d8` 13:53) | 0002 wins for rows; 0009 keeps Start field, Append zone, playhead. Edited. |
| ADR 0002 "scope open in DESIGN.md" | state-map CONFIRMED + round 6 (2026-11-19) | per Lane. Edited. |
| ADR 0005 / state-map: tightSpacing blocked after reveal (08:35) | ADR 0033 + accepted defaults (20:19) | later wins; full fix in pending state-model ADR. Noted in 0005. |
| ADR 0020 decode blocks x/y/face (2026-11-11) | defaults: reveal locks face only; decode settles letter by letter (2026-11-19) | partly superseded; why not quoted. Noted in 0020. |
| ADR 0009 vs glossary:94 (Lane Ruler/Playhead) | 0002/0037 | no conflict: per-Lane views, one clock |
| Glossary "Cube: accepted synonym" (2026-11-10) | ADR 0015 (2026-11-19) | ban. Glossary edit BLOCKED. |
| ADR 0028 card-wide Loop vs lanes-panel `loopHold` 2.0 (2026-11-07) | 0028 (2026-11-10) | card-wide wins; panel widget interim |
| ledger ADR# 0022, 0027 | 0003, 0007 | merged, no new file |

## Uncaptured decisions (now folded)

| decision | where it was | ADR |
|---|---|---|
| Share: HTML-link split button, label default, ZWJ bug, Copy JSON permanent | layout-decisions.html Share | 0023 |
| Chips: light sweep, tight spacing, reveal, fade, decode; per-effect options; Wave one effect; empty timeline | layout-decisions.html Timeline, Chip config | 0024 |
| Sub-message Lane replaces `mode2`; transport on Message Lane | layout-decisions.html, impl-round6.md | 0025 |
| Background column contents | layout-decisions.html | 0026 |
| Slider + number box | layout-decisions.html Inputs | 0027 |
| Card-wide Loop, N default 10, top-level keys | layout-decisions.html Seed and Loop | 0028 |
| Drag keeps Track, live move, drop rejection | tests-round6.md, ledger | 0032 |
| Sliding rows: no crossing, anonymous, visible vs hidden params, `ln` one-way payload | lanes-user-quotes.md, lanes4-integration-plan.md, wiring-notes | 0034 |
| Offsets contract, combine table | composition-contract.md | 0035 |
| React island, Vite, Pages, no zoom, test authority | state-map.md, main-handoff-2026-11-19.md | 0036 |
| Player seek/tick semantics | state-map.md | 0037 |
| UI is markup/CSS, guards proposed | user-intent section 4, layout-impl-report.md | 0038 |
| Backgrounds: die dropped, wood | backlog, ledger | 0021 |
| Blank-then-message fade order | user-request-audit.md | 0022 |
| Master seed: die/lock, regenerate, circuit seed retired | layout-decisions.html | 0006 (edited) |
| Parallax revive condition + user feedback | backlog | 0010 (edited) |

## Undecidable (needs user)

- decode vs reveal exact difference; stacking (slide + rotate/wave); which Effects run while message is locked.
- Why 0020 narrowed (no user quote).
- Q1/Q2 Track-per-Effect: user quote not located (glossary and commits only).
- Live message edit (debounce 250 ms, jump to finished): specified only inside the rejected dock.
- ADR 0010 says parallax files "not deleted": archive kept; delete if you read that as "in git history".
- Whether the die background is actually removed from v2 code.

## Blocked (classifier denied; nothing bypassed)

glossary Cube line (v2/GLOSSARY.md), `CODE_SCOPE` in scripts/adr-lint/rules.mjs. Deletions, ledger update and DESIGN.md/state-map.md trims not attempted after those denials.
