# TimelineDirector is a separate module; machines know no scroll, triggers or relative timing
Status: accepted-by-owner (separation); Director internal split (one module vs timeline/trigger layers) is a design choice. Date: 2026-11-29.
## Context
Existing code mixes scroll reading into machines (stepState, motion.js:43; card.js tick). Machines must be settable to any p and testable alone.
## Decision
Machines expose only `setProgress(p, dt?)`, `span(from,to)`, optional `repaint()` (TIMELINE.md §2). One TimelineDirector owns relative timing (`all`, `then`), scroll tracking, triggers. Director has no easing knowledge; machines have no Director import, clock, scroll or trigger code.
## Consequences
- grep gate over machine files bans scroll/rAF/timer/Director names (§6); name-based, so y-data leaks need review.
- Pure core lets checks run with a fake clock (checks/timeline-director.check.mjs).
- Gantry/flywheel do not fit the contract: ADR-0004.
## Alternatives rejected
- Orchestrator/timeline owning easing, `ease` option (corrections (b), (j), TIMELINE.md:176,184).
- Two-module timeline/trigger split as an owner rule: design choice only (correction (d)).
## Provenance
OWNER (raw): "Machine components should not understand scrolling and triggers. Again that's the orchestrator job." Glossary wording, CONTEXT.md:6: "It does not understand relative timing, scrolling or triggers."; CONTEXT.md:30. TIMELINE.md §0, §2, §6; correction (d) line 178.
