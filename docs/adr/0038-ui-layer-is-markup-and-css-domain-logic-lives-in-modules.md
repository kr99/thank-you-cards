# UI layer is markup and CSS; domain logic lives in modules; guards enforce it

Status: accepted (user instruction, 2026-11-10); guards proposed, not built

Decision: layouts are CSS only (`@layer layout`); HTML is defined once and layouts only change where things show. If building a layout would need re-coding logic, stop and redo the design with proper separation of concerns, plus a guard that prevents it. The Timeline follows this ([0012](0012-pure-timeline-model-component-only-wires.md)).

Known smells at the time (`app.js` 60K mixed DOM and domain): seed rules, message apply, share assembly, config assembly, phase-duration math, counters; controls looked up by fixed id so markup cannot change without editing `app.js`; `motion-picklist.js` duplicating domain ranges.

Guards proposed: dependency-direction check (UI imports logic, never the reverse; domain must not touch `document`); size cap on `app.js`; test that every `$('id')` exists on each page; ban literal domain constants in UI files; CSS-only layout files; every `data-needs-logic` listed in a doc. The line budget guard exists ([0013](0013-file-line-budget-100-200-300.md)).

Source: `plans/user-intent-parallax-wave-composition.md` section 4 (user instruction); `plans/layout-impl-report.md` sections 3 and 4 (deleted 2026-11-19, recover from git history); `plans/layouts/README.md` (Rules) and `plans/layout-variants-plan.md` (deleted with the rejected layouts, [0007](0007-settings-behind-gear-columns-below-card.md)).
