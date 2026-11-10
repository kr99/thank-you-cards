# Layout impl report (v2/layout.html + v2/layouts/layout-gear.css)

New page alongside layouts 0-5 (unchanged, switcher/dock files kept). Same script stack as index.html; **no logic file touched (0 lines)**. App-side edits: none.

## 1. Wired
- Card on top; Replay (`#replay`) centered; faint gear far right = `#showctl` (closed) / `#settings-close` (open), CSS swaps which shows. `c`/Esc via existing Dock.
- Columns TEXT / BACKGROUND / SHARE + full-width TIMELINE (`layout-gear.css`, @layer layout).
- TEXT: msg, msg2, counters, warnings, seed (existing `cseed` + `reseed`).
- BACKGROUND: theme, palette, colors, runes, pulses, pulse variation, speed.
- SHARE: Copy share link (plain URL), Copy JSON, linkout/debug.
- TIMELINE: existing `MotionPicklist` mounted as Message lane; `lanes-panel` (Sliding rows) below; Dice rotate/Crawl/Blur/Link kept as live global toggles in an interim `<details>`.
- Test: `test/layout-gear.test.js` (all app.js ids present). Suite 230 pass.

## 2. needs-logic items (`data-needs-logic`)
| id | design feature | why blocked | existing file:line | suggested logic change |
|---|---|---|---|---|
| effects-as-chips | Dice rotate/Crawl/Blur as chips w/ panels | logic landed 8782b3d (v2/chip-plan.js), UI wiring pending: app.js still reads global S flags | card-share.js:14,16; app.js:37,654-656,709-710 | wire plan into app; derive S flags from plan |
| palette-dnd | drag palette -> phase boxes, 2-D reorder, remove/config btns, "+ Phase" | picklist is select+list w/ up/down | motion-picklist.js:21,25-30 (ADD_OPTIONS, movePure) | pure `insertAt/moveTo(tags,...)` + chip ids in MP |
| two-lanes | Message / Sub-message lanes | logic landed 8782b3d (v2/chip-plan.js), UI wiring pending | app.js:43 (still PhasePlan) | wire ChipPlan into app |
| submsg-lane | Fade/Decode chips, drop mode2 select | data model: logic landed 8782b3d (v2/chip-plan.js), UI wiring pending; mode2 is still a setting | app.js:729-730; card-values.js | read sub lane instead of mode2 |
| tag-counters | n/16 tags, n/6 phases, one-per-kind disable | caps and `canAdd`/`counts` landed 8782b3d; UI counters pending | v2/chip-plan.js | bind counters/disable to `counts`/`canAdd` |
| wave-schedule | Wave chip + panel | grammar only, unscheduled | phase-plan.js:3; motion-picklist.js:13-17 | schedule in PhasePlan; unify radialWave |
| parallax-schedule | Parallax chip | same | motion-picklist.js:12 | same |
| master-seed | one seed, drives circuit+effects | cseed (bg) and LV.seed (lanes) separate | app.js:6,714-718; lanes-panel.js:11 | single seed + derive(kind,id) |
| seed-lock | die/lock mode | no state | app.js:718 | `seedLocked` in S + replay rule |
| loop-config | Loop + every N s (default 10) | loop is lanes-only opt (hold 2), no top-level keys | app.js:6,10-11,809 | top-level `loop,loopGap` in card-share validate |
| share-label | link label | no config key | card-share.js (validate) | add `label` key |
| share-html-link | HTML-link clipboard, split button, 8,000 link limit | plain URL, 2000 warn | app.js:866-872; card-share.js tooLong | buildShareHtml; raise caps; drop warn |
| dock-summaries | (cleanup) hidden `acc-sum-*` spans keep refreshSummaries alive | summaries tied to accordions | app.js:832-851 | delete dock-summary/dock-state + refreshSummaries, then remove spans |

Count: 13. Inert stubs: disabled chips, seed lock, loop, label. Hidden `mode2` select kept (app.js reads it).

## 3. Separation-of-concerns smells
- app.js (60K) mixes DOM wiring + domain: seed rules app.js:714-718 (`seedFn()%1000000`), message dirtiness/apply 722-734, share assembly 853-872, config assembly 808-814, phase-duration edit UI + P math 669-692, counters text 749-756.
- Controls are looked up by fixed id (`$('t-crawl')`, `sw()` app.js:706-710) so markup cannot change without editing app.js; missing ids crash boot.
- app.js:69,662 `PP.derive` result mutates `LV.T` (UI state coupled to plan).
- motion-picklist.js:10-17 duplicates MotionPhases PARAMS ("Mirrors ... not exported") = domain ranges in UI file.
- layout-switch.js / dock*.js pure logic leaking into UI layer for deleted features.
- base.css:~60 `body.locked` hides by structure class, couples CSS to app state naming.

## 4. Guard ideas
- Dependency-direction check (dep-cruiser-style or grep test): `ui/*` may import logic, never the reverse; domain modules must not reference `document`/`$(`.
- Size/complexity cap on app.js (e.g. 400 lines) so domain code must move out.
- Test: every `$('id')` in JS exists in each page (added) -> forces id contract in one place; ideally replace by `data-ui` hooks.
- Lint ban on literal domain constants (ranges/caps) in UI files; require import from the module that owns them.
- Test that layout.html/CSS contain no `<script>` logic or inline JS handlers; CSS-only layout files.
- Rule: any `data-needs-logic` must be listed in a doc (grep test) so stubs can't linger silently.
