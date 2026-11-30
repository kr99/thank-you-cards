# TIMELINE-CORE: TimelineDirector design r13 (2026-11-29). Read this + ONE cited appendix.
Vocabulary: CONTEXT.md. Labels: OWNER = owner said; PENDING = default awaiting confirm; DESIGN CHOICE = revisable. Nothing else is a rule. G§/C§/R7§ cites = removed review files (git history); durable facts in DECISIONS-TIMELINE.md.
Appendices (section numbers kept; TIMELINE.md = index): E = §1.1/§2.1 full rules; A = §4.1, 4.1a, 4.3-4.8; B = §3, §5, §6; C = §8 build table, §8.1, §8.1a checks; D = §9, §10, corrections log.

## 0. Owner statements this design must honour (verbatim, OWNER)
Scroll never DIRECTLY does anything to progress; the Director tracks scrolling with triggers, then triggers play. "Continue goes to the next animation and starts it." Segment = partial animation. Smoothing is a detail machines own, hidden from the Director. Release up reverses; release down plays to end at >= 5x. Off: no motion, machines go to end state (CONTEXT:50). Owner wants a SIMPLE interface.
Visible behaviour, 2026-11-29, verbatim: "The animations happen just outside view because of buttons and things. Make sure the machines are in view for the animations, and be sure to count the space of buttons at bottom and the animation size." (§4.1a, §9.15). Q2 scale-to-fit: NOT built (owner "Not now"); "Landscape matters not. Choose reasonable defaults for the rest".
Relayed, DESIGN CHOICE: no duration query; Off: Continue still scrolls to next Stop, instantly. CONFIRMED 2026-11-29: (a) Continue at card end: do nothing. (b) reload/restore: passed machines start END state, current starts normally. `at` removed (owner "CHOSE A").

## 1. Interface: 18 names (§7)
```js
const td = createTimelineDirector();       // no rAF, no performance.now, no options
const frame = td.advance(nowMs, y, vh);    // once/frame; returns [[machine,p],...] writes
td.measure();                              // host: load/resize/ResizeObserver/bfcache/print; re-reads boxes, reseeds
td.play({ machine, from = 0, to = 1, speed = 1, then })   // Segment; returns handle
td.play({ all: [segment...], then })
td.bind({ machine, el })                   // Trigger: one Stop per call; returns unbind
td.next()                                  // Continue (§4.4)
td.still                                   // boolean get/set (Off, reduced motion, print)
// handle: h.duration  h.state(playing|done|cancelled|superseded)  h.cancel()
```
Rules (full: E): progress 0..1, reverse = from>to, seek = from===to; speed multiplier only timing param; Duration = return value `span(from,to)/speed`; linear value rule, no easing; `then` on natural completion only; Director never reads machine p (own record); dt internal, DT_MAX cfg.

## 2. Machine contract
`setProgress(p, dt?)` idempotent in p; `span(from,to)` natural seconds at speed 1; `repaint?()`. Smoothing machine-owned. Anything integrating input (gantry, flywheels) = System, not Machine (B§5). Detail: E.

## 4. Triggers: scroll never sets progress (§4.1/4.1a, 4.3-4.8 in A)
### 4.2 State machine per bound machine (p = the Director's record)
| state | event | next | action |
|---|---|---|---|
| IDLE (p=0) | enter: at rest, animation fully inside usable view (A§4.1a), any Stop | PLAYING | `play(m,{from:p,to:1})` (OWNER) |
| PLAYING | within `breakAway` (`armed`=true whenever `|off|<=breakAway`; enter sets true, seed sets `|off|<=breakAway`) | PLAYING | ignored (OWNER) |
| PLAYING | Release up: EDGE, armed and `|off|>breakAway`; armed=false | REVERSING | `play(m,{from:p,to:0})` (OWNER) |
| PLAYING | Release down: same edge | FINISHING | `play(m,{from:p,to:1,speed:RELEASE})`, RELEASE=5 cfg, floor 5 |
| REVERSING | flip down (hysteresis `flipPx`; no re-arm; no Release while `|off|>breakAway`) | PLAYING | `play(m,{from:p,to:1})` 1x |
| FINISHING | flip up | REVERSING | `play(m,{from:p,to:0})` 1x |
| REVERSING / IDLE-in-view | back at Stop at rest | PLAYING | `play(m,{from:p,to:1})` 1x |
| PLAYING / FINISHING | segment ends | DONE | none |
| REVERSING | segment ends (p=0) | IDLE | re-entry replays (§9.14) |
| DONE | enter or Release | DONE | nothing (§9.4) |
| REVERSING | box fully above `y+top` (passed) | DONE | `seek(1)` |
| PLAYING (muted) | passed | PLAYING | unchanged |
| any | `td.still` | DONE | each bound machine `setProgress(1)` once |
No HELD state; hold-on-stop internal (A§4.5).

## 7. Names (18)
Director 6 (createTimelineDirector, advance, measure, play, bind, next) + still; handle 3 (duration, state, cancel); segment keys 6 (machine, all, from, to, speed, then); bind keys 2 (machine, el). Positional args, return values, cfg constants, machine contract (3), test export `stepTrigger` are not names.

## 8. Build (table in C)
TL1 Director core (public/timeline.js) done. TL2+2b trigger-core.js done. TL3 dropped (owner). TL4 map Machine + bind/measure adapter: stopped mid-work, WIP unverified. TL5 page Machine + next() + scroll segment; TL6 gantry System; TL7 tune/labels handles + grep gate (B§6); TL8 page lift Segment (owner visual review).
