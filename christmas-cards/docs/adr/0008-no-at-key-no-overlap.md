# Segments have no `at`/overlap key: 18 names; overlap added only if a caller needs it
Status: accepted-by-owner (owner chose option "A: No overlap key (Recommended)", 2026-11-29; TIMELINE.md:150). Date: 2026-11-29.
## Context
CONTEXT.md:30 lists the Director's relative timing as "together, in sequence, overlapping". r6 had `at` (3 meanings: delay, view threshold, Offset). No audited caller needs a delay or overlap (TIMELINE.md:23).
## Decision
Relative timing = `all` (together) and `then` (in sequence, by FINISH). No `at`, no overlap key. Interface = 18 names (§7). View threshold = cfg `enterFrac`.
## Consequences
- Narrows CONTEXT.md:30 "overlapping": the glossary wording is now ahead of the code (owner call whether to edit it, HANDOFF-TIMELINE §7).
- Adding overlap later is additive: `then` takes an `overlap` seconds key (19 names), estimated from `h.duration`, fixed-duration parents only (TIMELINE.md:23).
## Alternatives rejected
- B: `overlap` seconds key on `then` (19 names). C: `at` seconds after group start (19 names). TIMELINE.md:150.
## Provenance
OWNER (choice label): "A: No overlap key (Recommended)". design/TIMELINE.md §1 (:23), §9.13 (:150), §7.
