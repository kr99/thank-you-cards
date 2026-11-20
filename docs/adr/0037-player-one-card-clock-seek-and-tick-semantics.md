# Player: one card clock; seek, replay and tick semantics

Status: accepted (user, 2026-11-19, `plans/timeline-design/state-map.md` CONFIRMED block; two locked tests fixed with user approval in `52c0e24`)

Decision:
- One playhead clock for both Lanes; total = `cardTotal` ([0011](0011-one-card-clock-across-lanes.md)). Transport (play, pause, loop) is rendered once, on the Message Lane.
- Seek past the end clamps to the total. Seeking earlier from ended stays paused at that time. Play at the end restarts at 0.
- Replacing the timeline mid-play clamps `t` to the new total.
- A tick that spans many events fires each once, in start order (ends before starts at the same time).
- No Chip at 0 means idle until the first start; zero Chips means ended at 0.
- Rebase shifts every Chip by the same amount, so a later Chip moves by the same shift ([0008](0008-typed-negative-start-rebases-with-confirmation.md)).

Open (review 2026-11-19, LOW): `play()` while paused at `t == total` does not restart; a Chip added at exactly the current `t` after a replace does not fire its start event. Undecided.

Source: `plans/timeline-design/state-map.md` "Player states", "Edge cases"; `plans/timeline-design/review-2026-11-19.md` L4-L7; `plans/timeline-design/main-handoff-2026-11-19.md` Round 3 (deleted 2026-11-19, recover from git history).
