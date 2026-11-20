# Dragging stops at 0 s; a typed negative start rebases the whole Timeline after confirmation

Status: accepted

Drag and slider input clamp `start` to 0 or more. Typing a negative start is the only way to go below zero. It opens a confirmation box. On confirm, every Chip shifts by the same amount so the typed Chip becomes 0, and relative offsets are kept. Cancel leaves the Timeline unchanged. The model exposes this as a pure `previewRebase` / `rebase` pair (`timeline.js`). The user's reason for the confirmation is to avoid errors.

Source: user words in session `58c1a8fa-2803-4138-812c-9bbbf16c6572.jsonl:190` ("if you go below zero ... this would be a confirmation box to avoid errors"); `plans/timeline-gantt-brief.md:14,23`; `plans/timeline-design/DESIGN.md` ops table (`typeStart`, `rebase`). Tests: `plans/timeline-design/component.test.jsx:242-255`. Renumber keeps offsets: user "yes" in the same brief.
