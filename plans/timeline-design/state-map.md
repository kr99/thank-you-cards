# Timeline state map

Rules and decisions: ADRs, linked per row. Terms: [GLOSSARY](../../v2/GLOSSARY.md). Model: [DESIGN](DESIGN.md).
Cover: `T`=timeline.test.js, `R`=timeline-rules.test.js, `L`=v2/test/lanes-player.test.js, NEW = stub (snap/player/component).

Decisions per block:
- Snap: [0014](../../docs/adr/0014-snapping.md)
- Zoom, stack: [0036](../../docs/adr/0036-timeline-ui-stack-react-island-no-zoom.md)
- One-per-kind per Lane, card-wide reveal point, ids: [0002](../../docs/adr/0002-one-track-per-effect-per-lane.md), [0005](../../docs/adr/0005-reveal-blocks-position-changing-chips.md), [0004](../../docs/adr/0004-chip-cap-and-link-limit.md)
- Player: [0037](../../docs/adr/0037-player-one-card-clock-seek-and-tick-semantics.md)

## Chip states
```
idle -> dragging-start-edge | dragging-end-edge | dragging-move | typed-edit
snapped = overlay on any dragging-* (target within tol, Alt up)
```
| State | Event | Result | Cover |
|---|---|---|---|
| idle | grab start edge | dragging-start-edge | NEW |
| dragging-start-edge | move | start moves, end fixed; clamp to [0, end-MIN] | T |
| dragging-end-edge | move | start fixed; duration >= MIN | T |
| dragging-end-edge | past reveal (position kind) | end = revealAt | R |
| dragging-move | move | duration kept; start >= 0 | T |
| dragging-move | past reveal (position kind) | end = revealAt | R |
| dragging-move | reveal chip earlier | stops at latest position-kind end | R |
| dragging-* | near target within tol | snapped | NEW |
| snapped | Alt held / leave tol | free | NEW |
| dragging-* | release | idle, sorted by start | T |
| idle | type start >= 0 | = moveStart | T |
| idle | type start < 0 | throws needs-rebase, then confirm | T |
| typed-edit | Esc / blur unchanged | idle, no change | NEW |

## Timeline states
| State | Event | Result | Cover |
|---|---|---|---|
| empty | add | 1 chip | T |
| empty | endOfStream / cardTotal | 0 | T |
| n chips | add overlap, other kind | allowed | T |
| n chips | add same kind, same lane | one-per-kind | R |
| n chips | add same kind, other lane | ok | R |
| n chips | add lettersRotate repeat | ok | R |
| n chips | add past endOfStream | ok | T |
| 15 | add 16th | ok | NEW |
| MAX_CHIPS | add 17th | chips-cap | R |
| MAX_CHIPS | remove then add | ok | NEW |
| reveal present | add position kind ending > reveal | after-reveal | R |
| reveal present | add non-position kind after | ok | R |
| reveal present | revealMsg2 only | is reveal point | NEW |
| reveal present | reveals in both lanes | earliest wins | R |
| reveal present | remove reveal | clamp lifts | NEW |
| neg-start pending | preview | shift, all chips | T |
| neg-start pending | confirm | rebase, relative kept | T |
| neg-start pending | cancel | unchanged, same ref | NEW |
| neg-start pending | rebase with reveal | relation kept | R |

## Player states
```
stopped -play-> playing -pause-> paused -play-> playing
playing -t>=total-> ended (loop off) | hold (loop on) -> playing t=0
any -seek-> seeking -> prior state
```
| State | Event | Result | Cover |
|---|---|---|---|
| stopped | tick | no advance | L |
| playing | tick 500ms | t += 0.5 | L |
| playing | chip start / end crossed | effect starts / ends | NEW |
| playing | two chips end same tick | both end, start order | NEW |
| playing | no chip at 0 | idle until first start | NEW |
| playing | zero chips | ended at 0 | NEW |
| playing | overlap across lanes | both active | NEW |
| playing | seek back / forward | chips reconciled to t | NEW |
| any | seek past end | clamp total | L |
| ended | play | restart t=0 | NEW |
| playing | replace timeline mid-play | t clamped to new total | NEW |
| playing | big tick spans many events | each fires once, start order | NEW |
| ended | seek earlier | stays paused at t | NEW |
| loop | end | hold, then restart | L |
| loop+hold 0 | end | immediate restart | L |
| loop+hold | seek in hold | run | L |

Total = `cardTotal` (T).

## Edge cases
| Edge | Expected | Cover |
|---|---|---|
| tie: two targets equal distance | earlier start wins (stable) | NEW |
| tie: equal edges same chip | one result, no flicker | NEW |
| snap to 0s / end-of-stream | snaps when within tol | NEW |
| tolerance boundary | per [0014](../../docs/adr/0014-snapping.md) | NEW |
| Alt | no snap | NEW |
| MIN clamp from either edge | duration MIN | T |
| move below 0 | 0 | T |
| chips past reveal | clamped | R |
| chips overlap across lanes | allowed | T |
| snap target = self | ignored | NEW |
| snap inside reveal clamp | clamp wins | NEW |
