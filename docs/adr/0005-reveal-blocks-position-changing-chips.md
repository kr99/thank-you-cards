# After the reveal, only position-changing Chips are blocked; the reveal point is card-wide

Status: accepted

A Chip that permanently changes a Dice's x/y position (Sliding rows, Tight spacing; Parallax shift, now retired) must end at or before `revealAt`. The reveal point is the earliest reveal Chip (`REVEAL_KINDS`) in either Lane, so it is card-wide, not per Lane. Face changes (Wave, Dice rotate) are not blocked, since they spring back or do not move x/y. The reason is the user's rule that Dice have no assigned message until the reveal, so later moves would break assignment. Alternatives (per-Lane reveal, blocking face changes) were considered and left as one-array edits in `timeline-rules.js`.

Source: `plans/timeline-design/DESIGN.md` "Reveal rule: ANSWERED" (user quote) and invariant 7; transcript `~/.claude/projects/C--projects-thank-you-cards/c7fd83a0-509f-4a4d-b2d5-64dbc9155b00/subagents/agent-ade3d1be2ad87b114.jsonl` line 39 ("revealMsg2 = reveal point, card-wide"). Face-change question still flagged in DESIGN.md "Needs decision".
