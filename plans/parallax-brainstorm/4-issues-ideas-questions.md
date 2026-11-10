# Parallax shift: Phase 7 (issues, new ideas, open questions) + requirements reconciliation

## Requirements reconciliation vs `plans/user-intent-parallax-wave-composition.md` §2 (source of truth)
| Req (file 1) | Status |
|---|---|
| R1-R9 | Match §2 verbatim (quote). Note: user said **refraction**, which I partly approximated as haze; true refraction = see-through dice/glass bending what is behind (Q3) |
| R10 not-the-shimmer | Manager inference (§5), not user words |
| R11 composition contract | User-approved ("contract: sounds like a plan") = fact |
| R12 z channel | Fact about code, not a user requirement |
| R13 (added) | Parallax must define behavior when combined with wave and slide rows (§1: "what if we use parallax at the same time as wave or slide rows?") = quote |
| R14 (added) | Original 2026-11-05: "rearranging dice by a parallax shifts" (plural ⇒ maybe repeatable / chained shifts?) = quote; plural reading is [I] |
| R15 (added, process §4) | Design stubs math/logic with tests only; if a layout would require re-coding logic, tell the user (separation of concerns + guards) = quote |

## Issues to vet (demos should expose these)
1. **Period vs grid**: cols not a multiple of 2P ⇒ swap collides at edges; fillers or wrap patch it, visible as irregular dice (Demo A slider P vs cols).
2. **Camera end-state**: a camera can't end displaced on a fixed card; swap must commit as base layout while camera recenters. Watch for a visible pop at commit (seam check asserts it is zero in offsets, but shadows may still jump).
3. **"Off-screen" on a card**: the card is a bounded object; exiting dice either clip under the frame edge, wrap (torus), or go to a hidden pool. Each reads differently; wrap breaks the "camera" illusion (the world isn't actually a loop).
4. **Glyph readability while moving**: frozen glyphs under yaw + blur may be unreadable mid-move; that may be fine (R4 wants meaning at land) but test speed slider.
5. **Message after permutation**: glyphs travel with dice ⇒ text is scrambled at rest unless the permutation is chosen to spell a 2nd message. Repeating geometry (R7) vs non-repeating text is a real conflict.
6. **Combining with slide rows / wave (R13)**: during parallax, other effects' offsets still sum (contract) but their *target cells* change at commit. Wave mid-flight across a commit = die springs back to the wrong home unless the wave's spring target reads the base layout live. Simplest rule [I]: parallax holds an exclusive lock on base-layout commits; slide rows queue.
7. **"Empty position" semantics**: user says dice land in "a new empty position". Full-density grid has no empty cells; only half-density tiers (#A) or gappy layouts (#D) have real gaps. Demos default full-density, which may not be what the user pictured.
8. **Depth honesty**: if heights are fake offsets (no z), shadows/refraction may contradict apparent scale; z channel (R12) likely needed even for Demo B "fake" mode.

## New ideas (beyond user's)
1. **Anamorphic Lock (#C)**: scattered heights look like noise; at the final camera pose dice align into the word. Highest surprise.
2. **Message morph**: parallax as the transition msg1 → msg2 (choose permutation to spell msg2).
3. **Inverted parallax**: far tier moves more than near (wrong physics) for an uncanny "surprise" (R5).
4. **Intro unfold**: card starts flat, first parallax reveals the tiers that "were there all along".
5. **Palindrome loop**: run the plan, then its inverse, for an idle animation that always returns to msg1.
6. **Wave-assisted hop**: wave crest lifts a die to the near tier; parallax carries it; it lands rolled to a new face (combines wave + parallax intentionally).
7. **Window over a bigger field**: the card frame slides over a larger dice field; off-screen = real hidden dice, no wrap needed.
8. **Lenticular angle**: two messages, visible at yaw −θ and +θ.

## Open questions for the user
1. Should the Message stay readable after the shift (glyphs re-map at land), or is a scrambled/second message intended?
2. Does the card have empty cells? If not, "land in a new empty position" means swap, not fill. OK?
3. "Refraction": translucent/glass dice (see-through bending), or just depth haze/blur?
4. Camera must end centered on the card: is a recenter after the move acceptable, or should the card be a window over a larger field (idea 7)?
5. Off-screen: clip under frame, wrap around, or hidden pool?
6. Heights: do dice keep a fixed height forever (one static height field), or do heights change each shift?
7. One-off vs repeatable: "parallax shifts" plural = chained shifts? Should a 2nd shift continue the pattern?
8. While parallax runs, should wave/slide rows pause, queue, or combine?
