# TL1 impl notes (telegraphic)
Files: public/timeline.js (spec §8.1 says timeline-director.js in §8 table; used timeline.js per brief), checks/timeline-director.check.mjs (22/22).
Ambiguities, simplest reading taken:
- PG1 publish gate: timeline.js unreached from index.html -> publish.check FAILS until TL4 imports it (or temp exemption). Not a regression in logic.
- Writes made by play()/still setter (sync `from`/`to` seeks) accumulate and ride out in the NEXT advance's list; advance write for same machine overrides (Map: one entry per machine, position = first write, value = last).
- Segment started between frames steps with next frame's full dt (no first-step-zero). TL2 plays inside advance.
- el kept in natural seconds (el += dt*speed); duration = span/speed; carry = overshoot/speed wall seconds.
- Group member superseded: group -> superseded, then dropped; sibling members keep playing. Group cancel cancels members. Group done = all done; carry = last finisher's.
- Group/nested `then` on members honoured (member then = ordinary segment then).
- Speed <=0/NaN, span <=0/non-finite, from===to: seek, write `to`, done sync, then next advance (dropped in still).
- Mid-`then` play: starts same advance, stepped with carried overshoot (only if >0).
- Still on: queued thens cleared. Still toggle (either way) = next advance dt 0.
- dt clamp DT_MAX=100ms; negative gap -> 0.
- y, vh ignored; measure/bind/next absent.
