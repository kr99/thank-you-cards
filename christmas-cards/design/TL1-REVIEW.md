# TL1 review (independent)
Verdict: **REVISE** (small). Logic matches spec; 22/22 TL1 checks and core.check pass; 3 fixes below, none structural.

## Must-fix
1. **Surviving mutant, `still` flush.** Deleting `queue = []` in the `still` setter leaves 22/22 green. Case: a seek/zero-duration `then` is queued (done, not yet run), then `still = true`, then advance: the `then` runs although still must drop it (§1, `still-drops-then`). Add that case to `still-drops-then` (play seek with `then`, set still before the next tick, assert not fired).
2. **Unbounded same-advance drain.** A `then` that re-arms a zero-duration play with a `then` (loop, `from===to`) re-queues into the live drain: 100000 iterations ran in ONE advance (scratch edge.mjs). Spec §1: zero-duration `then` runs on the NEXT advance. Fix: a node that finished as a seek (duration 0) pushes to a `nextQueue` swapped in after the drain; timed chains keep carry in-advance. Add a check.
3. **Name drift.** Spec §8 table says `public/timeline-director.js`; file is `timeline.js` (notes admit it). Either rename at wiring (TL4) or fix TIMELINE §8 to `timeline.js`; pick one before TL2 imports it. Also §1 shows `play(machine,{...})` but §8.1 shows `{machine,...}` segments; impl follows §8.1 (right, it is the one with group form). Fix the §1 text.

## 1. Spec conformance (§8.1 line by line)
Exports only `createTimelineDirector`; TL1 subset present: advance, play, still, handle {duration,state,cancel} (measure/bind/next absent). Linear value rule, exact `to` end, reverse, seek sync, `h.duration = span/speed`, group = longest, `then` on `done` only, per-machine supersede, still writes `to` once + drops `then`, dt clamp 100 ms, dt 0 on first call and still toggle, writes `[[m,p]]` once per machine (first position, last value): all OK. y/vh ignored: OK.

## 2. The 5 choices
- Group member superseded -> group `superseded`, its `then` dropped, siblings keep playing: **RIGHT**. §1 states exactly this ("group becomes superseded"); per-machine supersede (M-C) is untouched because the sibling machines are not replaced. Cancelling siblings would be wrong (mutant killed by 2 checks). Keep.
- speed<=0/NaN = seek: **RIGHT**, literal §1/§8.1. (Also span<=0/non-finite = seek: harmless.)
- `play()` writes ride out in the NEXT advance list: right (Systems read only that list); caveat for TL6: a play between frames shows in the following frame's list, not before.
- Segment started between frames takes the next frame's full dt: acceptable; document for TL2 (trigger plays happen inside advance, so no issue).
- Natural-seconds `el`, carry/speed: right, carry verified.
- Group `then`/member `then` order a,b,g: fine.

## 3. Purity
Grep: no document/window/performance/Date/Math.random/scroll/globalThis. Clock only via `nowMs`. PASS.

## 4. Edge cases tried (scratch)
OK: cancel inside a `then` (no later writes), then-chain carry, p never outside [0,1] over 70 jittery frames, end p === 1, time going backwards (dt 0), same machine twice in a group (group superseded, no crash), throwing `then` (carryList restored, later advance still works; the throw escapes `advance`, note for host). Fail: item 2.

## 5. Test quality (mutants in scratchpad copy)
Caught: dt clamp off, then-on-superseded, carry dropped, end not exact, speed ignored, sibling-cancel, per-machine supersede off, writes first-wins, group done on first, first-frame dt, inline `then`, still keeps `then` on seek (8/8 plus extras). Missed: `queue = []` removal (item 1). Weak: `seek-from-eq-to-sync` and `idle frame` assertions use `||` and are near-vacuous; tighten to `&&`/exact counts.

## 6. publish.check PG1 (unwired public file)
PG1 (publish.check.mjs:59-73) fails any file in public/ not reachable from index.html, by design (header l.4-5: "check-only or leftover"). Recommend: **do not edit PG1 and do not wire early**; keep `timeline.js` out of the publish run until TL4 imports it (TL4 is when map.js/card.js pull it in, §8). Concretely: allow an explicit `PENDING_WIRE = ["timeline.js"]` list in publish.check with a stated TL4 removal, or build TL1 under a non-public dir until TL4. The first is simpler; the list must be tiny and fail if the file IS reached (so it cannot rot). Do not publish with PG1 red.
