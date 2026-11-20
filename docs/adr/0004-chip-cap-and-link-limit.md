# 16-Chip cap across both Lanes, 8,000-character link limit, no key abbreviation yet

Status: accepted

The Timeline allows at most 16 Chips total (`MAX_CHIPS`, both Lanes combined). The 16 is an inherited constant, not a measured limit: it is ChipPlan's `MAX_TAGS = 16`, introduced in commit `8782b3d` (2026-11-10), and carried into `timeline-rules.js` as "was ChipPlan MAX_TAGS". No URL-size measurement supports it. The only measured-size number is the 8,000-character link limit, which the config must fit within. The 2,000-character warning is still in code (`v2/card-share.js` `tooLong`) and is planned for removal. We chose not to abbreviate wire property names up front: a planned test will serialize a large realistic config and check it against 8,000, and a 1-2 letter translation layer is added only if that test fails. That test does not yet exist in the repo. Abbreviating from the start was rejected as premature complexity.

Source: `plans/timeline-design/DESIGN.md` invariant 6 and "ChipPlan absorbed" table; `plans/timeline-design/timeline-rules.js:7`; `v2/chip-plan.js:10` (`MAX_TAGS = 16`); `plans/layout-decisions.html` "Share" section (8,000 limit, conditional translation layer); `v2/GLOSSARY.md` (Link limit); commit `127213e` (layout decisions record).
