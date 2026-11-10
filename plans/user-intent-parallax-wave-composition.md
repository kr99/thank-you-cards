# User intent: stacking, parallax, wave (verbatim, grammar-fixed only)

Source: session e2f58082-ce88-4b41-b925-b3f794548aba, 2026-11-10. Voice-dictated; only obvious typos fixed. Manager's readings are marked INFERENCE and are not the user's words.

## 1. Stacked motion question (user, verbatim)
> the cubes/dice (glossary term) may need decorators for stacked motions. E.g. what if we slide and rotate at once? Or, what if we have sliding at the same time as a wave, both affecting displacement of cubes? I assume we would need to stack these effects in some way. Is decorator the right pattern? It seems awkward. Are there chips that might conflict, or need special behavior when combined? In those cases, what is an appropriate design pattern? Not just GoF but for graphical things, is this a known pattern people solve? Do I need a lightweight physics engine with the opengl (I hope not!). Also, am I overcomplicating, and is this a decision that can be deferred, or will it cause more work? Think through alternatives and weigh them, contrast them, and check your accuracy. E.g. what if we use parallax at the same time as wave or slide rows? Also, what will parallax even do at this stage, and what was my original vision the first time I mentioned it?

## 2. Answers and the parallax vision (user, verbatim)
> parallax shift - I had imagined that it would FEEL like the camera is moving, while some rows or sections of rows/columns shift cubes up and down, even rotating, in such a way that most cubes "land" in a new empty position. The overall camera motion might be left or right. The glyphs might freeze during this change, to give a sense of rearranging meaningfully. The sense of depth should be surprising. All motion should be camera-based, but shadows and refraction should give the feeling that the cubes were at different heights all along. To work, we would need repeating patterns, not necessarily at the same levels (4 on lower, 4 on upper, when the movement happens the upper 4 end up on lower 4 position, and the lower 4 move into another upper position or off-screen, or wrap around. Perhaps a couple cubes slide up or down to move into a better replacement position, so they fill gaps). Or something else entirely. Give me a simple demo capability or two, to vet out issues or propose new ideas aside from mine. Use a formal brainstorming technique.
>
> wave - should cause dice to displace, tilting or rolling logically with the displacement, then springing back into position, having rolled to another face.
>
> dice is what I will go for. Cube is a synonym, but we may not always have strictly cubic dice, so dice it is. Another synonym is poly-hedra-something-something? I can't recall. [manager: polyhedron]
>
> contract: sounds like a plan, let's go with it.

## 3. Earlier original wording (2026-11-05, verbatim)
> 2 effects to add: rearranging dice by a parallax shifts, and a waveform across the dice that spreads from a point (radial) (point can be on or off the board).

## 4. Standing process instructions (user, same session)
- Pipeline for new features: research (Sonnet strategy + Haiku work) -> design with tests (Opus; no tools, writes to a file) -> implement (Sonnet) until implemented -> review (critic Sonnet), fix phase if needed -> review (the user).
- Design agent stubs out all math/logic with tests; does NOT hook it up or write real code.
- If building a layout requires re-coding any logic: tell the user, so the design can be redone with proper separation of concerns, plus linters/guards that prevent it.
- Parallax stays on hold until the user's intent is clarified (done in section 2). Ask questions when anything is unclear.
- Manager must clarify the user's intent and pass the user's prompts along to sub-agents (this file is that pass-along).

## 5. Manager's reading (INFERENCE, user may correct)
- Parallax = a lasting rearrangement (dice end in new positions) presented as camera motion. Depth is persistent (static height field) and revealed by shadows/refraction. It is not the old transient shimmer.
- Wave = per-die displacement with logical tilt/roll, then spring back, landing on a different face (needs face/glyph bookkeeping).
- Composition = offsets summed in one fixed-order step; lasting rearrangement is a separate base-layout layer (see plans/composition-contract.md).
- Term: Dice (see v2/GLOSSARY.md).
