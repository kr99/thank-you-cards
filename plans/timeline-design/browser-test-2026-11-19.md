# Browser test 2026-11-19

Result: BLOCKED at page load. 0 pass / 0 fail / 7 not run.

Run 1: src/main.jsx rendered null (nothing to test).
Run 2: main.jsx edited (uncommitted) to mount Timeline + chip player with 3 sample chips, 2 lanes (m, s). Page does not render:

    Uncaught SyntaxError: The requested module '/thank-you-cards/timeline-rules.js'
    does not provide an export named 'default'

Cause: timeline.js, timeline-rules.js and player.js are UMD/CJS; Timeline.jsx does `import T from '../timeline.js'`.
Vitest tolerates this; Vite dev serves them as native ESM with no default export.
Fix is outside main.jsx (convert to ESM, or add them to optimizeDeps/commonjs handling in vite.config.mjs). Not done: sources/config are off-limits.

| Behavior | Status |
|---|---|
| chip drag move, edge resize, snap 0.25s, Alt disables snap, typed start edit, -1 rebase confirm/cancel, play/replay from 0 | not run |

Console errors: the one above. Dev server stopped. Nothing committed.
