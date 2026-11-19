# Each Effect derives its seed from master seed + kind + Chip id

Status: accepted

There is one master Random seed. Each Effect derives its own seed deterministically from the master seed, its kind, and its Chip id, so reordering Chips does not change any Effect's result. The share link stores only the master seed. The record does not name the alternative; a shared random stream would make reordering change outcomes (inferred).

Source: `plans/layout-decisions.html` "Seed and Loop" section (master seed, per-effect derivation, locked/die modes); `plans/layout-decisions.html` Share section (link stores master seed only); commit `127213e`.
