# TIMELINE audit: how time/progress enters each machine (2026-11-29, designer; docs only)
Read: public/{card,motion,cfg,page,heads,ornament,origami,placer,map,backdrop,plant,continue,replay,labels,tune,perf,rig3d,works3d,works3d-trains,engine3d,three-gears,arm3d,back3d,placer3d}.js, design/PT.md, WORKING-NOTES tail. Cites file:line. "—" = none.
Honey-compressed: telegraphic, no prose.

## 0. Clocks that exist today (the core finding: 6 time bases, 1 rAF)
| # | clock | var | source | clamped by core.dtMax? | pauses hidden tab? | cite |
|---|---|---|---|---|---|---|
| C1 | page job clock | `t` = rAF now/1000; job time = t − st.t0 | card.js:207-208 `t=now/1000` -> draw frame `{t}` card.js:214 | NO (only dt is clamped) | NO: t jumps, job finishes at once | motion.js:24 playP, card.js:251-264 |
| C2 | eased scroll | `ys`, `vel` | rAF dt (clamped) + scrollY | dt yes | yes (dt clamp) | card.js:207-210, motion.js:10 |
| C3 | gantry clock | `gt` += min(dt, dtMax) | backdrop.js:545 | yes | yes | backdrop.js:359,545 |
| C4 | map clock | `mt` += clamp(dt,0,dtMax) | map.js:198 | yes | yes | map.js:152,198 |
| C5 | idle phases (plant) | `st.ph` += w·dt | plant.js:43-49 | yes | yes | plant.js:40-49 |
| C6 | K glide | `tau` += min(now−prev, dtMax·1000)/1000 | continue.js:140 | yes | yes | continue.js:138-146 |
| C7 | CSS clocks | puff keyframes, lights twinkle, K ratchet, K arm transition | CSS | n/a | browser pauses animations when hidden/not painted | backdrop.css:49-50,59; plant.css:66-79; ornament.css:38-45; continue.css:32-38 |
| C8 | perf wall clock | `performance.now`, setInterval | perf.js:14-21 | n/a | n/a | perf.js |
Facts: C1 vs C3/C4: a page job and the gantry serving it diverge after a hidden tab (job done by wall t; gantry `gt` stalled). gantryStep reads plays[].p (C1) for job runs but its own `gt` for stage/return/ghost (backdrop.js:246-247 progress(), :276-289 gantryPose, :296 gantryStep).
Off: card.js:223 frameNow returns `performance.now()/1000` with `still:true`; no machine steps (card.js:220 stop()).

## 1. Loop + time flow (single entry)
- card.js:204 `tick(now)`: dataset.motion swap (3D<->2D in-callback, :205); `cont.tick(now)` first (:206); t, dt (dt=0 on `fresh`/first frame, :207-208); ease ys (:209); `perf.frame(now)` (:213); `draw({t,dt,y:ys,vel,vh,vw,still:false,sy})` (:214); `view.draw()` if 3D (:215); rAF (:216).
- start/stop :219-220; `fresh` makes first frame dt 0 (Off -> on eases from kept ys).
- draw(frame, step=true) card.js:243: seeds states once (:245-248); per page: t0 NaN -> t (:251); stepState (:253); p=pOf, mp=jobP, md=jobDrop (:254); plays.push (:255); dirty skip `p===pg.p && state===drawn && md===pg.md` (:256); `r=cycle.at(p)`, `tp` job seconds (:259); applyCss(r.css) paper (:260); ink clipPath (:261); `mph={...ph, turn:0, drop:md}` (:263); `part.update(mph,tp)` (:264); knob.set (:266); labels.page (:267). Then `backdrop.draw(frame,{focus,plays})` (:269), `map.update(frame,step)` (:270).
- measure() card.js:116 writes/reads; calls `draw(frameNow(), false)` (no stepping) or renderStill.
- Triggers/states (motion.js): playP :24, liftAt :26, startsAt :30, triggered :32 (scroll `at`, or prev page centre `lead`), seedState :37, stepState :43 (idle/play/printed; caught/shown lift ease), pOf :54, jobP :62, jobDrop :64, stopsOf :73, coverAt :81.
- cfg core.play: T 6.6, at .95, lead .6, exit 1, tapSlop 8, restore .5, lift{from .85,to .6,tau .35,snap .007}; core{ease .12,settle .5,dtMax .1} (cfg.js:32-34). phases cycle.phases: feed[0,.3] print[.3,.62] stamp[.62,.72] turn[.72,1] fold[0,.55] drop[.72,.9] (cfg.js:41-42); END = turn[0] = .72 (page.js:16).

## 2. Machine table
Legend: IN = how time arrives. STATE = state held. 2D/3D/Off. TUNE = tune hooks (cfg keys; kind: live/rebuild/gl/reload per cfg.js tune.kind :431-433).

### 2a. Per-page rig (parts built in card.js:buildParts :183, order: feed, [folder, placer], head, arm)
| machine | entry (file:line) | IN | STATE | 2D / 3D / Off | TUNE |
|---|---|---|---|---|---|
| paper (page turn) | page.js:71 createCycle.at(p) -> css; card.js:260 applyCss | p = pOf (clock then SCROLL lift: end+(1−end)·shown) motion.js:54 | cycle G; no time state | 2D CSS transform always (paper stays SVG/DOM in 3D); Off: REST card.js:321 renderStill | core.play.lift.* (cfg tune group "Jobs") |
| feed bed + rollers | page.js:85 createFeed; update(ph) :106 | ph.feed (job clock) | `shown` theta (dirty key) | 2D SVG; 3D: no GL builder, deferred off (rig3d.js SLOTS, back3d.js; PT.md §3) | none |
| folder machine | origami.js:349 createFolder; update(ph) :404 | ph.fold, ph.drop (job clock via mph) | `shown` key; `pose` (frozen, :~395); sheets | 2D SVG; 3D back3d.js buildFolder:51 reads `part.pose`/`part.rig`; Off: shows finished via CSS (card.js:310 showFinished) | fold.keys/.fade/.hopper/.train.turns (rebuild) |
| origami dispenser (folder hopper + eject lip/ram) | inside createFolder (:349-430); hopper `of-hopper`, eject lip/ram written in update :408-415 | ph.fold via ejectAt(box,lane,n,ph.fold) | none beyond pose | hopper SVG paper-role (stays 2D over GL sheets: origami.js glOrder) | fold.hopper |
| placer arm | placer.js:403 update(ph,tp) (createArmPlacer :348); pose = pickRig(G,…).poseAt(tp) :274 | tp = page job seconds clamped to [0,rig.T=core.play.T] (:404); ph.drop (fade), ph.fold | `key` string; rig segs; `pose` | 2D SVG; 3D placer3d.js:74 buildPlacer reads part.pose (:134 pose(pt)); carried items stay SVG | origami.arm.* (rebuild) |
| print head (6 kinds) | heads.js:336 createHead; update(ph) :347 | ph.* (feed,print,stamp,drop…) job clock; drop rise on exit clock (PT2, heads.js:313) | `shown` key, `pose` (frozen) | 2D SVG; 3D heads3d-a/b.js buildHead (heads3d-a.js:280) reads part.pose; Off: static | heads.* (rebuild) |
| stamp arm | ornament.js:127 createArm; update(ph) :154 | ph.stamp, ph.drop | `shown`, `inked` flag (mark class) :~134,149 | 2D SVG; 3D arm3d.js:44 reads part.pose; Off: showFinished adds `inked` (card.js:310) | orn.arm.* |
| page text ink | card.js:260 clipPath from `ink(machine, r.ph, G.L)` | p (heads.js ink) | — | DOM clip-path; Off: "none" (card.js:321-326) | — |
| replay knob lamp | replay.js:15 createReplay; set(state,p) :27 | st.state + p (lamp = state, spin = p/end) | turns, label, cls | DOM; both modes | — |
| tap / knob press | card.js:275 startPage (idle only), replayPage :280 (rebuilds parts, st={play,t0:NaN}) | event | pg.st | disabled when still/printing | core.play.tapSlop |
Notes: a page's `st.t0 = NaN` means "start at next frame's t" (card.js:251). `tp` for parts: `Number.isFinite(t0)? t−t0 : play.T` (card.js:259) so finished pages get tp=T.

### 2b. Map (figure.map)
| map pieces | map.js:142 createMap; update(f,step) :196-204 | own clock `mt` (dt clamped) through stepState/pOf with end=1, P={...core.play,T:map.T,at:map.at,exit:0} (:143,198) | `st` {state,t0,shown,caught}; `scene` (frozen, last drawn); `drawn` m | 2D SVG paint(m) :~164; f.still -> paint(1) (:197); 3D map3d.js:37 buildMap reads `map.scene`/`state.m` (rig3d.js stateOf :128); seed(f) :195 | map.T, map.at, walls, bob.amp = reload; map.z per paint |
| map replay knob | map.js:158 createReplay with end 1 | st | | | |
| tap on map | map.js:160 pointerup -> play() | event | | | |
Quirk: map computes its own trigger from box (map.js:read :183-186, `stopY`), duplicates page-trigger logic by reusing motion.js (OK) but with its own clock.

### 2c. Backdrop / works (`backdrop.js` createBackdrop :356; draw(frame, scene) :~520)
| machine | entry | IN | STATE | 2D / 3D / Off | TUNE |
|---|---|---|---|---|---|
| gear/chain trains (far/mid/near, `trainPart` :130) | writers `s=>rotate(deg(gearAngle(g, spec.k*s.y)))` :144 | s.y = eased scroll (ys); NOT time | none (pure in y) | 2D SVG writers; 3D works3d-trains.js pose(s) :143 (`if (s.y===last) return`) same numbers; Off: frame.still: live frame frozen (backdrop.js:531-538) | works.trains k (rebuild) |
| flywheel (A-frame) | backdrop.js:176 flywheelPart; run += k·vs·dt (:543) | smoothed scroll velocity vs (smoothVel, velTau) :540-542 | `run` (unwrapped rad), `vs`,`acc`,`hold`, `live` | 2D writer; 3D works3d-trains.js:167-176 spin.rotation.z=−s.fly | works.velTau, flywheel.k (live) |
| ball governor / gauge / steam valve (engine unit) | backdrop.js:211 engineSVG; governor() :68 | max(|k·vs|, hold) :550 | `hold` (Off decays), `puff` gate state | 2D; 3D engine3d.js:250 (efly) :172-183 (gn) | works.governor.* |
| steam puff | puffGate :75 (fires when speed rises through v, cooldown s) uses frame.t :547; CSS keyframes by class swap (pn) | frame.t + vs | `puff.prev,last`, `pn` | CSS only (no GL); Off: `html.still .wk-steam … paused` backdrop.css:55-56 | works.puff |
| gantry/crane (G4) | backdrop.js:296 gantryStep(st,plays,gt,geo,{kinds,xs}); pose :276 gantryPose(st,plays,gt,geo) | plays[] = [{i,kind,p,t0,bed,top}] from card.js:255 (page clock) + own `gt` | `gst` {run,ret,ghost,lastI,m}; STATEFUL (carry/ghost/return/stage) | 2D SVG gantrySVG :~315; 3D engine3d.js:172 (s.gn); Off: gantryRest + frozen live (backdrop.js:531) | works.gantry.vmax/stage.wait/serve/o |
| plant parts: millEngine :162, beam :217, vessel :284, pipeRun :330, throttle :366, ram :387, unit :401 | step(s) per part: `idleStep(idl, rate, s)` plant.js:201,279,311,356 | shaft(d,s,st) plant.js:32: src "ys"|"fly"|"job" (+idle phase) | idl {ph,w} (rate lags in via lag(), snap) | 2D SVG; 3D plant3d-engines/vessels.js pose(s) from same poseOf; Off: s.still -> reset()/rest pose plant.js:32-40 | plant.idle.*, drive k (rebuild/gl) |
| crown drive | plant.js:424 crownDrive; step :458 | fly + idle.crown | idl | 2D; 3D three-gears.js own scissored renderer (own:true, :295) poseOf(s) | plant.crown.S, idle.crown (gl) |
| deck engine | plant.js:471 deckEngine; step :504 | fly + idle.deck | idl | 2D; 3D three-gears.js:297 | plant.deck.lift, idle.deck (gl) |
| set-piece placement | backdrop.js:anchor ~500 -> placeSets | measure() boxes | `anchors` | frozen in Off (`stale`) | — |
| lights twinkle | ornament.css:38-45 `animation … infinite` | CSS | — | 2D CSS only; Off kills via base.css:111 `html.still * {animation:none}` | — |

### 2d. Continue (K) + chrome
| continue (K) lever | continue.js:66 createContinue; press :105-125; tick(now) :137 | its own tau (C6) with `prof=profileOf(y0,y1)` (smootherstep, C.fast px/s :30); drives `scrollTo` | playing, back, target, at, prof, tau, prev, last, lastCancel | DOM; Off: press jumps `scrollTo(0,t.y)` (host.still(), :108-114); on arrive -> host.start(i) | cfg continue.* (fast, easeIn/Out, maxS) |
| K interruption | stop(reason) on wheel/touch/pointer/key/drift (continue.js:129-132,138) | events | lastCancel | | — |
| K retarget | press while playing :115 `profileOf(last,next.y,{easeIn:0})` | event | | | |
| K ratchet / arm | continue.css:32-38 CSS animation/transition | CSS | | | |
| origami switch | placer.js:439 createOrigami(controls,onChange) | event | on, lane | DOM; onOrigami card.js:303 clears every pg.key + measure() | — |
| Motion switch | card.js:363,372 apply/choose; three-gears.js nextState/startState/shown | click | motion ("3d"|"2d"|"off"), mode, why, view | 3D<->2D view swap inside one rAF callback (card.js:205); Off -> setStill :350 (stop(), measure, renderStill) | — |
| labels / tune overlay | labels.js:239 page(pg,r,st) writes phaseLine from last (r,st); createTune labels.js:72 | reads r.ph and st at draw | `last` Map | DOM overlay; redraw hook sets `pg.p=NaN` to force repaint (card.js:96; tune.js:129) | tune.js: live->redraw, rebuild->measure+clear keys, gl->remount 3D, reload (cfg.js:431-433; tune.js:66,123-129) |
| perf | perf.js:14; frame(now) :91 | rAF now; MutationObserver on html class (hidden/motion/printing flips) :~69 | gap | | cfg.perf |

### 2e. 3D rendering layer (reads, never owns time)
- works3d.js:draw :~203 `const s = backdrop.state.s` (last live frame; frozen in Off) -> `inst.pose?.(s)` :~212 for every instance; targets and compositor.
- rig3d.js:draw :~162-180 (inst.pose rec.part :147): per target `sync` then key = `${stateOf(t)}|${w}x${h}|dpr|rigVer|opacities`; `render` -> `inst.pose?.(rec.part)` (:147) which reads the 2D part's frozen `part.pose`. => rigs/map 3D have NO clock; they are pure readers of the 2D part's last update.
- stateOf: page = `${pg.p}|${pg.md}|${pg.drawn}`; map = `map.scene`. Redraw when that key changes.
- card.js:215 `view.draw()` called each frame only in 3D; 2D<->3D swap needs no state reset.

## 3. Time-entry summary by machine class
| class | machines | time arrives as |
|---|---|---|
| job-clock readers (pure in (ph,tp)) | feed, folder, dispenser, placer, head, stamp, ink, knob | `part.update(mph, tp)`; mph from page clock t−t0 (+exit) |
| scroll-lift reader | page paper | r.css from pOf's lift (scroll, eased by lift.tau) |
| scroll/velocity readers | trains, flywheel, governor, gauge, puff | s.y, s.vs, s.run (ys eased by core.ease) |
| scroll-velocity + idle clock | mill, beam, pump, crown, deck | shaft(drive,s,idl): fly + idleStep phase |
| stateful sim | gantry (gst), puff gate, governor hold, idle rate lag | stepped each frame; not pure in p |
| own clock | map (mt), gantry (gt), K (tau), idle phases | dt accumulation clamped |
| CSS | puffs, lights, K ratchet | browser |
| event-driven FSM | page state (idle/play/printed), map state, K, Motion switch, origami switch | clicks/scroll thresholds |

## 4. Off / 2D / 3D / reduced-motion handling today
- Off = `still`: card.js:setMode :333; root.classList "still" -> base.css:111 kills CSS animation/transition; map.css:37; backdrop.css:53-56 pauses puff mid-flight instead of dropping; plant.css:79 steam hidden.
- Off visuals: renderStill card.js:321 REST for every page, showFinished (stamp `inked`), backdrop.draw(frameNow(),{focus:0,plays:[]}), map.update(f) -> paint(1).
- Off start: backdrop freezes last moving frame (`live`), speeds -> 0, `hold` holds governor (backdrop.js:531-538); next start eases in (fresh -> dt 0).
- Reduced-motion: only start state of Motion switch (card.js:431: startState({reduced})); no machine reads prefers-reduced-motion (backdrop.js:31-40 corrections; backdrop.css:81; plant.css:80).
- Print: beforePrint card.js:413 stop(), cont.cancel(), renderStill; afterPrint restores.
- 3D<->2D: swap in tick (card.js:205), no reseed/measure.
- 3D fallback: no WebGL / load fail / context lost -> 2D + note (card.js:363-371, makeView/lost :~385-411).
- Off + job in flight: the page's job is abandoned (pg.st kept but not stepped); Off -> on: `seeded=false` then seedState (card.js:357): in-flight jobs restart as printed (above threshold) or idle.

## 5. Tune panel hooks (what a clock must expose to it)
- cfg objects mutated in place (tune.js `c.set`). Per-machine speed multiplier: NONE today. PT.md §3 ranges are 0.5x–2x of each cfg default, applied by editing durations/speeds (core.play.T/exit, map.T, stage.T, velTau). CORRECTION r7: origami.arm.vmax (placer.js:86) and works.gantry.vmax (backdrop.js:260) are distance/position caps, not speeds or durations; no speed multiplier may be wired to them.
- tune.js:123-129 schedule(): live -> `redraw` (`pg.p = NaN`, forces repaint of every page at the SAME clock); rebuild -> `rebuild()` (clear every pg.key + worksKey, measure()); gl -> remount 3D; reload -> `location.reload()`.
- tune.js:264-276: stored values applied at module evaluation, before createMap (map.js reads map.T/at/walls once).
- labels.js:239 page(): reads `r` (cycle.at result) and `st`; any new clock must keep producing `ph`/`st` for it.

## 6. Determinism / test seams today
- draw(frame) is the de facto fake-clock seam: checks pass `{t, dt, y, vel, vh, vw, still}` straight to `backdrop.draw` (checks/backdrop.check.mjs:37,84,94,130,140) and to createMap/stepState (core.check, map.check).
- Pure fns tested directly: easeScroll, playP, liftAt, seedState, stepState, pOf, jobP, jobDrop, stopsOf, coverAt (motion.js; core.check.mjs, pt.check.mjs); gantryStep/gantryPose pure (backdrop.js:276,296); placer poseAt(tp) pure (placer.js:274).
- Browser harness fakes rAF timestamps: `window.requestAnimationFrame = cb => raf(t => cb(P.fix ?? t))` (checks/three-card.shot.mjs:86-89; `__probe.fix`). Only `now` (rAF arg) is faked; `performance.now()` still used for Off frame (card.js:223) and perf.js (env.clock injectable).
- Gaps: continue.js uses rAF `now`, scroll, `scrollTo` side effect (not pure); map's `mt` private; idle phases private to plant parts.

## 7. Facts that bite a unified timeline (for BEHAVIOR NEEDS)
1. C1 job clock is wall-time (not dt-clamped); C3-C6 are dt-clamped: hidden tab desyncs them (card.js:207,251; backdrop.js:545; map.js:198).
2. mph.turn is forced 0 and drop = exit clock (card.js:263; PT.md §2): "p" given to machines is not the same number as the page's p.
3. Paper (`r.css`) uses scroll-lift p; machines use job p (card.js:260,263). Two different "p" per page.
4. Parts dirty-check by key (heads.js:349, ornament.js:156, origami.js:406, placer.js:406): update must be idempotent/pure in args; seeks backward are fine, but part-internal caches (`inked` class, hopper `holder.show`) are side effects (ornament.js write toggles mark class; placer holder.show).
5. replayPage rebuilds parts (buildParts) because parts cache what they drew; "seek back to 0" today = rebuild (card.js:280-286).
6. Off/restore: `restartParts()` clears classes + keys (card.js:314).
7. Gantry consumes a LIST of live plays each frame (plays[] built in draw :255) and holds history (ghost, lastI): not a function of p.
8. rAF stops in Off (card.js:220); CSS keeps no motion; so "pause" = whole-loop stop.
9. K calls `scrollTo` from tick (card.js:206): a motion feeding the scroll that feeds jobs triggers (cross-system dependency).
10. 3D readers depend on the 2D parts' `pose` fields (rig3d.js:147) and `backdrop.state.s`; a timeline that skips `part.update` would starve 3D.

## 8. r2 additions (critique r1 verified against public/*.js, 2026-11-29)
1. Gantry `p` is end-scaled job p, not 0..1 over T+exit: card.js:254-255 `p = pOf` = playP motion.js:24 (end*clamp01((t-t0)/T); stays `end` through exit); plays[] (card.js:255) feeds backdrop.draw (:269); gantry reads p/t0 at backdrop.js:247-248,306-315 (t0 = run identity + ordering only); `gt` is its stage clock (:545).
2. play->printed is a sync decision inside stepState at `f.t - st.t0 >= T+exit` (motion.js:47); skipped-past jumps to printed at :45; exactness of 1 lives in pOf `st.shown >= 1 ? 1` (:54) and playP `end` at T (:24).
3. Redraw hooks: card.js:96 `pg.p = NaN` (tune.js:129 live), :317 restartParts `pg.key=""` (:314-318, no still/printing branch), :326 renderStill `pg.p=NaN`, :280-286 replay rebuild; machines dedupe by key (heads.js:349, ornament.js:156, origami.js:406, placer.js:406).
4. Off writers: renderStill (card.js:321-331) writes REST+showFinished; backdrop Off freeze is draw-side (backdrop.js:531-538: hold from vs, p.halt?.(), s = live); rAF stopped (card.js:220); K Off = jump (continue.js:107).
5. K glide: velocity profile `prof.at(tau)` (continue.js:138-146), readback `last = scrollY`, drift cancel `abs(scrollY-last) > slack` (:139), retarget `easeIn:0` (:115-118); tick runs before ys easing (card.js:206 vs :209).
6. Wall-clock consumers outside job time: restoreBy (card.js:105,246,448, `last` = rAF secs), puffGate(frame.t) (backdrop.js:544), Off frame performance.now (card.js:223), perf.js clock.
7. Hidden tab: rAF does not fire while hidden; only the first frame back differs (C1 job: leaps by wall gap; C2-C6: dt clamp .1).
