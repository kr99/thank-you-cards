# AGENT-BRIEF: reusable preamble, review checklist, read-list rules
Owner 2026-11-29: "Yes, adopt all of it EXCEPT reviewers can never be the same agent. Find another way to improve review. And a way to reduce context bloat per agent".

## 1. Preamble (paste atop every brief; <=15 lines)
```
Load honey skill (terse). Reply <=7 lines: changed paths, checks+pass counts, open items. No commit/push/publish.
Edit with the Edit tool; never python/sed to edit. Code is JS (.js/.mjs), no TS. Python only for `python3 -m http.server`.
Every test/measurement you write -> christmas-cards/checks/<name>.check.mjs (not /tmp), re-runnable by node. Extend existing check files; no throwaway prototypes.
Read ONLY the READ LIST below (files+line ranges). Read each once. Trust cited sections; do not re-read or open others unless a cited row is missing.
Do not read TIMELINE.md whole; use design/TIMELINE-CORE.md + cited appendix once split.
Token budget: ~<N>k context; stop and report if exceeded.
You are never the same agent as the author or any prior reviewer of this item.
READ LIST: <=4 files, with ranges.   TASK: <one line>.   OUTPUT FILE: <path>.
```

## 2. Reviewer rule (verbatim exception to adopt-all)
A reviewer is NEVER the same agent as the author, and never the same agent as a previous reviewer of that item (fresh each round).
Consequence: "merge implement+review+fix" means implement+fix only (same author fixes); review stays a separate fresh agent.

## 3. Review checklist (reviewer fills in its output file; reviewer starts from the diff + CHECKLIST rows, not history)
Line 1 verdict PASS|REVISE. Lens for this round: SPEC | STANDARDS | ADVERSARIAL (orchestrator sets; rotate each round).
1. Trace table: one row per spec/acceptance row: `row | code ref | check ref | verified how (ran/read)`. Missing code or check = [must].
2. Mutation test x2: break 2 behaviours (flip a condition, drop a guard) in a temp copy; confirm a check fails. Survived mutant = [must] (missing check). Revert; do not leave edits.
3. Ran: list commands run + counts. Round-2+ reviewer: read only prior findings file + delta diff + the failed rows.
4. NOT VERIFIED: explicit list of what was not checked (slow checks, devices, unread files). Empty list is a [must] defect in the review.
5. Findings tagged by severity: [must] = breaks spec row, privacy, or data loss, or a survived mutant; [should] = standards/clarity, logged not looped; [nit] = taste, never blocks.
6. Rounds capped: max 2 review rounds per slice (fresh reviewer each). After round 2 remaining [must] go to owner as one question; no round 3.
7. Owner-visible acceptance: last line `OWNER SEES: <one sentence of observable behaviour>`; orchestrator shows it to owner at publish.

## 4. Read-list rules
- Brief lists <=4 files with line ranges (`design/TIMELINE-CORE.md:1-120`), never a directory or "read all".
- Mechanical agents (edits, generated slices, reruns) = haiku/sonnet; critics, gap reviews = opus/sonnet. Orchestrator sets model.
- Per-step SLICE file `design/slices/TLn.md` (generated: rows from §4.2/§8.1 for that step + acceptance + checks) replaces whole handoff.
- Handoff between rounds = delta files: `*-IMPL-NOTES.md`, `*-FINDINGS.md` (prior findings + status fixed/declined); not full history.
- Cite sections, not line numbers, in prose; ranges only in READ LIST (regenerated per brief).
