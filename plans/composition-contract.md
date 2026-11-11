# Composition contract (user-approved)

Decision: **effects return OFFSETS, never absolute values. One fixed-order combine step. No Decorator, no physics engine.**

Parallax: vision in [user-intent-parallax-wave-composition.md](user-intent-parallax-wave-composition.md) section 2; options and demos in [parallax-brainstorm.md](parallax-brainstorm.md). Terms: [GLOSSARY](../v2/GLOSSARY.md).

## Channels and combine rules

| Channel | Combine | Notes |
|---|---|---|
| position (x,y) | sum; Sliding rows form the base layer, other effects add on top | today contested: slide assigns, tight spacing adds |
| scale | product | |
| blur | max | precedent: fx.y = max(glass, laneGlass) app.js:570 |
| rotation | sum angles first, then build matrix, order T*R*S | |
| z | none yet | see Needs decision |

Flow: effects -> offsets per die -> combine (fixed order, per table) -> buffers.

## Verified facts (re-read 2026-11-10)

| Fact | Cite |
|---|---|
| Live timeline plan is PhasePlan: `MPTAGS = PP.DEFAULT.slice()`, PP = window.PhasePlan. chip-plan.js (two-lane model, landed 8782b3d) is not wired into index.html or app.js | app.js:4, app.js:43, index.html:156 |
| Only accumulating spot: `buf.pos[o3] = x + gdx` (gdx from W.so.dx) | app.js:557, 559 (task said :553; that line is not it) |
| Position channel contested: slide assigns x/y, tight adds x offset | app.js:549-559 |
| No z channel: `buf.pos[o3+2] = 0`; vertex shader `w = aPos + wr` | app.js:559, app.js:96 |
| Yet parallaxOffsets returns dz | effects-math.js:56-69 |
| waveAt returns scalar 0..1 intensity, not displacement | effects-math.js:16-26 |
| parallaxOffsets returns per-cell {dx, dy:0, dz}, zero at u=0 and u=1 | effects-math.js:56-69 |
| Blur written from per-cell g.blur: `buf.fx[o4] = g.blur` (collision risk with churn blur) | app.js:569 |
| Effects in one phase share [t0,t1], so different kinds overlap | motion-phases.js:88,102 (task said :356-359; not there) |
| One chip per kind per lane except lettersRotate | chip-plan.js:3, REPEATABLE at :10 (task said :112,134; shifted) |

## (a) Transient vs persistent

- Transient offsets end at zero and just sum.
- Base layout and Offset: see [GLOSSARY](../v2/GLOSSARY.md). Contract rule: a lasting rearrangement is stateful, a separate layer, not an offset.

## (b) Needs decision

- z channel: add one, or keep everything 2D (dz currently dropped). (parallax-driven; parallax RETIRED, see [backlog](backlog-user-features-2026-11-07.md))
- Exact wave displacement mix (position, tilt, roll) and amounts; intent below.
- Rotation-face bookkeeping: a die that rolls lands on a different face; glyph/face state must be tracked.
- Glyph freeze flag (stop glyph churn while rolling or landed).

## (c) Wave intent

See Wave in the [GLOSSARY](../v2/GLOSSARY.md).
