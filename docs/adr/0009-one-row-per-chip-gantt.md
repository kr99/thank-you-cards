# One row per Chip in the Timeline UI, with the playhead kept

Status: accepted. Partly supersedes the Track grouping in [0002](0002-one-track-per-effect-per-lane.md) for the UI.

Each Chip gets its own row: an editable start box aligned at the row's left, a slider track where the Chip slides and shows its start, and right padding so a Chip can be dropped "after" the current stream. Each Lane's message input sits left of its Lane. The approved design dropped the ruler, playhead and play/pause. The user then chose "Gantt + keep playhead": the ruler, playhead and play/pause stay as an extra.

Source: user words `58c1a8fa-2803-4138-812c-9bbbf16c6572.jsonl:190` ("one row per chip ... start time be an editable box"; "chips CAN overlap"); user approval `58c1a8fa-2803-4138-812c-9bbbf16c6572.jsonl:119` ("go with it"); user answer `e408f9d2-e323-45f1-a5ed-e8b2ff0ee36e.jsonl:468` ("Gantt + keep playhead"); `plans/timeline-gantt-brief.md:9-12`; `plans/timeline-design/main-handoff-2026-11-19.md:70-71`. Conflict: `v2/GLOSSARY.md:94` still says each Lane has its own Ruler and Playhead. See the ambiguity list.
