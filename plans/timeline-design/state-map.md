# Timeline state map

Terms: [GLOSSARY](../../v2/GLOSSARY.md). Model: [DESIGN](DESIGN.md). Cover: `T`=timeline.test.js, `R`=timeline-rules.test.js, `L`=v2/test/lanes-player.test.js, NEW = stub (snap/player/component).

## CONFIRMED (user)
- Snap ON: targets = other chips' start/end + 0s; tolerance 0.25s (seconds, not px); Alt disables. Supersedes brief's "snap=no" (../timeline-gantt-brief.md).
- NO zoom: fixed px/sec scale. Zoom: out of scope (no px->sec-by-zoom edge cases).
- One-per-kind per lane. revealMsg2 = reveal point, card-wide. parallaxShift dropped from UNAVAILABLE_AFTER_REVEAL; tightSpacing kept. Ids stay 5 chars.
- Stack: React island built by Vite, deployed via GitHub Actions to Pages; vitest for component tests only, node:test for model/player.
- Player: seek earlier from ended stays paused; play at end restarts 0; replace timeline mid-play clamps t; big tick fires each event once in start order.

## Chip states
```
idle -> dragging-start-edge | dragging-end-edge | dragging-move | typed-edit
snapped = overlay on any dragging-* (target within tol, Alt up)
```
| State | Event | Result | Cover |
|---|---|---|---|
| idle | grab start edge | dragging-start-edge | NEW |
| dragging-start-edge | move to 2s (end 4s) | start 2, end fixed | T |
| dragging-start-edge | past own end | start = end - MIN | T |
| dragging-start-edge | below 0 | start 0 | T |
| dragging-end-edge | move | start fixed | T |
| dragging-end-edge | below start | duration = MIN | T |
| dragging-end-edge | past reveal (position kind) | end = revealAt | R |
| dragging-move | move | duration kept | T |
| dragging-move | below 0 | start 0 | T |
| dragging-move | past reveal (position kind) | end = revealAt | R |
| dragging-move | reveal chip earlier | stops at latest position-kind end | R |
| dragging-* | near target within tol | snapped | NEW |
| snapped | Alt held | free, no snap | NEW |
| snapped | leave tol (0.25s) | free | NEW |
| dragging-* | release | idle, sorted by start | T |
| idle | type start >= 0 | = moveStart | T |
| idle | type start < 0 | throws needs-rebase -> confirm | T |
| typed-edit | Esc / blurBg unchanged | idle, no change | NEW |

## Timeline states
| State | Event | Result | Cover |
|---|---|---|---|
| empty | add | 1 chip | T |
| empty | endOfStream / cardTotal | 0 | T |
| n chips | add overlap, other kind | allowed | T |
| n chips | add same kind, same lane | one-per-kind | R |
| n chips | add same kind, other lane | ok (lane scope) | R |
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
| stopped | tick | no advance | L (lanes) |
| playing | tick 500ms | t += 0.5 | L (lanes) |
| playing | chip start crossed | effect starts | NEW |
| playing | chip end crossed | effect ends | NEW |
| playing | two chips end same tick | both end, start order | NEW |
| playing | no chip at 0 | idle until first start | NEW |
| playing | zero chips | ended at 0 | NEW |
| playing | overlap across lanes | both active | NEW |
| playing | seek back | chips past inactive | NEW |
| playing | seek forward | skipped chips ended, active resumed | NEW |
| any | seek past end | clamp total | L (lanes) |
| ended | play | restart t=0 | NEW |
| playing | replace timeline mid-play | t clamped to new total | NEW |
| playing | big tick spans many events | each fires once, start order | NEW |
| ended | seek earlier | stays paused at t | NEW |
| loop | end | hold, then restart | L (lanes) |
| loop+hold 0 | end | immediate restart | L (lanes) |
| loop+hold | seek in hold | run | L (lanes) |

Total = `cardTotal` (T).

## Edge cases (all rows above plus)
| Edge | Expected | Cover |
|---|---|---|
| tie: two targets equal distance | earlier start wins (stable) | NEW |
| tie: equal edges same chip start/end | one result, no flicker | NEW |
| snap to 0s | 0 when within tol | NEW |
| snap to end-of-stream | endOfStream when within tol | NEW |
| tolerance boundary | exactly tol snaps; tol+epsilon not | NEW |
| Alt | no snap | NEW |
| MIN clamp from either edge | duration MIN | T |
| move below 0 | 0 | T |
| chips past reveal | clamped | R |
| chips overlap across lanes | allowed | T |
| snap target = self | ignored | NEW |
| snap inside reveal clamp | clamp wins | NEW |
