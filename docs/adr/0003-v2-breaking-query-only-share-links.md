# v2 is a breaking rewrite: v1 frozen at repo root, v2 in `v2/`, query-only share params

Status: accepted

v1 stays frozen at the repo root (equal to `origin/main`) and the new card lives in `v2/`. v2 reads query params only (`?c=`, `?clean=1`, `?debug=1`, `?reduced=1`; hash ignored), and old share links are not supported, with no migration. Keeping old links working is not in the record; the rationale is the "no migration" line only.

Source: commit `5e2d786` (split frozen v1 and `v2/`), commit `17b2b79` (query-only params); `plans/layout-decisions.html` "Version" section ("no backward compatibility with old share links, no migration"); transcript `~/.claude/projects/C--projects-thank-you-cards/abc0d1bd-b58d-4eb0-9b97-78ce73ba83e7.jsonl` line 80.
