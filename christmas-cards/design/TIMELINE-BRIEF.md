# TIMELINE design brief (owner request 2026-11-29)

Goal: audit how time/progress enters each machine today, then design a deep-module animation API (Ousterhout, *A Philosophy of Software Design*: narrow interface, hidden complexity, pull complexity down, define errors out of existence, no pass-through/shallow layers).

## Owner's desired interface (sketch, may be improved)
- `play(machine, {from:.1, to:.2, ease:"smooth", dur:.25})` -> handle. `play(machine)` = 0 -> 1.
- Multiple animations in an array; grouping/overlap/sequence (seq / par / offsets / stops).
- handle: seek, pause, cancel, done.
- Machine contract: minimal, ideally `setProgress(p)`.

## Tasks
1. AUDIT (read `public/*.js`, `cfg.js`, `design/D3.md`, `design/PT.md`, `BRIEF-v4.md`, tail of `WORKING-NOTES.md`): for every machine (heads/print machines, placer, folder, map, plant, engine/gantry, crown, crane, gears, backdrop trains, continue button, origami dispenser; 2D and 3D variants) record: entry point, how time/progress arrives (job clock PT1/PT2, scroll, rAF, CSS), state it holds, 2D/3D/Off handling, tune-panel hooks. Table, telegraphic.
2. BEHAVIOR NEEDS: list behaviors the card needs that a naive `play(from,to)` API would miss. Seed list (extend it): scroll position only triggers, job then runs on own clock to completion; Motion 3D/2D/Off (Off = jump to end state); reduced-motion; Continue button replays/jumps paragraphs; interrupt/retarget mid-animation; scrubbing backward; replay; stateful physics (gantryStep) not pure in p; machines moving the next machine into place (cross-machine dependencies/handoffs); shared clock pause (tab hidden, testing & tuning panel speed multipliers per machine, range .5-2); determinism for checks (fake clock); perf (one rAF, dtMax); phone vs desktop timings; label/tuning overlay reading progress.
3. DESIGN -> `design/TIMELINE.md`: interface, machine contract, what is hidden, how stateful/non-pure machines fit, how tuning/labels/Off/reduced-motion/test clock integrate, error-out-of-existence choices, migration order with one pilot machine, risks, gaps found vs the owner's sketch. Lead with components/interfaces/file ownership/build order (per WORKFLOW.md).

## Rules
- No source code changes. Docs only (`design/TIMELINE.md`, audit in `design/TIMELINE-AUDIT.md`).
- Critics (a separate later agent) must cite facts; cite file:line for audit claims.
- Token budget: audit output telegraphic, <=400 lines; design <=300 lines. Final chat reply <=10 lines (paths + top 5 gaps). Use the honey skill for compression.
- Do not commit.
