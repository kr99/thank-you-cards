# On reload, scroll restore or back/forward, passed machines start in their END state
Status: accepted-by-owner (confirmed 2026-11-29, TIMELINE.md:147; owner chose "Passed in end state (Recommended)"). Date: 2026-11-29.
## Context
A reader can land mid-card (reload, scroll restore, bfcache, back/forward). Machines above the viewport were never seen playing. Seeding them is visible behaviour (TIMELINE.md §4.7).
## Decision
`seed`: machines whose Stop is above the current one = DONE (seek to 1); the machine at the current Stop = IDLE and enters at once; below = IDLE. Runs on first frame, `measure()`, `still` true->false (§4.7).
## Consequences
- No replay of passed machines; no blank paper waiting for a touch.
- Release classification muted until first input or `restoreBy` (card.js:246).
- Off->on un-prints Stops below the reader (same as today).
- Revisable by changing the seed rule only; no API change.
## Alternatives rejected
- Replay all passed machines / start all IDLE: not recorded in repo; UNVERIFIED which options the owner was shown (owner-quotes lists only the chosen label).
## Provenance
OWNER (choice label): "Passed in end state (Recommended)". design/TIMELINE.md §4.7, §9.9 (:147).
