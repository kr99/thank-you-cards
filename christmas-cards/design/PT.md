# PT: triggered print jobs + Testing & tuning toggle (design r1, 2026-11-27)

Brief: design/BRIEF-PT-trigger-tuning.md. Owner 00:34: "The printing machines should not animate by means of scrolling. They
should trigger animation by scroll position and then complete their job." · "The testing tags toggle should be a testing and
tuning toggle ... I can tune any variables of each independent machine". Owner 00:40: "defer those decisions and build":
every choice below is a default, marked *deferred: tunable* where a control exists. Kept short on purpose.

## 1. Audit: machine motion that follows scroll today
| Where | What follows scroll |
|---|---|
| motion.js:44, :51 | after the 6.6 s clock, `p = end + (1 − end)·shown`; `shown` follows the scroll lift |
| cfg.js:45 | `turn` [.72, 1] and `drop` [.72, .9] sit in that scroll-driven part of p |
| heads.js:271–275 | head height tracks the turning page (`G.poseAt(ph)`); rise `dy` and fade `o` from `ph.drop` |
| ornament.js:104 | stamp arm rise and fade from `ph.drop` |
| placer.js:376–380 | placer arm fade from `ph.drop` |
| origami.js:386–389 | folder fade from `ph.drop` |
| page.js:24 | the page's own turn from `ph.turn`: paper, not a machine; stays scroll-driven (owner 15:09: "lifts into place" when you scroll) |
| backdrop.js:131, flywheel/governor | background trains turn with eased scroll, flywheels with its speed: not printing machines; unchanged (owner 14:07 background machinery, 11-25 idle) |
| map.js:151, :193 | map runs `pOf` with end = 1: wholly on its clock after its trigger; already compliant |
| gantry (backdrop.js gantryStep) | serves plays on the page clock; already compliant |

Everything else in a job (feed, print, stamp, fold, placer jobs) already runs on the clock (`playP`, `tp`).

## 2. Triggered jobs
- **Job = print + exit, all on the clock.** A page's play now lasts `T + exit` s (`core.play.exit`, default 1.0 s, *deferred:
  tunable*). For machines, card.js passes `mph` instead of `r.ph`: feed/print/stamp/fold as today from `playP`; `turn` = 0;
  `drop` = clamp01((tm − T)/exit), tm = t − t0. The page's own transform still uses `r.ph` (scroll lift).
- **Head exit without tracking the page.** heads.js lifts to `Rclear = max over turn∈[0,1] of need(G.poseAt(turn))` (precomputed
  at build) on the exit clock, instead of `G.poseAt(ph)` per frame. Fades as today (`heads.drop.fade`).
- **The page lifts only after its machines leave.** motion.js: `play` → `printed` at `T + exit` (not T), so the lift (scroll,
  eased by `lift.tau`) starts after the exit; a reader who scrolls early sees the page wait ≤ `exit` s. No collision is possible.
- **Trigger.** A page starts at the earlier of: its top ≤ `play.at`·vh (`at` default 1.0, was .95: starts as its top reaches
  the bottom edge), or the previous page's centre ≤ `play.lead`·vh (default .6: "next paragraph animated when reading the one
  above", owner 15:03). This is the v3 remedy "earlier print trigger". Cue: the page's replay knob lamp glows while its job
  runs (replay.css; the knob already exists). Both *deferred: tunable*.
- **Scroll back:** a running job continues; a printed page stays printed (no un-printing). Replay knob restarts the job.
- **Fast scroll past several triggers:** each started page runs its own clock concurrently (as today); the gantry serves them as
  G4 does. A page wholly above the viewport is finished at once (motion.js:42), as today; it can't be seen.
- **Continue (K):** unchanged; its arrival starts an idle page; the lift waits for the exit as above.
- **Off:** unchanged static final state. **3D/2D:** both views read the same `mph`/`tp` (D3 reads, PT owns).

## 3. Testing & tuning toggle (replaces Labels)
- The Labels switch (labels.js, D4 bottom-left) becomes "Testing & tuning". On: labels as today plus a panel. `labels.show`
  stays the single "off for family" flag (cfg.js comment); the switch is hidden when false and `?labels` still works.
- Panel: bottom sheet, full width at 390 px, max-height 50vh, scrolls; one `<details>` per machine; each control = label, the
  cfg key (`heads.crank.R`), a range + number input, default from cfg, reset. "Copy values" puts changed keys only, as cfg.js
  lines grouped by block, on the clipboard (`navigator.clipboard.writeText`; else a selected textarea). "Reset all".
- Apply: a control writes the cfg object's property, then calls its apply kind: `live` (read each frame: opacities, glint,
  env, sun, timings read per frame) or `rebuild` (card `measure()` with every page key cleared, backdrop/GL rebuild). Keys
  must be writable cfg properties (not frozen copies such as `HEADS`).
- Persist per viewer: `localStorage["xmas-card:tune"]` (try/catch), applied before the first `measure()`, only while the
  switch is shown.
- Controls (defaults from cfg.js; doubt cited from its comments):
  | Machine | Keys |
  |---|---|
  | Jobs (all pages) | `core.play.T`, `play.at`, `play.lead`, `play.exit`, `play.lift.from/.to/.tau` |
  | Print heads (per kind) | `heads.contact`, `heads.withdraw` (cfg.js:74, ".25 not the review's ≈ .2"), `heads.drop.dist/.fade`, that kind's size block (`crank.R/L`, `clamshell.open`, `emboss.swing`, `cylinder.flutes`, `musicbox.lift`, `geneva.lift`) |
  | Stamp arm | `orn.arm.contact`, `.wait` (cfg.js:107), `.lift`, `.fade` |
  | Folder | `fold.keys`, `fold.fade` (cfg.js:84, :87), `fold.hopper`, `fold.train.turns` |
  | Placer arm | `origami.arm.vmax`, `.ramp`, `.tight.reach` (cfg.js:297), `.job.travel`, `.hover`, `.fade` |
  | Crane | `works.gantry.vmax`, `.stage.wait` (cfg.js:171), `.serve`, `.o.read/.gap` |
  | Map pieces | `map.T`, `map.at`, `map.bob.amp`, `map.z.usa/europe` peak values, `map.walls` |
  | Crown / deck | `plant.crown.S` (cfg.js:240, ".12–.2 reads as side on"), `plant.idle.crown/.deck`, `plant.deck.lift` |
  | Plant / background | `plant.idle.*` (cfg.js:237), `works.velTau`, `works.flywheel.k`, `works.opacity.read/.gap` (cfg.js:154) |
  | 3D look | `three.glint`, `three.env.k`, `three.env.fill.dir`, `three.sun.k`, `three.sun.dir`, `three.metal.roughness/.metalness`, `three.depth`, `three.rig.depth/.armDepth` |
  Ranges: 0.5× to 2× the default (shares clamped to [0, 1]; integer keys step 1), *deferred: tunable* in the control list itself.

## 4. Components and checks
| # | Component | Files | Checks | Needs |
|---|---|---|---|---|
| PT1 | Job clock: `T + exit`, `mph` for machines, lift after exit, trigger `at`/`lead`, knob lamp cue | motion.js, card.js, cfg (core.play), replay.css | J1–J5 | C1 (built) |
| PT2 | Exit on the clock in machines: heads `Rclear`, stamp, placer, folder fades read `mph.drop` | heads.js, ornament.js, placer.js, origami.js | J6, J7 + existing heads/ornament/placer/origami checks | PT1 |
| PT3 | Testing & tuning switch + panel + copy + persist | labels.js → tune.js, labels.css, cfg (control list) | TT1–TT5 | PT1 |

- J1 a play lasts `T + exit`; `printed` only after it; the lift (shown) stays 0 until then for any scroll path.
- J2 no machine pose changes with scroll alone: holding t fixed, any y gives the same `mph` and part transforms for every page.
- J3 trigger: starts at the first frame where top ≤ at·vh or the previous centre ≤ lead·vh; never before.
- J4 scroll back during a job: the job continues; printed pages never return to idle except by replay.
- J5 Off: unchanged final state, 0 rAF (as M4).
- J6 head at any (tm, page turn ∈ [0,1]) is clear of the page's projected top by `heads.gap` while visible.
- J7 placer: P1–P18 pass unchanged (only the fade's input changed).
- TT1 switch hidden when `labels.show` false (also no panel in the DOM); `?labels` works.
- TT2 each control's key is a writable cfg property; changing it changes the rendered output (render diff ≠ 0) in 2D and 3D.
- TT3 "Copy values" output parses as JS and, pasted into a cfg copy, reproduces the tuned render.
- TT4 at 390 px: panel inside the viewport, no horizontal scroll, controls row still reachable.
- TT5 storage blocked (throwing accessor): panel works, nothing persists.

## 5. Interleave with D3
- PT1–PT2 land before D3's C11, C12, C15, C16 (the rig pose seams), so RP1's fixtures record PT's `mph`/`tp`.
- File overlaps: PT2 touches heads.js (C9, C11 also: run in series C9 → PT2 → C11), placer.js (C12), ornament.js (C15),
  origami.js (C16); PT1 touches card.js (C10 too: series). PT3 touches labels.js only (D3 reads tags, not the switch).
- Order: C4 → PT1 → PT2 → (C5–C9 as D3) and C10 → C11…C17; PT3 any time after PT1, alongside D3 work that doesn't touch labels.js.
