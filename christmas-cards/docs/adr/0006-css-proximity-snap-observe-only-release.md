# Hold a Stop with CSS proximity snap plus observe-only Release; no JS scroll resistance
Status: proposed-design-choice, prototype-gated (TL3). Date: 2026-11-29.
## Context
CONTEXT.md says a Stop "snaps or scrolls"; machine stays in view. No snap CSS exists today (design/TIMELINE.md:87).
## Decision
CSS `scroll-snap-type: y proximity`, toggled off by class during the Director's own scroll segment. Release = Director observes scroll position beyond `breakAway` (one global cfg value). No wheel/touch interception.
## Consequences
- Must prototype on 390x844 portrait+landscape, PageDown, find-in-page, VoiceOver before commit (TL3 gates TL4).
- `breakAway`/`flipPx` values unknown until prototype.
## Alternatives rejected
- JS wheel/touch resistance: kills native momentum, keyboard, scrollbar, find-in-page.
- `mandatory` snap: traps tall text pages; PageDown and find-in-page jump past.
## Provenance
design/TIMELINE.md §4.5, §9.2; design/TIMELINE-CRITIQUE-R6.md C§5; design/TIMELINE-GAP-REVIEW.md G9. Not owner-stated.
