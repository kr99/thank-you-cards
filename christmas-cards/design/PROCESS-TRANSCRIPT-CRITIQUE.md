# Process critique from real transcripts (2026-11-29)

Method: read the subagent transcripts (JSONL) and the orchestrator transcript, not summaries.
- Subagents: `/root/.claude/projects/-home-user-thank-you-cards/d9c943a6-789a-5cd0-bd18-ae0ce2f54b7e/subagents/agent-<id>.jsonl` (49 agents, all counted for tool calls and tokens; about 12 read in detail).
- Orchestrator: `/root/.claude/projects/-home-user-thank-you-cards/d9c943a6-789a-5cd0-bd18-ae0ce2f54b7e.jsonl` (1827 lines; 57 Agent calls; line numbers below are its lines).
- "tokens" = sum over every model turn of the context read (cached or not) plus output, from each file's `usage` fields. It is a cost proxy, not a bill.

## 1. Python then redo in JS? Half true, and not how it looks

Owner worry: agents build things in Python to test, then rebuild in TypeScript.
- TypeScript: none. `git ls-files` shows no `.ts`/`.tsx`. Repo code is `.js` and `.mjs`. Nothing was rebuilt in TS.
- Throwaway Python tests: none found in the agents I read. Every test or measurement an agent wrote was Node (`.mjs` or `.js`) with Playwright or jsdom. So the owner's reading is wrong on the facts.
- What Python was used for: 68 Python calls in 49 subagents (my count, regex on Bash commands). About 60 are `python3 - <<EOF ... s.replace(a,b) ... assert s.count(a)==1` used as a string-replace editor on a file. This is the Edit tool done by hand. Examples:
  - TL4 implementer `agent-a3bdbb838349ee57a.jsonl` lines 82-133: 18 Python edits of repo source (`public/trigger-core.js`, `motion.js`, `map.js`, `card.js`, `base.css`, `checks/core.check.mjs`, `checks/smoke-v4.mjs`).
  - TL2b implementer `agent-a427be0677a29540e.jsonl` lines 41-56: 5 of them.
  - Designers edit `design/TIMELINE.md` this way every round (e.g. `agent-a08780ee010b7e734.jsonl` line 30).
- The rest: transcript digging (`agent-ad00c474d4279207d.jsonl` line 24, reading `.jsonl` files), the `copy/` generator (`agent-a84fcc6861ca3f331.jsonl` line 31), and a few `python3 -m http.server` for serving (not counted).
- One real Python analysis file is committed: `christmas-cards/checks/fixtures/three-card/kit-parity-metric.py` (PIL pixel stats). It is the only `.py` in git. It is a measurement left out of the JS checks and cannot run in the same harness. Low cost, but it breaks the "JS only" rule.
- Why it looks like waste: Python used as an editor is noisy, error-prone (quoting inside heredocs, `assert` failures) and hides edits from the Edit tool's diff. That is style waste, not duplicate work.

## 2. What was NOT saved as a reusable check

- Machine-height measurement: `agent-a47459634c63932d4.jsonl` line 44 wrote `m.js` to `/tmp/claude-0/s/m.js` (output `/tmp/claude-0/s/out.json`), ran it once (line 47, 23:14 to 23:21, about 7 minutes), then post-processed with Python. Only the prose table `christmas-cards/design/MACHINE-HEIGHTS.md` is kept. The numbers will go stale as machines change and nobody can re-run them. This is the clearest miss. It should be `checks/machine-heights.mjs`, with the table generated from it.
- TL3 prototype: `agent-a384ccf14341a2110.jsonl` lines 30-36 built `christmas-cards/prototypes/tl3/` with `run.mjs`. It was killed mid-work; `christmas-cards/prototypes/` does not exist now and there is no `design/TL3-FINDINGS.md`. The brief itself said "THROWAWAY" (line 1: "You build TL3: a THROWAWAY prototype"). Cost 875k context tokens and 10k output for nothing kept. The scroll-snap/Release logic it probed is what a check on `trigger-core.js` should cover.
- `/tmp/A.orig.mjs` (a backup used by `agent-a8842536...` line 36) lives outside the repo; harmless but shows the habit of working in `/tmp`.
- Scratch Python for design edits (`/tmp/ed.py`, `scratchpad/r4.py`, `/tmp/claude-0/r11.py`) is not saved; fine, since it is only editing.
- Saved well: the implementers do save checks. `christmas-cards/checks/` has 37 files (`trigger-core.check.mjs` 49 checks, `timeline-director.check.mjs`, `timeline-invariants.check.mjs`, `smoke-v4.mjs`). So the owner's "not saving tests" is true for measurements and prototypes, not for code behaviour.

## 3. Wasted tokens (49 subagents: about 99M context tokens read, 1.09M output)

- Design loop on one doc: `christmas-cards/design/TIMELINE.md` is 54 KB (about 14k tokens). 13 designer rounds (r1 to r13) plus 13 critic rounds (R2..R13 files are 4-10 KB each, `design/TIMELINE-CRITIQUE-R*.md`), plus an audit, a gap review (`agent-a33bb870db803a761`, 2.6M), and a fact-check (`agent-a1dd0f5f56e13750f`, 3.2M, 17 tools). Typical designer or critic agent: 7-14 tool calls, 0.7-2.2M tokens read. Together about 40% of all tokens.
- Rounds that changed little: r8 was "small" (`agent-a08780ee010b7e734`, brief line 1: "revision round 8, small"); R12 and R13 critiques are 4.8 KB and 4.2 KB. R10 `adb303dccb24f0050` verdict "REVISE" came with one owner-level must (Q2 default) but also nits like "the 'Equivalent' line is wrong" and "cfg keys are scattered" (wording/placement). The R13 must (breakAway rule contradicts itself) was real. Judgement: rounds 2-7 found real structural holes; rounds 9-13 mostly polished a design that was already enough to implement.
- Re-reading big files: nearly every agent opens `TIMELINE.md`, `HANDOFF-TIMELINE.md`, `trigger-core.js` and the checks file fresh. Per-agent counts of reads/greps of TIMELINE.md: designers 4-8, critics 1-7, implementers 3-9 (TL4 9, TL2 7). The TL2b implementer `agent-a427be0677a29540e.jsonl` lines 26-29 `cat`s `trigger-core.js` and `trigger-core.check.mjs` twice within 4 seconds (duplicate read).
- Biggest single agent: TL4 `agent-a3bdbb838349ee57a.jsonl`: 55 tool calls, 19.4M context, 129k output. Not the brief's fault alone: 18 Python source edits plus 10 node runs, every turn re-reading a growing context.
- Duplicate runs: three agents re-ran the same "failed checks" set in sequence (orchestrator lines 638, 681, 720: "Rerun six failed checks", "Run PR1 privacy check", "Recreate copy/ and rerun checks"). The `copy/` dir was missing because it is generated; the harness should create it itself.
- Process-about-process: `agent-a7c2fdfb9a7ce9cc7` (ask-matt, 973k), `agent-accf17aa45f24ef1a` (correct process doc, 627k), `agent-ad00c474d4279207d` (find owner answers in transcripts, 668k), and this critique. About 2.5M tokens spent on how to work rather than the card.
- Cheap and good: the code-review axes `agent-a54ffd4f7869f43cd` and `agent-ad2c241d6cd900da0` (2 tool calls each, 138k each). The best cost/value agents in the set.

## 4. Brief quality: what the orchestrator did wrong

Briefs are 340-3788 characters (orchestrator lines 101-1811). Length is not the problem; content is.
1. No test rule. The briefs say "Run ... checks" but never "save new tests as checks/*.mjs". The measurer brief (line 1399) says "MEASURE, don't guess ... with Playwright" and "Write results to design/MACHINE-HEIGHTS.md", so the agent saved only prose. My fault, not the agent's.
2. No edit-tool rule. Nothing says "use Edit, not Python heredocs". Agents copied the pattern from each other's earlier output.
3. Ordered a throwaway on purpose (line 1607). A "throwaway prototype" is by definition unsaved. Pay once for a check instead.
4. Fresh agent per round with a file list. Each brief names 6-10 files "Read ..." (e.g. line 1565 names 9), so every agent loads about 100 KB of text. A 1-page "state of play" per round would cost less than the re-reads.
5. Serial micro-steps: designer r(n), critic R(n), TL1 implement, review, fix, re-review (lines 846-1010), then replace-checks, review, fix, re-review (1068-1101). Each step is one agent, so the same context is rebuilt 4 times. Answer to "split too small?": yes for review/fix/re-review chains, and "Opus gap review"/"fact-check" on docs nobody had built yet.
6. Over-design before evidence: 13 design revisions before one line of the Trigger core existed. The code review and measurement (heights, line 1399) then changed the design anyway (usable view, Q2). Measure first, design second.
7. Fresh-critic rule ("not earlier critics") forces a new agent to rediscover the doc each time. It protects against bias but costs about 1M tokens a round.

## 5. Fixes (8, each with cost and evidence)

1. Save every measurement as `checks/*.mjs`. Evidence: `/tmp/claude-0/s/m.js` lost, `MACHINE-HEIGHTS.md` is a one-off. Cost: about 10 minutes of agent time; saves a 7-minute re-measure.
2. Edit with the Edit tool, never `python3 - <<EOF`. Evidence: about 60 of 68 Python calls (`a3bdbb83` lines 82-133). Cost: none; cuts quoting failures and gives readable diffs.
3. Python only for `http.server`. Ban new `.py` files; port `checks/fixtures/three-card/kit-parity-metric.py` to `.mjs` (pngjs or sharp) when next touched.
4. No "throwaway prototype" briefs. Ask for a `checks/*.mjs` that exercises the real file. Evidence: TL3 killed, 875k tokens, nothing kept.
5. Cap design at 3 revise/critique rounds, then build and let the checks argue. Evidence: R10-R13 critiques are 4-8 KB and mostly polish; each round about 1.2-2.2M tokens for designer plus critic.
6. Merge implement + review + fix into one agent plus one cheap diff review (the Standards/Spec pair costs 138k each). Evidence: lines 846-1010 and 1068-1101 chained 8 agents.
7. Give each agent a half-page `STATE.md` (current round, section pointers, open musts) instead of "Read these 9 files". Evidence: 4-9 reads of the 54 KB `TIMELINE.md` per agent; about 14k tokens each. Also tell agents to read by section (`sed -n`), and never `cat` a file twice.
8. Harness creates `copy/` itself and runs all checks with one command (`checks/run-all.mjs`). Evidence: three agents spent on reruns (lines 638, 681, 720).

## Agent brief preamble (paste at the top of every brief)

```
Load honey skill (terse). Reply <=7 lines. No commit, push or publish.
Edit files with the Edit tool; never python/sed one-liners to edit.
Repo code is JS (.js/.mjs), no TypeScript. Python only for `python3 -m http.server`.
Every test or measurement you write is saved as christmas-cards/checks/<name>.check.mjs (not /tmp), re-runnable with `node`.
Prefer extending an existing check file over a new one; no throwaway prototypes.
Read files once, by section (sed -n / Read offset), never the whole 54 KB TIMELINE.md.
Start from christmas-cards/design/STATE.md; do not re-read what it summarises.
Report: what changed (paths), checks run + pass counts, open items.
```

## Honest summary
No TS and no throwaway Python tests; Python is a clumsy editor. Real losses: unsaved measurement and prototype, 13 design rounds before code, serial review chains, and 14k-token re-reads. The briefs (mine) caused most of it by omission.
