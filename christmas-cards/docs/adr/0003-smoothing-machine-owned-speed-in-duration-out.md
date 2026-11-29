# Smoothing is machine-owned; callers pass a speed multiplier and get Duration back
Status: accepted-by-owner (smoothing hidden; speed in, duration out: owner "speed multiplier is probably the thing"); no `ease`/`dur`/per-machine speed keys is design choice (G16). Date: 2026-11-29.
## Context
Callers used to pass `dur` and the timeline had an `ease` option. Machines chase p (map drawn `m`, map.js:165-166) or shape p (heads.js:28).
## Decision
Smoothing lives inside the machine, hidden from the Director. The only timing parameter is `speed`; duration is a return value `h.duration = machine.span(from,to)/speed`. No `ease`, no `dur`, no per-machine speed keys. Director writes linear p; a chasing machine snaps exactly to p when p stops changing.
## Consequences
- Machine must treat `setProgress(p)` without dt as set-directly (seek, tests, still).
- Tune keys (core.play.T, map.T, stage.T) stay authoring values; edits apply from next Segment. A speed key must never be wired to vmax (reach, not time; TIMELINE.md §3).
- Distance-derived durations (stage run, K glide) live in `span`.
## Alternatives rejected
- Timeline-owned easing/curve library; `dur` parameter; `speed.<machine>` tune keys (G16, TIMELINE.md:54).
## Provenance
OWNER: "Machines can understand easing, or rather smooth transitions."; "the orchestrator should not really care or understand about HOW easing works at all" (TIMELINE.md:175-176). CONTEXT.md:20-27. TIMELINE.md §1, §2, §3.
