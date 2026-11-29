# TimelineDirector: one deep orchestration module (design r6, 2026-11-29, designer; docs only)
Binding vocabulary: CONTEXT.md (Machine, Progress, Keyframe/Offset (machine-internal), Segment, Speed multiplier, Duration (return value), Smoothing (machine-owned), TimelineDirector, Trigger, Stop, Release). Facts: TIMELINE-AUDIT.md ("A§n"). Lenses: codebase-design (module/interface/seam/depth), Ousterhout, honey. r6 = rewrite of the interface and trigger model on the owner's glossary; r5 body kept below as Appendix (r6 wins on conflict; conflict list in §10).
Owner words are quoted from CONTEXT.md; everything else is DESIGN CHOICE and listed in §9 (Open design choices).

## 1. Interface (what a caller must know)
```js
const td = createTimelineDirector({ dtMax = .1 });   // no rAF, no performance.now
td.advance(nowMs, fresh = false)                      // once per frame; dt = fresh ? 0 : min(delta,dtMax)/1000
td.t  td.dt                                           // the one clock (seconds) / this frame's dt
const h = td.play(machine, { from = 0, to = 1, speed = 1, at = 0, then })   // ONE play function
const h = td.play({ all: [segment...], at = 0, then })                      // together
h.duration  h.elapsed  h.state  h.cancel()            // seconds at this speed / seconds so far / "run"|"done"|"cancelled" / stop, idempotent
td.still                                              // boolean get/set (Off, reduced motion)
const un = td.bind({ machine, el, stop: { y, breakAway }, click })          // Trigger (§4)
```
- **Segment** = `{machine, from, to, speed, at, then}` or group `{all, at, then}`. Progress is 0..1 (= 0..100%). `play(machine, o)` = `play({machine, ...o})`.
- **Reverse = from > to. Instant seek = from === to** (one `setProgress(p)`, handle `done`, `duration` 0; also in still: a seek is a pose command). No `dur`, no `ease`, no `seek`/`reverse`/`pause` names.
- **Speed multiplier is the only timing parameter a caller gives a Segment** (1 normal). **Duration is a return value**: `h.duration = machine.span(from,to) / speed` (seconds, fixed at play start; for a group = longest member end; for a `then` chain = estimate, see §3).
- **Together / sequence / overlap unchanged from r5**: `all` = together; `then` starts when the parent finishes or is superseded; `at` = seconds after its group start (negative on `then` = overlap, clamped to the parent start). `at` is a RELATION between segments (TimelineDirector territory per CONTEXT: "relative timing"), not a segment duration; flagged §9.7.
- **Value rule (linear; the Director has no easing knowledge)**: each frame `p = from + (to-from) * clamp01(el / duration)`; `machine.setProgress(p, td.dt)`; at `el >= duration` p = `to` exactly. `play` writes `setProgress(from)` synchronously (trigger frame draws `from`).
- **Supersede, still, cancel, group handle, dedupe**: as r5 (per-segment supersede of the same machine; superseded = finished so `then` runs; cancel kills the tree; still: ranged plays write nothing, seek writes; no dedupe in the Director).
- **Sequencing is by FINISH, never by computed time.** `then` hangs off the finishing segment, so a target that moves (gantry carry toward a page that scrolls, scroll segment to a moving stop) never breaks order. `h.duration` after play is informational (progress bars, tune readout, tests); nothing in the Director schedules from it except `at` offsets inside a group, which are caller-given.
- **No separate duration query** (owner: only if needed). `h.duration` after `play` suffices for every audited caller (§3). Re-add trigger: a caller that must know a duration BEFORE deciding to play (none found; a "dry-run" `span` already exists on the machine, §2, if ever wanted).

## 2. Machine contract (CONTEXT: Machine, Progress, Keyframe, Smoothing)
```js
machine.setProgress(p, dt?)   // required. Idempotent in p; exactly the pose of p when p stops changing
machine.span(from, to)        // required. natural seconds at speed 1 (machine knows how long it should take)
machine.repaint?()            // rebuild hook, as r5
```
- Keyframes and Offsets live inside the machine; the Director never names them. Phase tables inside page machines (A§7.2; r5 residual) stay machine-internal; migration to one normalised p per machine is tracked, not a gate.
- **Smoothing is machine-owned and hidden.** Two mechanisms, invisible to the Director: (A) shape p through a curve (heads.js:28 `smoother`); (B) chase p over time (plant lag/slosh/lift, plant.js:313-315; map's drawn m). A machine that chases must land exactly on p when p stops changing (snap within eps) and treat `setProgress(p)` without dt (seek, tests, still) as "set directly".
- **How a machine gets dt (DESIGN CHOICE, §9.1)**: candidates (1) optional 2nd arg `setProgress(p, dt)` handed through (current); (2) a read-only `ctx.dt` injected at construction; (3) CSS transition (no dt, but Off-killed `html.still *` base.css:111 and not drivable by a fake clock). Least leaky = (1): the Director passes an opaque number it already owns and never interprets it; the machine has no clock, no import of the Director, nothing to mock but a number; (2) adds a construction seam per machine and a shared mutable; (3) hides time from tests. Recommend (1). A machine that needs NO smoothing ignores dt.
- `span` replaces every `dur` a caller used to pass. It may read geometry/cfg at call time (snapshot at play start; tune edits apply from the next Segment, CONTEXT).

## 3. Duration callers -> machine-owned natural duration + speed multiplier
Source: audit A§5/A§1-2; lines verified in public/*.js.
| caller | today (file:line) | derives from | r6 |
|---|---|---|---|
| page job (T 6.6, exit 1) | cfg.js:33 `core.play.{T,exit}`; card.js:259; motion.js:24,47,66 | FIXED config | page machine `span(a,b) = |b-a| * (T+exit)`; seconds rig and `job` snapshot become the machine's span snapshot (r5 rig/job collapse into the machine) |
| map | cfg.js:316 `map.T` 12; map.js:143,157,198 | FIXED config | `span = |b-a| * map.T` |
| gantry stage | cfg.js:178 `stage.T` 4; backdrop.js:325 (floor) | FIXED floor | see next row |
| gantry carry | backdrop.js:325 `T = max(stage.T, 1.875*L/(vmax*(PH.carry-PH.lift)))`, :260 cap `vmax*dur/1.875` | DISTANCE (L between pick and drop) | `span` = that expression evaluated at play start; moving target (the next page scrolls): estimate only, finish drives `then` |
| K glide | continue.js:33 `D = min(|y1-y0|/fast, maxS)`, :37 `dur = D + (ei+eo)/2` | DISTANCE | scroll segment (Director-internal scroll machine, §4): `span = |dy|/fast` clamped to maxS plus ramp time; ramps (smootherstep :34-37) = its own shaping |
| placer arm vmax | placer.js:86 `dTravel = vmax*travel*(1-ramp)` | DISTANCE CAP inside the fixed page T (audit A§5 calls vmax a speed; code reads as a reach cap: VERIFY, §9.8) | stays a machine config key (not a speed multiplier) |
| velTau | backdrop.js:540,547; cfg.js:161 | not a duration: smoothing time constant | machine-owned Smoothing, no mapping |
- **Count**: derive duration from distance = 2 (gantry carry backdrop.js:325/:260, K glide continue.js:33). Fixed config = 3 (page job, map, stage floor) + 1 fixed-with-distance-cap (placer). Non-duration smoothing taus = 1+ (velTau; lift.tau cfg.js:33, valve.tau cfg.js:240).
- **tune.js 0.5-2x -> speed multiplier**: tune.js:60 builds each range as `def * TU.range` (0.5..2) over cfg durations/speeds (A§5: no speed multiplier exists, tuning edits T/vmax). Now each machine gets one tune key `speed.<machine>` (range 0.5..2, default 1) passed as `speed` to its next `play`; T/vmax stay natural-duration config. Edit applies from the next Segment (CONTEXT). Cfg keys `core.play.T`, `map.T`, `works.gantry.vmax` keep their meaning (natural duration) and stay tunable as authoring values.

## 4. Triggers (CONTEXT: Trigger, Stop, Release); scroll never sets progress
The TimelineDirector watches scroll and click; `td.bind` registers a machine's zone. Scroll position is only classified into events; it is never mapped to p. Every effect is a `play`.
State machine per bound machine (p = current Progress, kept by the machine; the Director reads it through `h`'s last value it sent):
| state | event | next | action (owner rule) |
|---|---|---|---|
| IDLE (p=0, not in view) | enters view / reaches its Stop | PLAYING | `play(m,{from:p,to:1,speed})` ("plays when it scrolls into view") |
| IDLE | click (Continue/knob) | SCROLLING | scroll segment to the Stop (Director animates scroll position like any other segment, §4.2); on finish -> PLAYING |
| PLAYING | scroll within stop (jitter, snaps back) | PLAYING | ignored ("does not change playback") |
| PLAYING / HELD | Release up (machine moves down and out) | REVERSING | `play(m,{from:p,to:0,speed})` ("reverses from its current progress, at speed") |
| PLAYING / HELD | Release down (machine moves up and out) | FINISHING | `play(m,{from:p,to:1,speed:max(speed,releaseSpeed)})`, releaseSpeed = 5 tuning value ("5x or more") |
| REVERSING | reader reverses direction | PLAYING | `play(m,{from:p,to:1,speed})` instantly, from current p (supersede) |
| FINISHING | reader reverses direction | REVERSING | `play(m,{from:p,to:0,speed})` instantly from current p |
| PLAYING | segment `done` | DONE | none (page lift, next-machine staging read `done`, r5 need 20) |
| REVERSING | `done` (p=0) | IDLE | re-entry replays |
| DONE | Release up | REVERSING | per CONTEXT applied to the machine as it stands; OWNER SILENT on a finished machine (§9.4) |
| any | `td.still` | still | cancel; machines go straight to end state (CONTEXT: Off/reduced motion) |
| any | hidden tab | frozen | clock pause = dtMax (CONTEXT: hidden tab pauses) |
- Events classified by the Director from scroll: "enters view" = machine box vs viewport at threshold `at` (cfg `core.play.at` .95; `lead` .6 chaining TBD, §9.5); "within stop" = |scrollY - stop.y| <= `breakAway`; Release = |scrollY - stop.y| > breakAway with sign giving up/down; direction flip = sign of scroll delta changes while in REVERSING/FINISHING.
- **4.2 Click -> scroll**: the Director holds an internal scroll machine `{setProgress(p) = scrollTo(0, lerp(y0,y1,shaped p)), span(0,1) = |y1-y0|/fast clamp maxS + ramps}` and plays it like any segment; `then` = the bound play. User wheel/touch/key/scrollbar input cancels the handle (trigger, owner-side). It reads no machine file; it is Director code, not a Machine, so the grep gate (§6) has no exemption. Replaces K's own tau, readback and `cont.step(dt)` (continue.js:138-146; r5 TL5 deleted).
- **4.3 Hold the viewport on a Stop during playback (snap/resistance)**. Minimal interface: `bind({stop:{y, breakAway}})`: while the machine is PLAYING the Director keeps scroll at `y` unless input exceeds `breakAway`; outside playback no hold. Implementation RISK (§9.2): (a) CSS `scroll-snap-type: y mandatory` toggled by a class while playing: cheap and native momentum, but `breakAway` cannot be set, snap fights the Director's own scrollTo (turn it off during scroll segments), iOS rubber-band, per-browser difference; (b) JS resistance (non-passive wheel/touch handlers accumulate virtual delta, `preventDefault`, release when > breakAway): exact rule, but breaks native momentum, a11y (keyboard, scrollbar drag, find-in-page), passive-listener warnings. Recommend (b) behind `stop` so the rule is testable with fake events; prototype before commit. The Release event is the same either way.

## 5. Audit scroll-driven findings under "triggers only": what changes
1. **Page lift** (motion.js:54 `pOf` end+(1-end)*shown; liftAt :26; lift.from/to/tau cfg.js:33; A§2a paper, A§7.3 two p per page): today scroll position drives the paper's p continuously (eased). That is scroll controlling progress. Change: the paper becomes a machine; its end->1 lift is a Segment started by a trigger (`done` of the page job, or Release), played at `speed`; `lift.tau/snap` become that machine's Smoothing; `lift.from/to` become trigger thresholds only. VISUAL CHANGE: no scroll-proportional lift. Owner to confirm (§9.3).
2. **Map scroll read** (map.js:183-186 box/stopY, :198-199 `stepState(... y, vh, top, h)`): map keeps only `setProgress`/`span`; box, y, vh, stop move to its `bind`; same state machine as pages (kills the duplicated trigger logic, A§2b quirk).
3. **Continue glide** (continue.js:138-146 `scrollTo(prof.at(tau))`, `last=scrollY` readback, drift cancel :139): becomes the Director scroll segment (§4.2); drift/user-input cancel = Director trigger; K no longer owns tau, profile clock, readback; `profileOf` survives only as the scroll machine's shaping and `span`.
4. **stepState** (motion.js:43; idle/play/printed): replaced by the trigger state machine (§4); loses `t`/`t0`/clock branch (r5 TL3b); `done` = segment state; `printed` = DONE; `lead` (prev page centre, motion.js:32) and `at` need an owner call (§9.5).
5. **Not in the audit's list but scroll-as-progress**: trains/flywheel/governor/gauge/puff/plant shafts read eased scroll `y` or scroll velocity (backdrop.js:144,540-547; A§2c, A§3). They are scroll responses, not Progress. §8 and §9.6.
6. ys easing (card.js:209, motion.js:10) is scroll smoothing for those readers, not progress; stays outside machines.

## 6. Machine-rule grep gate (restated; wired in TL2 as before)
Scope (r5 D5): heads, placer, ornament, origami, page, feed, paper, map machine, heads3d-*, placer3d, rig3d, works3d*, arm3d, back3d, kit3d, engine3d, map3d. Fail on any match:
- `scrollY|scrollTo|innerHeight|getBoundingClientRect|IntersectionObserver|addEventListener\(["'](scroll|wheel|touch|pointer|click|key)`: machines do not read scroll or watch events (Triggers are the Director's).
- `performance\.now|requestAnimationFrame|setTimeout|setInterval`: machines own no clock; time arrives only as the optional `dt` argument.
- `stepState|bind\(|TimelineDirector|timeline-director` and any `import` path resolving to `timeline-director.js`/`motion.js` trigger code: machines do not import the Director or read Triggers.
- Allowed: smoothing math on `dt`, `span`, `setProgress`, keyframe tables.
Systems outside the lint (frame-fed: plant.js, backdrop.js integrators) are an OPEN choice, not an exemption by default (§8, §9.6).

## 7. Interface names, recounted (r5 said 19; r6)
- Director top level (7): createTimelineDirector, advance, t, dt, play, still, bind.
- Handle (4): duration, elapsed, state, cancel (r5 `value`->`elapsed`, `t0` dropped: gantry run identity = `td.t` captured by card at play).
- Segment keys (7): machine, all, from, to, speed, at, then (r5 `dur` -> `speed`; `m` -> `machine`).
- Options (2): `dtMax` (constructor), `fresh` (advance).
- `bind` spec keys (6): machine, el, stop (nested y, breakAway), click.
- Total 26 (7+4+7+2+6; r5 19: +7 = `bind` and its 6 keys; net 0 on play; `cont.step` and stepState scroll inputs retire). Machine contract (3): setProgress, span, repaint (+ optional dt arg, not a name).
- Removed vs r5: `ease`, `dur`, `value`, `t0`, `cont.step`, stepState scroll inputs.

## 8. Stateful machines (gantry, flywheel, governor, puff): UNCONFIRMED design choice (owner has not answered)
Recommendation: NO exemption. The gantry follows the same rule: set to Progress; internal state (carry/ghost/return history, integrators) is the machine's private Smoothing. Evidence (backdrop.js): `gantryPose(st,plays,t,geo)` is pure in (plays,t,st) (:276-280); `gantryStep` mutates only at discrete edges (:296-318: run/targets, ghost, lastI); stage progress is already `(t-run.t0)/run.T` (:247) = a segment in disguise; carry duration is distance-derived (:325), i.e. `span`. Therefore gantry = machine with `span` (§3) and `setProgress(p, dt)`; `gt` accumulator retires (r5 TL4 follow-up becomes the rule, not a follow-up).
Does NOT fit: flywheel `run += k*vs*dt` (:543) with `vs = smoothVel(vs, frame.vel, frame.dt, velTau)` (:540), governor `hold` (:547), puff gate on `frame.vel` (:544-547), trains `s.y` (:144). These integrate SCROLL VELOCITY: they are not a function of progress and cannot be set to a progress; under "machines do not read scroll" they cannot be machines at all. Options in §9.6.

## 9. Open design choices (all UNCONFIRMED unless noted)
1. dt to machines: (1) optional `setProgress` arg (recommended) / (2) injected `ctx.dt` / (3) CSS. §2.
2. Stop hold mechanism: CSS scroll-snap vs JS resistance; `breakAway` threshold; risk list §4.3. Needs a prototype.
3. Page lift: scroll-proportional today; trigger-started segment in r6 (visible change). Owner confirm.
4. DONE machine + Release up: reverse a finished page (re-un-print) or stay done? CONTEXT silent. Also re-entry of a DONE machine from above.
5. `at` (.95) and `lead` (.6, prev-page chaining) as in-view rules; owner said only "scrolls into view". Keep `at`, drop `lead`? Drop = pages start only on view.
6. Scroll-velocity systems (flywheel/governor/puff/plant shafts/trains): (A) remain frame-fed Systems outside the Machine lint (an exemption, but they set no Progress and are no Segment); (B) become time-driven idle machines (idle phases exist, plant.js:43-49; loses scroll response, visible change); (C) Director feeds them a Trigger-derived `speed` instead of progress. Recommend (A) with the lint scope stated; owner call.
7. `at` offset as a caller key (relation between segments) vs `then`-only overlap: kept for together-with-delay and overlap (owner keeps arrays/then/at, r4 §9.1).
8. placer vmax: reach cap in fixed T (code) vs speed (audit): verify before tune mapping; if cap, it is not a speed key.
9. releaseSpeed: `max(speed, 5)` (floor) vs `5 * speed`; value is a tuning key.
10. Hidden tab: dtMax .1 invariant and <10 fps caveat carried from r5 §9.2.
11. CONTEXT.md holds glossary only ("no implementation details"): the §4 state machine is derived from its Playback rules and kept here, not written into CONTEXT.md. If the owner wants the rules table in CONTEXT.md, move §4's first four columns.

## 10. r5 conflicts (r6 wins)
tl -> td/TimelineDirector; `dur`/`dur:` -> `speed` + `machine.span`; `h.value` -> `h.elapsed`; `h.t0` dropped; `play(...)` seconds rigs (`to:T+exit,dur:T+exit`) -> page machine progress 0..1 with `span`; `cont.step(dt)`/TL5 -> Director scroll segment; stepState/`f.done` trigger layer -> `bind` state machine (§4); r5 §1 Interface and §1b D2/D3 superseded; names count 19 -> 26.

---
# APPENDIX: r5 body (kept, historic; read with §10)
## 0. Components, interfaces, file ownership, build order
| # | component | file (sole editor) | interface | needs | checks |
|---|---|---|---|---|---|
| TL1 | **timeline** (deep module): clock, dtMax, linear plays, handles, Off | NEW `public/timeline.js` (pure; no DOM/rAF/performance.now) | §1 | none (no curve library: orchestrator has no easing knowledge; `clamp01` local) | NEW `checks/timeline.check.mjs` (fake clock) |
| TL2 | pilot: map on timeline | `map.js`; `motion.js` **stepState/new `playS` only** (additive, legacy exports kept until TL3); `card.js` tick line + `createMap` host + **map driver = inline in card.js** (scroll box, `stepState`, `tl.play(mapMachine,{dur:C.T})`; no new file; card.js is sole editor) | map = Machine; stepState gains `f.done` | TL1 | `core.check` (new f.done cases; legacy cases still green), `map.check` (gets a `createTimeline()` harness; was "unchanged" in r1: wrong), pt.check J re-run, TM1-TM4 |
| TL3a-1 | page job on timeline: page rig (seconds), `job` {T,exit,END} snapshot, `f.done`, print/Off/replay; legacy fns KEPT | `card.js`, `cfg.js` (core.play), `motion.js` | page rig `{set(s), repaint(), drop}` | TL1, TL2 | pt.check J1-J7 (J within 1e-9, exact at end), per-machine idempotence (listed per machine in each PR, ornament `inked` first), print-resume, Off-during-play, one p=0 paper frame |
| TL3a-2 | gantry plays from handles + 3D redraw key | `card.js` | `plays[]`, `pg.md = rig.drop` | TL3a-1 | gantry golden, three-card.shot 3D after play AND during machine exit |
| TL3b | delete legacy t/t0 fns (pOf/playP/jobP/jobDrop clock branch) | `motion.js`, `core.check.mjs` | none | TL3a-1/2 green | core.check, pt.check |
| TL4 | Systems on the shared clock | `backdrop.js` | `frame.gt` (= `tl.t`) optional field; backdrop sets `s.t = gt` for plants (see §3 clock rule) | TL1 | backdrop.check UNCHANGED (frame still the seam; fallback `gt += dt` when `frame.gt` absent). Follow-up (tracked, not a gate): gantry stage run = `tl.play(stageMachine,{dur:run.T})` (backdrop.js:247) |
| TL5 | K takes dt from the timeline | `continue.js`, `card.js` tick | `cont.step(dt)` replaces `cont.tick(now)` | TL1, TL3a-1 (`host.start`) | continue.check + tick-order check (advance, K step, ys) |
| TL6 | tune + labels read handles; both redraw hooks | `tune.js`, `labels.js` | `h.value` (seconds; 0..1 plays divide by dur) | TL3a-1 | tune.check, labels.check |
- Seams: (a) `tl.advance(ms)` = the only time input (card tick; tests feed fake ms). (b) Machine `setProgress(v)` = the only output of a play (NEW contract: no machine has it today, grep 0 hits; machines expose `update(ph,tp)`/map `paint(m)`; each gets an adapter, §8). (c) `cont.step(dt)` = K's dt input (plain call, no registry). Two adapters each for (a),(b) (card loop + fake clock; page rig + test machine) = real seams.
- Build order: TL1 -> TL2 pilot -> TL3a-1 -> TL3a-2 -> TL3b -> TL4 -> TL5 -> TL6. TL2 owns the stepState signature (serialised before TL3 starts motion.js work; both edit motion.js, never concurrently).
- Non-goals: no cfg number changes, no geometry/pose changes, no new rAF. 3D readers (rig3d.js:147, works3d draw) stay pure readers of 2D `part.pose` / `backdrop.state.s` (A§2e).

## 1. Interface (what a caller must know) [r5: from/arrays/seek restored; NO `ease`: owner, easing is machine-side; see §9]
```js
const tl = createTimeline({ dtMax = .1 });        // no rAF, no performance.now
tl.advance(nowMs, fresh = false)                  // once per frame. dt = fresh ? 0 : min(delta, dtMax)/1000; steps plays
tl.t  tl.dt                                       // seconds: the one clock (sum of clamped dt) / this frame's dt (K, ys read it)
const h = tl.play(step, opts?)                    // step = {m, from=0,to=1,dur=1,at=0,then} | {all:[step..], at, then}; play(m,o) = sugar for {m,...o}
h.value  h.t0  h.state  h.cancel()                // elapsed SECONDS (clamped to total; 0..1 plays read h.value/dur) | tl.t at start | "run"|"done"|"cancelled" | stop, idempotent
tl.still                                          // boolean get/set; set true: cancel() all plays (NOT finish)
```
- **One-shape step (r5, critic should-fix)**: a step is `{m, from, to, dur, at, then}` (leaf: `m` = machine `{setProgress(v, dt)}`) OR `{all:[step...], at, then}` (group: members start together; length = longest member). A group has no from/to/dur by construction (no ignored keys). `then` is a step. `play(m, o)` = `play({m, ...o})`. Same power as the r4 array form; one shape, no tuple/array reading.
- **Value rule (LINEAR ONLY; owner: the orchestrator does not care how easing works)**: `v = from + el*rate`, `rate=(to-from)/dur` precomputed, el = accumulated clamped dt since the step started (seconds plays `{to:D,dur:D}`: rate exactly 1, v = el, equal to today's `t-t0` on exact-binary clocks). At `el >= dur` v = `to` exactly. `from`/`to` omitted = 0..1. Default `dur` 1 s. Progress is in the machine's own units (0..1, or seconds for the page rig). Timeline calls `m.setProgress(v, tl.dt)`: `dt` is an opaque passthrough that the timeline never interprets (machines that smooth over time use it; others ignore it).
- **Sequence and overlap, one rule each**: array = together; `at` = seconds after the step's group start (default 0, delays it); `then: step` = starts when THIS step (or group) finishes or is superseded, offset by that step's own `at`; negative `at` on a `then` step overlaps the parent's tail (clamped to the parent's start). `then` hangs off the finishing step, not off absolute seconds, so tuned durations never break order. Series-parallel trees need nothing else.
- **Handle of a tree**: one handle. `state` "run" until every step has finished or been superseded, then "done"; "cancelled" only after explicit `h.cancel()` (or `tl.still = true`): stops all, unstarted steps never write, machines keep their pose. `value` = elapsed seconds since play (clamped to total); `t0` = `tl.t` at play().
- **Supersede, per STEP (owner: seek cancels the prior play of that machine; r5 narrowed, critic M-C)**: when a step with machine m starts (play, seek, or a `then`/`at` step reaching its start), any earlier step (running or pending) of the SAME m is removed from its handle. Siblings and `then` chains of other machines continue. A superseded step counts as finished (not cancelled): its `then` still starts, and a handle whose last live step was superseded reads "done". Two writers of one machine inside one tree = same rule: the later start wins. Scan of live steps only (few); no memory outlives a handle. Explicit `h.cancel()` still kills the whole tree and its `then` never starts (§7).
- **Seek = `play(m, {from:p, to:p})`** (from === to, any `dur`; `at` honoured, so seek inside a group is delayed like any step). Precisely: (1) supersede the prior step of m (per-step, §1); (2) `m.setProgress(p)` exactly once, synchronously (when `at` > 0: at its start); (3) handle returns already `state:"done"`, `value` 0; no clock use. Also written in still (a seek is a direct pose command, not an animation). `dur:0` with from != to is the instant jump: same (1)-(3) with p = `to`; ignored in still (ranged plays never write there). Seeking back = seek to smaller p (the machine idempotence contract §2 makes it legal); no `h.seek`, no speed knob (owner decision 4: speed = durations through cfg/tune).
- Card calls `tl.advance(now, fresh || !primed)` (card.js:207 zeroes dt when `!primed || fresh`; resetMotion sets primed=false, :221), then `cont.step(tl.dt)`, then ys easing with `tl.dt` (order = card.js:206 K before :209 ys; one dt source).
- **No dedupe** in the timeline: running steps call `setProgress` every frame; machines dedupe by their own key (heads.js:349 etc. are `update(ph,tp)` keys, adapters below).
- **In still**: ranged `play()` writes nothing, returns `state:"done"`, `value:0`. renderStill / map paint(1) is the only writer of the final pose; seek is the one explicit exception.
- **play() writes `setProgress(from)` immediately** (before returning; for `then`/`at` steps, at their start), so the trigger frame draws p=from, not the old pose (today card.js:251-259 draws p=0 at f.t). Gate (R4): rig.set must not touch `pg.p`; trigger frame draws exactly one p=0 paper frame. Start edges: scroll trigger (stepState idle->play) and replay/start (`st.t0=NaN`, card.js:251,285): both `pg.h = tl.play(makeRig(pg, job), {to:T+exit, dur:T+exit})`.
- **Names (19 after r5, counted in full; r4 said 16 and missed 3; `ease` dropped)**: createTimeline, advance, t, dt, play, still (6); handle value, t0, state, cancel (4); step keys m, all, from, to, dur, at, then (7); plus constructor opt `dtMax` and `advance` 2nd param `fresh` (2). Seek adds no name. `setProgress` is the machine contract, not timeline surface.
- **Easing placement (owner: "Machines can understand easing, or rather smooth transitions." and "the orchestrator should not really care or understand about HOW easing works at all.")**: DECISION: easing lives ONLY on the machine side. Timeline `ease` option and `smoother` dependency DROPPED (r4 kept them; wrong). The orchestrator supplies linear progress and timing (`from,to,dur,at,then`) and nothing else. A machine gets "smooth" by either of two machine-side mechanisms, both invisible to the orchestrator: (A) **p-shaping**: `setProgress(p)` maps p to pose through its own curve (heads.js:28 `smoother(feed)`); right for fixed-range machines. (B) **machine-declared transition**: the machine keeps its own `shown` and eases toward the received p using the passthrough `dt` (critically-damped, as plant lag/slosh/lift, plant.js:313-315); right when callers play arbitrary sub-ranges, since the machine, not the caller, knows what smooth means. Machine owns its settle: it must land exactly on `to` once p stops changing (snap within eps), and `setProgress(p)` without dt (seek, tests) sets the pose directly (idempotence contract §2). Cost to timeline: zero names, zero curve code; the only contract change is the optional 2nd arg `dt`. Why a passthrough and not machine clocks: machines still have no clock or scroll (owner); `tl.dt` is just a number the orchestrator hands over.

### Ousterhout case for the array form (smallest general)
- Needs: "together", "then", "overlap" = three relations. Tree of steps where array=together, `then`=after, `at`=offset spends 2 new opt names + one shape rule (subject is machine or array). Any series-parallel schedule is expressible; no `seq()/par()` helpers (2 more names), no labels/stops/cues, no Promise/onDone (async + error paths), no alternation-by-depth nesting (`[[a,b],c]` meaning flips with depth: reader must count brackets).
- Rejected: numeric `at` only: sequence = arithmetic on durations, breaks when tune edits a dur. Rejected: `after:index`/names: needs ids. Deep: scheduler, el per step, exact ends, supersede, Off all hidden; caller says WHAT follows WHAT, never WHEN.
### Worked examples
1. Owner's .1 -> .2, smooth, .25 s: `play(map, {from:.1, to:.2, dur:.25})`. The word "smooth" is NOT in the call; it lives in the map machine (mechanism B: map's `setProgress(p, dt)` eases its drawn `m` toward p). Frame 0: `map.setProgress(.1, 0)`; each frame linear v = .1 + el*.4 and `map.setProgress(v, dt)` (map smooths); at el >= .25 `setProgress(.2, dt)` exactly, `h.state` "done" (timeline state; the map's own settle finishes within a few frames after, invisible to `f.done`: if that lag matters, the map snaps at eps). Replace with mechanism A if the map wants a fixed shape of p.
2. 0 -> 100%: `play(map)` = `{from:0,to:1,dur:1}` linear, 1 s. Page rig (seconds): `play(rig, {to:T+exit, dur:T+exit})`, v = el exactly.
3. Together, then, overlap: `play({all:[{m:head,dur:2},{m:placer,dur:3,at:.5}], then:{m:crane,dur:1,at:-.2}})`. Head 0-2 s, placer .5-3.5 s; crane starts when the group ends (3.5 s) minus .2 = 3.3 s, runs to 4.3 s; `h.state` "done" at 4.3 s; `h.cancel()` at 1 s: head/placer keep pose, crane never writes.
4. Seek: `play(map, {from:.5, to:.5})`: supersedes only map's own step (siblings in other trees untouched), `setProgress(.5)` once, handle done.

### 1b. OWNER RULES (verbatim), then DESIGN CHOICES (labelled)
**Owner rules, exact words, the ONLY owner rules:**
> "Each animation animated component can be set to specific points. The animations themselves do not need to understand relative timing, that's a separate module that orchestrates. Machine components should not understand scrolling and triggers. Again that's the orchestrator job."
> "Machines can understand easing, or rather smooth transitions."

Plus earlier owner decisions (§9): keep `from`/arrays (seq/overlap); `ease` dropped from the timeline by the later owner statement (orchestrator does not care how easing works); hidden tab pauses; tune edits apply next play; seek = `play` from==to.

**Consequences read straight from the words (what a machine may/may not do):**
- MAY: be set to a specific point (`setProgress(p)`); ease / smooth p -> pose; smooth its own state over dt (plant lag, slosh, lift, flywheel).
- MAY NOT: know relative timing (sequence, overlap, offset vs another machine, a play's duration schedule); read scroll; own triggers.
- Orchestrator = timeline (relative timing) + trigger layer (scroll, triggers).

**DESIGN CHOICES (designer, NOT owner rules; revisable):**
- D1 Machine contract is `setProgress(p, dt?)`; pose-setter shape for page machines via the rig adapter; easing is machine-side only (Easing placement, §1; no timeline `ease`).
- D2 Two modules: timeline (`timeline.js`) and trigger layer (existing `motion.js stepState`, 0 new names, input scroll `{y,vh,top,h}` + `f.done`, output idle/play/printed edges; loses `t`/`t0`). Card consumes the edge and calls `tl.play`; neither module imports the other; only card.js wires them.
- D3 Where mode / hidden-tab / reduced-motion / Continue live: Off = `tl.still` cancels plays; hidden-tab pause = dtMax in `advance` (the pause itself is an owner decision, its mechanism is a choice); reduced-motion = initial `tl.still`; K = `cont.step(tl.dt)`, orchestrator side.
- D4 Frame-fed Systems (plant dt-integrators, gantry integrators): stateful smoothing, comply with the owner words (no scroll/trigger/relative timing); they read the frame the orchestrator gives them. See table.
- D5 Lint scope: `heads, placer, ornament, origami, page, 3D readers (heads3d-*, placer3d, rig3d, works3d*, arm3d, back3d, kit3d, engine3d, map3d)` must not import timeline.js/stepState nor read scrollY/performance.now/getBoundingClientRect. plant.js and backdrop.js are frame-fed Systems, outside the lint (they read `s.t/s.dt/s.still` from frame). Wired in TL2 right after map is pulled out.
- D6 Machine, timeline, trigger layer share no imports except via card.js.

#### Re-audit against the OWNER words (scroll/triggers/relative timing out of machines); pull-out per row
| machine / file | violation | pulled out by |
|---|---|---|
| map.js:157,197-199,184-185 | VIOLATES owner (scroll + trigger inside a machine) plus own clock/mode | TL2: map keeps only `paint(m)` as `setProgress`; scroll/box/`stepState`/Off move to the inline card.js map driver (§0 TL2) that does `tl.play({m:mapMachine,dur:C.T})`; `f.still` -> `tl.still` |
| page machines (heads/placer/ornament/origami/page): scroll/trigger-clean (grep: no scrollY/performance.now/rAF/stepState; placer.js:4-5, origami.js:222 `s.t` is a local smoother fraction); heads.js:28 `smoother(feed)` = allowed easing | take `update(ph,tp)`: tp = job SECONDS, ph from `phasesAt(jobP)`: relative phase timing in the inputs (owner-adjacent; D1 choice, not violation of scroll/trigger rule) | page rig adapter (card): rig `setProgress(s)` derives `ph`,`tp`,`drop` from seconds; machines are poses of (ph,tp). Honest residual: placer `tp >= t1[j]` and phase tables are timing knowledge inside machines; they must become pure poses of a normalised p, scheduled by rig/timeline. Staged: TL3a keeps `(ph,tp)` behind the adapter; migration item per machine to reduce to one p (tracked, not a TL3 gate) |
| card.js:251-264 draw | stepState + clock + p mixed with machine updates | split: trigger layer (stepState) + timeline (play) + rig (pose) |
| backdrop.js:296,306-315,531-558 gantry + trains | `gantryPose(st,plays,t,geo)` is pure in (plays,t,st) (:276-280); `gantryStep` picks run/targets at discrete edges (:296-318). Only the stage run has own timing (:247 `(t-run.t0)/run.T`). Flywheel/governor/vs/acc (:540-547) are real dt integrators | Narrow exception: only the INTEGRATORS stay frame-fed Systems (smooth-transition, D4; frame supplies y, still, `gt`). Stage progress -> `tl.play` is a tracked follow-up (TL4 row, not a gate), retiring `gt` for stage. Trains are pure in y (scroll given by frame) |
| plant.js: dt/t reads `idleStep` :45, `chuffGate(s.t)` :201, `lag/slosh/lift(s.dt,s.t)` :313-315, `s.still` :33,36,44,201,279,312,356,368,389,458,504; `s.job`, `s.run` | COMPLIANT (owner): smooth-transition state, no scroll/trigger/relative timing. `s` is composed by card/backdrop (frame-fed System, D4) | no pull-out. Residual: `s.still` branching stays (frame says it); job channel = rig output. Clock for `s.t`: §3 clock rule (`gt` = `tl.t` after TL4) |
| continue.js K | scroll readback + own clock + `host.still()` | K is orchestrator-side (design choice D3, not a machine): `cont.step(tl.dt)`; trigger-layer caller |
| tune.js/labels.js | read `play.T`/progress live | read `h.value`; not machines |
Rule for new machines: lint D5 (file scope named above) as a grep check in timeline.check.

### Re-add triggers (per feature, r4; r3 single row split per critic)
| still cut | why | re-add trigger |
|---|---|---|
| `onDone`, Promise | `h.state` poll, sync (need 1) | a caller that must run code at end and cannot poll (two such polls) |
| `finish` | Off cancels; final pose = rig.set / renderStill | a caller wanting "jump to end through the machine" while a play runs |
| `halt`/`drive`/System | K has own tau, cont.cancel() | second system needing dt that is not K |
| `live()`, `meta`, tag, `tl.speed(tag,m)` | gantry plays built from `pg.h` (card.js:255); no multiplier exists (A§5) | a panel needing a global running list / per-machine speed keys -> `rate` opt |
| thunk/dynamic `to` | K retarget = new play | a moving target that cannot restart (retarget = `play(m,{from:h.value...})` now possible) |
| `h.seek/pause`, global pause, speed API | owner decision 4: seek = play(from==to); pause = hidden tab = clock | owner asks |
| any timeline easing | owner: orchestrator has no easing knowledge; machines own smooth (§1) | none (owner decision) |
| `after:id`, labels, stops | `then`+`at` cover series-parallel | a schedule `then` cannot express (cross-tree join) |
| timeline dedupe, last-p memory | two dirty layers + stale p after rebuild | n/a |


## 2. Contracts
### Machine (play target): `{ setProgress(v) }`
- Idempotent: same v -> same visible state, any call count. `v` runs `from..to` (0..1 default, seconds for seconds plays). Exactly `to` at the end.
- Owns its dirty key and its re-apply. A machine that rebuilds (card buildParts on measure/replay) exposes `repaint()` and keeps its own last v (the ONE copy of progress; timeline holds none).
- Side effects reconciled from v (ornament `inked` class from v, not "was crossed"; placer `holder.show(j, tp >= t1[j])` already pure, placer.js:430). Seek (play from==to, any p, any order) is a contract: set(a) set(b) set(a) == set(a).
### K (not a timeline module)
- `cont.tick(now)` becomes `cont.step(dt)`; dt = `tl.dt`. K keeps profile/drift/readback (continue.js:138-146: `prof.at(tau)`, `last = scrollY`, drift cancel) and its `tau`. Off: K already jumps (continue.js:107 `host.still()`) and `cont.cancel()` runs in setStill->measure (card.js:128) and beforePrint (:417).
### Page rig adapter (TL3, owned by card.js)
- `pg.rig = { set(s), repaint(), last, drop }` where `s` = job seconds: `ph = phasesAt(jobP(s))`, `tp = s`, `drop = clamp01((s − T)/exit)` (the (p -> ph, tp, drop) block of card.js:259-264 moves here). Play: `job = {T, exit, END}` read from cfg at play start, **rig made per play**: `rig = makeRig(pg, job)` (job closed over, no shared snapshot on pg: a replay mid-play, card.js:280-286, cannot read a stale one; `pg.rig` = current rig, for repaint), then `pg.h = tl.play(rig, {to:T+exit, dur:T+exit})`. The old handle is superseded by play (§1) and still cancelled explicitly BEFORE `buildParts`.
- **Snapshot**: rig.set, rig.repaint and the gantry `min(h.value,T)/T` read `job` while `h.state==='run'`, live cfg when idle/done. End time and ph therefore always agree; a tune T/exit edit applies to the next play (owner decision §9, stays pending).
- **3D redraw key** (rig3d.js:128 `stateOf = p|md|drawn`; p is flat through exit, motion.js:24, so only md changes during machine exit): card keeps writing `pg.md = rig.drop` after `rig.set` (card.js:256-257 dedupe keeps `md`); otherwise GL machine exit freezes. TL3a gate: three-card.shot during exit.
- Paper css/clip/knob/labels stay in card `draw` (they read the scroll-lift p; two p per page, A§7.3): `p = playS(h.value)` while `state==="run"`, else `end+(1-end)*shown`.
- Gantry gets the number it gets today: `plays[i].p = END * clamp01(min(h.value, job.T) / job.T)` (= `playP`, end-scaled, linear, flat through exit), `t0 = h.t0`; card keeps building `plays` (card.js:255) and passing `{plays}` to `backdrop.draw`.

## 3. What the module hides
Clock (`t`, dtMax clamp, fresh frame), rate, exact-end rule (landing exactly on `to`, no float drift for seconds plays), handle lifecycle, Off (cancel + play-as-noop). Callers never see rAF, dt clamp, easing math, Off checks. Deletion test: delete timeline.js -> private clocks return (A§0 C1,C3,C4,C6 + Off in card/map): earns its keep.
**Clock rule after TL4 (critic M-B)**: `s.t` handed to plants (plant.js:201 chuffGate, lift) = `gt` = `tl.t` (backdrop.js:551 sets `s.t = gt`, not wall `frame.t`); `frame.t` stays wall but only `puffGate` reads it. Hidden-tab pause (§9.2) therefore pauses gantry, chuff, lift and idle phases together. Before TL4 `frame.t` feeds `s.t` and this desync is a known one (wall chuff/lift vs paused gantry) until the step lands: TL4 changes one assignment, backdrop.check keeps passing (fallback `gt` accumulator when `frame.gt` absent).
Wall/other clocks that deliberately stay outside (named, mixed use forbidden): `restoreBy` + `last` = rAF wall seconds (card.js:105,246,448: load-time window about real time); `puffGate(frame.t)` wall (backdrop.js:544: cooldown, real time; the ONLY frame.t reader after TL4); Off `frameNow` `performance.now` (card.js:223: still frame, never stepped); perf.js own clock (env.clock injectable). `tl.t` is never compared with these.

## 4. BEHAVIOR NEEDS (task 2) and coverage
| # | need | audit fact | Cov |
|---|---|---|---|
| 1 | scroll only triggers; job runs on own clock | motion.js:32,43; card.js:251-264 | stepState idle->play (scroll) stays; on the edge card builds `job` {T,exit,END}, does `pg.h = tl.play(pg.rig,…)` (writes setProgress(0) now); completion = `h.state==="done"` passed as `f.done = h.state !== "run"` (sync, same frame: advance runs before draw) |
| 2 | Motion 3D/2D/Off | card.js:350,363 | `tl.still = v` from setStill; 3D<->2D not a timeline concern |
| 3 | Off two meanings (final state vs freeze) | card.js:321-331; backdrop.js:531-538 | Off = `cancel` plays (not finish); K already stopped by `cont.cancel()` (card.js:128). Single writer of final pose: card `renderStill` (pages), `map.update f.still -> paint(1)` (map). Backdrop freeze stays frame-side (`frame.still`; hold from vs inside backdrop.draw). |
| 4 | reduced-motion | card.js:431 | initial `tl.still` only |
| 5 | Continue replays/jumps | continue.js:105-125 | K = `cont.step(tl.dt)` (§2); press/skip/jump logic unchanged; Off jump unchanged (continue.js:107 `host.still()`); `host.start(i)` at arrive unchanged |
| 6 | interrupt/retarget | continue.js:115-118 | K internal; page replay = caller cancels old `pg.h` BEFORE `buildParts`, then new play |
| 7 | scrub backward | none today | `play(m,{from:p,to:p})` seek (§1); idempotence check set(a)set(b)set(a)==set(a) is a TL3 gate |
| 8 | replay | card.js:280-286 | `pg.h.cancel(); buildParts(pg); pg.h = tl.play(pg.rig)` order fixed |
| 9 | stateful gantry | backdrop.js:296,306-315 | stays inside backdrop; reads `frame.gt = tl.t` instead of own `gt` accumulator; plays from card as today |
| 10 | machine moves next machine | gantry staging; K `host.start` | gantry reads plays; K `host.start`; no timeline feature needed |
| 11 | hidden tab | job clock wall; rest clamp (A§0) | DECIDED: pause, single shared clock (§9) |
| 12 | print | card.js:413-430 | beforePrint: `stop()`, `cont.cancel()`, cancel all `pg.h`, renderStill (final pose painted). afterPrint (not still): restartParts, then per page `pg.rig.set(T+exit)` for cancelled plays and state reseeded printed (today wall t makes jobs jump to end on resume; r3 matches, not resume mid-play), `rig.repaint()`, start with `fresh`. Check: print mid-play, resume: final pose, no stale `pg.h` write |
| 13 | tune speed .5-2 per machine | none exists (A§5) | deferred (§1 re-add trigger) |
| 14 | tune durations edited mid-play | motion.js:24,47 read `play.T` every frame (live retime today) | CHANGE (decided §9): T/exit/END snapshotted per play (`job`, §2 rig); cfg T edits apply from the next play (kind `rebuild` already clears keys). No mixed mode (the r2 alternative of reading live `play.T` in `set` is deleted: it made ph disagree with the fixed end time) |
| 15 | determinism | backdrop.check frame seam; three-card.shot rAF fake | `advance(fakeMs)`; backdrop.check/frame unchanged; core.check/map.check get a timeline harness |
| 16 | perf | one rAF | no per-frame allocation in advance (no thunks, no live snapshot) |
| 17 | phone vs desktop | geometry only | none |
| 18 | label/tune overlay | labels.js:239 | `h.value` via card; labels keeps `(r, st)` |
| 19 | two p per page | card.js:260 vs 263 | §2 rig adapter: paper p in card, machine seconds in rig |
| 20 | page lifts after machines exit | motion.js:47 | `f.done` (= `h.state !== "run"`, cancelled counts) replaces `f.t - st.t0 >= T+exit` (sync, same frame) |
| 21 | multi-channel (ph,tp,drop) | card.js:263-264 | one scalar `s` + rig adapter |
| 22 | concurrent jobs, fast scroll past | motion.js:32,45; card.js:251-256 | one `pg.h` per page. Skipped-past (stepState :45 -> printed): card does `pg.h.cancel(); pg.rig.set(T+exit)` (final pose, as seeded printed pages show; no `finish`) |
| 23 | seed/reseed/pageshow | motion.js:37; card.js:245-248,447 | `pg.h?.cancel(); pg.rig.set(T+exit)` direct (final pose via rig, not via timeline); no `dur 0` play. Off-during-play check: `setStill(true)` mid-play, then `setStill(false)`: no stale `pg.h` write, `pg.st` reseeded (card.js:245-248, :357) |
| 24 | measure()/resize mid-play | card.js:116 | `pg.rig.repaint()` after buildParts (uses snapshot while running); handle untouched |
| 25 | CSS-time effects | backdrop.css:49-56 etc. | out of scope; `html.still` kills (base.css:111) |
| 26 | 3D readers | rig3d.js:128,147 | timeline calls `setProgress` in 3D too |
| 27 | scroll-driven trains, ys ease, flywheel | A§2c | not time: stay in card tick / backdrop.draw |
| 28 | K scrollTo feeds triggers | card.js:206 vs 209 | card tick: `advance(now, fresh||!primed)`; `cont.step(tl.dt)`; ys easing with `tl.dt` (plain code order, card.js:206<209). Check in TL5 (must) |

## 5. Redraw / rebuild / NaN hook (tune)
- Today: `pg.p = NaN` forces a repaint after a live cfg edit (card.js:96, tune.js:129 `live -> redraw`), after renderStill (:326), replay (:285); `pg.key=""` after rebuild (:314-318).
- r3: timeline never dedupes, but a finished/cancelled play no longer calls `setProgress`, so repaint must not depend on it. TWO hooks, both updated: (1) labels redraw (card.js:96) and (2) tune's live `redraw` (tune.js:129) each become `pages.forEach(pg => { pg.p = NaN; pg.rig.repaint(); })`. `rig.repaint()` re-applies the rig's own last `s` using `job` while running, live cfg when idle/done (single copy of s). Same call after `buildParts`/`measure()`. Paper/knob/labels keep their card-side dirty (`pg.p`). Map: `map` repaint = clear `drawn` (as today `paint` dedupes on m/W).

## 6. Integration
- **Tune**: live -> `redraw` (§5); rebuild -> `rebuild()` (kinds unchanged). Panel reads `h.value`.
- **Off order (R5)**: `setStill(v)` = `setMode(v)` -> `tl.still = v` (cancel runs FIRST, before parts are rebuilt, so no cancelled-late write hits rebuilt parts) -> `stop()`/`restartParts`/`measure` -> `renderStill`. Leaving Off: `restartParts` runs with a rig but no live handle; `rig.repaint()` is safe.
- **Off**: `setStill(true)` -> `tl.still = true` (cancels plays; K via `cont.cancel()` card.js:128; rAF already stopped card.js:220) then renderStill writes (single writer). `play()` in still is synchronous no-op (§1). Leaving Off: `tl.still = false` then card reseeds (card.js:357) via rig.set direct; first `advance` carries fresh (via `!primed`).
- **Reader of mode**: `tl.still` getter (K `host.still`, map `f.still`/host, card).
- **Print**: see need 12 (cancel, final pose, repaint on resume). **Reduced-motion**: initial `tl.still`.
- **Test clock**: `tl = createTimeline(); tl.advance(0); tl.advance(1000)`; seconds plays on exact-binary ms (multiples of 125/1000-safe values) so values compare exactly.

## 7. Errors defined out of existence
| would-be error | definition |
|---|---|
| `dur` <= 0 / NaN | lands on `to` with one `setProgress`, state "done" |
| `cancel` after done/cancelled | no-op returning the handle (idempotent) |
| dt negative / huge / first frame | 0 / dtMax / 0 |
| `play` in still | synchronous no-op, handle done at `to` (§1) |
| `play` on a machine already playing | per-step supersede: the prior step of m is removed, siblings continue (§1); not an error |
| cancelled handle read by `stepState` | `f.done = h.state !== "run"` (done OR cancelled): a cancelled play can never leave `st.state==="play"` stuck (motion.js:47); print/skip cancel paths need no reseed for liveness (print still reseeds for pose, need 12) |
| `from === to` | seek (§1): one write, done |
| easing | not an orchestrator concept (machine side) |
| `at` negative on `then` | clamped to the parent's start |
| `then` of an explicitly cancelled/never-started step | never starts; `then` of a SUPERSEDED step starts (superseded = finished) |

## 8. Migration, pilot
- **Pilot: map (TL2).** One machine, no exit (map.js:143 `exit:0`), `mt` decl :152 / use :156-157,198-199, `paint(m)` :164 already a setProgress, own check. **Ownership**: TL2 owns map.js AND motion.js stepState (additive `f.done`, plus pure `playS(s,T,end)`) AND core.check.mjs (new f.done cases) AND the `card.js` tick line + `createMap(figure, host)` host gaining `tl`. Legacy `stepState` clock branch and `pOf/playP/jobP/jobDrop(t,t0)` stay exported (card.js still uses them) until TL3 deletes them.
- Steps: (1) TL1 + timeline.check (fake clock: sub-range linear exact ends, `dt` passthrough equals `tl.dt`, group/then/at schedule, per-step supersede (one of 3 siblings superseded: siblings run, `then` of superseded parent starts, two writers one machine in a tree: later wins, group `done` when last live step superseded), seek semantics (§1),  rate exactness, cancel idempotence, dur 0, still cancel-not-finish, play-in-still no-op, dtMax first frame, `advance(0); advance(60000)` -> dt .1, rate exactness, `advance(t,true)` dt 0, setProgress(0) at play). (2) map: remove `mt`; `play()` = `h = tl.play({m:mapMachine,dur:C.T})` (0..1 units; `h.value/C.T` for readers); `update` feeds `stepState(st,{…, done: h?.state==="done"},P,1)`; map.check harness. (3) TL3a-1, TL3a-2, TL3b etc.
- **Machine adapters (setProgress is new contract; none exists today); easing is each adapter's own (mechanism A or B, §1); map = B (eases drawn m), page rig = linear pass to `update(ph,tp)` (heads smoother already inside)**: map = `paint(m)` wrapper `{setProgress:v=>paint(v)}` (TL2); page rig `{set->setProgress}` calling `update(ph,tp)` of heads/placer/ornament/origami/page via card (TL3a); gantry stays frame-fed (no adapter); K not a machine. Each adapter + idempotence check ships with its migration step.
- Each step deletes the clock it replaces: TL2 `mt`; TL3b `st.t0`/playP/jobP/jobDrop (t-based); TL4 `gt`; TL5 K's own dt computation (tau stays). TL3 split: 3a-1 rig/job/f.done/print/Off, 3a-2 gantry plays/3D key, both with legacy kept (green); 3b deletes.

## 9. OWNER DECISIONS (final, r4)
1. **KEEP `from` and arrays with sequence/overlap** (§1; reverses the r2/r3 cut). One-shape step `{m,...}` / `{all:[...]}`, `then` = after, `at` = offset. **`ease` DROPPED (r5)**: owner, "the orchestrator should not really care or understand about HOW easing works at all"; machines own smooth (§1).
2. **Hidden tab = PAUSE, one shared clock.** rAF stops while hidden (A§8.7); first frame back dt = dtMax. Page jobs resume where they were; gantry and job stay in step (removes A§0 C1/C3 desync). No `wall` opt, no second clock. Side effect to know (critic R3): **dtMax .1 is also a <10 fps invariant change**: motion.js:23 says job p is "a function of t, so every frame rate agrees"; with the clamp, any frame slower than 100 ms (slow phones) advances jobs only .1 s per frame, so they run slower than wall time (map/K/gantry already did). Accepted by the decision; timeline.check asserts dt = .1 on `advance(0); advance(60000)`.
3. **Tune edits apply from the next play.** T/exit/END snapshotted per play in `job`; no live retime mid-play (need 14).
5. **Owner rules (exact words in §1b)**: machines settable to specific points, no relative timing, no scroll/triggers (orchestrator), machines may ease/smooth. Everything else (pose-setters only, two modules, mode/hidden/reduced/K assignment, stepState as trigger layer) is a DESIGN CHOICE (§1b D1-D6). Timeline names 19 (§1), trigger layer 1 (existing `stepState`), machine contract 1 (`setProgress`).
4. **No separate seek or speed API.** Seek = `play(m,{from:p,to:p})` (§1, precise semantics there); speed = durations through cfg/tune (per-machine speed keys, if ever, = `rate` opt, trigger in §1).

## 10. Risks
1. TL3 touches the core loop (card.js:243-270, 251-264, 275-286): serialise with D3/PT remnants.
2. Machine idempotence under repeat calls (ornament `inked` toggled by phase crossing, ornament.js:~134,149): per-machine check "set(v) twice == once; set(a) set(b) set(a) == set(a)" is a TL3 gate (not seek: cut).
3. Snapshot/tune-edit-next-play (need 14): flagged to owner, pending.
4. K/ys order (need 28): code order, TL5 check.
5. pt.check J numbers: seconds play (rate 1) removes `p*dur`; compare to old within 1e-9, exact at end.
6. X6 perf gate (flaky headless, WORKING-NOTES): no per-frame allocation by design.
7. Scope: CSS effects stay CSS (need 25).
8. Supersede (r5) is per step: scans live steps on every step start; fine (few). A superseded parent's `then` still runs (documented §1/§7); timeline.check cases.
9. Seek in still writes (exception to "ranged plays write nothing in still"): check.
10. TL1 check list adds: per-step supersede cases (§8), from exact ends, `at`/`then`/negative-`at` schedule on fake clock, group cancel, supersede, seek (from==to, dur 0, in still), unstarted-step never writes, `value` clamp.

## Critique responses r1-r4 (historic, pre-r6 names)
## Critique response (r1 -> r2; historic, superseded where r3 differs: drive, onDone, 11 names)
| # | must-fix | verdict | evidence / change |
|---|---|---|---|
| 1 | gantry p != job p | ACCEPT, verified card.js:254-255 + motion.js:24 (end-scaled, flat through exit) | §2: gantry gets `END*clamp01(min(h.value,T)/T)`, t0=`h.t0`; card still builds plays (card.js:255); gantry golden in TL3 checks |
| 2 | Promise lift vs sync stepState | ACCEPT, verified motion.js:47 sync | Promise cut; `h.state` + `onDone` sync; advance runs before draw so no lag; `f.done` into stepState (TL2 owns signature); cancel owners table (need 22,23,8, Off) |
| 3 | dedupe vs NaN hook | ACCEPT, verified card.js:96, tune.js:129, card.js:326 | timeline dedupe removed; `rig.repaint()` is the hook (§5), one copy of last s in rig |
| 4 | Off semantics | ACCEPT all four, verified card.js:321-331,:220, continue.js:108, backdrop.js:531-538 | Off = cancel not finish; renderStill single writer; `play` in still sync no-op; `tl.still` getter; backdrop freeze stays frame-side (halt only for K) |
| 5 | pilot ownership | ACCEPT option (i), verified map.js:198-199 | TL2 owns motion.js stepState + core.check; legacy fns kept until TL3 (§8) |
| 6 | K not a Machine | ACCEPT (owner/designer: `drive`, not Machine), verified continue.js:138-146, card.js:206/209 | K = System with its own profile/drift/readback; order check TL5 (must), order by code not registration |
| 7 | interface width | ACCEPT | cut table §1: groups, cues, offsets, thunks, live, meta, tag, speed, seek, pause, Promise; kept `drive` (sole caller K, justified §2); `mode`->`still`; 11 names |
| 8 | wall clocks + checks | ACCEPT | §3 names restoreBy/puffGate/Off frame/perf as wall; backdrop.check unchanged (frame seam kept, optional `frame.gt`); map.check/core.check change (§0) |
| 9 | last-p memory | ACCEPT | dropped; `from` default 0, retarget `from:h.value` |
| 10 | seek purity + p*dur | PARTIAL | p*dur: ACCEPT, seconds plays (§1). Seek-back purity: seek is cut, so gate becomes idempotence-repeat check (§10.2); re-add backward check with seek |
Should/nit: tag overload (cut), dynamic `to` (cut), swallowed errors (removed), `mode` rename (done), global vs per-handle pause (both cut), hidden-tab nit (owner decision §9, recommend A), live-retime (need 14), print `pause` (cut), citation fixes (A§0, A§2b, A§8; TL rewritten with motion.js:45 skipped / :47 play->printed / :54 pOf exactness, card.js:317 dropped).

## Critique response r2 (r2 -> r3)
| # | item | verdict | evidence / change |
|---|---|---|---|
| M1 | 3D redraw key | ACCEPT, rig3d.js:128 stateOf uses `pg.md` | card keeps `pg.md = rig.drop` (card.js:256-257); TL3a gate: three-card.shot during exit (§2) |
| M2 | tune T snapshot | ACCEPT, motion.js:24,66 read live T | `job` {T,exit,END} at play start; rig, repaint, gantry read it; "read play.T in set" alternative deleted; edits apply from next play (decided §9) |
| M3 | cut rule on from/onDone/finish/halt/ease/drive | ACCEPT; rebuttal not found: every play caller is `{to:D,dur:D}` linear from 0 | all cut (§1 table); `drive` -> `cont.step(tl.dt)` in card.js:206/209 order; skipped-past uses `rig.set` direct; name count fixed: 10 (createTimeline, advance, t, dt, play, still, value, t0, state, cancel) + opts to/dur |
| M4 | `fresh \|\| !primed`, one dt | ACCEPT, card.js:207,221 | §1: advance gets `fresh \|\| !primed`; ys easing reads `tl.dt` |
| M5 | both redraw hooks | ACCEPT, card.js:96 + tune.js:129 | §5 names both |
| S1 | print resume | ACCEPT | need 12: cancel at beforePrint, reseed printed + repaint at afterPrint, check added |
| S2 | trigger frame | ACCEPT | play() writes `setProgress(0)` at once; replay NaN `st.t0` listed as second start edge |
| S3 | Off during play | ACCEPT | check added (need 23) |
| S4 | seconds-play special case | ACCEPT | `rate = to/dur` precomputed, one rule (§1) |
| S5 | split TL3 | ACCEPT | TL3a / TL3b (§0, §8) |
| N1 | cites | PARTIAL | continue.js:107 fixed. card.js:356: critique claims the reseed cite is wrong; source has `if (v) renderStill()` :356 and `if (!v) {seeded=false; start()}` :357, so reseed at :357 was right and is kept; :356 cited only for renderStill |
| Owner | hidden-tab pause vs wall, tune-edit-next-play, seek/speed cuts | DECIDED in r4 | §9 |

## Critique response r3 (r3 -> r4)
| # | item | verdict | evidence / change |
|---|---|---|---|
| R1 [must] | cancelled handle leaves stepState in "play" (motion.js:47) | ACCEPT, picked option 1 | `f.done = h.state !== "run"` (§4 need 1/20, §7); cancelled counts as ended; stuck case defined out; print still reseeds for pose |
| 2 [must] | owner-ask deviation silent; split trigger row | ACCEPT; owner decided | §9: from/ease/arrays/seek kept; §1 re-add table is now one row per feature, incl. "owner asks" |
| S `to` redundant | RESOLVED by decision | `from`/`to` sub-range makes `to` meaningful; `rate=(to-from)/dur`; seconds plays still rate 1 |
| S smoother dependency | ACCEPT (reversed) | SUPERSEDED r5: timeline has no `ease`, no svg.js dependency |
| R2 pg.snap ownership | ACCEPT | per-play `makeRig(pg, job)`; no shared pg snapshot (§2); renamed `job` (also avoids `lift.snap` cfg.js:33 / `P.snap` collision) |
| R3 low-fps | ACCEPT | §9.2 records the <10 fps invariant change (motion.js:23) |
| R4 trigger frame | ACCEPT | `play` writes `setProgress(from)`; rig.set must not set `pg.p`; TL3a gate: one p=0 paper frame (§1) |
| R5 Off order | ACCEPT | setMode -> tl.still -> stop/restartParts -> renderStill (§6) |
| R6 core.check legacy imports | ACCEPT | 3b edits core.check.mjs:3,169,215 in the same step (§0 TL3b already owns core.check) |
| nit setProgress new | ACCEPT | §0 seam (b) + §8 adapter list; heads.js:349 etc. are update keys |
| nit h.t0 | kept (gantry only) | unchanged |
| R7 pilot | accepted as is | TL3a gates |
| Owner | decisions 1-4 + hard rule | applied (§1b); final name count 16 (§1) |

## Critique response r4 (r4 -> r5)
| # | item | verdict | evidence / change |
|---|---|---|---|
| M-E [must] | §1b.1/§9.5 stricter than owner; machines may ease; keep timeline ease? | ACCEPT; decision REVERSED by later owner statement | §1b rewritten (owner words verbatim, D1-D6). Critic's reconsider-`ease` question: decided DROP (owner: orchestrator does not care how easing works); smoothing machine-side (A p-shaping / B dt-smoothing); no-double-ease rule is moot (only one place eases) |
| M-C [must] | supersede scope unsound | ACCEPT | per-step supersede (§1): only steps of the same machine removed; siblings/`then` continue; superseded = finished (its `then` starts), handle "done" when last live step finishes/superseded, "cancelled" only by explicit cancel/still; two writers in a tree: later start wins; §7, §10.8, TL1 check cases |
| M-B [must] | clock mix; `s.t` (plant.js:201) | ACCEPT | §3 clock rule: after TL4 `s.t = gt = tl.t` (backdrop.js:551); wall only `puffGate`/restoreBy; pre-TL4 desync stated as known; TL4 row |
| M-D [must] | name count | ACCEPT | recounted: 19 = 16 - `ease` + `dtMax` + `fresh` + step keys `m`, `all`. Counted in full §1; §9.5 fixed |
| M-A [should] | plant dt/t reads; lint scope | ACCEPT | plant.js rows listed as COMPLIANT frame-fed Systems (D4, §1b table); lint scope named (D5) |
| gantry exception | narrow it | ACCEPT | only integrators (flywheel/governor/vs/acc) stay Systems; stage -> `tl.play` follow-up (TL4 row, not a gate); trains/gantryPose pure |
| map driver file | ACCEPT | inline in card.js, no new file (§0 TL2) |
| one-shape step | ACCEPT (decision) | `{m,...}` / `{all,...}`; no ignored group keys; costs +2 names (m, all) vs tuple, buys readability and no special case |
| h.value units | ACCEPT | seconds; 0..1 plays read `h.value/dur` (§1, TL6) |
| split TL3a | ACCEPT | TL3a-1 / TL3a-2 (§0, §8) |
| timeline.check cases | ACCEPT | supersede one of 3, `then` after superseded parent, two writers (§8 step 1, §10) |
| idempotence per machine | ACCEPT | listed per machine in each TL3 PR, ornament first (TL3a-1 gate) |
| lint nit | ACCEPT | wired in TL2 (D5) |

## Owner corrections log (earlier wrong statement, then the correction)
- (a) ~~machines are pose-setters only, no easing~~ -> machines can be set to specific points and may understand easing / smooth transitions (owner: "Machines can understand easing, or rather smooth transitions.").
- (b) ~~timeline owns easing (`ease` option, `smoother` in the timeline)~~ -> the orchestrator does not care how easing works (owner: "the orchestrator should not really care or understand about HOW easing works at all"); `ease` and the curve library removed from the timeline; smooth lives in the machine (§1).
- (c) ~~mode / hidden-tab / reduced-motion / Continue are the orchestrator's by owner rule~~ -> design choices, not owner rules (§1b D3); only the hidden-tab pause itself is an owner decision.
- (d) ~~stepState is the trigger layer; two-module split (owner hard rule)~~ -> design choice; the owner only says the orchestrator handles scrolling and triggers; the timeline/trigger-layer split is optional (§1b D2).
- (e) ~~16 names~~ -> 18 including `dtMax` and `fresh` (r4 critique), and 19 after r5 (`ease` dropped, step keys `m` and `all` added; §1).
- (f) ~~scroll drives progress / scroll-position-controlled playback~~ -> triggers only: the TimelineDirector watches scroll and click; a trigger starts or redirects a segment; scroll never sets progress (CONTEXT; §4-§5).
- (g) ~~timeline `ease`~~ and ~~duration as a parameter (`dur`)~~ -> speed multiplier in, Duration out (return value `h.duration`; machine knows its natural duration via `span`) (§1, §3).
- (h) ~~tween~~ -> segment.
- (i) ~~orchestrator / timeline module~~ -> TimelineDirector (also ~~stepState trigger layer~~ -> `bind` trigger state machine).
- (j) ~~easing/smoothing as a timeline concern~~ -> Smoothing is machine-owned and hidden (already (b); now a glossary term).
