# Zero-count lint rules check (2026-11-20)

Scope scanned: v2/, docs/adr, plans/timeline-design. Term rules scan code files only (CODE_SCOPE), not .md.

| rule | verdict | evidence | fix |
|---|---|---|---|
| TERM-BLUR-EFFECT | clean | only `blur` hits are v2 bg bool (config.js:20, card-share.js:14, app.js:55/710/802); no `kind:'blur'` | none |
| TERM-LANE-STATE | UNDER-MATCH | `P.getLaneState` v2/slide-lanes.js:436 missed: leading `\b` fails on camelCase | dropped `\b`, added `_?`; now 1 hit; test added |
| GLOSSARY-AVOID-CHIPTYPE | clean (pattern widened) | only hits in .md (GLOSSARY.md:40, ADR 0031:7), not code scope; `chipType` form was unmatched | `chip[ _-]?types?`; test added |
| GLOSSARY-AVOID-SHARE | clean (pattern widened) | only GLOSSARY.md:90 (.md, out of scope); `shareBudget` form unmatched | `share[ _-]?budget`; test added |
| ADR-NAME-SEMANTIC | clean | all 36 files match NNNN-kebab.md | none |
| ADR-NUMBER-UNIQUE | clean | 0001-0038, no dups (0029/0030 gap = ledger) | none |
| ADR-STATUS | clean | 36/36 files have `Status:` line | none |

Note: HISTORY_ALLOW (`was|never|rename...`) exempts whole lines; possible over-exemption, not tested.
Baseline total 657 -> 658; tests 24/24.
