PASS
Reviewer R2 (fresh). Ran gears-svg (all pass), director 25/25, invariants 6/6, still 4/4, publish 4/4. Mutations: meshPhase zeroed -> gears-svg 3 FAIL; DT_MAX clamp removed -> invariants 1 FAIL, director 1 FAIL. Restored; git status clean, git diff public empty.

Equivalence: gears-svg checks 1,2,4,5,7,24,25,26 are verbatim from A.check (v2 import removed). Check 6 changed from ">= v2 ratio" to absolute WCAG AA 4.5; passes, stricter-or-equal in intent, and v2/card.css is no longer a baseline. Director half covered by invariants/still (R1 verified).
Dropped, truly obsolete: check 3 (gearPts == v2/mech.js; v2 has no reader), check 8 (romanDial export guard; backdrop.check.mjs keeps its own CLOCKS/romanDial regex).
Dead code/dangling refs: none in code/checks; A.check/toggle-smoke only named in header comments of replacements and in historical docs. HANDOFF line updated accurately (6/6 count correct).
Answers' claims: all verified true (baseline want trimmed to 6 and asserted, dt clamp test, then-not-run assertion).

[nit] gears-svg check 1 note string still says "CFG trains are sample-only until C, D, G add theirs" (stale-ish wording); trim or leave.
[nit] SAMPLES names say "v2 margin train"/"v2 station pair"; just labels, rename optional.
[nit] check 6 threshold 4.5 is a new bar not an equivalent; fine and passing.
