# Parallax shift: math + 3D technique references

Audience: design agent. Sources quoted by haiku workers (accessed 2026-11-10). `[V]` = quoted from source; `[D]` = derived here, unverified; `[U]` = unsourced/background.

## 0. Repo spec (what exists)
- Spec: `plans/layout-decisions.html:155` (config: Amplitude 0-1, number then slider), `:200` (timeline effect), `:212` (badge "not yet functional").
- Grammar: `v2/motion-phases.js:8,11` (`parallaxShift;amp=[0,1]`); picklist `v2/motion-picklist.js:12` (step 0.05).
- Scheduling: `v2/phase-plan.js:3` says parallaxShift/radialWave accepted but NOT scheduled yet.
- Existing math: `v2/effects-math.js:56-70` `parallaxOffsets(rows, cols, amp, u, seed)`:
  - envelope `s = sin(pi*u)`, forced 0 at u<=0 / u>=1 (`:58`) so end state unchanged.
  - per-cell seeded layer in 0..2, `depth=(layer+1)/3` (`:61-62`).
  - `dx = amp*(2*depth-1)*s` (near +, far -), `dy=0`, `dz = amp*depth*s`.
  - NB: linear in depth, not 1/z. Fine for stylised look; section 2 gives the physical form.
  - Tests: `v2/test/effects-math.test.js:72-110`.

## 1. Core math
1. Parallax = nearer objects shift more. `[V]` Wikipedia Parallax: "nearby objects show a larger parallax than farther objects"; stellar form "d(pc)=1/p(arcsec)" (https://en.wikipedia.org/wiki/Parallax). So shift ~ 1/distance.
2. `[V]` Wikipedia Parallax scrolling: "Layers that move more quickly are perceived to be closer to the virtual camera." (https://en.wikipedia.org/wiki/Parallax_scrolling). No formula given.
3. `[V]` Perspective (graphical): "an object looks N times smaller if it has been moved N times further from the eye" (https://en.wikipedia.org/wiki/Perspective_(graphical)). No x'=f*x/z printed there; the pinhole form x' = f*x/z is `[U]` standard background.
4. CSS perspective scale, p = perspective, z = translateZ (z<p):
   - `[U]` s = p/(p - z). MDN does not print it (worker confirmed); MDN: "Each 3D element with z>0 becomes larger; each 3D-element with z<0 becomes smaller."
   - Consistent with Chrome: "Pushing the child element back will cause it to get smaller proportional to the perspective value." Scale compensation `(perspective - distance) / perspective`; example p=1px, z=-2px -> scale 3 (https://developer.chrome.com/blog/performant-parallaxing).
5. Keith Clark compensation `[V]`: "The scale factor can be calculated with `1 + (translateZ * -1) / perspective`." (https://keithclark.co.uk/articles/pure-css-parallax-websites/). Same as (p - z)/p. Also: "Elements with negative Z values will scroll slower than those with a positive value."
6. Chrome `[V]`: "a scroll of 300px may only move the children by 150px, depending on the `perspective` and `translateZ` values you chose." (p=1,z=-1 gives factor p/(p-z)=0.5, matches `[D]`.)

### Camera-offset derivation `[D]`
Camera/viewpoint moves by c (x axis); layer at translateZ z; screen x' = (x - c) * p/(p - z) + c.
Screen displacement of a layer point vs camera-fixed: `dx(z) = -c * z/(p - z)`.
- z=0 (focal plane): no shift. z<0 (far): shift same sign as c, magnitude c*|z|/(p+|z|) -> saturates at c. z>0 (near): opposite sign, magnitude grows toward infinity as z->p.
- Matches repo sign convention (near +/far - relative to mid layer) up to a reference-plane choice. Reference plane: pick z_ref (e.g. middle layer) and use dx(z) - dx(z_ref) to keep it centered.
- Linear small-offset approximation: dx ~ k*depth with depth = -z/p. Repo's linear-in-depth model is this approximation.

## 2. perspective-origin as camera offset
- `[V]` MDN: "The `perspective-origin` CSS property determines the position at which the viewer is looking. It is used as the vanishing point by the `perspective` property." Default "50% 50%". (https://developer.mozilla.org/en-US/docs/Web/CSS/perspective-origin)
- MDN does NOT state "deeper layers shift more"; the effect follows from the formula in 1.4 `[D]`: moving the vanishing point by c shifts a layer at z by ~ c*z/(p - z) as above.
- So an amp-driven camera shift can be done with ONE animated `perspective-origin` on the parent (all layers/cubes parallax for free), vs per-cell translate. Tradeoff: perspective-origin is not compositor-animatable `[U]` (see 5); animating a parent transform or per-cell translate3d is.
- `[V]` MDN: `perspective`/`perspective-origin` "are attached to the parent of a child transformed in 3-dimensional space, unlike the `perspective()` transform function which is placed on the element being transformed."

## 3. translateZ + perspective interplay
- `[V]` "A positive value moves the element towards the viewer, and a negative value farther away." `translateZ(tz)` == `translate3d(0,0,tz)`. (https://developer.mozilla.org/en-US/docs/Web/CSS/transform-function/translateZ)
- `[V]` perspective: negative values syntax error; <1px clamped to 1px; parts with z > perspective "are not drawn".
- `[V]` "in general, you want `perspective()` to be placed before `translateZ()`"; `transform: perspective(200px) translateZ(300px)` -> not visible.
- Gotcha: dz on a cube changes its apparent size (s=p/(p-z)). Repo's dz = amp*depth*s needs amp small vs p, else cubes balloon/clip. Either keep |dz| << p or scale-compensate (Clark formula) if apparent size must stay constant (pure layer-parallax look).
- Pure-CSS layer pattern `[V]`: container `perspective:1px`, layers `translateZ(-2px) scale(3)`, foreground `translateZ(0)`; one scroll value gives per-layer rate. Caveats: overflow:hidden on group reportedly breaks it; px values don't generalise (foreachnext.com differs). Our case is time-driven, not scroll: replace the scroll offset with `s(u)*amp`.

## 4. Scheduled shift over time
- Easing formulas `[V]` (easings.net source `easingsFunctions.ts`): easeInOutSine `-(cos(PI*x)-1)/2`; easeInOutQuad `x<0.5 ? 2*x*x : 1-pow(-2*x+2,2)/2`; easeInOutCubic `x<0.5 ? 4*x*x*x : 1-pow(-2*x+2,3)/2`.
- Smoothstep `[V]` (Wikipedia): 0 for x<=0, `3x^2-2x^3` on [0,1], 1 for x>=1; zero slope at both edges. Smootherstep `6t^5-15t^4+10t^3` zero 1st+2nd derivative at edges.
- cubic-bezier `[V]` MDN: P0=(0,0), P3=(1,1) fixed; x1,x2 in [0,1]; y outside [0,1] overshoots.
- There-and-back bell: `sin(pi*u)` `[U]` pure math (repo uses it, `effects-math.js:58`). Peak 1 at u=0.5, 0 at ends, zero end-state drift. Alternative with flat top: `smoothstep(0,a,u)*smoothstep(1,1-a,u)` `[D]`.
- Params to expose: amplitude amp (0-1 mapped to px or to c/p), direction (sign/angle of c; repo fixes dy=0), duration/window (phase timeline), easing (sine bell default), seed per-cell layer.
- Ensure exact zero at endpoints so layout/glyph readability unchanged after the effect.

## 5. Performance
- `[V]` "stick to changing properties that can be handled by the compositor alone" / "only two properties ... `transform`s and `opacity`" (https://web.dev/articles/stick-to-compositor-only-properties-and-manage-layer-count). Also "every layer you create requires memory and management, and that's not free."
- `[V]` "restrict animations to `opacity` and `transform`"; "An animation that moves an element using something other than `transform` is likely to be slow." (https://web.dev/animations-guide/)
- `[V]` MDN will-change: "Use the `will-change` property as a last resort ... Don't use it to anticipate performance problems."; "Excessive use of `will-change` will result in excessive memory use". (https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/will-change) -> do not put will-change on every cube; at most on the grid/wrapper during the effect, remove after.
- `[V]` Chrome blog presents CSS 3D as a performant alternative to scroll-listener parallax.
- `[U]` (no primary source found for layout thrash / rAF): drive from one rAF loop, batch per-cell `style.transform` writes, no reads interleaved. Per-cell translate3d = compositor-only; animating `perspective-origin` is not confirmed compositor-only, test.

## 6. Cube grid / face vs layer parallax
- `[V]` flattening: grouping values force flat rendering of descendants: `overflow` (not visible/clip), `opacity`<1, `filter`!=none, `clip`, `clip-path`, `isolation:isolate`, `mask-image`, `mix-blend-mode`!=normal, `contain: paint` (https://drafts.csswg.org/css-transforms-2/#grouping-property-values). A preserve-3d element with any of these becomes flat -> kills cube 3D and shared depth. Apply opacity/fade (Fade chip) on leaves (faces), not on preserve-3d ancestors.
- `[V]` parent `perspective` != 0 "creates a new stacking context" and containing block for fixed.
- `[V]` `perspective()` function lives in the element's transform; `[U]/[D]` each such element then has its own vanishing point (NOT quoted by MDN; test). Use one parent `perspective` on the grid so all cubes share a vanishing point (required for coherent parallax).
- `[V]` spec: transform list multiplied left to right (CTM step); effect on element is right-to-left visually. Put the parallax translate OUTSIDE (leftmost) the cube's own rotateX/Y so it doesn't rotate with the cube, i.e. `translate3d(dx,dy,dz) rotateY(..)`.
- Two parallax granularities:
  - Layer parallax: each cube cell gets a depth layer (repo's model, 3 layers); translate cell wrapper. Simple, glyph on face moves with cube.
  - Camera parallax: animate parent perspective-origin (or rotate parent slightly); every cube/face parallaxes by true depth incl. faces' own z (cube depth). Free "face vs layer" realism but costs repaint (see 5).
  - Gap: backface-visibility behaviour under preserve-3d not verified from MDN; browser-test.

## 7. Reduced motion
- `[V]` MDN: prefers-reduced-motion "removes, reduces, or replaces motion-based animations"; "Animations such as scaling or panning large objects can be vestibular motion triggers." (https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/prefers-reduced-motion). dz scaling + panning cubes hits both.
- `[V]` WCAG 2.3.3 (AAA): "Motion animation triggered by interaction can be disabled, unless the animation is essential" (https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html). Parallax is decorative, not essential.
- `[V]` web.dev: "parallax scrolling animations can cause vestibular disorders"; "design a motion-reduced variant" (https://web.dev/articles/prefers-reduced-motion).
- `[D]` Policy: when reduce matches, treat amp=0 (offsets all zero; `parallaxOffsets` already returns 0 at amp=0, `effects-math.js:56`) or at most a tiny dx-only shift with dz=0. Check `matchMedia('(prefers-reduced-motion: reduce)')` at schedule time.

## 8. Open items / unverified
- No source printed x'=f*x/z or the shift-vs-camera formula; both derived here.
- MDN lacks p/(p-z) and depth-shift-by-perspective-origin statements.
- Per-element `perspective()` vanishing point: inferred only.
- backface-visibility under preserve-3d: untested.
- easing keyword bezier values (ease, ease-in-out) unconfirmed.

## Sources
MDN: perspective, perspective-origin, transform-style, translateZ, perspective(), backface-visibility, cubic-bezier. Spec: drafts.csswg.org/css-transforms-2 (4.1.2, 6, 7.1). Wikipedia: Parallax, Parallax scrolling, Perspective (graphical), Smoothstep. keithclark.co.uk/articles/pure-css-parallax-websites. developer.chrome.com/blog/performant-parallaxing. easings.net source (ai/easings.net `easingsFunctions.ts`).
