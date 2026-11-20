# Two Lanes, each its own timeline, with one Track per Effect per Lane

Status: accepted. Partly supersedes [0009](0009-one-row-per-chip-gantt.md) for the UI. Scope question resolved 2026-11-19 (`plans/timeline-design/state-map.md` CONFIRMED, commit `871f942`): one-per-kind is per Lane; `lettersRotate` may repeat; playback is one card clock ([0037](0037-player-one-card-clock-seek-and-tick-semantics.md)).

The Message and Sub-message Lanes are separate timelines with their own Ruler, Playhead, Palette and Append zone, and each Effect gets one Track per Lane. Same-Effect Chips share their Lane's Track. The one-per-kind rule is scoped to the Lane (`ONE_PER_KIND_SCOPE = 'lane'`), so the same Effect may appear once in each Lane. The alternative, a total-scope rule (`'total'`), was on the table and is a one-line change if reversed.

Source: `v2/GLOSSARY.md` Flagged ambiguities (RESOLVED round 6); commits `71ee2d8` (Track per Effect per Lane), `529f81d` (one Track per Effect, multi-Chip Tracks); scope question still open in `plans/timeline-design/DESIGN.md` "Needs decision"; reveal table in `~/.claude/projects/C--projects-thank-you-cards/c7fd83a0-509f-4a4d-b2d5-64dbc9155b00/subagents/agent-ade3d1be2ad87b114.jsonl` line 39 ("One-per-kind per lane").
