# Page lift becomes a trigger-started Segment (visible change)
Status: accepted-by-owner (confirmed 2026-11-29, TIMELINE.md:145). Date: 2026-11-29.
## Context
The paper's end-to-1 lift is currently proportional to scroll (motion.js:54, :26; cfg.js:33). ADR-0001 forbids scroll-driven progress.
## Decision
Lift is a time-based Segment started by a trigger. Migrates last (TL8), not a TL1 blocker.
## Consequences
- Lift no longer tracks the finger; visibly different from published v13.
- TL8 touches motion.js and card.js; needs owner visual review.
## Alternatives rejected
- Keep lift scroll-proportional as an exception: breaks "scroll never sets progress".
## Provenance
design/TIMELINE.md §5 (line 96), §8 TL8 (line 125), §9.7 (line 145: "OWNER CONFIRMED 2026-11-29 (migrates last)"); design/TIMELINE-GAP-REVIEW.md (cut list).
