# Effect states (input for state-model ADR; not the ADR itself)

Legend: requires = dice shape visible; locks = face/x/y locked; src = ledger or transcript ref.

| effect | requires | transitions | source |
|---|---|---|---|
| tightSpacing | not exclusive of message lock; exclusive of dice-shape effects (slidingRows/slidingLanes/diceRotate) | sub-state: spacing tight; reveal does not forbid it | 4059:316 |
| reveal (revealMsg2 / reveal) | dice visible | locks die face; = "assign and reveal" | 4059:316, 58c1:236 |
| decode | dice visible | like reveal, exact rules unclear ("decode is like reveal except ???") | 4059:316, 58c1:239 |
| decode/unscramble | - | blocks x/y/face changes in current and following steps | 58c1:239 |
| fadeCubes (fade) | - | transition, not a sub-state | 4059:316 |
| slidingRows / slidingLanes | dice shape (shifts cubes/dice) | moves x/y; exclusive with tightSpacing; no shuffle after reveal | 4059:316, 0b86 demos |
| lettersRotate | dice rolling (cubesRotate) | property of rolling; name tied to dice | 4059:316 |
| diceRotate (was cubesRotate) | dice shape | changes face; face locked by reveal | 4059:316 |
| lightSweep | - | timing only (phase start, length from constant) | b5c3, card-timing.js |
| wave / droplet / dice-wave | dice visible for dice-wave | displacement + radial; parallax-like x/y change; stacks with slide (open) | b5c3, e2f5 |
| parallax shift | - | RETIRED 11-19 (0010) | 4059 |
| blur, crawl | - | global booleans today; chips planned | repo v2 code |

## Open
- Stacking: slide + rotate, or slide + wave on same dice (e2f5:221 asked; unanswered).
- Which effects can run while message is locked (only tightSpacing is named as not exclusive).
- decode vs reveal difference (user: "???").
