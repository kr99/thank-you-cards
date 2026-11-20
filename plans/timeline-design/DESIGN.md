# Timeline (gantt) model: design

Inputs: [brief](../timeline-gantt-brief.md) (user's verbatim words), [composition contract](../composition-contract.md), [GLOSSARY](../../v2/GLOSSARY.md), architecture review candidate #1 "Timeline module".
Status: STUBS + FAILING TESTS. Implementer: make the tests pass with `*.test.js` LOCKED. No DOM, no wiring.

## Seam

```
UI (gantt rows, later) --ops--> timeline.js --rules--> timeline-rules.js --KINDS--> v2/motion-phases.js (EFFECTS only)
                                     |
                       timeline = chip[]  (pure data; share-link serializes it as-is, later)
```

- `chip = {id, kind, lane: 'm'|'s', start, duration}`; seconds; `timeline = chip[]` sorted by start (stable on ties).
- Phases are gone. Every chip has its own start + duration.
- Two files: `timeline.js` (edit ops), `timeline-rules.js` (constants, placement rules, reveal clamp).

## Ops (all pure; return a new timeline; unknown id -> same timeline returned)

| Op | Signature | Rule |
|---|---|---|
| newId | `newId(rng?) -> string` | 5 chars `[A-Za-z0-9_-]` (ChipPlan format) |
| add | `add(tl, {kind,lane,start,duration}, rng?) -> tl` | throws `Error(reason)` when `canPlace` fails |
| remove | `remove(tl, id) -> tl` | |
| moveStart | `moveStart(tl, id, start) -> tl` | middle drag; duration kept; start >= 0 |
| dragStartEdge | `dragStartEdge(tl, id, start) -> tl` | end fixed; start in [0, end - MIN_DURATION] |
| dragEndEdge | `dragEndEdge(tl, id, end) -> tl` | start fixed; duration >= MIN_DURATION |
| typeStart | `typeStart(tl, id, start) -> tl` | start >= 0 = moveStart; negative throws `needs-rebase` |
| previewRebase | `previewRebase(tl, id, start<0) -> {shift, timeline}` | for the confirmation box |
| rebase | `rebase(tl, id, start<0) -> tl` | all chips += -start; typed chip = 0; relative offsets kept |
| sortByStart | `sortByStart(tl) -> tl` | stable |
| endOfStream | `endOfStream(tl, lane?) -> number` | max end in lane; 0 when empty; drop-"after" anchor |
| cardTotal | `cardTotal(tl) -> number` | max end across BOTH lanes (one card clock) |
| revealAt | `revealAt(tl) -> number or null` | earliest start of a `REVEAL_KINDS` chip, either lane |
| canPlace | `canPlace(tl, chip) -> {ok} or {ok:false, reason}` | reasons: bad-lane, bad-kind, chips-cap, one-per-kind, after-reveal |
| clampForReveal | `clampForReveal(tl, chip, 'move'or'start'or'end') -> chip` | used by drag ops |

## Invariants

1. Inputs never mutated (tests deep-freeze). Output sorted by start, stable on ties.
2. `start >= 0` always; nothing has to start at 0 ("if nothing starts at 0, that is OK"). Only `rebase` crosses zero, after UI confirmation.
3. `duration >= MIN_DURATION` (0.5 s, named constant). Snapping (drag only): within 0.25 s of another Chip's start/end, 0 s, or end of stream; Alt disables. Not a grid. See [ADR 0014](../../docs/adr/0014-snapping.md).
4. Overlap allowed, except one-per-kind (lettersRotate repeats) and the reveal rule.
5. Placing at `start >= endOfStream` is always legal unless a rule forbids the kind (right padding is UI).
6. Total chips <= `MAX_CHIPS` (16, both lanes; Link limit).
7. Reveal: a position-changing chip (`UNAVAILABLE_AFTER_REVEAL`) must end <= `revealAt`. Add -> `after-reveal`; drag -> clamped (end stops at reveal). Moving the reveal chip earlier stops at the latest end of those chips.

## Reveal rule: ANSWERED

User (verbatim): "chips that change x/y position permanently are disabled after reveal (or blocked from moving past a reveal chip)."
Earlier: "Dice have NO assigned message until the reveal phase, 'reveal' is really 'assign and reveal'." / "decode/unscramble prevents x/y/face changes in the the current and following steps."

| Kind | In `UNAVAILABLE_AFTER_REVEAL`? | Why / confidence |
|---|---|---|
| slidingLanes | yes | Sliding rows move Dice permanently. Sure. |
| tightSpacing | yes (flagged) | lasting x compaction? confirm |
| parallaxShift | yes (flagged) | "most land in new empty positions"; retired anyway |
| radialWave | no (flagged) | displaces then springs back (Offset); rolls face. "x/y/face" quote may want it in |
| cubesRotate | no (flagged) | face change, not x/y. Same "face" question |
| lettersRotate, lightSweep, crawl, blurBg, fade | no | no x/y change |
| decode, revealMsg2 | reveal chips (`REVEAL_KINDS`) | the reveal is itself a chip |

Changing the answer = edit one array in `timeline-rules.js`; tests iterate the table.

## Needs decision

- One-per-kind scope: `ONE_PER_KIND_SCOPE = 'lane'` (ChipPlan rule) vs `'total'`. Test reads the constant; one-line change.
- Reveal point: is `revealMsg2` a reveal point, and is the point card-wide (default: earliest in either lane) or per lane?
- Does "face" (radialWave roll, cubesRotate) also block after reveal? Default: no, per the latest answer (x/y only).
- Ids: keep 5 chars? Kept for share-link continuity.

## ChipPlan absorbed

| ChipPlan | Timeline |
|---|---|
| `{m:[tag], s:[tag]}`, order = index | `chip[]` with `lane`, order = start |
| `phase:Ns` chips, MAX_PHASES | gone; per-chip start + duration |
| `newId`, ID rules, MAX_TAGS 16 | `newId`, `MAX_CHIPS` 16 |
| one-per-kind except REPEATABLE | same, in `canPlace` |
| `canAdd/add/remove/move` | `canPlace/add/remove/moveStart` + edge drags |
| `derive` (per-lane clocks) | `cardTotal` (one clock) + chips are the spans |
| `settings()` shim, params/specs | out of scope; chip params land with the share-link task |

`v2/chip-plan.js` stays until the wiring task deletes it.

## What the later share-link/wiring task must keep green

- `v2/test/contract.test.js` and `toValues` coverage; whole `node --test v2/test/*.test.js` suite.
- `plans/timeline-design/*.test.js` (move with the files into `v2/` when wiring).
- `node v2/tools/line-lint.js`: no new warnings.
