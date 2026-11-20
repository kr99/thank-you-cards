# Effects return offsets, never absolutes; one fixed-order combine step; no Decorator, no physics engine

Status: accepted (user, 2026-11-10: "contract: sounds like a plan, let's go with it")

Combine rules per channel:

| Channel | Combine |
|---|---|
| position (x, y) | sum; Sliding rows form the base layer, other effects add on top |
| scale | product |
| blur | max |
| rotation | sum angles first, then build the matrix, order T*R*S |
| z | none (everything stays 2D; parallax, the only z user, is retired, [0010](0010-parallax-retired.md)) |

Flow: effects, offsets per Dice, one combine step in fixed order, buffers. Transient offsets end at zero and just sum. A lasting rearrangement is stateful: it changes the Base layout, not an offset (glossary: Base layout, Offset).

Open: wave displacement mix (position, tilt, roll), rotation-face bookkeeping (a rolled Dice lands on another face), glyph freeze flag. Stacking of slide + rotate or slide + wave is unanswered (`plans/adr-sources/effect-states.md` Open).

Source: `plans/composition-contract.md` (deleted 2026-11-19; recover with `git log --all -- plans/composition-contract.md`), user words in `plans/user-intent-parallax-wave-composition.md` section 2 ("contract: sounds like a plan"). Its table of app.js line citations was stale and is not kept.
