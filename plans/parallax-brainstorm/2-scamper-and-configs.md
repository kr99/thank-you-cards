# Parallax shift: Phase 3 (SCAMPER) + Phase 4 (converge to configurations)

Legend for storyboards: `ABCD` = near/high-tier dice (glyph shown), `abcd` = far/low tier, `.` = empty cell, `>` = camera direction. All storyboards are [I] sketches, not tested.

## Phase 3: SCAMPER on "camera pans, tiers alias, dice land in new cells"

| Letter | Idea 1 | Idea 2 | Idea 3 |
|---|---|---|---|
| **S**ubstitute | Camera truck → camera **yaw/orbit** (rows at different depths shear differently) | Glyph freeze → **blank faces** during move, glyphs reappear at land | Tiers → continuous **height field** (noise) |
| **C**ombine | Parallax + **wave**: wave crest lifts a die to the near tier for its hop | Parallax + **sliding rows**: a row slide IS the near-tier apparent slide (reuse code path) | Shadow + haze in one "depth cue" offset channel |
| **A**dapt | Side-scroller game parallax layers (looping backgrounds) → torus wrap per row | Stereograms / anamorphic art: image only reads from one camera pose | Lenticular cards: flip between two messages by viewing angle |
| **M**odify / magnify | Exaggerate depth: 5 tiers, near tier 2x scale → vertigo | Minify: only 1-2 dice per row change tier; rest anchor the eye | Slow camera (3 s) + fast landings (0.3 s) for snap |
| **P**ut to other use | Use parallax to **transition between two Messages** (msg1 → msg2) | Use it as the card **intro**: flat card "unfolds" into depth, revealing tiers | Use as a **reading cue**: near tier = highlighted words |
| **E**liminate | Eliminate real camera: fake per-tier offsets only (contract-native) | Eliminate gaps: full grid, tiers swap via vertical die moves (pure wave-like) | Eliminate wrap: dice exiting do so behind the card frame (clipped) |
| **R**everse / rearrange | Dice stay still, **card frame** moves (window slides over a bigger dice field) | Far tier moves, near stays (inverted depth: surprising, R5) | Run in reverse to "undo" back to msg1 (palindromic loop) |

## Phase 4: Configurations

### #U Tier Alias Swap (user's vision, made concrete)
Feel: camera trucks left; the near (high) tier visibly glides right faster than the far tier; near dice glide over the far dice's cells while the far dice sink/rise to fill the vacated cells. Shadows stretch as the camera moves, selling "they were always at different heights".
Picks: D1 truck L/R · D2 2 tiers · D3 blocks of 4 · D4 swap tiers (alias by 4) · D5 none for near, quarter-roll for fillers · D6 frozen, travels · D7 shadow + scale + haze + occlusion · D8 staggered by tier · D9 P=4 (period 8 = 4 high + 4 low).
```
t0  ABCD efgh IJKL mnop      near block, far block, repeating
t1  > ..ABCDgh ..IJKLop      near tier slides +4 over far; far tier ducks (z down)
t2  efgh ABCD mnop IJKL      far dice rise into vacated cells -> new base layout; pattern looks same, shifted 4
```
Flaw: "far dice rise" is real die motion (F2); and right-edge near block exits → needs wrap or off-screen pool.

### #A Checker Hop (non-user)
Feel: camera orbits a few degrees; on a checkerboard of two depths every near die hops exactly one cell sideways into the empty far-neighbor slot, as if the camera revealed they were offset all along. Tiny distances, crisp, very "depth illusion".
Picks: D1 yaw · D2 checker · D3 individual · D4 swap tiers (P=2) · D5 quarter-roll · D6 frozen · D7 shadow + occlusion · D8 ripple from leading edge · D9 P=2.
```
t0  A.B.C.D.     (row 2: .e.f.g.h)   half density per tier
t1  .A.B.C.D  >  near shifts +1 col; far stays
t2  re-base: row now .A.B.C.D (row2 .e.f.g.h) -> checker parity flipped
```

### #B Row Torus Conveyor (non-user)
Feel: each row sits at its own depth; camera trucks; rows slide by an integer number of cells proportional to nearness, wrapping around the card edge like looping side-scroller layers. Lasting result: each row cyclically rotated. Trivially bijective, invertible, and can encode a 2nd message.
Picks: D1 truck · D2 per-row depth · D3 rows · D4 wrap · D5 none (or full 360 tumble while wrapping) · D6 frozen · D7 scale + shadow + blur far · D8 all at once · D9 = grid width.
```
t0  row0(far) ABCDEF   row1(mid) GHIJKL   row2(near) MNOPQR
t1  >  ABCDEF  ..GHIJ(KL wrapping)  ....MN(OPQR wrapping)
t2  ABCDEF   KLGHIJ   OPQRMN        shifts 0/2/4 = depth-proportional
```

### #C Anamorphic Lock (non-user)
Feel: dice float at scattered heights; glyphs look like noise. Camera glides; at the final pose the near dice line up perfectly into a readable word (lenticular / anamorphic). Biggest "surprise" payoff; message appears *because* of the camera.
Picks: D1 truck+yaw · D2 height field · D3 nothing moves (camera only) · D4 projection snapshot = new base layout · D5 none · D6 frozen · D7 shadow + haze + blur · D8 all at once · D9 none.
```
t0  scatter: A.?.H..?.N.?K   (heights vary, reads as noise)
t1  >  dice shear by 1/depth
t2  THANK                     at final pose, near dice snap-align on cells
```
Flaw: final camera pose is off-center (I7) unless the card frame is designed around it.

### #D Gravity Fill (non-user, amplifies user's R8)
Feel: camera cranes up; parallax reveals gaps; then dice drop/slide vertically (with quarter-roll) into the gaps like settling sand. Deep, physical, reads as "rearranging".
Picks: D1 crane · D2 3 tiers · D3 individual fillers · D4 fill gaps (nearest empty below) · D5 quarter-roll (glyph remap at land) · D6 flip at end · D7 shadow + occlusion · D8 staggered by row · D9 n/a.
```
t0  AB.D / .FG. / HIJK
t1  ^ crane: tiers separate; gaps visible
t2  .B.. / AFGD / HIJK     dice fell into gaps, roll 90 per cell
```

### #E Fake-Strip Control (non-user, cheapest baseline)
Feel: no camera at all; per-tier x offsets (near larger) + shadow offset, then commit a base-layout rotation. Exists to answer "does a real camera add enough to justify a projection step?"
Picks: D1 none+fake · D2 2 tiers · D3 rows · D4 wrap · D5 none · D6 frozen · D7 shadow + scale · D8 by tier · D9 = grid width.
```
t0  ABCDEF / ghijkl
t1  ..ABCD(EF wrap) / ghijkl(+1 drift returns)
t2  EFABCD / ghijkl
```
