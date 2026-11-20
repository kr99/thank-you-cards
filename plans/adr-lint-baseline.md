# ADR lint baseline (2026-11-20)

Run: `node scripts/adr-lint.mjs` (exit 1 on violation). Per-rule: `node scripts/adr-lint.mjs --counts`.
Self-test: `node --test scripts/adr-lint.test.mjs` (23/23 pass).
Scope: `v2/**` (not `v2/tools/`) code files (js, jsx, mjs, cjs, html, css) + `docs/adr/*.md` names and Status. v1 (supported, own folder) and `plans/` (incl. temporary timeline-design) are exempt.
Session 3 change (user 2026-11-20): `plans/timeline-design/` removed from scope. Before 658, after 608 (-50).
Session 4: docs/adr renamed 0014-snapping to a semantic label (608 -> 607); docs/adr now 0 violations.

| Rule | ADR | Violations |
|---|---|---|
| TERM-CUBE | 0015 | 144 |
| TERM-PARALLAX | 0010 | 34 |
| TERM-GANTT | 0031 | 0 |
| TERM-PHASE | 0001 | 311 |
| TERM-SLIDE-LANES | glossary Sliding rows | 33 |
| TERM-BLUR-EFFECT | effect-states | 0 |
| TERM-LANE-STATE | state per Message | 1 |
| GLOSSARY-AVOID-ALIAS | glossary Append zone | 22 |
| GLOSSARY-AVOID-CHIPTYPE | glossary Effect | 0 |
| GLOSSARY-AVOID-SHARE | glossary Link limit | 0 |
| EFFECT-UNKNOWN | effect-states | 58 |
| LINE-300 | 0013 | 4 |
| ADR-NAME-SEMANTIC | 0013 | 0 |
| ADR-NAME-GENERIC | 0014 | 0 |
| ADR-NUMBER-UNIQUE | index | 0 |
| ADR-STATUS | index | 0 |
| **Total** | | **607** |

Refactor to-do = this table. Zero-count rules are only as good as their patterns; see edge cases in the lint commit message and `scripts/adr-lint/rules.mjs`.
