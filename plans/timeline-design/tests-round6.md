# Tests round 6: per-Lane timelines, live drag, palette drag-in

Commits: 8521ce1 test: per-Lane timelines, live drag, palette drag-in; 71ee2d8 docs: glossary Track per Effect per Lane
Files: component.test.jsx, timeline-rules.test.js (rename only), v2/GLOSSARY.md. player.test.js unchanged (playback is one card clock across both Lanes). src/Timeline.jsx untouched.

## Contract change
- `<Timeline lane="m"|"s" timeline={laneChips} .../>`: each Lane is its own timeline. Root testid `timeline-<lane>`.
- Ruler, playhead, palette, append-zone scoped under the root. Palette add sets `lane = props.lane`.
- Drop-in: `palette-btn-<kind>` dragstart, drop on `append-zone` (start = endOfStream(lane)) or `track-<kind>` (start = pointer x / PX).

## Testids (new or changed)
timeline-<lane> (new root), palette-btn-<kind> (new), chip-<id> data-snapped="true" when snapped (new), others unchanged (track-<kind>, slider-<kind>, start-<id>, bar-<id>, handle-*-<id>, ruler, playhead, controls, palette, append-zone).

## Results (vitest, 45 tests): 36 pass / 9 fail (RED)
RED (new behavior):
- Timeline rows: Append zone ignores the other Lane (own timeline)
- gantt structure: one Track per Effect per Lane (each Lane its own timeline)
- drag: live drag: chip left follows pointer on move, before release
- drag: snap applies only within threshold of another Chip edge, and is shown live
- player controls: add blur on lane s is allowed while lane m has blur (own timeline)
- palette drag-in: onto append zone adds a Chip on the drop Lane timeline
- palette drag-in: never lands on the other Lane timeline
- palette drag-in: onto a Track adds a Chip of that Effect
- palette drag-in: refused when the Effect is already on that Lane (one-per-kind)

Green (behavior kept, not new RED): drag keeps row (during and after drag, left and right); same-Effect Chips in sequence on one Track; release re-sorts within a Track; rebase confirm/cancel.

## Glossary decision (v2/GLOSSARY.md)
- Q1: one Track per Effect per Lane. ONE_PER_KIND_SCOPE stays 'lane' (no code change). Same Effect may sit once in each Lane.
- Q2: one Track holds several Chips in sequence.
- Model/test impact: timeline-rules.test.js "Q1" test renamed (assertion unchanged). No other test depended on lanes sharing a Track.

## Open for impl
- MAX_CHIPS = 16 is total across both Lanes (Link limit). A per-Lane component cannot see the other Lane's count. Needs a parent-passed count prop. Not tested this round.
- Live drag test uses altKey to skip snap. Snap test asserts start 5.9 snaps to 6 (other Chip start), shown via data-snapped.
