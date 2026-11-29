PASS
# TL1 re-review R2 (fresh reviewer; commit 573275c)
Run: `node checks/timeline-director.check.mjs` 23/23.

## Fixes verified
1. still flush: queued seek `then` now lives in `deferred`; setter clears `queue` and `deferred`. Mutant (drop `deferred = []`) -> `still-drops-then` FAILS. Killed.
2. unbounded drain: seek-finish `then` goes to `deferred`, merged at next advance. Mutant (always `queue`) -> `zero-duration-then-rearm-next-advance` FAILS (100000). Killed. Timed-chain carry unchanged (then-chain-same-advance green).
3. name drift: TIMELINE §1 now `play({machine,...})`; §8 table and §6 grep gate say `timeline.js`. No `timeline-director.js` left in design/public/checks (only quoted in review/factcheck notes). PENDING_WIRE added in publish.check with rot guard.
Also tightened `||` -> `&&` (seek-from-eq-to-sync, idle frame, still no-motion). OK.

## Findings
[should] `queue = []` in the still setter is dead: setter runs outside advance, queue is empty then (only `then` called mid-drain could reach it; `td.still = true` inside a `then` would hit it, untested). Add a check: `then` sets still=true while a later queued then exists, assert later then dropped; else delete the line.
[nit] Throwing `then` still escapes `advance` (R1 note); document for host at TL2/TL4.
[nit] TIMELINE §1 text on zero-duration then: add "or the next advance after a re-arm" is implied; no change needed.
No [must].
