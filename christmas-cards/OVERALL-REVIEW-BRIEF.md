# Overall code review brief (v3, all components built)

Reviewer: separate agent; you wrote none of this. Don't edit code. Output: critique/impl-overall-r1.md, line 1 PASS or REVISE, findings tagged [must]/[should]/[nit], each with file:line and the owning component (A–H) so fixes route to one owner. Report to coordinator ≤150 words.

## Read
BRIEF-v3.md (owner's requests + corrections log), DESIGN-v3.md, design/*.md, impl/*-report.md, critique/impl-*.md, all of public/, checks/.

## Review the whole card for
- Owner's requests met (BRIEF-v3 "What to build" + corrections log). Eased scroll everywhere (no raw scrollY in any motion path).
- Cross-component seams: shared cfg.js, G/L contract, collisions between parts (heads, folder, arm, engine, toggle, tray), z-order and 3D stacking rules.
- Motion off and print: static, readable, no rAF. Phone 390×844 and landscape; laptop 1280.
- Readability/contrast of the text at rest.
- Code health: DRY across components, deep modules, dead stand-in code left behind, duplicated constants.
- Run every check from /home/user with absolute paths (A, core, page, heads, ornament, origami, perf, backdrop, smoke-v3 on jsdom 24). resvg renders welcome.

## Deferred items from the component reviews (rule on each: fix now / accept)
1. markInset and the 420 px breakpoint duplicated between cfg.cycle and base.css (B should measure the mark). C's 4 nits (critique/impl-C-r1.md).
2. D nits: steel axles faint; head may cross E's folder while both fade; D nit 6 is B's call (critique/impl-D-*.md).
3. F: on a 390 px phone the Motion toggle hides the stamp's moment of contact ([should]; options: C's bed .95 → ~.90, or move/shrink the toggle). F nits: ornament.js:75-76 comment wrong; check 9 approximates D's heads instead of headBox/headRig; Safari keyframe vars unverified; ornament.js couples to page.js smoother and cycle.narrow.
4. E: on phones heads rise through the tucked folder at exit (fold.fade .6 → ~.2). B change: card.js should pass kind: spec.machine to createFolder (tucks the phone folder 63–131 px above the page instead of 159–238).
5. G: on phones the opaque print bed covers the engine unit ~99% while a page is pinned (move narrow engine or accept). No check proves the drawn flywheel/governor use smoothed velocity (raw-velocity mutants survived). B change: generalise smoke 4b/6 to read G's own first train.
6. H: phone-checklist line for B: "?perf overlay readable, clear of the toggle, dcl/fonts filled."
7. Phone checklist additions (checks/PHONE-CHECKLIST.md, B's file): origami shapes legible at 16 px (crane weakest); head passes over tucked folder; G's three suggested lines (impl/G-report.md); Safari keyframe vars (F).
8. jsdom 31 fails smoke P2 on clip-path string format (not F); decide if the check should be format-tolerant.
