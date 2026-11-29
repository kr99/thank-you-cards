# TIMELINE r6 gap review (independent reviewer; docs only; refs T§ = TIMELINE.md, C§ = CRITIQUE-R6, A§ = AUDIT)
Verdict: **REVISE (trigger layer); core GO after baseline.** New gaps only; no restatement.
New owner statement (coordinator relay, verbatim): "Continue goes to the next animation and starts it." Treated as the definition of Continue.

## Ranked gaps
Sev: [must] blocks implementation | [should] fix in design before its component | [nit].

G1 [must] Continue definition conflicts (owner statement above)
- T§4:56 models Continue as `bind({click})` per machine; Continue is ONE global control choosing "next": not a per-bind key. Fix: `td.next()` (Director owns stop order); `click` leaves bind (bind -> {machine, el}).
- End of card: code glides to top (continue.js:101 `back`, :120). Owner defines no "back"; upward glide passes every stop = Release-up on each = mass reverse (T§4:58). Fix: owner call: at the end Continue does nothing / disabled, or glide to top with triggers muted.
- Map: "the map starts on its own threshold" (continue.js:102 comment); K only `host.start` pages. Owner: Continue "starts it" -> must start the map too.
- C§5 E7 "click at own Stop = no-op": conflicts. Continue at a stop whose machine is PLAYING/DONE goes to the next animation. Define "next" = next stop below in order whose machine is not DONE (owner confirm: or simply next stop).
- Off: K jumps (continue.js:107-113); nothing "starts" (all at end). C§5 E2 fine; state in T§4: Off Continue = jump + announce only.
- Continue while gliding: retarget to the stop after (continue.js:115) matches "next"; keep. Machine left behind = Release down (5x): state it.

G2 [must] No seed / initial-state rule (load, reload scroll restore, bfcache, Off->on, afterPrint)
- Code: `seedState` at first frame (card.js:244-248); late-restore window `restoreBy` + reseed until first input (card.js:246,444-449); bfcache `pageshow` (:449); Off->on reseeds (:358); afterPrint (:420-425).
- T§4 table starts every machine IDLE. A restored scroll then reads as enter/Release: paragraph being read reprints; pages passed get Release-down cascade.
- Fix: `seed(view)` rule: machines above viewport and in view at seed = DONE (seek 1; today's behaviour); below = IDLE; triggers muted until first user input or restore window ends. Same rule for Off->on, print exit, bfcache.

G3 [must] Transit without resting (fling/momentum, scrollbar drag, End/PageDown, find-in-page, Tab focus, anchor)
- C§5 E1 covers only the Director's own glide. Any fast transit gives each passed machine enter + Release in a few frames: N concurrent 5x plays, gantry gets N plays (newest-wins, backdrop.js:316-322), upward transit reverses all.
- Today: skipped-past -> printed instantly (motion.js:45). r6 loses it.
- Fix: "enters view" only when the machine is fully in view AND scroll is at rest/near its Stop (CONTEXT "kept fully in view at its stop"); a machine passed downward without ever entering = seek 1 (no play); passed upward when IDLE/DONE = no change. Touch momentum: classify on rest (`scrollend` with timeout fallback), not per scroll event; subsumes C§5 E3 hysteresis for Release onset.

G4 [must] Trigger layer untestable and layout-bound
- T§1 `bind({el})` + C§3 "stop.y derivable from el" => Director reads `getBoundingClientRect` (jsdom: all 0). Today trigger logic is pure: `stepState(st,{t,dt,y,vh,top,h})` (motion.js:43), tested in core.check/pt.check.
- Perf: per-frame per-bind rect reads = layout thrash; today boxes cached by `measure()` (card.js:116), reads only on resize/ResizeObserver (:438-443).
- Fix: pure `stepTrigger(state, view{y,vh,dir,rest}, box, cfg) -> {state, play?}`; Director takes view per frame (`advance(now, view)`) and boxes from host measure. bind = thin adapter. Fake clock + fake view = deterministic checks.

G5 [must] Gantry is not a Machine either (dispute T§8 and C§4 "split gantry, pure in p")
- `gantryPose(st,plays,t,geo)` is pure in (st,plays,t), not p; `st` is history mutated by `gantryStep` (backdrop.js:296-330): newest-play-wins by `t0` identity, ghost on interrupt, return, stage next by `lastI`. Cannot be set to an arbitrary p (seek/reverse/flip).
- It reads viewport coords: `bed:[cx, top+h-y]`, `top: box.top-y` (card.js:255) = scroll via data. T§6 grep gate is name-based; blind to this leak.
- Reverse/flip of a page mid-carry undefined: `v` follows p down (backdrop.js:325) while ghost/return run on `t`.
- Fix: gantry = System (C§4 option A extended), fed per frame by Director's active-play list `{id, kind, p, dir}` + host geometry; owner rule needed: page reverses mid-carry -> carried machine ghosts out (cheapest). Gate: machines receive no y-derived value (state in T§6 as a review rule, not grep).

G6 [should] Many machines per Stop / composite page undefined
- One Stop holds paper + feed + folder + dispenser + placer + head + arm (card.js:183 buildParts), two p today (A§7.2-3: `mph.turn 0`, `drop` on exit clock, card.js:263) plus gantry serving it. `bind({machine})` takes one.
- Fix: rule "one Stop = one Machine"; page Machine is a composite adapter mapping p -> (ph, tp, md) for its parts. Dispenser->placer->folder handoff stays internal on one p (placer `holder.show(tp>=t1)` placer.js:395,430; folder `ejectAt(...ph.fold)` origami.js:408-415). Reverse is safe: `inked` and `holder.show` are two-way (ornament.js:149, placer.js:395). Verify placer `tp` = p*natural T (not wall seconds) so 5x/reverse stay pure.
- 3D: rig3d redraw key `${pg.p}|${pg.md}|${pg.drawn}` (A§2e, rig3d.js:128) must keep updating when p moves into handles; else 3D freezes after 2D<->3D swap (card.js:205).

G7 [should] Resize / orientation / phone address bar
- Today: resize -> measure + `resetMotion` (card.js:438-442). r6 silent. Stop y moves mid-PLAYING; classifier sees a jump -> spurious Release; snap re-snaps.
- Fix: geometry change = re-measure, keep states, mute Release classification until next rest.

G8 [should] Stops that cannot satisfy CONTEXT "fully in view"
- Page taller than viewport (phone landscape vh ~360): never fully in view -> never enters. First/last stops clamped to 0/maxY (`restY` card.js:328; shared maxY motion.js:69-71): last machines cannot Release down; two at one y.
- Fix: enter = Stop reached (clamped) or box centre in band; machines sharing a Stop play together (or in order: owner).

G9 [should] C§5 CSS snap recommendation untested for this card
- `mandatory` on text pages taller than the snapport traps reading (Safari history); PageDown/find-in-page jump past snap. No snap CSS exists today (grep: none).
- Fix: `proximity` only; prototype gate at 390x844 portrait + landscape, keyboard PageDown, find-in-page, VoiceOver.

G10 [should] Still/mode transitions beyond C§ must-fix 1
- Leaving still has no rule (today reseed, card.js:358 -> G2). Print = still (card.js:413-419) absent from T§4. 3D/2D/Off switch mid-play: Off cancels handles; on resume use G2 seed, not handle resume. Reduced motion = Motion switch START state only (card.js:431; owner correction backdrop.js:31, plant.css:80); CONTEXT:50 must not become a live override.

G11 [should] No r6 build plan (WORKFLOW.md:17 requires components, files, ownership, build order)
- Only the r5 Appendix (TL1-TL6) exists; it is stale (TL5 `cont.step` deleted, `dur` keys, no bind/gantry System/composite page/Continue `next`/page lift). Already-reviewed components touched: card.js, motion.js, continue.js, map.js, backdrop.js, labels.js, tune.js, rig3d.js, every part (setProgress adapter).
- Fix: new table; TL1 = pure Director core only; triggers (G2-G4, G7-G8) a separate component after a prototype.

G12 [must, pre-implementation] Harness baseline not green where migration lands
- Unverified: smoke-v4 (17 modes), labels L11, continue D13, three-gears, three-card S1/PR1 (HARNESS-RERUN-2026-11-29.md:12-17). These cover K, labels and 3D: exactly what r6 rewrites.
- Fix: restore BRIEF-v3.md, samples/gears-picks.html, PRIVATE_TERMS (owner), or owner-approved retirement; retire v2-era A.check/toggle-smoke. Commit `checks/out/` creation into tune.check (ENOENT, :3).

G13 [should] Tap and knob have no trigger rows
- Tap starts an idle page in place (card.js:288-299); knob on a non-idle page REPLAYS (card.js:287 onKnob, rebuilds parts :278-285). C§5 E7 "click on DONE = scroll to next Stop" contradicts this reviewed feature.
- Fix: knob/tap = `play(m,{from:0})` at its own Stop (replay = seek 0 then play; parts rebuild becomes unnecessary if setProgress is pure); Continue = `next()` (G1).

G14 [nit] `HELD` used (T§4:58-59) never entered or defined. Delete (C§3 d already wants hold internal).
G15 [nit] Invented owner citation not caught by C§: T§1:23 "(owner: only if needed)" duration query: not in CONTEXT.md. Label DESIGN CHOICE.
G16 [nit] Per-machine `speed.<machine>` tune keys (T§3:48): owner asked only "Tuning edits apply from the next segment" (CONTEXT:49). New knobs = new surface; keep existing T keys; add speed keys only if asked.
G17 [nit] a11y: K `announce` (continue.js:88-113) must survive the move to `next()`; Director scroll segment must cancel on focus-driven scroll and `keydown` like K (continue.js:129-133).

## Critic's 7 must-fixes
1 right; extend to leaving still (G2/G10). 2 right (factual). 3 right. 4 mostly right; dispute "stop.y derivable from el" (G4) and keep-`click` (G1). 5 right. 6 partly: E1 too narrow (G3); E7 wrong vs replay knob and Continue (G1, G13); E4 agree. 7 option A right but gantry must be a System too (G5); snap: agree no JS resistance, but `mandatory` unproven (G9).

## Cut
- `lead` .6 chaining (T§9.5): owner says machines play on view or Continue only; cut.
- Page lift redesign (T§5.1): keep owner confirm, move to last component; not a TL1 blocker.
- `speed.<machine>` keys (G16), HELD (G14), JS resistance, public t/dt/fresh/dtMax/elapsed (agree C§3).
- r5 Appendix + T§10 out of TIMELINE.md into a history file (it is half the doc and stale; misleads implementers).
- Target interface: create, advance(now, view), play, still, next, bind({machine, el}); handle {duration, state, cancel}; segment {machine, all, from, to, speed, then (+at: owner)}. 6+3+6-7 = 15-16 names.

## Go / no-go
- **NO-GO** for triggers/bind, Continue, gantry, page migration until G1-G5 resolved in design and owner confirms G1 (end-of-card, "next" meaning), G2 (seed DONE), G5 (reverse mid-carry).
- **GO** for TL1 only (pure Director core: advance/play/handles/still, fake clock checks, no DOM) once G12 baseline is green.
Minimum pre-implementation changes:
1. Harness baseline green or owner-retired (G12).
2. Continue = `td.next()` per owner statement; drop `click` from bind; owner answers end-of-card + map (G1).
3. Seed rule + transit rule in T§4 (G2, G3).
4. Pure `stepTrigger` with view input; boxes from measure cache (G4).
5. Gantry declared a System fed by active plays; no y-derived data into Machines (G5).
6. "One Stop = one composite Machine" rule (G6).
7. New r6 build table (G11) with TL1 = core only.
