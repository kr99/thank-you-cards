# ADR lint baseline (2026-11-20)

Run: `node scripts/adr-lint.mjs` (exit 1 on violation). Per-rule: `node scripts/adr-lint.mjs --counts`.
Self-test: `node --test scripts/adr-lint.test.mjs` (24/24 pass).
Scope: `v2/**` (not `v2/tools/`) and `plans/timeline-design/**` code files (js, jsx, mjs, cjs, html, css) + `docs/adr/*.md` names and Status. v1 (supported, own folder) and other plans are exempt.
Session 3 change: scope added `plans/timeline-design/` code. Before 607, after 657 (+50, all in timeline-design: TERM-GANTT 3, TERM-PHASE and others).

| Rule | ADR | Violations |
|---|---|---|
| TERM-CUBE | 0015 | 145 |
| TERM-PARALLAX | 0010 | 37 |
| TERM-GANTT | 0031 | 3 |
| TERM-PHASE | 0001 | 316 |
| TERM-SLIDE-LANES | glossary Sliding rows | 63 |
| TERM-BLUR-EFFECT | effect-states | 0 |
| TERM-LANE-STATE | state per Message | 1 |
| GLOSSARY-AVOID-ALIAS | glossary Append zone | 22 |
| GLOSSARY-AVOID-CHIPTYPE | glossary Effect | 0 |
| GLOSSARY-AVOID-SHARE | glossary Link limit | 0 |
| EFFECT-UNKNOWN | effect-states | 65 |
| LINE-300 | 0013 | 5 |
| ADR-NAME-SEMANTIC | 0013 | 0 |
| ADR-NAME-GENERIC | 0014 | 1 |
| ADR-NUMBER-UNIQUE | index | 0 |
| ADR-STATUS | index | 0 |
| **Total** | | **658** |

Refactor to-do = this table. Zero-count rules are only as good as their patterns; see edge cases in the lint commit message and `scripts/adr-lint/rules.mjs`.
