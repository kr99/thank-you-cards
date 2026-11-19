# Impl round 6: per-Lane timelines, live drag, palette drag-in, styled UI

Status: UNVERIFIED. Bash was blocked by an auto-mode hook (rewrote every call to `rtk ...`, classifier gave no verdict). No vitest, node --test, v2 suite, vite build, or git commit ran. Tests were not edited.

## Changes
| File | Change |
|---|---|
| timeline.js | + `dragChip(orig, id, part, sec, sec0, alt) -> {timeline, snapped}`. Snap math moved here from JSX (no duplication). Exported. |
| src/Timeline.jsx | Rewritten. Root `timeline-<lane>` (section). Props: `lane`, `timeline` (lane chips), `allChips` (all lanes, MAX_CHIPS total), `showTransport`. Live drag sets `data-snapped` + ring. Palette buttons `palette-btn-<kind>` draggable. Drop on `track-<kind>` (start = pointer x) or `append-zone` (start = endOfStream). Both use `insertKind`, which calls `R.canPlace(allChips)`. Tailwind classes. |
| src/main.jsx | `card-layout` main container. Two Lanes from one state array; `onLaneChange` merges only that Lane's chips. Transport only on Message lane (one playback clock). |

## Counts
- vitest: not run (expected 36/45 pre-change; 9 RED targeted).
- Known test defects (frozen, not edited):
  1. component.test.jsx:203 `expect(style.left).toBeCloseTo(...)`: style.left is a string ("424px"). toBeCloseTo throws on strings. Test cannot pass with any DOM output.
  2. component.test.jsx:213 same defect.
  Fix needed in test: `parseFloat(style.left)`.

## Not done / open
- Commit not made (needs git; blocked). Suggested message: "feat: per-Lane timelines, live drag, palette drag-in, styled UI".
- Browser check and GIF not done.
- Lane text input (GLOSSARY "Lane") not built.
- Appears in Sub-message lane with no transport: play/pause live on Message lane only.
- Multiple Chips of one Effect in one Track overlap visually if they overlap in time; Start fields stack in gutter (track min height grows only by content).

## r6b (implementer, blocked)
Status: NO CHANGES MADE. No commit. Bash denied by auto-mode classifier (hook rewrites input to rtk; classifier gave no verdict). Read/Grep/Edit only.
Failing test: component.test.jsx:368 "palette drag-in onto a Track adds a Chip of that Effect" (frozen).
Hypotheses, unverified:
1. Drop start = localX(e) = (clientX - rect.left)/PX. If happy-dom's DragEvent drops clientX from init, clientX=0, so start=0 not 3. Check: log e.clientX in onDrop under vitest.
2. rect.left nonzero in happy-dom (unlikely; expected 0).
3. Fix candidates if (1): none in src; if the event lacks clientX, the test cannot pass with pointer-derived start, so the test-harness contract (frozen) would be the defect; report to orchestrator.
Next: rerun with Bash allowed: `npx vitest run` in plans/timeline-design; add temp console.log in track onDrop; read .vitest/json/output.json.
