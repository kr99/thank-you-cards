# Impl round 5: styled gantt Timeline view

Changed: `src/Timeline.jsx` (rewritten markup + Tailwind classes; drag/snap wiring unchanged).
Tests untouched (frozen).

## Structure
- Track per Effect (`track-<kind>`), first-appearance order; Start field `start-<id>` in gutter left of canvas (`-left-28`), per Chip, lane-offset.
- `slider-<kind>` holds Chips (`chip-<id>`, px left/width); lane m top, lane s lower row.
- Ruler (`ruler`, tick gradient, click seeks), Playhead, controls row.
- Palette (`palette`): `add <kind>` buttons, disabled + title = reason.
- Append zone (`append-zone`): single element, left = cardTotal*PX (visual only, no drop handler).
- Rebase dialog: confirm / cancel.

## Suite counts
- vitest (plans/timeline-design): 34/34
- node --test *.test.js (plans/timeline-design): 69/0
- node --test test/*.test.js (v2): 242/0
- vite build: ok

## Open items (test-intent questions)
1. Palette adds always go to lane `m`. Test "add second blur same lane" expects `add blur` disabled while blur exists on `m`; a per-lane fallback to `s` would enable it. So lane `s` is unreachable from the palette. Needs a decision (e.g. total-scope one-per-kind, or lane picker).
2. Lane text input (GLOSSARY "Lane") not built: no testid or data field for lane names in the contract.
3. Append zone is visual only; drop-to-add not implemented (no test).
4. `applyDrag` (snap targets) still lives in JSX; behavior unchanged, moving it to timeline.js is a follow-up.
5. Commit trailer: system attribution says Claude Haiku 5.5; brief says Opus 5.5. Used Haiku.
