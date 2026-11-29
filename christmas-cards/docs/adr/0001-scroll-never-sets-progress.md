# Scroll never sets progress; triggers only
Status: accepted-by-owner. Date: 2026-11-29.
## Context
Today scroll position drives paper p (motion.js:54, :26; cfg.js:33; design/TIMELINE.md §5). Scroll-driven playback is the obvious scrub model for a scrolling card.
## Decision
Scroll never directly changes progress. The TimelineDirector reads scroll, fires Triggers; Triggers start/redirect time-based Segments.
## Consequences
- Page lift (scroll-proportional) must become a trigger Segment: visible change (ADR-0005).
- Needs rest/transit/seed rules (§4.3, §4.7) so fast scrolls do not mass-play or mass-reverse.
- Release up reverses, Release down plays out at >=5x (CONTEXT.md:46-47); no scrubbing back and forth.
- Machines get no y-derived value (review rule, TIMELINE.md §5; grep gate §6).
## Alternatives rejected
- Scroll-position-controlled playback (scrub): owner correction (f), TIMELINE.md:180.
## Provenance
OWNER (raw): "scroll never DIRECTLY does anything to progress. The director tracks scrolling with triggers, then triggers play etc." Glossary wording, CONTEXT.md:43: "Scroll never directly changes progress. The TimelineDirector tracks scrolling with triggers; triggers play segments." TIMELINE.md §0 (line 6), correction (f) line 180.
