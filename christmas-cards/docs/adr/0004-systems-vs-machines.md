# Split Systems (integrate input) from Machines (have a Progress); gantry is a System
Status: proposed-design-choice (TIMELINE.md §9.10; owner confirm of ghost rule §9.6 open). Date: 2026-11-29.
## Context
Gantry `st` is mutated history (gantryStep, backdrop.js:296-330, newest-play-wins by t0), not pure in p; it reads viewport coordinates (card.js:255). Flywheel/governor/trains integrate scroll velocity (backdrop.js:144,540-547). Critic C§4 wanted gantry "pure in p".
## Decision
Anything with a Progress = Machine, set by Director, under the grep gate. Anything integrating input = System: frame-fed by `advance`'s `[machine,p]` writes list plus host geometry, outside Director interface. One Stop = one Machine (page = composite). Gantry moves to its own module. Mid-carry reverse: carried machine ghosts out.
## Consequences
- y-data leak into gantry is a review rule, not grep-enforceable.
- Systems freeze in Off and hidden tab.
- TL6 splits gantry out; needs gantry golden + mid-carry reverse check.
## Alternatives rejected
- Gantry as pure-in-p Machine (C§4, rebutted G5: cannot be set to arbitrary p).
- Option C: Director injects a drive scalar (renames scroll velocity; contradicts "trigger starts a segment").
## Provenance
design/TIMELINE.md §2 (Machine vs System rule), §5, §9.10, §10; design/TIMELINE-GAP-REVIEW.md G5; design/TIMELINE-CRITIQUE-R6.md C§4.
