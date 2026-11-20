# Dragging a Chip keeps its Track, moves live with the pointer, and shows drop rejection

Status: accepted (user, 2026-11-19). Refines [0009](0009-one-row-per-chip-gantt.md) and [0014](0014-snap-magnet-0-25s-to-chip-edges-and-zero.md).

Decision:
- Dragging a Chip left or right never moves it to another Track ("I don't really like how if I drag something left, it shifts up"). Re-sorting by start happens within the Track on release.
- The Chip follows the pointer live during the drag; snapping is shown live (`data-snapped`).
- Dropping a Palette Effect onto a Track adds a Chip of that Effect at the pointer start; onto the Append zone adds it at `endOfStream` of that Lane. A drop is refused when the Lane already has that Effect (one per Effect per Lane) or the cap is hit; the rejection is shown ("Yes, show rejection").
- A drop never lands on the other Lane's timeline.

Source: ledger rows "Drag left must not reflow rows", "Drag-in fix and drop rejection shown" (session 28b987f0); `plans/timeline-design/tests-round6.md` (deleted 2026-11-19; git); commits `8521ce1`, `fef9ff5`, `335c5a7`.
