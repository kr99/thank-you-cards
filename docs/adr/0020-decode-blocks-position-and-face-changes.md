# decode/unscramble blocks x, y and face changes in current and later steps

Status: accepted (user, 2026-11-11). Partly superseded 2026-11-19 (later): decode is like reveal but letters settle one at a time; reveal locks the face only (accepted defaults, `plans/main-handoff-effect-states-2026-11-19.md`; [0033](0033-tight-spacing-exclusive-of-dice-shape-effects.md)). The x/y blocking now comes from [0005](0005-reveal-blocks-position-changing-chips.md), not from decode itself. Exact decode vs reveal difference: undecided.

Decision (2026-11-11): decode/unscramble prevents x/y/face changes in the current and following steps. This makes position tracking trivial (reveal-only mechanics).

Why superseded: the 2026-11-11 rule was a tracking simplification; on 2026-11-19 the user accepted a state model with two axes (shape dice to flat, face changeable to locked), and the face-only lock replaces the blanket block. The user's reason for changing is not quoted.

Source: 58c1a8fa-2803-4138-812c-9bbbf16c6572.jsonl ("decode/unscramble prevents x/y/face changes in the the current and following steps").
