# Wave effect: math + 3D technique research (cubecard-v2)

Namespace: `cubecard-v2.wave` research for design agent. Findings quoted/cited from 7 haiku workers (accessed 2026-11-10). DERIVED = not sourced.

## Spec recap (repo)
- Spec: `plans/layout-decisions.html:199` - one Wave effect: droplet ripple / dice turning, blur/unblur option, direction in (inward) / out (outward), origin (default center, off-center ok), speed + falloff knobs, "as if through water".
- Grammar: `v2/motion-phases.js:8,12` radialWave params x,y in [-10,10], v in [0.1,4]. `v2/motion-picklist.js:13-17` UI ranges. `v2/phase-plan.js:3` radialWave accepted, not scheduled.
- Existing pure math: `v2/effects-math.js:16` `waveAt(col,row,o,t)`: r=v*t; s=r-dist; s<0 -> 0; envelope=exp(-(s/width)^2); ripple=0.5+0.5cos(2*pi*s/lambda). `waveDone` at :29. Mulberry32 at :40. Tests: `v2/test/effects-math.test.js`.
- Gaps in `waveAt`: no distance-falloff knob, no in/out, no dice mode.

## 1. Radial propagation: wave equation vs analytic ring
- 2D wave eq: "utt=c2(uxx+uyy)." Huygens fails in 2D: "the solution at (t, x, y) depends not only on the data on the light cone" (Wikipedia Wave_equation). Real 2D waves leave a trailing tail; ring + tail envelope mimics it.
- Bessel far field: `J_a(z) ~ sqrt(2/(pi z)) cos(z - a*pi/2 - pi/4)` (Wikipedia Bessel_function). J0: `sqrt(2/(pi z)) cos(z - pi/4)`. Ring amplitude decays ~ r^(-1/2).
- Only separable `J0(kr)cos(wt)` is exact; traveling form `A(r)cos(kr - wt)`, A ~ r^(-1/2), is the far-field approximation. `A sin(kd-wt)/(1+dk)` and `exp(-d*decay)` are graphics heuristics, no source.
- Capillary: `w^2 = (sigma/rho)|k|^3`; gravity-capillary `w^2 = g k + (sigma/rho) k^3` (Wikipedia Capillary_wave). Dispersive; unnecessary for visuals.
- Grid sim (Hugo Elias, SECONDARY sources only, original unreachable): `new = (sum of 4 neighbours)/2 - old`, then damping (~0.94, or `buf -= buf>>5`). DERIVED: equals wave FD update with lambda=(c dt/dx)^2=1/2; explicit 2D stability needs lambda <= 1/2.
- Design basis: analytic ring = pure function of (dist, t): seekable, stateless, fits play-clock. PDE sim needs per-frame state, not scrubbable. Off-board origin is trivial.

## 2. Falloff / ripple functions
- Gaussian: `f(x)=a*exp(-(x-b)^2/(2c^2))` (Wikipedia Gaussian_function). Repo uses `exp(-(s/width)^2)` (width = sqrt2*sigma).
- Damped sine: `y(t)=A e^(-lambda t) cos(w t - phi)`, sin = phi=pi/2 (Wikipedia Damped_sine_wave). `zeta = lambda/sqrt(lambda^2+w^2)`.
- Ricker (Mexican hat) = negative normalized 2nd derivative of Gaussian; in f: `(1 - 2 pi^2 f^2 t^2) exp(-pi^2 f^2 t^2)` (Wikipedia Ricker_wavelet; time-form extraction unreliable, verify). Single ring with negative trough, good droplet profile.
- Smoothstep: `t=clamp((x-e0)/(e1-e0),0,1); t*t*(3-2t)`; smootherstep `6x^5-15x^4+10x^3` (Wikipedia Smoothstep).
- Shader ripple (godotshaders.com port of Shadertoy): `cLength=length(cPos); uv += (cPos/cLength) * cos(cLength*wave_count - TIME*speed) * height`. Phase = d*wave_count - t*speed (wave_count = ring density). Linear falloff in a comment: `intensity = clamp(1.0 - distanceToCentre, 0.0, 1.0)`. LICENSE: Shadertoy default CC BY-NC-SA 3.0; use formulas only, do not copy code.
- NOT sourced (conventions): `exp(-k d)`, `1/(1+k d)`. Physically motivated option: `1/sqrt(1+k d)` from r^(-1/2) (DERIVED).

## 3. Stagger delay mapping
- Anime.js v4 stagger.js (fetch summary, not verbatim): Euclidean `sqrt(dx*dx+dy*dy)`; center `fromX=(cols-1)/2, fromY=(rows-1)/2`; `maxValue=max(values)`; eased `v=ease(v/maxValue)*maxValue`; `delay = offset + spacing*round(value,2)`.
- GSAP: grid `[rows, columns]`; from "start"|"center"|"edges"|"random"|"end"|[0.25,0.75]; `amount` = total distributed, `each` = per-target step; "[0.5,0.5] is the center". Distance metric NOT stated in docs (unverified).
- Wave mapping: cube start delay = dist(cube, origin)/v, same as phase = t*v - d in effects-math.js. "In" direction: `(dmax - d)/v`, dmax = farthest corner (cf. `waveDone`, effects-math.js:31) - DERIVED.
- Decide cube-center convention (col+0.5?) vs board units for origin x,y.

## 4. CSS 3D per cube (MDN)
- Cube: `.cube{transform-style:preserve-3d}`, `.front{transform:translateZ(50px)}`, `.right{transform:rotateY(90deg) translateZ(50px)}`, `.top{transform:rotateX(90deg) translateZ(50px)}`, `.back{transform:rotateY(180deg) translateZ(50px)}` (Using CSS transforms).
- "The parts of the 3D elements that are behind the user ... z-axis coordinates ... greater than the value of the perspective ... are not drawn." Keep translateZ < perspective. perspective-origin default center.
- `backface-visibility`: "An element's back face is a mirror image of its front face."
- FLATTENING TRAP (MDN transform-style): grouping values "force the element to have a used value of transform-style: flat, even when preserve-3d is specified": opacity<1, overflow not visible/clip, filter, clip-path, mask-image, mix-blend-mode, isolation:isolate, contain:paint. Blur/unblur (filter) on a preserve-3d cube or ancestor flattens it: apply blur to leaf faces or a flat wrapper. Not inherited: set on every non-leaf level.
- Custom props: `element.style.setProperty("--a", v)`; MDN does not state perf of var()-driven transforms; per-frame `style.transform` cost UNVERIFIED officially.

## 5. Easing
(source github ai/easings.net easingsFunctions.ts; c1=1.70158, c3=c1+1, c4=2pi/3)
- easeOutCubic `1-(1-x)^3`; easeInOutCubic `x<0.5 ? 4x^3 : 1-(-2x+2)^3/2`
- easeOutBack `1 + c3(x-1)^3 + c1(x-1)^2`
- easeOutElastic `x==0?0 : x==1?1 : 2^(-10x) sin((10x-0.75)c4) + 1`
- CSS: `cubic-bezier()` x control points in [0,1]; `linear(...)` piecewise, outputs may exceed 0..1 (MDN easing-function). linear() can bake a ripple curve for CSS-driven playback.
- Ease amplitude/progress, not distance, so front speed stays constant ("through water").

## 6. Dice (discrete) vs droplet (smooth)
- Droplet: continuous amp(s) (Gaussian x cos, or Ricker) -> rotate/translateZ proportional; smooth, scrubbable.
- Dice: stable per-cube random + quantized rotation.
  - mulberry32 (bryc PRNGs.md): 32-bit state, Math.imul mixing, uint/2^32. Quote: "this generator appears to skip a third of all 32-bit values" (fine for visuals). Reuse repo's `effects-math.js:40`.
  - cyrb53 `(str, seed=0)` returns 53-bit number; `>>>0` before seeding. Composed (DERIVED): `mulberry32(cyrb53(col+","+row, seed)>>>0)()` = stable per (col,row,seed).
  - Snap `Math.round(a/90)*90`; MDN: ties round toward +Inf (-0.5 -> 0), watch negative angles.
  - CSS `steps(n, jump-end)`; MDN: default is `end`; jump-start/jump-end/jump-none/jump-both.
  - Jitter: `delay = d/v + jitter*rand(col,row)`; Math.random not seedable, use hashed rand for replay determinism.
- Shared front timing for both; dice = quantize(f) + per-cube random axis/sign.

## 7. In vs out
- Out: `s = v*t - d` (as `waveAt`). In: replace d by `dmax - d` (DERIVED). Alternatively play out with reversed time `waveAt(.., T - t)`; envelope is one-sided behind the front so reversal flips leading/trailing side (designer choice).
- Off-board origin covered by tests (effects-math.test.js:28).

## 8. Performance
- rAF (MDN): "Be sure always to use the first argument ... to calculate how much the animation will progress in a frame — otherwise, the animation will run faster on high refresh-rate screens." Same timestamp for all callbacks in a frame; paused in background tabs; one-shot. => single clock, each cube transform = pure f(t, col, row).
- web.dev (Paul Lewis): "Today there are only two properties for which that is true - transforms and opacity"; element needs own layer; "every layer you create requires memory and management, and that's not free."
- will-change (MDN): "last resort"; "Don't apply will-change to too many elements"; applies to subtree; toggle via script around animation.
- Filter/blur is not compositor-only and flattens preserve-3d: expect cost with many cubes.
- Layout thrash (web.dev): read then write; cache cube centers, no getBoundingClientRect in frame loop.
- Skip cubes with amp==0 (before front, after `waveDone` effects-math.js:29); skip unchanged writes (DERIVED).
- Unverified: official cost of per-frame `style.transform` vs CSS var writes.

## Gaps
- GSAP grid metric unverified; anime formula from summary not verbatim.
- Hugo Elias original unreachable; Ricker time-form unverified.
- Shadertoy CC BY-NC-SA: formulas only.
