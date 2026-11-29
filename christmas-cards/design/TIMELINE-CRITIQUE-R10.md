REVISE
# TIMELINE r10 critique (fresh critic; docs only; read: HANDOFF-TIMELINE §5-6, CONTEXT, TIMELINE r10 §4.1/4.1a/4.2/8.1a/9/11, CRITIQUE-R9, TL2-REVIEW, trigger-core.js, base/labels/continue.css)

R9 findings are fixed IN THE DESIGN TEXT (table §11 is honest; each claim located). Interface holds 18 (6+still+3+6+2; `machine` repeats, so 17 distinct); targetOffset/armed/floorFrac/uh/maxY/tol are internal/cfg/view fields, not names. No new CONTEXT term; "usable view"/"animation size" plain. Owner quote verbatim in §9.15 and (u). Remaining defects below: one contradicts the owner's sentence, rest are spec holes.

## Owner-level (ask owner; do not decide in design)
- [must, OWNER] Q2 default (taller than usable = top-align + clip bottom) contradicts the owner's sentence "make sure the machines are in view for the animations" and CONTEXT Stop ("kept fully in view at its stop"). Clipped part is unviewable at the Stop: scrolling down to see it passes `breakAway` and Releases (FINISHING 5x). Landscape phone (vh ~390, minus controls 56+) makes most machines "taller": the owner's complaint would reappear there. Design flags Q2 but ships "default in force" that violates the stated behaviour. Ask Q2 with this consequence stated, or default to scale/size-constrain in the wrapper (CSS max-height) until answered. Say plainly the default breaks the owner rule.
- [should, OWNER] Q1 fine as asked (full row, recommended). Add to the question: `.lb-switch` is bottom-left, `.controls` bottom-right; "full row" means both bars always count.
- [should, OWNER-adjacent] System parts (gantry carry, flywheels) are excluded from animation size (§4.1a "is a System, not a Stop size"). If the owner's "machines" includes the gantry animation, it can still sit under the buttons; tell the owner this is excluded, do not decide silently. Also the claim "cfg.js:198 gantry band hardcodes 12+44+4" is wrong: cfg.js:198 is `labels.band` (tag-baseline band, = 60), not a gantry band. Fix the citation (nit) and re-check whether any gantry/stage clearance really exists.

## Must (design)
1. [must] §8.1a first bullet says "as r9" for 8 checks (`usable-centre-enter`, `usable-passed`, `usable-release`, `seed-usable`, `nextstop-usable`, `bottom-zero-equals-r8`, `still-unchanged`). r9 text no longer exists (r10 replaced it; history is stale). Not testable as written. One line each: input -> expected.
2. [must] Clamped target breaks the enter guarantee. `targetOffset` clamps to [0,maxY], and the enter rule is relative to the clamped target. At page end a centre-aligned box sits LOWER than centre yet counts as `off=0`; nothing proves its bottom is above `y+vh-bottom`. Only `main padding-bottom` (base.css:58 `var(--clear)+32` in still; live padding not cited) might guarantee it. Either add the containment test (box top >= y+top, bottom <= y+vh-bottom, tol) as an AND on the clamped case, or cite the padding and add check `clamped-containment`. §4.1a "never enters by a band that leaves the animation behind the buttons" is not guaranteed at clamp.
3. [must] `armed` initial value unspecified. Rule says "set true whenever |off| <= breakAway" but `to()` in the built core resets state each transition; seed (PLAYING at current Stop, possibly |off| > breakAway on a fling-missed restore) and IDLE->PLAYING enter must set it. Spec: enter row sets armed=true (band <= breakAway, so true by invariant); seed sets armed from |off|; flip rows leave it unchanged. Add `seed-armed` check. Consequence to state: after flip-while-far the machine plays 1x offscreen to DONE with no later Release (PLAYING ignores flips, Release blocked); accept explicitly (it is consistent) or say it.
4. [must] `nextStop` needs a tolerance. "first Stop whose clamped target > y": proximity snap lands within sub-px/px of target, so `target > y` by 0.5px returns the CURRENT Stop and Continue "does nothing" or re-scrolls. Spec `> y + tol` (same `tol`); add `nextstop-snap-epsilon`.

## Should
- [should] Enter-rule "Equivalent: box top >= y+top and bottom <= y+vh-bottom within tol" is NOT equivalent: the rule is an intersection with the enterFrac band (tight band, small box -> stricter). Say "implies", or drop the line.
- [should] `targetOffset` text mixes a scroll y and an offset ("target top = ... top-aligned (box.top - (y+top))"). Write two lines: target y (centre: box.top+h/2-top-uh/2; start: box.top-top; clamp [0,maxY]) and off = target y - y (sign matches Release rows, up = off>0 in code: state the sign here).
- [should] `measure-animsize` "union == wrapper rect" is exact equality: wrapper padding makes it fail; GL canvases/overflow pixels have no rect to union. Spec `wrapper contains union` plus `wrapper <= union + slack` (waste of usable view), and name how GL parts are measured (their canvas CSS box).
- [should] `tol`, `margin`, `floorFrac`, `restMs`, `release` are cfg names scattered; list the cfg keys once (with defaults/units) in §4.1a so TL2b has no guesswork. "if clamped, `bottom` is reduced": say who does it (core, using cfg.floorFrac).
- [should] Taller case: Release/`breakAway` for a top-aligned tall box needs a statement (reader must be able to scroll within it? with Q2 clip this is the unviewable-bottom problem above). Add `taller-release` check.
- [should] H source: "one source, pick in TL4" is a deferred decision; `bottom` is stored as a distance from the bottom (stable if H changes), good, but then say `uh` uses the live `vh` from `advance` and cached `top/bottom`; add check `vh-change-without-measure` (address bar).
- [should] No breathing gap: animation can touch the button row. Add `margin` cfg (0 default is fine) or state none intended.

## Nit
- [nit] §0 (owner statements to honour) not updated with the 2026-11-29 visible-behaviour quote; it lives in §9.15/(u) only.
- [nit] HANDOFF-TIMELINE §2 says r8 / 194 lines and §6 says "r9 §4.1a"; refresh to r10 when applied.
- [nit] §8 table lists TL2b above TL2 and says needs TL2; reorder.
- [nit] §10 sits after §9 but §12 line sits inside §9 list; cosmetic (declined before, fine).

## Verified (truly fixed, not just claimed)
- R9 must1 (.lb-switch): FIXED in text; labels.css:6-12 confirms fixed bottom-left, same 12+safe-area, 44px. Overlays excluded with reasons: ok.
- must2 (zero/hidden, floor, one height, wrap claim withdrawn): FIXED; base.css:83 is flex no-wrap, :115 print hides `.controls`.
- must3 (wrapper el = Stop box): FIXED in approach; equality/GL caveat above.
- must4 (min band rule, one fn): FIXED except clamped hole and "Equivalent" wording above.
- must5a (armed edge): in §4.2 rows 79-82; code still level-triggered (trigger-core.js PLAYING branch) = TL2b to build; initial value gap above. 5b (REVERSING+passed): row 88 + §4.3 line 95 present; trigger-core.js passed branch matches.
- should list (view shape + maxY, nextStop clamp, band<=breakAway clamp, snap class + CSS var, checks gaps, terms): all present. Checks list now covers zero rect, floor, boundary, band-but-clipped, top inset, armed x3, REVERSING+passed, release NaN, seed-empty, landscape+safe-area shot. Still missing: items in Must 2/3/4, taller-release, vh-change.
- taller-than-view rule: internally consistent (top-align, always plays, enter within band of top-aligned target, class `start`) but owner-violating by default (above).
- targetOffset/usable view/armed Release/REVERSING+passed row: consistent with each other in §4.2/4.3/4.5/4.7/4.4 (next() "below" uses usable); no contradiction found beyond clamp containment and nextStop epsilon.
