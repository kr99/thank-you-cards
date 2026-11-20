# After the reveal, only position-changing Chips are blocked; the reveal point is card-wide

Status: accepted. Partly superseded by [0033](0033-tight-spacing-exclusive-of-dice-shape-effects.md) (2026-11-19, later); full replacement awaits the state-model ADR (`plans/main-handoff-effect-states-2026-11-19.md`).

A Chip that permanently changes a Dice's x/y position (Sliding rows, Tight spacing; Parallax shift, now retired) must end at or before `revealAt`. The reveal point is the earliest reveal Chip (`REVEAL_KINDS`) in either Lane, so it is card-wide, not per Lane (`revealMsg2` is a reveal point; confirmed 2026-11-19). Face changes (Wave, Dice rotate) are not blocked, since they spring back or do not move x/y. The reason is the user's rule that Dice have no assigned message until the reveal ([0019](0019-dice-have-no-message-until-reveal.md)), so later moves would break assignment. Alternatives (per-Lane reveal, blocking face changes) were considered and left as one-array edits in `timeline-rules.js`.

Conflict, resolved by date: this ADR and `state-map.md` (2026-11-19 08:35) keep Tight spacing in `UNAVAILABLE_AFTER_REVEAL`; ADR 0033 and the accepted defaults (2026-11-19 20:19, later) say reveal does not forbid Tight spacing and reveal locks the face. Later wins; the code table changes with the state-model ADR.

Source: `plans/timeline-design/DESIGN.md` "Reveal rule: ANSWERED" (user quote) and invariant 7; transcript `~/.claude/projects/C--projects-thank-you-cards/c7fd83a0-509f-4a4d-b2d5-64dbc9155b00/subagents/agent-ade3d1be2ad87b114.jsonl` line 39 ("revealMsg2 = reveal point, card-wide"); `plans/timeline-design/state-map.md` CONFIRMED.
