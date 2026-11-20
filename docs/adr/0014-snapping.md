# Snapping: magnet to other Chips' edges and 0 s, 0.25 s tolerance

Status: accepted. Supersedes the early "snap=no" rule. Refines [0009](0009-one-row-per-chip-gantt.md) for drag behavior.

Decision:
- Drag a Chip edge or move a Chip: the time snaps to the nearest target within 0.25 s (seconds, not px; no zoom).
- Targets: other Chips' start and end, 0 s, and end of stream.
- Ties: earlier target wins. Exactly 0.25 s snaps; 0.2501 s does not.
- Alt held: no snap.
- Not a grid. Snap is magnetic, not quantized.

Timeline of the decision (later supersedes earlier):

```
2026-11-11  snap=no                         58c1a8fa...jsonl:190  (superseded)
2026-11-18  "they will snap to edges"       74eac867...jsonl:103  (intent)
2026-11-19  snap tol answer "0.25s"         e6e17395...jsonl:52   (AskUserQuestion)
            "Snap ON ... 0.25s ... Alt disables"  e6e17395...jsonl:64 (confirmed summary)
2026-11-19  "snap range or something"       28b987f0...jsonl:100  (refines: snap, not sudden)
```

Source: user words `58c1a8fa-2803-4138-812c-9bbbf16c6572.jsonl:190` ("snap=no."); user words `74eac867-db06-43f7-9fae-39e5b374688e.jsonl:103` ("they will snap to edges of other items"); user answer `e6e17395-1152-4258-be25-a6c54306c071.jsonl:52` (Snap tol: "0.25s"); decisions recorded `e6e17395-1152-4258-be25-a6c54306c071.jsonl:64`; user words `28b987f0-2eaa-479b-bcc0-c117aa2c20fb.jsonl:100` ("I guess there's a snap range or something."); `plans/timeline-design/state-map.md:6`; commit `871f942` ("snap 0.25s, no zoom").

Code check: matches. `plans/timeline-design/timeline.js` `snap()` (SNAP_TOL_SEC = 0.25) and `dragChip()` (targets = other Chips' edges + 0, Alt bypasses). Tested by `plans/timeline-design/snap.test.js`.
