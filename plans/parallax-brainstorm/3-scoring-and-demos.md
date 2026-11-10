# Parallax shift: Phase 5 (score) + Phase 6 (two demos)

## Phase 5: Score matrix (1-5, 5 = best; for artifact risk and cost, 5 = low risk / cheap)
All scores are **[I] guesses** from reasoning, none measured. Feasibility assumes CSS 3D or WebGL instanced dice.

| Config | Camera feel | Surprise/depth | Contract fit | Glyph-freeze readability | Feasibility | Artifact risk | Cost | Total | Note |
|---|---|---|---|---|---|---|---|---|---|
| #U Tier Alias Swap | 4 | 4 | 3 | 3 | 3 | 2 | 2 | **21** | edge wrap + fillers = most artifacts; message permuted |
| #A Checker Hop | 3 | 4 | 4 | 4 | 4 | 3 | 4 | **26** | 1-cell hops, readable; small "wow" ceiling |
| #B Row Torus Conveyor | 4 | 3 | 5 | 4 | 5 | 4 | 5 | **30** | row rotations = trivial bijection, invertible |
| #C Anamorphic Lock | 5 | 5 | 3 | 2 | 3 | 2 | 2 | **22** | best payoff; needs real projection + solver |
| #D Gravity Fill | 3 | 4 | 3 | 2 | 3 | 2 | 2 | **19** | glyph remap on roll; gaps required |
| #E Fake-Strip Control | 1 | 2 | 5 | 4 | 5 | 5 | 5 | **27** | baseline; folded into Demo B as a toggle |

Key insight for #U [I, geometry]: if the camera **orbits around a pivot plane between the tiers**, near and far tiers shift in *opposite* screen directions. With block size P, near +P and far -P = the two blocks swap exactly. That is the user's "upper 4 end on lower 4" without any die really moving. Tension: the camera must end at rest (I7), so the swap is committed as a base-layout change while the cosmetic camera yaw returns to 0.

## Phase 6: Demos (standalone, dependency-free, `plans/demos/`)

Shared pure module (no DOM): `plans/demos/parallax-layout.js` + check `plans/demos/parallax-layout.check.js` (`node plans/demos/parallax-layout.check.js`, plain `assert`).
Note: untracked `v2/parallax.js` + `v2/test/parallax.test.js` exist (fact, git status); do not overwrite, demos live separately.

### Signatures only
```
rng(seed) -> () => float                                  // mulberry32
tierMap({cols, rows, period, phase, seed}) -> tier[cell]  // 0 far, 1 near
tierSwapPlan({cols, rows, period, phase, edge, seed}) -> Plan   // Demo A; edge: 'wrap'|'exit'
rowTorusPlan({cols, rows, rowDepth[], K}) -> Plan                // Demo B
Plan = {moves: [{die, from, to, kind}]}   // kind: 'slide'|'filler'|'exit'|'enter'; from/to = cell idx or null (exit/enter)
applyPlan(layout, plan) -> layout          // new array, no mutation
offsetsAt(plan, t, opts) -> [{die, x, y, z, rotX, rotY, scale, blur, shadowX, shadowY}]  // t in [0,1]
checkPlan(layout, plan) -> void            // throws on any invariant break
```
Check asserts: (1) bijection dice→final cells, or every exit paired with one enter; (2) no two dice share a cell at rest; (3) same seed ⇒ identical plan (deepEqual), different seed ⇒ differs where seed is used; (4) `offsetsAt(plan,0)` all zero and `applyPlan` + `offsetsAt(plan,1)` agree with final cells (seam check: commit is invisible); (5) glyph ids unchanged by any plan (freeze).

### Demo A: `parallax-tier-swap.html` (#U, user's vision)
| Item | Spec |
|---|---|
| Grid | default 8x4, max 12x6, full density (no gaps; see Q on gaps) |
| Tiers | `tier = floor(((c + r*phase) mod 2P) / P)`; P default 4 (4 near, 4 far, repeating). Die keeps its height forever (heights belong to dice, not cells) |
| Camera path | cosmetic global yaw 0 → +θ (θ slider, default 12°) → 0; pivot plane = between tiers; shadows swing with yaw |
| Permutation | near: `c → c+P`; far: `c → c-P`. Edge `wrap`: mod cols. Edge `exit`: out-of-range dice exit (slide off, fade under card frame) and the same count enter from the opposite edge with the exiting dice's glyphs (paired). If cols mod 2P ≠ 0, collisions resolved by stable fill: leftover far dice go to remaining vacated cells, nearest-first ⇒ `kind:'filler'`, animated as vertical slide + quarter-roll (user's "couple cubes slide up or down") |
| Timeline (s) | 0.0 freeze glyphs; 0.0-0.4 shadows lengthen (reveal depth); 0.4-2.4 yaw out + tier offsets ease 0→±P·pitch (stagger slider delays far tier); 1.8-2.4 fillers; 2.4 commit base layout, offsets → 0 same frame; 2.4-3.0 yaw back to 0; 3.0 unfreeze |
| Depth cues (no renderer) | shadow = blurred dark div offset ∝ z·(light − camera yaw); near scale 1.0 + 0.08·z; far tier: `filter: blur()` + desaturate; "refraction" = semi-transparent glass sheet between tiers with `backdrop-filter: blur(2px) hue-rotate` whose x offset ∝ yaw (fakes light bending through it) |
| Sliders | camera θ, P (1-6), phase, tiers (2-3), stagger, speed, edge mode, seed |
| Buttons | Replay; "show final layout" toggle (renders end state statically with cell ids); "step" (t scrubber 0-1) |

### Demo B: `parallax-row-torus.html` (#B, best non-user; includes #E as toggle)
| Item | Spec |
|---|---|
| Grid | default 10x5, max 12x6, full density |
| Depth | per-row depth `rowDepth[r]` ∈ tiers (seeded shuffle or "near at bottom" preset) |
| Camera path | truck left by `K` (slider); apparent shift per row `k_r = round(K · nearness_r)` cells |
| Permutation | row r: `c → (c + k_r) mod cols`; pure rotation per row ⇒ bijection by construction; wrap shown as dice sliding under card edge and re-emerging (two-copy render during wrap) |
| Timeline (s) | 0.0 freeze; 0.0-0.3 depth reveal; 0.3-2.3 truck + row slides (stagger by depth); 2.3 commit; 2.3-2.8 camera recenters (cosmetic only); 2.8 unfreeze |
| Depth cues | as Demo A; plus per-row scale and blur by depth |
| Toggle "real camera" | ON = CSS `perspective` + `translateZ` per row, camera = scene translateX; OFF = #E fake per-row x offsets only. Vets whether a projection step is worth adding to the contract |
| Toggle "message mode" | pick target text; solve `k_r` so rotated rows spell message 2 (only works if each row is a rotation of the target row: shows the constraint) |
| Sliders | K, tiers, stagger, speed, seed, cols/rows |
| Buttons | Replay; show final layout; t scrubber |
