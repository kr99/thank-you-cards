# TL1 impl notes (telegraphic)
Files: public/timeline.js (name kept; TIMELINE.md now says timeline.js), checks/timeline-director.check.mjs (23/23).
Ambiguities, simplest reading taken:
- PG1: PENDING_WIRE=["timeline.js"] exemption in publish.check; fails if file IS reached -> REMOVE at TL4.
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
Review fixes (TL1-REVIEW):
- still-drops-then: +queued seek then dropped case (kills `queue=[]` removal).
- Seek (zero-duration) finishes push `then` to `deferred`; moved to queue at next advance start -> re-arming zero-duration loop = 1 step/advance. Timed chains still carry in-advance. Check: zero-duration-then-rearm-next-advance.
- TIMELINE.md: file name timeline.js; §1 play({machine,...}) = §8.1 form.
- Tightened `||` asserts (seek-from-eq-to-sync, still-writes-to-once, writes-list-shape idle).
- Host note: throwing `then` escapes advance; play() between frames writes ride in next advance list.
