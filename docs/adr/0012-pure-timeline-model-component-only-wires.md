# Timeline edit, snap and drag math lives in pure functions; the component only wires events

Status: accepted; not yet fully met

Ops (add, remove, moveStart, edge drags, rebase, snap) are pure and immutable in `timeline.js`. `Timeline.jsx` passes pointer seconds in and only renders results. Tests lock the model. Current code violates this: `applyDrag` snap-move logic and the snap target list still live in `Timeline.jsx`. The review flagged them as fixes (`M1`, `M2`).

Source: `plans/timeline-design/main-handoff-2026-11-19.md:23` ("pointer math stays in pure timeline fns"); `plans/timeline-design/DESIGN.md` seam diagram; `plans/timeline-design/review-2026-11-19.md:10-11`; `plans/timeline-design/impl-round6.md:8` (`dragChip` moved to `timeline.js`).
