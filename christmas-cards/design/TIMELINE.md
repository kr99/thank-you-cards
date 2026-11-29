# TimelineDirector: one deep orchestration module (design r12, 2026-11-29, designer; docs only)
Binding vocabulary: CONTEXT.md (Machine, Progress, Keyframe/Offset (machine-internal), Segment, Speed multiplier, Duration (return value), Smoothing (machine-owned), TimelineDirector, Trigger, Stop, Release). Facts: TIMELINE-AUDIT.md ("A§n"). Reviews applied: TIMELINE-CRITIQUE-R7.md ("R7§"), TIMELINE-CRITIQUE-R6.md ("C§"), TIMELINE-GAP-REVIEW.md ("G§"). History (r5 appendix, critique responses r1-r4): TIMELINE-HISTORY.md, stale, do not implement from it.
Labels: **OWNER** = said by the owner (CONTEXT.md or relayed). **PENDING** = owner answer given as a default, awaiting confirm (§9). **DESIGN CHOICE** = designer's, revisable (§9). Nothing else is a rule.

**r13 (2026-11-29, designer; docs only): answers TIMELINE-CRITIQUE-R12.md.** Stale Variant A/top-align text removed. OWNER CONFIRMED Q2a = "Not now (Recommended)" (label): scale-to-fit NOT built; Q2/Q2b/Q2c moot. OWNER-STATED (verbatim): "Landscape matters not. Choose reasonable defaults for the rest": landscape out of scope; TL3 device test = portrait only. DEFAULT chosen under owner delegation, revisable (NOT owner-confirmed): Q1 full row; Q3 gantry/Systems excluded from animation size; DONE stays done (§9.4); mid-carry reverse ghosting (§9.6); enter-at-rest band + re-entry replays (§9.14); Off: Continue scrolls instantly + duration query not needed (§9.13 i, ii).

**r12 (superseded r13) (2026-11-29, designer; docs only): Q2 answered by owner.** OWNER-STATED (verbatim): "If a machine is too big, I want to scale it down to fit until the paragraph page lifts up to view (and see it in normal size). Hopefully this is unnecessary and not even having to be implemented. But it's a future design consideration if it comes up". Earlier owner words: "Make sure it's a real problem for the printing animation, not page lift." Q2 = Variant B (scale-to-fit), CONDITIONAL and DEFERRED: implement only if measurement (design/MACHINE-HEIGHTS.md) shows a real problem for the printing animation; otherwise not implemented, not in build scope. A scaled machine returns to normal size when the paragraph page lifts up into view (page lift = TL8 Segment). Variant A declined. Open points: §9.15 Q2a-Q2c.

**r11 (superseded) (2026-11-29, designer; docs only): answers TIMELINE-CRITIQUE-R10.md (§12); §4.1a rewritten (cfg keys in one place, `targetOffset` two lines, clamp containment, `nextStop` tol, `armed` init), §4.2 `armed` rows, §8.1a every check spelled out (no "as r9"), Q2 written as two spec variants (PENDING OWNER).** Q1 DEFAULT (full row); (superseded r12/r13: Q2 moot).

**r10 (2026-11-29, designer; docs only): answers TIMELINE-CRITIQUE-R9.md (§11); §4.1a rewritten (measure rule, wrapper el, one target-offset fn), §4.2 `armed` + REVERSING+passed rows, §8.1a checks.** Q1/Q2 stay DEFAULT pending owner (§9.15), not confirmed.

**r9 (2026-11-29, designer; docs only): USABLE view + animation size.** OWNER-STATED visible behaviour (verbatim, §9.15): "The animations happen just outside view because of buttons and things. Make sure the machines are in view for the animations, and be sure to count the space of buttons at bottom and the animation size." Cause (read, not run): trigger-core.js `offsetOf`/`inBand`/`passed`/`nextStop` use the full `vh` and the Stop box = `el` only, but `.controls` is `position:fixed; bottom:12px+safe-area` with 44px-min buttons (base.css:83, continue.css lever 44px, motion toggle 44px) and a machine's animation can extend past its `el`. Interface stays 18 names (§7). No new glossary term (see "Terms" below). Changes: §4.1 (view), §4.1a (new: extent rule), §4.4, §4.5, §4.7, §8.1 TL2 checks, §9.15.

## 0. Owner statements this design must honour (verbatim, OWNER)
Scroll never DIRECTLY does anything to progress; the Director tracks scrolling with triggers, then triggers play. "Continue goes to the next animation and starts it." Segment = partial animation. Smoothing is a detail machines own, hidden from the Director. Release up reverses; release down plays to end at >= 5x. Off: no motion, machines go to end state (CONTEXT:50). Owner wants a SIMPLE interface.
Visible behaviour, 2026-11-29, verbatim: "The animations happen just outside view because of buttons and things. Make sure the machines are in view for the animations, and be sure to count the space of buttons at bottom and the animation size." (realised by §4.1a; §9.15).
Relayed, not in CONTEXT.md (R7§2; DESIGN CHOICE until owner confirms, §9): duration query only if needed (not needed); Off: Continue still scrolls to the next Stop, instantly.
PENDING defaults: (a) Continue at the card's end: stop, do nothing. (b) Reload / scroll restore / back-forward: passed machines start in their END state, the current one starts normally.

## 1. Interface: 18 names (counted in §7)
```js
const td = createTimelineDirector();       // no rAF, no performance.now, no options
const frame = td.advance(nowMs, y, vh);    // once per frame; y = scrollY, vh = viewport height (positional, not names)
td.measure();                              // host calls on load/resize/ResizeObserver; re-reads each bound el once (boxes are cached, never read per frame)
td.play({ machine, from = 0, to = 1, speed = 1, then })   // a Segment; returns a handle
td.play({ all: [segment...], then })                      // Segments together
td.bind({ machine, el })                   // Trigger: one Stop per call (el = the Stop's box); returns unbind
td.next()                                  // the global Continue: go to the next animation and start it (§4.4)
td.still                                   // boolean get/set (Off, reduced-motion start state, print)
// handle: h.duration  h.state  h.cancel()
```
- **Segment** = `{machine, from, to, speed, then}` or group `{all, then}`. Progress is 0..1 (= 0..100% of CONTEXT; stated once). Reverse = from > to. Instant seek = from === to (one `setProgress(p)`, handle done, duration 0).
- **Speed multiplier is the only timing parameter** (OWNER). `at` is REMOVED from the interface (C§1 V1, C§3, G: both reviewers left it to the owner; decision: the owner's sentence is literal, no audited caller needs a delay or overlap, YAGNI). NOTE: this NARROWS CONTEXT's TimelineDirector term ("together, in sequence, overlapping"); DESIGN CHOICE, owner picks (§9.13). Relative timing = `all` (together) and `then` (in sequence, by FINISH). Overlap, if the owner wants it: `then` takes a number `overlap` s (negative offset: child starts that many seconds before the parent's natural end; estimated from `h.duration`, so only for fixed-duration parents) = 1 new name (19), NOT `at`. (The view threshold is a cfg constant `enterFrac`, the glossary Offset stays machine-internal: no second or third meaning of `at`.)
- **Duration is a return value** (OWNER): `h.duration = machine.span(from,to) / speed`, fixed at play start (group = longest member; `then` chain = estimate only). No duration query (relayed, not in CONTEXT: only if needed; not needed, §3; DESIGN CHOICE, §9.13). Sequencing is by FINISH, never computed time, so a moving target (gantry carry toward a scrolling page, scroll segment) never breaks order.
- **Hidden from callers** (cut from r6 per C§3): `t`, `dt`, `fresh`, `dtMax`, `elapsed`, `stop` keys, `click`, `lead`, `at`, per-machine speed keys. The clock is internal: `dt = min(gap, DT_MAX)/1000`, first frame / return from hidden tab / `still` toggle = dt 0 (fresh is derived inside `advance`, not a flag). DT_MAX .1 is a cfg constant (CONTEXT: hidden tab pauses; DESIGN CHOICE mechanism, <10 fps caveat as r5).
- **Value rule (linear; Director has no easing knowledge)**: each frame `p = from + (to-from) * clamp01(el/duration)`; `machine.setProgress(p, dt)`; at the end p = `to` exactly. `play` writes `setProgress(from)` synchronously so the trigger frame draws `from`. Per-machine supersede: a new Segment on a machine removes that machine's earlier one `cancel()` kills the tree, idempotent.
- **`then` and handle states (R7§3, must-fix 1; DESIGN CHOICE)**: `h.state` is one of `playing | done | cancelled | superseded`. `then` runs ONLY on natural completion (`done`): never for `cancelled`, `superseded` (a newer Segment on the same machine replaced it, or Release-up reversed it), or a group member superseded (the group becomes `superseded`; group `done` = all members done, duration = longest). Trigger plays carry no `then`. Zero duration (from===to, span 0, speed <= 0 or NaN treated as seek): handle `done` synchronously inside `play`, `then` runs on the NEXT `advance` (never inside `play`: no re-entrancy). A `then` that calls `play` inside `advance` is queued and starts in the same `advance` call with dt = the carried overshoot (carry = exact timings; a chain adds no frame of lag). `still` set while playing: every active play writes `to` once and becomes `done`, and its `then` is DROPPED (no motion, no chain); `play` while still writes `to` at once, handle `done`, `then` dropped.
- **Single record of progress (C§3b, must-fix 5)**: the Director owns "current p of each machine it has written", updated only by its own writes (play, seek, still, seed). It never reads a machine's p, so Off/cancel/seek cannot desync a shadow. Callers needing "done" use `then` (no polling, C§3c).
- **`advance` returns the frame's writes** as an array of `[machine, p]` pairs (no new names): Systems (gantry, §5) read it. Play START is a DECLARED inference, no extra name: the first frame a machine appears with p>0 after p=0 (or after a seek) is t0 for newest-play-wins (backdrop.js:316-322).

## 2. Machine contract (CONTEXT: Machine, Progress, Keyframe, Smoothing)
```js
machine.setProgress(p, dt?)   // required. Idempotent in p; exactly the pose of p when p stops changing
machine.span(from, to)        // required. natural seconds at speed 1 (the machine knows how long it should take)
machine.repaint?()            // rebuild hook
```
These three are the machine contract, not Director interface (C§3).
- Keyframes/Offsets live inside the machine; the Director never names them. Smoothing is machine-owned and hidden (OWNER): (A) p shaped through a curve (heads.js:28 `smoother`); (B) chase p over time (plant lag/slosh/lift plant.js:313-315; map's drawn m). A chasing machine snaps exactly to p when p stops changing and treats `setProgress(p)` without `dt` (seek, tests, still) as "set directly".
- dt reaches a machine as the optional 2nd argument (DESIGN CHOICE, §9.1): an opaque number the Director owns and never interprets; machine has no clock and no Director import.
- `span` replaces every `dur` a caller used to pass; it may read geometry/cfg at call time (snapshot at play start; tune edits apply from the next Segment, OWNER).
- **Machine vs System rule (C§4, G5; DESIGN CHOICE, recommended)**: anything that **has a Progress** is a Machine, set by the Director, obeys the gate (§6). Anything that **integrates input** (scroll velocity, play history) is a **System**: frame-fed, outside the Director, owes nothing to Segment/Trigger/Progress. One Stop = one Machine (G6): a page is a composite Machine whose `setProgress(p)` maps p to its parts (ph, tp, md, drop); dispenser -> placer -> folder handoff stays internal (placer.js:395,430; origami.js:408-415). Verify placer `tp` = p x natural T (not wall seconds) so reverse and 5x stay pure; keep the 3D redraw key (`pg.p`, `pg.md`; rig3d.js:128) updating from the composite.

## 3. Duration callers (corrected, evidence C§2)
| caller | file:line | derives from | r7 |
|---|---|---|---|
| page job (T 6.6, exit 1) | cfg.js:33; card.js:259; motion.js:24,47 | FIXED config | page Machine `span(a,b) = |b-a|*(T+exit)` |
| map | cfg.js:316 `map.T` 12; map.js:143,157,198 | FIXED config | `span = |b-a| * map.T` |
| gantry stage run | backdrop.js:325 `T = max(GN.stage.T, 1.875*L/(GN.vmax*(PH.carry-PH.lift)))` | DISTANCE; `stage.T` (cfg.js:178, =4) is the FLOOR of this same expression, not a separate caller | System-internal (§5) |
| K glide | continue.js:33 `D = min(|y1-y0|/C.fast, C.maxS)`, :37 `dur = D + (ei+eo)/2` | DISTANCE | Director scroll segment: `span` = that expression |
| gantry job carry | backdrop.js:260 `cap = GN.vmax*dur/1.875` | NOT a duration: a POSITION CAP inside fixed job time (`serveT`, :240,:264,:267,:271) | System-internal; vmax stays a config key |
| placer arm | placer.js:86 `dTravel = vmax*J.travel*(1-ramp)` | NOT a speed: a px REACH CAP (J.travel seconds x vmax = px; cfg.js:274) | stays machine config; changes `reachOf` feasibility, not time |
| velTau, lift.tau, valve.tau | backdrop.js:540,547; cfg.js:161,33,240 | smoothing time constants | machine/System Smoothing |
- **Count**: distance-derived duration = 2 (stage run :325, K glide :33). Fixed = page, map (+ stage floor). Distance caps inside fixed time (not durations, never speed multipliers) = placer vmax, gantry-job vmax.
- **Tuning**: tune.js:60 builds each range as `def * TU.range` over cfg durations/speeds (A§5: no speed multiplier exists). r7 keeps the existing keys (core.play.T, map.T, stage.T...) as authoring values; edits apply from the next Segment (OWNER). NO new `speed.<machine>` keys (G16 accepted; r6 added them without being asked). **`speed.<machine>` / any speed key must never be wired to vmax** (placer or gantry job): it would change reach geometry, not time. AUDIT line 104 corrected accordingly.

## 4. Triggers (CONTEXT: Trigger, Stop, Release): scroll never sets progress
### 4.1 Pure core (G4, C§5)
`stepTrigger(view, box, state, cfg) -> { state, act }` is a pure function (no DOM, no clock): `view = {y, vh, top, bottom, maxY, p, ended, rest, muted, still}` (top/bottom = usable insets, §4.1a; maxY = docHeight - vh; dir derived from `state.lastY`; rest per 4.3; as built in TL2, TL2-REVIEW Q1), `box` = the cached Stop box from `measure()`, `act` = one of none | play(from,to,speed) | seek. `advance(now,y,vh)` builds `view`, runs `stepTrigger` per bound machine, executes `act` as ordinary Segments. `bind`/`measure` are a thin DOM adapter (rect reads only in `measure`; jsdom rects are 0, so checks feed boxes straight to `stepTrigger`). Same Director tests with a fake clock and fake views. `stepTrigger` is exported for checks only; it is not caller interface.
### 4.1a Usable view and animation size (r11, r13; OWNER-STATED §9.15; DESIGN CHOICE for the mechanism)
- **Scope, stated plainly**: Gantry and Systems (§5: gantry carry, flywheels) are EXCLUDED from animation size; they are not Stops and are not kept above the buttons by this rule. If the owner's "machines" includes the gantry animation, it can still sit under the buttons: owner is told (§9.15 Q3), not decided silently.
- **cfg keys (one place; core reads `cfg`, defaults in trigger-core.js)**: `enterFrac` (band, fraction of uh/2), `breakAway` (px, floor; effective = max(cfg, band), i.e. >= band, no margin term), `flipPx` (px), `tol` px = 2, `floorFrac` = .5 (uh floor, fraction of vh), `margin` px = 0 (breathing gap added to `bottom`; 0 = animation may touch the button row, intended), `release` = 5 (`?? 5`, floor 5), `restMs` (rest detect). Adapter-only: none; the adapter passes `top`,`bottom` (px, already including `margin`).
- **Measure rule (all fixed bottom UI counted; "full row": both bars always count, Q1)**: adapter `measure()` reads `bottomSpace = max(0, H - min(rect.top))` over every fixed bottom element that is present, not `display:none`, with a non-zero rect: `.controls` (base.css:83, bottom-right) and `.lb-switch` (labels.css:7, bottom-left, not inside `.controls`). Same 12+safe-area today; both read so a height change is caught. `H` = the `vh` that `advance(now,y,vh)` passes (one source, pick in TL4: layout-viewport `innerHeight` or `documentElement.clientHeight`, never mixed). `uh` uses the LIVE `vh` from `advance` and the cached `top`/`bottom` (stored as distances from the edges, so stable if H changes); a `vh` change without `measure()` (address bar) must still give uh = vh-top-bottom (check `vh-change-without-measure`). Never hardcode 44/12. `.controls` is `flex`, no wrap (base.css:83): at 390px it overflows left, height unchanged.
- **Other clearances (verified)**: cfg.js:198 is `labels.band` = 60 (SVG tag-baseline band at the stage foot, "12 offset + 44 switch + 4"), NOT a gantry band; earlier citation withdrawn. No gantry/stage clearance found by grep; if TL6 finds one, it is a System concern (scope above). `main` has `padding-bottom: max(var(--clear)+32, var(--tail))` (base.css:23; still: base.css:58; print 0, base.css:119): this is what lets the last Stop clear the buttons at page end (see clamp rule).
- **Overlays decision**: `.motion-note` (base.css:100, toast), `.lb-tag` (continue.css:20), tuning panel (labels.css:50), `.perf` (perf.css:4): EXCLUDED (transient/testing). Top inset: 0 today, read the same way from fixed top elements if one appears.
- **Zero-rect / hidden guard + floor**: skip absent, `display:none`, zero-size rects (print hides `.controls`, base.css:119). `uh = max(vh - top - bottom, floorFrac*vh)`; when the floor applies, the CORE (using `cfg.floorFrac`) reduces `bottom` to `vh - top - uh` so one `uh` everywhere. Print/still measure = bottomSpace 0.
- **Core view fields**: `top`,`bottom` >= 0 plain; `uh` as above; usable centre = `y + top + uh/2`. Adapter writes bottomSpace to a root CSS var (as card.js:119-121) so `scroll-padding-bottom` tracks it; `scroll-padding-top` = top.
- **Animation size = CSS-sized wrapper**: `bind.el` is a wrapper whose CSS box CONTAINS the whole animation (precedent `--rig-up`, card.js:121). `measure()` reads that one rect (`{top,h}`, document px); it is also the Stop box for `next()` and snap. A container rect cannot see overflow/transforms/GL, so size lives in CSS. Adapter check `measure-animsize` at p=0 and p=1 (normal size): wrapper CONTAINS the union of the machine's drawn parts (svg parts: getBoundingClientRect; GL parts: their canvas CSS box) and wrapper <= union + `slack` (slack = wrapper padding, cfg px; the excess is waste of usable view, fail beyond it). Exact equality is NOT required.
- **`targetOffset(box, view)`** (one fn in trigger-core.js; not interface), two lines:
  1. target y (scroll position): centre: `box.top + box.h/2 - top - uh/2`; clamp to `[0, maxY]`.
  2. `off = targetY - y` (SIGN: off > 0 = target is below the current y = machine sits lower/not yet scrolled up to; Release up fires when the reader scrolls the machine down and out, i.e. off grows positive past `breakAway`; Release down when off < -breakAway).
  `offsetOf`, enter band, Release, `passed`, `nextStop`, `seedTriggers`, `next()`, snap ALL call it.
- **Enter rule (animation fully inside usable view)**: at rest AND `|off| <= min(enterFrac*uh/2, max(0,(uh-h)/2) + tol)`, AND, whenever targetY was clamped (page end/top), the containment test `box.top >= y+top - tol` and `box.top+box.h <= y+top+uh + tol` (= `y+vh-bottom + tol` unless the uh floor applies; skipped when h > uh). The band implies containment for unclamped targets (it is the stricter intersection when enterFrac is tight and the box small); at a clamp the centre is off-centre, so containment is ANDed explicitly. `main` padding (base.css:23) makes the last Stop's clamped box clear the buttons; check `clamped-containment` asserts it from the core, adapter shot asserts it live.
- **`nextStop`**: first Stop with clamped target `> y + tol` (proximity snap lands within sub-px/px of target; without tol Continue would return the CURRENT Stop).
- **`armed` (initial/seed)**: IDLE -> PLAYING enter row sets `armed = true` (enter band <= breakAway, so true by invariant); `seedTriggers` sets `armed = (|off| <= breakAway)` per machine (a fling-missed restore may be far); flip rows leave it unchanged; `to()` transitions preserve it except where a row sets it. Consequence ACCEPTED (consistent): after a flip while far, a PLAYING machine plays at 1x to DONE offscreen with no later Release (PLAYING ignores flips, Release blocked until re-arm at `|off| <= breakAway`).
- **Taller than usable (`h > uh`)**: Q2 (scale-to-fit) is MOOT and OUT of build scope: owner Q2a answered "Not now (Recommended)" (multiple-choice label, OWNER CONFIRMED) and OWNER-STATED "Landscape matters not. Choose reasonable defaults for the rest" (landscape out of scope; MACHINE-HEIGHTS.md landscape rows informational only). Q2b/Q2c closed. Earlier owner words ("If a machine is too big, I want to scale it down to fit ... Hopefully this is unnecessary and not even having to be implemented. But it's a future design consideration if it comes up") stay a future note only. Variant A (top-align + clip) declined. Behaviour for h > uh: see next line.
- **h > uh (this build; Q2 moot)**: no branch; same centre target and formula (band collapses to `tol`: enters at the centred Stop; containment skipped; overflow past the buttons accepted = today's behaviour; check `h>uh-centre`). No top-align, no clip, no scale.
- **Snap**: adapter sets every Stop's snap class to `center`, re-set each `measure()`. `passed` = fully above `y+top`.
- **Off / still**: no motion; `next()` still uses `targetOffset`.
- Terms: "animation size", "usable view" plain words, not in CONTEXT.md.
### 4.2 State machine per bound machine (p = the Director's record)
| state | event | next | action |
|---|---|---|---|
| IDLE (p=0) | enter: at rest with the animation fully inside the usable view (§4.1a rule), for ANY Stop (a Stop reached, or between Stops after a fling that missed the snap; R7 row 5; DESIGN CHOICE §9.14) | PLAYING | `play(m,{from:p,to:1})` (OWNER: plays when it scrolls into view) |
| PLAYING | scroll within `breakAway` of the Stop (`armed` set true whenever `|off| <= breakAway`, evaluated every frame in every mode; initial value: enter row sets true, seed sets `|off|<=breakAway`, §4.1a) | PLAYING | ignored (OWNER) |
| PLAYING | Release up: EDGE, `armed` and `|off| > breakAway` (machine moves down and out); sets `armed=false` | REVERSING | `play(m,{from:p,to:0})` (OWNER) |
| PLAYING | Release down: EDGE, `armed` and `|off| > breakAway`; sets `armed=false` | FINISHING | `play(m,{from:p,to:1,speed:RELEASE})`, RELEASE = 5 cfg, floor 5 (OWNER: "5x or more") |
| REVERSING | reader flips down (hysteresis `flipPx`; does NOT re-arm; while `|off| > breakAway` no Release re-fires, so no PLAYING/REVERSING ping-pong, TL2-REVIEW [must]) | PLAYING | `play(m,{from:p,to:1})` speed 1, continues from current p (OWNER). A small peek-up then return plays at 1x, never 5x |
| FINISHING | reader flips up | REVERSING | `play(m,{from:p,to:0})` speed 1 (OWNER) |
| REVERSING / IDLE-in-view | back at the Stop at rest | PLAYING | `play(m,{from:p,to:1})` speed 1 (the enter row with p>0) |
| PLAYING / FINISHING | segment ends | DONE | none |
| REVERSING | segment ends (p=0) | IDLE | re-entry replays (DESIGN CHOICE, §9.14) |
| DONE | enter or Release (either direction) | DONE | nothing: DONE stays done (DESIGN CHOICE, §9.4; C§5 E4; no flicker, no un-printing) |
| REVERSING | box fully above `y+top` (passed) | DONE | `seek(1)` (transit rule 4.3; built in trigger-core.js; box off-screen, no visible pop) |
| PLAYING (muted) | passed | PLAYING | unchanged (Release muted until rest) |
| any | `td.still` | DONE | each bound machine `setProgress(1)` once; no motion (OWNER) |
HELD is deleted (G14). Hold-on-stop is internal (4.5), zero public keys.
### 4.3 Transit and rest (G3, C§5 E3)
- A machine **enters** only when scroll is **at rest** (or nearly) with its Stop in place (CONTEXT: kept fully in view at its stop). Rest = `scrollend`, fallback timeout; touch momentum is classified on rest, not per scroll event.
- **Rest and "passed" (R7§4 rows 3,5,6; DESIGN CHOICE)**: rest = scroll y unchanged for `restMs` (cfg), measured on `advance`'s own clock (no `scrollend`, no timer: pure, testable, hidden-tab safe); the end of the Director's scroll segment counts as rest. "Passed" is judged when the box is fully above the view (motion.js:45), never while still visible (no mid-fling pop).
- **Passed without resting** (fling, End/PageDown, scrollbar drag, find-in-page, Tab focus, anchor): a machine passed downward that never entered, or IDLE/REVERSING, = `seek(1)` (DONE; today's behaviour, motion.js:45), no play. Passed upward while IDLE or DONE = no change. A machine that is PLAYING when scrolled past follows the Release rows once. So a long transit makes no N concurrent 5x plays and no mass reverse; gantry gets at most the plays that truly started.
- **Flip hysteresis**: a direction flip counts only after >= `flipPx` (cfg, a few px) of opposite travel; flip exists only in REVERSING/FINISHING (ignored in PLAYING).
- **Geometry change** (resize, orientation, address bar; G7): `measure()` re-reads boxes, keeps states (`armed` recomputed from the new boxes), mutes Release classification until the next rest.
### 4.4 Continue = `td.next()` (G1, OWNER)
- ONE global control, not a per-bind key. "Below" and the scroll target use the usable view and `targetOffset` (§4.1a); `nextStop` = first Stop with clamped target > y + tol. Next = the PLAIN next Stop below the current y (OWNER: "goes to the next animation and starts it"), DONE or not, also in Off; scroll there with the Director's scroll segment (4.6), then the normal enter row starts it (includes the map: Continue starts it, G1). If there is none: **stop, do nothing (PENDING (a))**; no glide to top (upward passes every Stop = mass reverse). A DONE machine reached by Continue is not replayed (DONE stays done, §9.4).
- The machine left behind: PLAYING gets Release down once (finishes at RELEASE speed), never reverses.
- **During a scroll segment (E1)**: only the target Stop's machine may enter; passed-over machines follow the transit rule (seek 1), no flicker. Pressing Continue again mid-glide retargets to the Stop after (continue.js:115).
- **Off / reduced motion / print**: no motion; machines are at end state; Continue still scrolls to the next Stop, instantly (DESIGN CHOICE, relayed, §9.13). K's `announce` (continue.js:88-113) survives on `next()` (G17).
- Knob/tap replay (card.js:287-299) is NOT a trigger row: the host calls `td.play(m,{from:0})` at its own Stop (a seek 0 then play); parts rebuild becomes unnecessary once `setProgress` is pure (G13).
### 4.5 Hold on a Stop (snap and Release detection)
DESIGN CHOICE, prototype-gated (G9, C§5): CSS `scroll-snap-type: y proximity` (not `mandatory`: traps tall text pages, PageDown and find-in-page jump past) toggled off by class during the Director's own scroll segment, plus **observe-only Release**: position beyond `breakAway` (one global cfg value) read from scroll in the Director. `breakAway` = max(cfg px, band) (band per the enter rule; margin already sits in `bottom`) so band <= breakAway holds at every device size (TL2-REVIEW Q4); TL4 cfg-assert check over device sizes; TL3 may tune the px. JS wheel/touch resistance is REJECTED (kills native momentum, keyboard, scrollbar, find-in-page, passive warnings; CONTEXT says "snaps", never "resists"). Prototype at 390x844 portrait (landscape informational), PageDown, find-in-page, VoiceOver before commit. No snap CSS exists today (grep).
### 4.6 Director scroll segment
Internal scroll Machine `{setProgress(p)=scrollTo(0, lerp(y0,y1,shaped p)), span=|dy|/fast clamp maxS + ramps}` played like any Segment (replaces K's tau/readback/`step`, continue.js:138-146). Wheel, touch, pointerdown, keydown, focus-driven scroll (continue.js:129-133; carry-over of existing K behaviour) and **visibilitychange** (C§5 E6, stale target after hidden tab) cancel it. In still it is a seek (instant jump), not nothing (C§5 E2).
### 4.7 Seed and mode changes (G2, G10; PENDING (b))
`seed(view)` runs at first frame, reload/scroll restore, bfcache `pageshow` (card.js:449), Off->on (card.js:358), afterPrint (card.js:420-425): machines whose Stop is above the current one = DONE (seek 1); the machine at the current Stop = IDLE and its enter fires AT ONCE (R7 row 1: no blank paper waiting for a touch); below = IDLE. Only Release classification is muted until first user input or the restore window ends (`restoreBy`, card.js:246,444-449). **Caller (R7§3.2)**: `seed` has no public name; the Director seeds itself (a) on its first `advance`, (b) in `measure()` when the host calls it after bfcache card.js:449, afterPrint :420-425, restore :246, load, resize, font load or 3D/2D swap card.js:205 (the ONE host duty: `measure()` re-reads boxes and reseeds), and (c) when `td.still` goes true->false. Off->on un-prints Stops below the reader (same as card.js:358 today). Print = still. 3D/2D swap does not touch the Director. Reduced motion = Motion switch START state only (card.js:431), never a live override. Leaving still = seed, not handle resume.
### 4.8 Hidden tab
Clock pauses (dt 0 on return); stale scroll segment cancelled (4.6). OWNER: hidden tab pauses playback.

## 5. Systems and the audit's scroll-driven findings
- **Page lift** (motion.js:54, :26; cfg.js:33): today scroll position drives the paper's p. Under triggers-only the paper's end->1 lift is a Segment started by a trigger; VISUAL CHANGE (no scroll-proportional lift). PENDING owner confirm; LAST component, not a TL1 blocker (G cut list).
- **Map** (map.js:183-186,198-199): keeps only `setProgress`/`span`; box and stop move to `bind`.
- **stepState** (motion.js:43) is replaced by `stepTrigger`; loses `t`/`t0`.
- **Gantry is a System, not a Machine (G5, disputes C§4 "pure in p")**: `gantryPose(st,plays,t,geo)` is pure in (st,plays,t) (backdrop.js:276-280), `st` is mutated history (`gantryStep`, :296-330: newest-play-wins by `t0`, ghost, return, stage next by `lastI`); it cannot be set to an arbitrary p, and it reads viewport coordinates through data (`bed`, `top: box.top-y`, card.js:255). Decision: System fed per frame by `advance`'s `[machine,p]` list plus host geometry. Rule when a page reverses mid-carry: the carried machine ghosts out (DESIGN CHOICE, §9.6; cheapest, uses existing ghost). Gate (review rule, not grep): Machines receive no y-derived value. Gantry moves to its own module so the grep gate (§6) can cover Machines in backdrop.js's neighbour files.
- **Flywheel / governor / puff / trains / plant shafts** (backdrop.js:144,540-547): integrate scroll velocity, no Progress: Systems (C§4 option A). They freeze in Off (frame.still, :532) and hidden tab (dt clamp). Option C (Director injects a drive scalar) rejected: scroll velocity renamed, contradicts "a trigger starts or redirects a segment".
- ys easing (card.js:209, motion.js:10) is scroll smoothing for those readers, not progress.

## 6. Machine-rule grep gate
Scope: heads, placer, ornament, origami, page, feed, paper, map machine, heads3d-*, placer3d, rig3d, works3d*, arm3d, back3d, kit3d, engine3d, map3d. Fail on: `scrollY|scrollTo|innerHeight|getBoundingClientRect|IntersectionObserver|addEventListener\(["'](scroll|wheel|touch|pointer|click|key)`; `performance\.now|requestAnimationFrame|setTimeout|setInterval`; `stepState|stepTrigger|bind\(|TimelineDirector|timeline\.js` and imports of Director code. Allowed: smoothing math on `dt`, `span`, `setProgress`, keyframe tables. Name-based, so the gantry y-data leak is a review rule (§5).

## 7. Names, recounted (r6 26; target <= 18)
- Director (6): createTimelineDirector, advance, measure, play, bind, next. Plus `still` (7).
- Handle (3): duration, state, cancel (10).
- Segment keys (6): machine, all, from, to, speed, then (16).
- bind keys (2): machine, el (18).
- Total **18**. Positional args (nowMs, y, vh), return values (`[machine,p]` pairs, unbind) and cfg constants (DT_MAX, RELEASE, breakAway, flipPx, enterFrac) are not names. Machine contract (3: setProgress, span, repaint) is separate. Test-only export: stepTrigger.
- Removed vs r6: t, dt, fresh, dtMax, elapsed, at, stop (y, breakAway), click. Added: measure, next.

## 8. Build order (G11, C§: WORKFLOW.md:17 needs components/files/ownership/order; TL1 = core only)
| # | component | file (sole editor) | needs | checks |
|---|---|---|---|---|
| B0 | baseline green or owner-retired | checks/, harness | owner (G12) | smoke-v4 (17 modes), labels L11, continue D13, three-gears, three-card S1/PR1 (HARNESS-RERUN-2026-11-29.md:12-17); restore BRIEF-v3.md, samples/gears-picks.html, PRIVATE_TERMS (owner) or retire; v2-era A.check/toggle-smoke replaced by timeline-invariants/timeline-still checks (owner 2026-11-29); checks/out/ created by tune.check (ENOENT) |
| TL1 | **pure Director core**, spec in §8.1 | NEW public/timeline.js | B0 | NEW checks/timeline-director.check.mjs (names in §8.1) |
| TL2 | `stepTrigger` pure + `seed` + transit rules, fake view | same file or trigger-core.js | TL1 | pure checks: table 4.2 rows, hysteresis, fling, seed, still, geometry mute |
| TL2b | r10 usable view + animation size + `armed` + REVERSING-passed in trigger-core.js, checks below; TL4 adapter measures fixed bottom UI + wrapper el | trigger-core.js, checks/trigger-core.check.mjs | TL2 | rows in 8.1a |
| TL3 | prototype: CSS proximity snap + observe-only Release (gate G9) | throwaway sample | TL2 | the devices in 4.5 (portrait only, r13); decide before TL4 |
| TL4 | pilot: map as Machine on Director, `bind`/`measure` DOM adapter | map.js, card.js (sole editor of tick/host), motion.js | TL2, TL3 | core.check, map.check harness, pt.check J |
| TL5 | page composite Machine (G6), `next()` + scroll segment (replaces K step), knob/tap | card.js, continue.js, cfg.js | TL4 | continue.check, pt.check J1-J7, per-machine idempotence, one p=0 paper frame, three-card.shot 3D |
| TL6 | gantry split to its own module as System fed by writes list | backdrop.js (+ new gantry module) | TL5 | backdrop.check unchanged, gantry golden, mid-carry reverse (ghost) |
| TL7 | tune/labels read handles; grep gate wired | tune.js, labels.js | TL5 | tune.check, labels.check |
| TL8 | page lift as trigger Segment (visual change) | motion.js, card.js | owner confirm | owner review |
Gantry/page/K/trigger work is NO-GO until B0 is green and the PENDING owner answers (a), (b) are confirmed; TL1 and TL2 are GO after B0 (G go/no-go).

### 8.1 TL1 spec (implementable without further design)
- **Exports**: `createTimelineDirector()` only. No DOM, rAF, performance.now. `advance(nowMs, y, vh)`: y and vh are IGNORED in TL1 (TL2 uses them). `measure`, `bind`, `next` absent in TL1.
- **Inputs**: Segments `{machine,from=0,to=1,speed=1,then}` / `{all:[...],then}`; `td.still` get/set; `nowMs` monotonic. Machine = `{setProgress(p,dt), span(a,b)}`.
- **Outputs**: handle `{duration, state, cancel()}` (states in §1); `advance` returns `[[machine,p],...]` for machines written that frame (write order, once per machine, last write wins). The Director's record of p is read ONLY through this list (no test-only getter).
- **State**: active Segments `{machine,from,to,speed,el,duration,handle}`; map machine -> active Segment (supersede); last-now; queue of pending `then`s; still flag.
- **Clock**: first call or after a still toggle: dt 0. dt = min(now-last, DT_MAX)/1000; el += dt*speed (speed <= 0 or NaN = seek). Order per `advance`: advance clocks, write p, finish segments (write `to` exactly), run queued `then`s (overshoot carried), return writes.
- **Fake machine** records `[p,dt]` per call; `span` constant (e.g. 2 s per unit).
- **Checks** (checks/timeline-director.check.mjs): `linear-exact-ends`, `speed-multiplier-duration`, `reverse-from-gt-to`, `seek-from-eq-to-sync`, `duration-return-value`, `group-longest-duration`, `group-member-superseded`, `unequal-speed-group`, `then-after-finish-carry`, `then-chain-same-advance`, `then-not-on-superseded`, `then-not-on-cancelled`, `then-play-reentrancy-queued`, `zero-duration-then-next-frame`, `zero-duration-then-rearm-next-advance`, `supersede-one-of-three`, `still-writes-to-once`, `still-drops-then`, `still-set-inside-then-drops-queued-then`, `throwing-then-escapes-advance`, `play-while-still`, `cancel-idempotent`, `dt-clamp`, `first-frame-dt-0`, `writes-list-shape`.
- TL2 checks: one table row per test: every 4.2 row incl. the flip rows, seed, rest-by-clock, fling, band-enter, geometry mute, Continue = plain next.

### 8.1a r11 checks (trigger-core.check.mjs, one row each: input -> expected; adapter rows in TL4 with real DOM/Playwright, jsdom rects are 0)
Defaults: vh=800, top=0, bottom=56, uh=744, tol=2, enterFrac band e=.25*uh/2.
- `usable-centre-enter`: h=200 box centred on y+top+uh/2 at rest -> enters (play 0->1); same box centred on full-vh centre (y+400, 28px lower) -> does NOT enter.
- `usable-passed`: box bottom at y+top-1 -> passed (seek 1 / REVERSING->DONE); bottom at y+top+1 -> not passed.
- `usable-release`: PLAYING armed, off just over breakAway measured against usable centre -> Release fires; same y with full-vh measure -> would not (regression guard).
- `seed-usable`: seed at y with box centred on usable centre -> PLAYING at that Stop, earlier boxes DONE(p=1), later IDLE.
- `nextstop-usable`: from y where the next box is centred on the usable (not full-vh) centre -> that Stop returned, target y uses top/bottom.
- `bottom-zero-equals-r8`: top=0,bottom=0 -> every decision equals the r8 full-vh function on a sweep of y x h (golden table).
- `still-unchanged`: still=true -> all machines setProgress(1) once, no act, `next()` uses targetOffset (Off), same targets as motion mode.
- `animsize-fits-enters`: h <= uh, box inside usable view -> enters.
- `band-but-clipped`: h=.9uh, centre inside band, bottom edge under the buttons -> does NOT enter; enters at the aligned target.
- `h-equals-uh-boundary`: h==uh at aligned target -> enters (tol).
- `h>uh-centre`: h=1.2uh, centred Stop -> enters at centre (+-tol), no containment test, no throw. No other `taller-*` rows (Q2 moot; TL2b has no h > uh branch).
- `clamped-page-end`, `clamped-page-top`: centre unreachable, target clamped -> enters only if containment holds; `nextstop-clamped`: skips a Stop whose clamped target == y.
- `clamped-containment`: y=maxY, last box laid out with main padding (bottom of box <= y+vh-bottom-... ) -> enters; box 1px below y+vh-bottom+tol -> does NOT enter.
- `nextstop-snap-epsilon`: y = target-0.5 (and target+0.5) -> returns the NEXT Stop, not the current; y = target-(tol+1) -> returns the current.
- `top-inset`: top=40 flips a box between enter and passed vs top=0.
- `uh-floor`: bottom >= vh -> uh = floorFrac*vh, no negative band, `bottom` reduced by core; zero/absent rect inputs ignored.
- `one-target-fn`: enter, Release, passed, nextStop, seed give identical targetY for every box.
- `armed-edge-release`: Release fires once on crossing breakAway, not on later frames. `armed-flip-while-far`: REVERSING flip down at off >> breakAway -> PLAYING, no Release re-fire. `armed-rearm`: re-arms at |off| <= breakAway.
- `seed-armed`: seed with |off| > breakAway -> armed=false (no Release until back within breakAway); seed within -> armed=true; enter row from IDLE -> armed=true.
- `reversing-passed-seek1`: REVERSING + passed -> DONE, seek(1). `playing-passed-muted-stays`: PLAYING muted + passed -> unchanged.
- `release-cfg-default`: cfg.release undefined/NaN -> speed 5. `seed-empty-boxes`: no boxes -> no throw, no act.
- `breakaway-ge-band`: cfg assert over device sizes (390x844 portrait required; landscape informational): breakAway >= enter band.
- adapter (TL4): `measure-bottomspace` (max over `.controls`+`.lb-switch`, ignores hidden/zero; follows safe-area), `measure-animsize` (wrapper contains union at p=0 and p=1, wrapper <= union + slack; GL measured by canvas CSS box), `vh-change-without-measure` (vh 844->760 without measure: uh = vh-top-bottom), `snap-class-per-stop`, `print-still-measure`, `shot-390x844` portrait, landscape and with safe-area-inset: animation fully above both bars at its Stop incl. the last Stop at page end (screenshot).

## 9. Open choices (PENDING = owner default given; DESIGN CHOICE = designer)
1. dt to machines: optional `setProgress` arg (recommended) vs injected `ctx.dt` vs CSS. DESIGN CHOICE.
2. Snap mechanism and `breakAway`/`flipPx` values: CSS proximity + observe-only (recommended), prototype-gated (TL3). DESIGN CHOICE.
3. ~~"Next" = nearest not-DONE~~ -> plain next Stop below current y (OWNER wording; R7§4 rows 3,4). Closed.
4. DONE + enter/Release does nothing (vs re-un-print). DESIGN CHOICE, owner confirm.
5. Speed after a flip: PLAYING 1, FINISHING RELEASE. DESIGN CHOICE.
6. Mid-carry reverse of a page: carried machine ghosts out. DESIGN CHOICE, owner confirm (G5).
7. Page lift becomes trigger Segment (visible change). OWNER CONFIRMED 2026-11-29 (migrates last).
8. **(a) Continue at the card's end: stop, do nothing. OWNER CONFIRMED 2026-11-29.**
9. **(b) On reload/scroll restore/back-forward: passed machines start in END state, current starts normally. OWNER CONFIRMED 2026-11-29.**
10. Systems vs Machines rule and gantry as System. DESIGN CHOICE (resolves C§4 vs G5 in G5's favour: gantry reads history/y data, not p).
11. User input/visibility cancel of the scroll segment, K carry-over. DESIGN CHOICE (existing behaviour).
13. **DESIGN CHOICE, owner confirm**: (i) "duration query only if needed (not needed)" and (ii) "Off: Continue still scrolls to next, instantly" were relayed, not in CONTEXT.md; (iii) `at` removal narrows CONTEXT's "overlapping". OWNER CHOSE A 2026-11-29 (keep removal, 18 names; overlap added later only if a caller needs it). Options were: **A** keep removal, 18 names; **B** `overlap` seconds key on `then` (negative offset, 19 names); **C** `at` (seconds after group start, 19).
14. DESIGN CHOICE, owner confirm: enter needs rest + box centre in `enterFrac` band; REVERSING-at-p0 -> IDLE and re-entry replays; Continue never glides to top.
15. **OWNER-STATED visible behaviour (2026-11-29, verbatim)**: "The animations happen just outside view because of buttons and things. Make sure the machines are in view for the animations, and be sure to count the space of buttons at bottom and the animation size." Realised by §4.1a. Mechanism (measured fixed bottom UI, CSS-sized wrapper, one target fn) is DESIGN CHOICE. **Owner questions (r13: Q1/Q3 = DEFAULT chosen under owner delegation, revisable; Q2 moot, Q2a "Not now" OWNER CONFIRMED):** Q1 the buttons sit bottom-right only; count the full width (recommended, conservative) or only when the machine overlaps the buttons horizontally? Q2 OWNER-STATED (r12, verbatim): "If a machine is too big, I want to scale it down to fit until the paragraph page lifts up to view (and see it in normal size). Hopefully this is unnecessary and not even having to be implemented. But it's a future design consideration if it comes up" = Variant B (scale-to-fit), CONDITIONAL and DEFERRED: only if design/MACHINE-HEIGHTS.md shows a real problem for the printing animation (owner: "Make sure it's a real problem for the printing animation, not page lift."); else not implemented. Variant A declined. UNCLEAR, asked not guessed: Q2a what threshold counts as a "real problem" (MACHINE-HEIGHTS.md: only landscape 844x390 flagged)? Q2b exactly when does "until the page lifts up to view" end (TL8 Segment start, or page in view)? Q2c does the scale apply to the rig only or the whole animation extent? Q3 Gantry/Systems are excluded from animation size and may still sit under the buttons: include them? Default in force: Q1 full row (both bars always count).
12. CONTEXT.md holds glossary only; the 4.2 table lives here, not there.

Terms (r10): no new glossary term; "usable view" and "animation size" are plain words (owner: "animation size"); "extent" dropped. NOT in CONTEXT.md unless the owner wants a term.

## 11. R9 critique responses (TIMELINE-CRITIQUE-R9.md)
| finding | verdict |
|---|---|
| must 1 bottomSpace only `.controls` | FIXED: max over `.controls`+`.lb-switch`; motion-note, lb-tag, tuning panel, perf EXCLUDED with reason (§4.1a) |
| must 2 hidden/zero rects, height source, wrap claim | FIXED: skip zero/hidden, floor `floorFrac`, one height source, wrap claim withdrawn |
| must 3 extent unmeasurable | FIXED: CSS-sized wrapper el = Stop box; `measure-animsize` p=0 and p=1; unwrappable = System |
| must 4 fit rule + one target fn | FIXED: `min(enterFrac*uh/2,(uh-h)/2+tol)`; `targetOffset` shared by all consumers; `band-but-clipped` check |
| must 5a edge-triggered Release | FIXED: `armed` in state, rows 4.2, checks `armed-*` (TL2 fix spec) |
| must 5b REVERSING+passed | FIXED: row added to 4.2 + 4.3 line + check |
| should view shape | FIXED 4.1 (`maxY` added) |
| should clamp/maxY, nextStop | FIXED: clamped target > y |
| should band <= breakAway | FIXED: breakAway clamped to band; cfg-assert check |
| should snap classes + CSS var | FIXED |
| should checks gaps | FIXED 8.1a (all listed) |
| should terms/extent | FIXED: "extent" dropped, "animation size" |
| nit 9.15 order | DECLINED: numbering cosmetic, 12 line kept to avoid renumbering cross-refs |
| nit origami switch height | DECLINED: not a design claim |
| nit still-unchanged next() | FIXED |
Owner-level Q1: DEFAULT chosen under owner delegation, revisable (full row; r13). Q2: moot (r13: Q2a "Not now" OWNER CONFIRMED; landscape out of scope). Interface still 18 names (targetOffset, floorFrac, armed are internal/cfg/state, not interface).

## 10. Reviewer decisions
| item | verdict | why / evidence |
|---|---|---|
| C must-fix 1 / V2 still | ACCEPT, extended (G2, G10, E2) | still = each play writes `to` once; bound machines end state; scroll segment = seek; "cancel, not finish" deleted |
| C must-fix 2 durations | ACCEPT | backdrop.js:260 cap, :325 stage with cfg.js:178 floor, placer.js:86 reach cap (verified in source); §3 |
| C must-fix 3 `at` | ACCEPT; DECIDED remove | §1 |
| C must-fix 4 names | ACCEPT; DISPUTE `stop.y derivable` (G4) and keep `measure` | boxes from cached measure (card.js:116), not per-frame rects; 18 names |
| C must-fix 5 shadow p | ACCEPT | single Director record; `then` not polling |
| C must-fix 6 E1/E3/E4/E7 | E1 widened (G3), E3 ACCEPT, E4 ACCEPT, E7 REJECT (G1, G13: Continue goes to next; knob replays) | §4 |
| C must-fix 7 option A, gantry split | option A ACCEPT; "gantry pure in p" REBUT (backdrop.js:276-330, history state); gantry = System | §5 |
| C snap | ACCEPT no JS resistance; G9 narrows to `proximity` | §4.5 |
| G1-G5 must | ACCEPT | §4.4, 4.7, 4.3, 4.1, 5 |
| G6 one Stop = one composite Machine | ACCEPT | §2 |
| G7, G8, G10, G13, G17 | ACCEPT | §4.3, 4.2, 4.7, 4.4 |
| G11 build table, G12 baseline | ACCEPT | §8 |
| G14, G15, G16, cut lead / HELD / per-machine speed keys / r5 appendix | ACCEPT | removed; appendix moved to TIMELINE-HISTORY.md |
| R7 must-fix 1-7 | ACCEPT all; verified: CONTEXT:50 lacks Off-Continue, CONTEXT:23-30 lacks duration-query; r7 :25,:27,:64,:76 were the defects | §1, 4.2-4.4, 4.7, 8.1, 9 |
| G15 invented "(owner: only if needed)" | PARTLY: it IS an owner statement this round ("duration query only if needed (not needed)"); r6 had it uncited; now cited in §0 | |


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
- (k) ~~r6 interface of 26 names (t, dt, fresh, dtMax, elapsed, at, stop{y,breakAway}, click)~~ -> 18 names (§7); clock internal; `at` removed; `click` replaced by global `td.next()`.
- (l) ~~Continue is a per-machine `bind({click})`~~ -> Continue is one global `td.next()`: "goes to the next animation and starts it" (OWNER); at the end of the card it does nothing (PENDING).
- (m) ~~still: ranged plays write nothing / cancel, not finish~~ -> no motion, every play and bound machine writes the end state once; Continue still scrolls, instantly.
- (n) ~~`at` = 3 meanings (segment delay, view threshold .95, Offset)~~ -> removed; threshold is cfg `enterFrac`.
- (o) ~~backdrop.js:260 a duration; placer vmax a speed; gantry stage.T a separate caller; `speed.<machine>` tune keys over vmax~~ -> :260 and placer.js:86 are distance/position caps; cfg.js:178 is the :325 floor; no speed keys, never wired to vmax (§3).
- (p) ~~every machine starts IDLE; no seed or transit rule~~ -> seed rule (§4.7) and transit/rest rule (§4.3).
- (q) ~~JS wheel/touch resistance recommended for Stop hold~~ -> CSS proximity snap plus observe-only Release, prototype-gated (§4.5).
- (r) ~~gantry and flywheel as Machines or "pure in p"~~ -> gantry and velocity integrators are Systems (§2, §5); `lead`, HELD, r5 appendix removed.
- (s) ~~Director shadows machine p; callers poll `h.state` for done~~ -> single Director record; `then`.
- (t) ~~`then` runs for a superseded parent; Next = nearest not-DONE; one flip speed; enter only at a reached Stop~~ -> `then` on natural completion only; plain next Stop; explicit flip rows; enter by band at rest (r8).
- (u) r9 owner statement (visible behaviour): the animations were happening just outside view because of the buttons; machines must be in view for their animation, counting the bottom buttons' space and the animation size (§4.1a, §9.15). Earlier design used full `vh` and the `el` box only.

## 12. R10 critique responses (TIMELINE-CRITIQUE-R10.md)
| finding | verdict |
|---|---|
| OWNER Q2 default contradicts "in view" | FIXED r11, superseded r12: owner chose Variant B conditional/deferred, Variant A declined; critic's contradiction and landscape point written into §4.1a/§9.15 |
| OWNER Q1 add `.lb-switch` left, `.controls` right | FIXED: stated in §4.1a measure rule and §9.15 (full row = both bars always) |
| OWNER-adjacent Gantry/Systems excluded | FIXED: stated plainly in §4.1a Scope; Q3 asks owner |
| cfg.js:198 citation | FIXED: it is `labels.band` (60); no gantry clearance found (grep) |
| must 1 "as r9" checks | FIXED: §8.1a spells every check input -> expected |
| must 2 clamped containment | FIXED: containment AND on clamped targets; main padding base.css:23 cited; `clamped-containment` |
| must 3 `armed` initial | FIXED: enter sets true, seed from |off|, flips unchanged; `seed-armed`; flip-while-far consequence ACCEPTED, stated |
| must 4 nextStop tol | FIXED: `> y + tol`; `nextstop-snap-epsilon` |
| should "Equivalent" line | FIXED: now "implies"; band is the stricter intersection |
| should targetOffset two lines + sign | FIXED |
| should measure-animsize equality | FIXED: contains + slack; GL via canvas CSS box |
| should cfg keys in one place; who reduces `bottom` | FIXED: §4.1a list; core via `floorFrac` |
| should taller Release | MOOT r12: Variant A declined, `taller-release` removed |
| should H source / live vh | FIXED: live `vh`, cached top/bottom; `vh-change-without-measure`; H pick stays in TL4 (one source, either is fine) |
| should breathing gap | FIXED: `margin` cfg, 0 intended |
| nit §0 quote | FIXED |
| nit HANDOFF r8/194, r9 | FIXED: refreshed to r11 |
| nit §8 order | FIXED: TL2 above TL2b |
| nit §10/§12 placement | DECLINED: cosmetic, cross-refs kept |
Interface still 18 names (targetOffset, margin, tol, floorFrac, armed, slack are internal/cfg/state).

### r12 (owner answer, Q2)
OWNER-STATED verbatim: "If a machine is too big, I want to scale it down to fit until the paragraph page lifts up to view (and see it in normal size). Hopefully this is unnecessary and not even having to be implemented. But it's a future design consideration if it comes up". Recorded in header, §4.1a, §8.1a, §9.15. Variant A declined. Interface still 18 names.

### r13 (answers TIMELINE-CRITIQUE-R12.md)
| finding | answer |
|---|---|
| must 1 stale Variant A text (5 places) | FIXED: deleted (targetOffset, Enter, Snap, §4.2 IDLE row + garble, `one-target-fn`) |
| must 2 h > uh undefined | FIXED: one line §4.1a (centre, band tol, containment skipped, overflow accepted; no new owner decision) + `h>uh-centre` check |
| should r11 header "Q2 PENDING" | FIXED: marked superseded |
| should HANDOFF r11/302 | FIXED: r13 + line count |
| should TL2b row says not in scope | FIXED: §8.1a `taller-*` line states it |
| should measure-animsize vs scale | FIXED: normal size (moot with no scale) |
| nit §10 after §11 | DECLINED: cosmetic |
| Owner Q2a-c, Q1, Q3, §7 | Q2a OWNER CONFIRMED "Not now"; Q2b/c moot; rest DEFAULT under delegation, revisable (header) |
Interface still 18 names.
