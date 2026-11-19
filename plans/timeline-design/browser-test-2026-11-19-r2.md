# Browser test 2026-11-19, run 2 (after ESM commit ab21080)

Supersedes the BLOCKED result in [browser-test-2026-11-19.md](browser-test-2026-11-19.md).
Setup: `npm run dev` (vite, :5179), viewport 1024x768, PX_PER_SEC=80. Sample: a(m,0s,2s) b(m,3s,2s) c(s,1s,2s).
Page loads, 0 console errors. Component is unstyled by design (0 className in src/Timeline.jsx).

| Behavior | Action | Observed (chip@left/width px) | Result |
|---|---|---|---|
| Page load | open / | renders Timeline, no errors | PASS (was BLOCKED) |
| Play/pause | play, wait 1.5s, pause | playhead 0px → 121px (~1.5s), stops | PASS |
| Drag move + snap | drag bar-c +~77px | c 80px → 160px (= end of a, 2.0s) | PASS |
| Typed start edit | start c = 3.5, Enter | c → 280px (3.5s) | PASS |
| -1 rebase prompt | start a = -1, Enter | confirm/cancel panel shown, no change yet | PASS |
| Rebase confirm | click confirm | a 0px, b 240→320, c 280→360 (all +1s, gaps kept) | PASS |
| Alt disables snap | — | not run (drag tool can't hold Alt) | NOT RUN, covered by component.test.jsx |
| Replay from 0 | — | not run | NOT RUN, covered by player.test.js |

Note: snap is magnetic to other chips' edges and 0 (`T.snap(t, targets)`), not a 0.25s grid.
