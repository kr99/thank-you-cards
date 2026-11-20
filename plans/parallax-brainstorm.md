> RETIRED to backlog 2026-11-10: see [ADR 0010](../docs/adr/0010-parallax-retired.md) (backlog file deleted 2026-11-19, recover from git history).

# Parallax shift brainstorm (index)

Source of truth for user intent: [user-intent-parallax-wave-composition.md](user-intent-parallax-wave-composition.md) §2. Method: requirements → Zwicky box → SCAMPER → converge → score → demos → issues.

| File | Contents |
|---|---|
| [1-requirements-and-box](parallax-brainstorm/1-requirements-and-box.md) | R1-R12, invariants I1-I7, 4 flaws in the vision (F1 camera end-state, F2 pure parallax can't swap height, F3 glyph freeze scrambles Message, F4 "empty position" implies gaps), 9-dimension morphological box |
| [2-scamper-and-configs](parallax-brainstorm/2-scamper-and-configs.md) | SCAMPER (3 ideas/letter), 6 configs with 3-step storyboards: #U Tier Alias Swap, #A Checker Hop, #B Row Torus, #C Anamorphic Lock, #D Gravity Fill, #E Fake-Strip control |
| [3-scoring-and-demos](parallax-brainstorm/3-scoring-and-demos.md) | Score matrix (guesses), pure-module signatures + node assert checks, Demo A and B build specs |
| [4-issues-ideas-questions](parallax-brainstorm/4-issues-ideas-questions.md) | Reconciliation vs user's words (adds R13-R15), 8 issues, 8 new ideas, 8 open questions |

## Chosen demos
- **Demo A** `plans/demos/parallax-tier-swap.html` = #U. 2 tiers, block P=4; details in [2-scamper-and-configs](parallax-brainstorm/2-scamper-and-configs.md).
- **Demo B** `plans/demos/parallax-row-torus.html` = #B (score 30/35, top). Each row has its own depth; a camera truck rotates each row by `round(K·nearness)` cells with wrap. Bijective by construction. Toggle real-camera vs fake offsets (#E) to test whether a projection step is worth it.
- Shared pure module `plans/demos/parallax-layout.js` + `node`-runnable assert check: bijection, no overlaps, seed determinism, invisible commit seam, glyph freeze.

## Top 5 open questions
1. After the shift, should the Message stay readable (re-map glyphs), become a second message, or be scrambled?
2. A full grid has no empty cells; "land in an empty position" could mean swap, wrap, off-screen exit or fillers. Which is meant, and should cards have gaps?
3. "Refraction": see-through or glass dice, or just depth haze/blur?
4. The camera can't stay off-center on a fixed card. Is recentering after the move OK, or should the card be a window over a bigger dice field?
5. While parallax runs, should wave and slide rows pause, queue, or combine?
