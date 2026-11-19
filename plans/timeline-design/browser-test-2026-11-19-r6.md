# Browser test r6 (2026-11-19)

Tool: Claude in Chrome. Viewport set 1024x768 (screenshot frame 1472x812). Dev server `timeline` on :5179 was already running (reused, not stopped).

## Structure checks
| Check | Result |
|---|---|
| `timeline-m` and `timeline-s` inside `main#card-layout` | PASS (`main` has id `card-layout`, not class) |
| Palette buttons | PASS, but labels are `add <effect>` (testid `palette-btn-*`), not `+Effect`. Draggable=true |
| One Track per Effect per timeline (no duplicate track testid) | PASS (m: track-fade, track-crawl, track-blur; s: track-blur) |

## GIF items
| Item | Result | Note |
|---|---|---|
| a. Palette drag-in (+Effect onto Track) | FAIL (real mouse), PASS (synthetic only) | `left_click_drag` from `palette-btn-blur` to `track-fade` added nothing. Synthetic DragEvent sequence later showed a `track-blur` row in m. Timing unclear; not a real drag. |
| b. Live drag (Chip follows pointer) | NOT VERIFIED | Tool only does start/end drag, no mid-drag frame. |
| c. Snap to other Chip edge | PASS (end state) | `chip-b` left edge moved to `chip-a` right edge (641 css px). Not seen live. |
| d. Both timelines visible | PASS | Final screenshot shows MESSAGE and SUB-MESSAGE. |

## GIF
- Recorded 3 frames only (tool limit of drag steps; too few for a smooth demo).
- Export reported success: `timeline-demo-2026-11-19-styled.gif`, 273KB, 1472x812.
- NOT found at `C:\Users\kimba\Downloads\timeline-demo-2026-11-19-styled.gif` (searched C:\Users\kimba depth 4). Check Chrome's download location.

## Console
- Error count: 0 (read_console_messages, onlyErrors, two reads).

## Other
- Tab opened by me, closed after run. Tab 1137917446 (pre-existing) left untouched.
- Nothing committed. No source/test edits.

## Round 6 re-run (2026-11-19, commit 335c5a7)

Tool: Claude in Chrome, new tab 1137917480. Dev server `timeline` on :5179 already up (HTTP 200). Harness: synthetic DragEvent/PointerEvent via javascript_tool. Automation mouse-drag does not fire HTML5 DnD.

| Check | Result | Evidence |
|---|---|---|
| (a) Palette drag-in | PASS | blur dropped on M `track-fade` → new `track-blur` in M (tracks now fade, crawl, blur). Needs one shared DataTransfer across dragstart/dragover/drop; a fresh DataTransfer per event dropped silently (harness artifact, not app bug). |
| (b) Duplicate rejected | PASS | fade dragged over M `track-crawl` (fade already in M): `data-invalid=true`, class `cursor-no-drop ring-rose-400 bg-rose-50/60`; drop → `role=status` text "Fade already in this lane". |
| (c) Live move mid-drag | PASS | pointerdown on `bar-b` + pointermove at +20/+60/+100px: `chip-b` left 721→741→781→821 css px before pointerup. Screenshot ss_8778gxo41 taken with button held shows crawl already shifted. |
| (d) Both timelines in card | PASS | `main#card-layout` contains `timeline-m` and `timeline-s`; screenshot shows MESSAGE and SUB-MESSAGE. |
| Console errors | PASS | read_console_messages onlyErrors: 0 entries. |

GIF: NOT delivered as specified.
- gif_creator captures frames only on computer/navigate actions. Re-run got 1 frame (a click + screenshot), so export is a single-frame 1472x812 file, 96KB. Not a demo.
- Export reported `demo-2026-11-19.gif` downloaded; not found in `C:\Users\kimba\Downloads` or depth-5 search of `C:\Users\kimba`. Not moved, not committed.
- To fix: drive ~10-15 clicks/drags with computer actions between start_recording and stop_recording, or record with the built-in browser pane.

Bugs / notes:
- No app bugs found in the four checks.
- A `dragover` invalid state is set but the drop message is the only text feedback; it is a role=status node that renders only after the drop.
- Built-in browser pane (Claude_Browser) was accidentally navigated to the app URL (tab-2) during the run. Not touched further.
