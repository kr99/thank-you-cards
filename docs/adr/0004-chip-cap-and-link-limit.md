# 16-Chip cap across both Lanes, 8,000-character link limit, no key abbreviation yet

Status: accepted

The Timeline allows at most 16 Chips total (`MAX_CHIPS`, both Lanes combined), because the whole config must fit in a shareable URL. The limit is 8,000 characters and the old 2,000-character warning is removed. We chose not to abbreviate wire property names up front: a test serializes a large realistic config and checks it against 8,000, and a 1-2 letter translation layer is added only if that test fails. Abbreviating from the start was rejected as premature complexity.

Source: `plans/timeline-design/DESIGN.md` invariant 6 and "Link limit"; `plans/layout-decisions.html` "Share" section (8,000 limit, conditional translation layer); `v2/GLOSSARY.md` (Link limit); commit `127213e` (layout decisions record).
