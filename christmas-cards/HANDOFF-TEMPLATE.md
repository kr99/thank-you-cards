# HANDOFF <slice> (<=25 lines; refresh in place, never append rounds)
State: <one line: done / in progress / blocked; HEAD or branch>
Next step: <one concrete action + who>
Open items: <bullets; each = question or owed check, with owner or agent>
Owner decisions (verbatim, dated; unquoted = not owner's):
- YYYY-MM-DD "<exact words>" -> <ADR/DECISIONS id it landed in>
Check: `node checks/run-all.mjs` (+ slow/manual checks and why not run)
Read first: <=5 paths; everything else = ask or grep, do not pre-load
Unconfirmed design choices: <one line each, labelled DESIGN not owner>
Known traps: <only non-obvious ones the code cannot show>

DO NOT WRITE (code/git/ADR already say it):
- what changed, files touched, line numbers, diffs, check pass counts (git diff / run-all show them)
- how it was edited (commands, scripts, Python/sed snippets)
- history: rounds, "was X now Y", who fixed what, review back-and-forth
- rationale already in docs/adr or DECISIONS-*.md (link the id instead)
- copies of paragraphs from other files (link them)
Lint: `node tools/ctx-lint.mjs`
