# Parallax shift: Phase 1 (requirements) + Phase 2 (morphological box)

Source: user vision 2026-11-10 (verbatim in coordinator brief), 2026-11-05 "rearranging dice by a parallax shifts".
Tags: **[Q]** = user quote/paraphrase, **[I]** = my inference.

## Phase 1: Requirements

| # | Requirement | Src |
|---|---|---|
| R1 | Feels like the **camera moves** (L or R overall) | Q |
| R2 | Rows / row-sections / columns shift dice up/down, possibly rotating | Q |
| R3 | Most dice **land in a new empty position** (lasting rearrangement, i.e. new BASE LAYOUT: [I] inference) | Q (bold part only) |
| R4 | Glyphs may **freeze** during the move: "rearranging meaningfully" | Q |
| R5 | Depth is **surprising** | Q |
| R6 | All motion camera-based; shadows + refraction imply dice were at different heights all along | Q |
| R7 | Needs **repeating patterns**, possibly at different levels (4 low / 4 high swap; low go up, off-screen, or wrap) | Q |
| R8 | A few dice may slide up/down to fill gaps | Q |
| R9 | Deliver 1-2 simple demos to vet issues / propose alternatives | Q |
| R10 | Not the existing transient shimmer that returns to start | I (from "never asked for that") |
| R11 | Expressed via composition contract: transient offsets during motion + one base-layout commit at end | I (contract is approved) |
| R12 | Needs a z channel (pos.z today = 0) | I (fact about code) |

### Hard invariants (all [I], derived)
- I1 At rest: each die in exactly one cell; no two dice share a cell.
- I2 End state is a valid base layout (same invariant set as start).
- I3 Glyph freeze: no face/glyph change between t_start and t_land (rotation must be multiples of a full face turn OR glyph re-mapped only at land).
- I4 Camera-consistent parallax: apparent shift ∝ 1/depth (nearer = bigger). One camera, no per-tier cheating, or the illusion breaks (R6).
- I5 Dice count conserved, unless exits/entries are explicit and paired (wrap or off-screen pool).
- I6 Deterministic by seed (same seed → same permutation).
- I7 Card frame fixed; camera displacement at end must be zero or invisible (see flaw F1).

### Critical flaws in the vision as stated
- **F1 Camera end-state.** A pure camera translate leaves the card framed off-center. To end "at rest" the camera must return, or the scene must re-base invisibly. Re-base is invisible only if the layout repeats with period P = the shift: this is *why* R7 (repeating pattern) is needed. User intuited it; make it explicit: **shift distance = integer pattern periods per tier**.
- **F2 Pure parallax can't swap tiers.** Pure camera motion preserves each die's depth; upper never *becomes* lower. "Upper 4 end on lower 4 positions" works in **screen x/y** (aliasing: near tier slides P cells relative to far tier), not in height. Height swap needs real die motion (R2), which contradicts "all motion camera-based" (R6). Resolve: camera motion + depth-dependent apparent slide = the rearrangement; R2 vertical moves are only fillers (R8).
- **F3 Glyph freeze vs Message.** If glyphs travel with dice, the message is permuted → reads as garbage unless the permutation is designed to spell a 2nd message. Repeating pattern (R7) + meaningful text are in tension: text is non-periodic.
- **F4 "Empty position"** implies the card has gaps (density < 100%). Today's grid is presumably full [I, unverified]. Two interleaved half-density tiers solve it (each tier sees the other's cells as "empty").

## Phase 2: Morphological box (Zwicky)

| Dimension | Opt 1 | Opt 2 | Opt 3 | Opt 4 | Opt 5 |
|---|---|---|---|---|---|
| D1 Camera motion | translate L/R (truck) | orbit / yaw around card | dolly (in/out, scale) | crane (vertical) | none + faked (per-tier offsets) |
| D2 Depth structure | 2 tiers | 3 tiers | per-row depth | per-die height field (noise) | checker (alternate cells) |
| D3 What moves | whole rows | columns | blocks / tiles | individual fillers | nothing (camera only) |
| D4 Landing rule | swap tiers (alias by P) | wrap-around (torus) | exit off-screen + enter from pool | fill gaps (nearest empty) | return home (control) |
| D5 Die rotation | none | quarter-turn roll along travel | full 360 tumble (glyph-safe) | yaw spin about z | |
| D6 Glyph behavior | frozen, travels with die | frozen, flip at land to target text | scramble then settle | hidden (blank face) during move | |
| D7 Depth cues | drop shadow (offset ∝ height) | haze/desaturate far tier | scale by depth | depth blur (far) | occlusion (near over far, z-order) |
| D8 Timing | all at once | staggered by tier | staggered by row | ripple from camera-lead edge | |
| D9 Pattern period P | 1 cell | 2 cells (checker) | 4 cells (user's 4/4) | = grid width (no repeat) | |

Notes:
- D1 opt 5 (faked) is cheapest and fits the offset contract trivially; D1 opt 1-3 need a real projection step (new: camera transform applied after offsets sum) [I].
- D4 opt 1 is only clean when P divides grid width; otherwise needs D4 opt 2/3 at edges.
- D5 opt 3 (360) is the only rotation compatible with I3 without a glyph remap.
- D7 shadow is the strongest cue for R6 and is cheap in CSS (box-shadow / blurred div under die, offset ∝ z).
