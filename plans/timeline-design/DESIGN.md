# Timeline model: ops reference

Decisions live in ADRs, not here. Index: [docs/adr](../../docs/adr/). Terms: [GLOSSARY](../../v2/GLOSSARY.md).
Governing ADRs: [0001](../../docs/adr/0001-chip-timeline-without-phases.md) chip shape, [0002](../../docs/adr/0002-one-track-per-effect-per-lane.md) lanes, [0004](../../docs/adr/0004-chip-cap-and-link-limit.md) cap, [0005](../../docs/adr/0005-reveal-blocks-position-changing-chips.md) + [0033](../../docs/adr/0033-tight-spacing-exclusive-of-dice-shape-effects.md) reveal, [0008](../../docs/adr/0008-typed-negative-start-rebases-with-confirmation.md) rebase, [0012](../../docs/adr/0012-pure-timeline-model-component-only-wires.md) pure model, [0014](../../docs/adr/0014-snapping.md) snap, [0037](../../docs/adr/0037-player-one-card-clock-seek-and-tick-semantics.md) player.

## Shape

- `chip = {id, kind, lane: 'm'|'s', start, duration}`, seconds. `timeline = chip[]`, sorted by start (stable on ties).
- Files: `timeline.js` (edit ops), `timeline-rules.js` (constants, placement rules, reveal clamp).

## Ops

All pure; return a new timeline; unknown id returns the same timeline.

| Op | Signature |
|---|---|
| newId | `newId(rng?) -> string` |
| add | `add(tl, {kind,lane,start,duration}, rng?) -> tl`; throws `Error(reason)` |
| remove | `remove(tl, id) -> tl` |
| moveStart | `moveStart(tl, id, start) -> tl` |
| dragStartEdge | `dragStartEdge(tl, id, start) -> tl` |
| dragEndEdge | `dragEndEdge(tl, id, end) -> tl` |
| typeStart | `typeStart(tl, id, start) -> tl`; negative throws `needs-rebase` |
| previewRebase | `previewRebase(tl, id, start<0) -> {shift, timeline}` |
| rebase | `rebase(tl, id, start<0) -> tl` |
| sortByStart | `sortByStart(tl) -> tl` |
| endOfStream | `endOfStream(tl, lane?) -> number` |
| cardTotal | `cardTotal(tl) -> number` |
| revealAt | `revealAt(tl) -> number or null` |
| canPlace | `canPlace(tl, chip) -> {ok} or {ok:false, reason}` |
| clampForReveal | `clampForReveal(tl, chip, 'move'|'start'|'end') -> chip` |

Reject reasons for `canPlace`: `bad-lane`, `bad-kind`, `chips-cap`, `one-per-kind`, `after-reveal`.

## Rules

Rule text is in the ADRs above. Constants (`MIN_DURATION`, `MAX_CHIPS`, `UNAVAILABLE_AFTER_REVEAL`, `REVEAL_KINDS`, `REPEATABLE`) live in `timeline-rules.js`.

Open questions: [undecidable list](../design-audit-2026-11-19.md#undecidable-needs-user).

## Stays green

- `v2/test/contract.test.js`, `node --test v2/test/*.test.js`.
- `plans/timeline-design/*.test.js` (move to `v2/` at wiring).
- `node v2/tools/line-lint.js`: no new warnings.
