# One master seed; each Effect derives its seed from master seed + kind + Chip id

Status: accepted (user, 2026-11-10)

There is one master Random seed, shown in the TEXT column. It also drives the circuit layout (the separate circuit seed control is retired; text seeds go). Each Effect derives its own seed deterministically from the master seed, its kind and its Chip id, so reordering Chips does not change any Effect's result. The share link stores only the master seed. The record does not name the alternative; a shared random stream would make reordering change outcomes (inferred).

Controls: a Regenerate button and a die/lock toggle. Die = a new random seed each Replay; lock = the same seed each Replay (hover text explains the current mode). Loop does not change the seed ([0028](0028-loop-replays-whole-card-and-holds-final-message.md)).

Source: `plans/layout-decisions.html` "Seed and Loop" and "Share" sections (deleted 2026-11-19, recover from git history); commit `127213e`.
