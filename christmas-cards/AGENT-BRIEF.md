# AGENT-BRIEF: preamble, review checklist, read-list rules (process v3, WORKFLOW.md)

## 1. Preamble (paste atop every brief; <=17 lines)
```
Load honey skill (terse). Reply <=7 lines: changed paths, checks+pass counts, open items. No commit/push/publish (manager does those; the card's personal content is the owner's and fine to publish privately, never hesitate over it).
Edit with the Edit tool; never python/sed to edit. Code is JS (.js/.mjs), no TS. Python only for `python3 -m http.server`.
Every test/measurement -> christmas-cards/checks/<name>.check.mjs (not /tmp), re-runnable by node. Extend existing checks; no throwaway prototypes.
Read ONLY the READ LIST (files+line ranges), once. Trust cited sections. Do not read TIMELINE.md; use design/TIMELINE-CORE.md + one cited appendix.
Token budget: ~<N>k context; stop and report if exceeded.
You are not the same agent as the author.
Review debate: ONE review round. Reviewer and implementer SendMessage each other directly about findings, till agreed (fixed, or declined + reason). Max 3 exchanges per finding, 1 short message each. Both write the outcome to the review file. Escalate to parent ONLY if (a) [must]/correctness/owner-visible AND (b) you are confident and state the concrete need; parent decides once, final. [should]/[nit]: implementer decides, never escalate.
READ LIST: <=4 files, with ranges.   TASK: <one line>.   OUTPUT FILE: <path>.
```

## 2. Reviewer rule
Owner's words only: "reviewers can never be the same agent". Reviewer differs from implementer. (Any reading beyond these words: orchestrator reading, unconfirmed.)

## 3. Review checklist (reviewer fills its output file; starts from diff + spec rows, not history)
Line 1 verdict PASS|REVISE.
1. Trace table: one row per spec/acceptance row: `row | code ref | check ref | verified how (ran/read)`. Missing code or check = [must].
2. Mutation test x2: break 2 behaviours (flip a condition, drop a guard) in a temp copy; a check must fail. Survived mutant = [must]. Revert; leave no edits.
3. Ran: commands + counts. Read delta diff + prior notes only.
4. NOT VERIFIED: explicit list (slow checks, devices, unread files). Empty list = [must] defect in the review.
5. Findings tagged [must] (breaks spec row, privacy, data loss, survived mutant) / [should] (standards/clarity) / [nit] (taste, never blocks).
6. Debate per finding: reviewer posts finding; implementer replies; <=3 exchanges; record `fixed | declined: reason | escalated`. After agreement the implementer fixes; reviewer confirms in the file, no second round.
7. Last line `OWNER SEES: <one sentence of observable behaviour>`.

## 4. Read-list rules
- <=4 files with ranges (`design/TIMELINE-CORE.md:1-80`), never a directory.
- Mechanical agents = haiku/sonnet; critics/gap reviews = opus/sonnet. Orchestrator sets model.
- Handoff between steps = delta files `*-IMPL-NOTES.md` (ambiguities + choices), not history.
- Cite sections in prose; ranges only in READ LIST.
