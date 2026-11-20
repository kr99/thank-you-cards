# Tests round 5: one Track per Effect, multi-Chip Tracks, gantt UI contract

Commit: 529f81d (test files only; src/Timeline.jsx untouched; timeline-rules.js unchanged)

## Decisions
- Q1: Track per Effect, shared across both Lanes. ONE_PER_KIND_SCOPE stays 'lane' (no change needed: same Effect may sit once per Lane, so both Lanes share its Track). Pinned by timeline-rules.test.js "Q1: ...".
- Q2: one Track holds several Chips in sequence. Same-Effect Chips always share that Track.
- Full-16 fixture switched to lettersRotate (REPEATABLE) so it is valid data.

## Testids (component.test.jsx header lists them)
track-<kind>, start-<id>, slider-<kind>, chip-<id>, bar-<id>, handle-start-<id>, handle-end-<id>, ruler, playhead, controls, palette, append-zone. Labels: "start <id>", "play", "pause", "loop", "add <kind>", dialog confirm/cancel.

## Results (vitest, 34 tests)
- Pass 22 / Fail 12. Node suites not run this round.
- RED (structural):
  - Timeline rows: render chip / start field + bar on its Track slider
  - Timeline rows: Append zone / drop target after the latest end across both Lanes
  - Timeline rows: 16 chips / palette disabled
  - Timeline rows: blocked kind / disabled with reason
  - gantt structure: one Track per Effect, shared across both Lanes
  - gantt structure: same-Effect Chips sit in sequence on one Track
  - gantt structure: Start field sits inside its Track row, aligned at row left
  - gantt structure: Chip has start and end handles inside its slider
  - gantt structure: Palette lists one +Effect button per Effect
  - drag: release / Chips on the Track re-sorted by start (depends on slider-<kind>)
  - player controls: add 17th chip / refused, message (palette)
  - player controls: add second blur same lane / refused (palette)
- Green: behavior tests (drag, typed start, rebase, Esc, play/pause/seek/loop, ruler, playhead).

## Notes
- Attribution: commit trailer uses "Claude Opus 5.5" per the parent brief. The system attribution says "Claude Haiku 5.5". Confirm; amend is one command if Haiku is wanted.
