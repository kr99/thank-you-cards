# TIMELINE-B-callers-systems: §3, §5, §6 (moved verbatim from TIMELINE.md r13). Read only if cited.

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

## 5. Systems and the audit's scroll-driven findings
- **Page lift** (motion.js:54, :26; cfg.js:33): today scroll position drives the paper's p. Under triggers-only the paper's end->1 lift is a Segment started by a trigger; VISUAL CHANGE (no scroll-proportional lift). PENDING owner confirm; LAST component, not a TL1 blocker (G cut list).
- **Map** (map.js:183-186,198-199): keeps only `setProgress`/`span`; box and stop move to `bind`.
- **stepState** (motion.js:43) is replaced by `stepTrigger`; loses `t`/`t0`.
- **Gantry is a System, not a Machine (G5, disputes C§4 "pure in p")**: `gantryPose(st,plays,t,geo)` is pure in (st,plays,t) (backdrop.js:276-280), `st` is mutated history (`gantryStep`, :296-330: newest-play-wins by `t0`, ghost, return, stage next by `lastI`); it cannot be set to an arbitrary p, and it reads viewport coordinates through data (`bed`, `top: box.top-y`, card.js:255). Decision: System fed per frame by `advance`'s `[machine,p]` list plus host geometry. Rule when a page reverses mid-carry: the carried machine ghosts out (DESIGN CHOICE, §9.6; cheapest, uses existing ghost). Gate (review rule, not grep): Machines receive no y-derived value. Gantry moves to its own module so the grep gate (§6) can cover Machines in backdrop.js's neighbour files.
- **Flywheel / governor / puff / trains / plant shafts** (backdrop.js:144,540-547): integrate scroll velocity, no Progress: Systems (C§4 option A). They freeze in Off (frame.still, :532) and hidden tab (dt clamp). Option C (Director injects a drive scalar) rejected: scroll velocity renamed, contradicts "a trigger starts or redirects a segment".
- ys easing (card.js:209, motion.js:10) is scroll smoothing for those readers, not progress.

## 6. Machine-rule grep gate
Scope: heads, placer, ornament, origami, page, feed, paper, map machine, heads3d-*, placer3d, rig3d, works3d*, arm3d, back3d, kit3d, engine3d, map3d. Fail on: `scrollY|scrollTo|innerHeight|getBoundingClientRect|IntersectionObserver|addEventListener\(["'](scroll|wheel|touch|pointer|click|key)`; `performance\.now|requestAnimationFrame|setTimeout|setInterval`; `stepState|stepTrigger|bind\(|TimelineDirector|timeline\.js` and imports of Director code. Allowed: smoothing math on `dt`, `span`, `setProgress`, keyframe tables. Name-based, so the gantry y-data leak is a review rule (§5).
