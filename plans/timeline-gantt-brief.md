# Brief: Timeline (gantt) model design — 2026-11-10

Status: user-approved direction. Design = pure model, stubs + FAILING tests only, no hookup, no real implementation, no DOM.
Related: [[composition-contract.md]] (effects return offsets), [[../v2/GLOSSARY.md]], `v2/chip-plan.js` (to be absorbed), architecture review candidate #1 "Timeline module" at `%TEMP%\architecture-review-20261110-152059.html` (user agreed to it).

## User's words (verbatim, do not paraphrase)
- "Dice have NO assigned message until the reveal phase, 'reveal' is really 'assign and reveal'."
- "decode/unscramble prevents x/y/face changes in the the current and following steps. This simplifies tracking positions to trivial reveal-only mechanics and steps."
- "I want the chips to fall more like on a timeline or gantt chart, where I can drag them to any relative start position and they will slide into a sort order that matches start time. Some, i can drag out the end time."
- "I'll maintain two lanes for primary and secondary message, but I want the message input boxes to the left of their lanes."
- "each row on the gantt-like timeline must have the start time be an editable box at the start of that row (all aligned) along with what is basically a slider, where the chip can slide left or right on the timeline. Remember to always pad the right side of the timeline to allow dropping something onto 'after' current stream of events."
- "one row per chip, the row being a time slider type thing, but also showing visually when the chip starts"
- "chips CAN overlap, with the exclusions I noted. If a message is revealed, some things are not available."
- "0 s is the start time. snap=no. if you go below zero, you have to do it via editing the time manually negative, which renumbers everything to the new zero (start is always zero). this would be a confirmation box to avoid errors."
- "if nothing starts at 0, that is OK."
- "chip kinds resizable = size is duration. All chips have variable duration now, because they belong in variable duration phases. We are replacing phases with individual start and duration. so yes they have a draggable start/end edges, and draggable middle."
- Renumber keeps relative offsets (user: yes).
- "files shouldn't be more than about 100+ lines long (200 is very high, 300 is unacceptable)" — lint: `node v2/tools/line-lint.js`.

## Model facts (derived from the above)
- Chip = {id, kind, lane (m|s), start, duration}. Phases are gone.
- Edit ops (pure, immutable, return a new timeline): add, remove, moveStart (middle drag: start changes, duration kept), dragStartEdge (end fixed), dragEndEdge (start fixed), typeStart (typed number; negative => rebase), reorder by start (stable on ties).
- start clamped >= 0 for drag/slider. Typed negative => `rebase`: every chip shifts by the same amount so the typed chip becomes 0; relative offsets kept. UI shows a confirmation; the model only exposes a pure `previewRebase`/`rebase` pair.
- No snapping. Min duration constant, named.
- Drop "after": placement at start >= end of the latest chip is always legal (right padding is UI; model exposes `endOfStream`).
- Overlap allowed. Exclusions: one-per-kind except lettersRotate (from chip-plan.js, user's earlier rule). Check whether it is per lane or total (needs-decision list in [[composition-contract.md]]).
- Two lanes m/s. Card total duration = max(start+duration) over all chips in both lanes (this closes the per-lane-clock gap).
- Reveal (ANSWERED, user verbatim): "chips that change x/y position permanently are disabled after reveal (or blocked from moving past a reveal chip)." The reveal is itself a chip. Kind table `UNAVAILABLE_AFTER_REVEAL`: see [[timeline-design/DESIGN.md]].
- Out of scope: DOM, gantt UI components (separate later task), wave/effects math, share-link encoding (later task must keep `contract.test.js` and `toValues` coverage green), parallax (retired).

## Constraints
- Every file <= 100 lines (200 hard max). Immutable data, ubiquitous language per `v2/GLOSSARY.md` (term: Dice, not cube).
- Pipeline: this is the design step. Next: Sonnet implements with test files LOCKED, then a critic, then fix, then user review.
