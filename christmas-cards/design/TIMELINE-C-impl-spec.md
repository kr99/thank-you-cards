# TIMELINE-C-impl-spec: §8 build table, §8.1, §8.1a (moved verbatim from TIMELINE.md r13). Read only if cited.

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
