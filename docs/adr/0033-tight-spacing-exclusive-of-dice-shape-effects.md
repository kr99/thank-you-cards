# tightSpacing excludes dice-shape effects; reveal locks the face

Status: accepted (user, 2026-11-19). Sub-state model not yet designed; user is designing it now.

Decision:
- tightSpacing is exclusive of dice-shape effects (slidingRows, slidingLanes, diceRotate).
- tightSpacing is not exclusive of message lock.
- fadeDice is a transition, not a sub-state.
- Model: mutually exclusive sub-states, with effects that transition between them.
- reveal means no more shuffling (as with slidingRows). reveal locks the die face.
- decode is like reveal, exact difference unknown.

Open: the tightSpacing vs reveal conflict is raised, not closed. See plans/adr-sources/effect-states.md.

Source: 40597dd4-78ab-4fe9-8ad4-e9ebff59497a.jsonl line 316.
