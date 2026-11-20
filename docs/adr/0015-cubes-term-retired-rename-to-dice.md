# Retire "cube" term; rename cubesRotate to diceRotate (fadeCubes likewise)

Status: accepted (user, 2026-11-19).

Decision: the shape is a "die" (dice), not a "cube". Other dice shapes are planned. Rename `cubesRotate` to `diceRotate`, `fadeCubes` to `fadeDice`. Do not use "cube" in new code, UI labels, or docs. Glossary term: die/dice.

Supersedes: "cubes" as the term (2026-11-05, "Text blanks ... are cubes", transcript 06cc7555 line 22; 2026-11-10 "cubes/dice (glossary term)", e2f58082 line 221).

Why: the user plans other dice shapes; "cube" would be wrong for them.

Source: 40597dd4-78ab-4fe9-8ad4-e9ebff59497a.jsonl line 316 ("so cubesRotate->diceRotate"), which cites a previous convo where the naming was decided. That earlier session is NOT yet located in the jsonl files (open item in plans/adr-sources/decision-ledger.md).
