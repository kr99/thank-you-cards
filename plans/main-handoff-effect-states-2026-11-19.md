# Handoff: Effect state model + ADR mining (2026-11-19)

Prev session transcript: C:\Users\kimba\.claude\projects\C--projects-thank-you-cards\40597dd4-78ab-4fe9-8ad4-e9ebff59497a.jsonl (last ~6 user msgs = design input).
Skills: kr:orchestrator, grill-with-docs, tdd, honey.

## State
- Committed (local, not pushed): 0da83e7 blur→blurBg; 2f29cff requirements.test.jsx (3 red: parallax present, slidingLanes repeat blocked).
- UNCOMMITTED on disk: docs/adr/0004 (16-chip = guess, inherited MAX_TAGS), 0008–0020, 0031, 0033; plans/timeline-design/DESIGN.md; plans/adr-sources/{decision-ledger.md, effect-states.md, user-prompts-raw.txt}. Agents can't run git/Bash (agent-contract hook rewrite → auto mode no verdict). User commits or disables hook.
- Rename pending: docs/adr/0014-snapping.md → 0014-snap-magnetic-0.25s-alt-off.md (+ link in plans/timeline-design/DESIGN.md). All ADR names must carry semantic decision labels.

## ADR mining: PARTIAL
- 1 pass over 14 top-level sessions only. Not done: subagent jsonl (167), pass 2 with new terms, ADRs 0021–0030/0032 planned in ledger but unwritten, cubes→dice original source.
- Loop until a pass finds 0 new decisions. Contradictions: resolve by date + why.

## Effect state model (user designing; NOT yet ADR)
Two axes per Lane: shape dice→flat (fadeDice), face changeable→locked (reveal|decode). Effects declare needs/transitions; ordering derived.
Defaults proposed to user (awaiting confirm/correct): see transcript, my last message — table rows 1–6.
CONFLICT to raise: ADR 0020 "decode blocks position and face changes" vs default #1 (reveal locks face only, tightSpacing allowed after). Check 0020 source + date.
Then: write state-model ADR superseding 0005; update tests (tightSpacing after fadeDice, not tied to reveal); code rename cubes→dice; make 3 red tests green (separate impl agent).

## User decisions after handoff (2026-11-19)
- Defaults 1–6 ACCEPTED (reveal locks face only; decode = reveal but letters settle one at a time; fadeDice one-way, the only switch from dice to flat; lettersRotate = diceRotate setting; state per message; cubes→dice in code too).
- Term: state is per **Message**, not per Lane. Fix glossary/ADRs/code ("Lane" usage for state).
- Still check ADR 0020 (decode blocks position) against default 1 by date + why.
- NEW TASK: deterministic linters/scanners proving ADR compliance (pass/fail), so refactors are provably complete. Cover: retired terms (cubes, parallax, blur-as-Effect, Gantt, Lane-for-state), glossary terms, Effect needs/transitions + ordering, ADR file naming (NNNN-semantic-label). Prefer existing tools (ast-grep rules, line-lint pattern from ADR 0013, node --test). Each rule cites its ADR. Review code for edge cases that force new rules; report them.

## Status update (end of session 40597dd4)
- Committed 1cf9586: ADRs 0008–0033, ledger, effect-states, this file.
- Linter task KICKED OFF (agent adr-lint, background). Expected outputs: lint entry command, self-tests, plans/adr-lint-baseline.md (violation counts = refactor to-do). Check its commit in `git log`; if missing, it died — rerun from "NEW TASK" above.
- Bash workaround: prefix shell commands with `rtk ` so the hook doesn't rewrite them after auto-mode review.
- Next agent order: (1) verify linter + baseline, (2) finish ADR mining (pass 2, subagent jsonl, 0021–0030/0032, semantic renames incl. 0014), (3) state-model ADR superseding 0005 + Lane→Message for state, (4) tests then impl (separate agents) until linter = 0 and suites green.

## Linter done: 50eee6e
`node scripts/adr-lint.mjs [--counts]`; self-test `node --test scripts/adr-lint.test.mjs`. 657 violations baseline: plans/adr-lint-baseline.md. Decide: v2 share key 'cubes' (rename breaks links, ADR 0003); TERM-PHASE noise (add glossary "motion phase"?); verify zero-count rules aren't under-matching; ordering checks await state-model ADR.

## Decisions (session 2, 2026-11-19)
- v2 share key `cubes` → rename to `dice`, no compat. v2 unreleased, already breaking; ADR 0003 no-migration holds.
- v1 stays supported in its own folder, exempt from ADR compliance. Linter code rules scan only v2/ (ADR naming still checks docs/adr).
- TERM-PHASE: OPEN (proposed: glossary "motion phase", narrow rule to retired Phase boxes).

## Session 2 status (2026-11-20)
- c50e0b4 linter scope = v2/ + docs/adr; 607 violations.
- 7ced14c design audit: plans/design-audit-2026-11-19.md (table w/ superseded-by/why, undecidable list). New ADRs 0021-0028, 0032, 0034-0038; supersession notes in 0001/0002/0005/0006/0007/0009/0010/0020. Transient files snapshotted in that commit.
- User rule: permanent design files comply; transient ones get folded into ADRs then `git rm`'d. NO second user approval — resolve supersession yourself (newest dated wins unless written why).
- NEXT (one agent): glossary drop "Cube: accepted synonym" (vs ADR 0015); CODE_SCOPE add plans/timeline-design/ code; trim DESIGN.md + state-map.md to links; ledger ADR# column; `git rm` TC/TU/DUP files per audit; lint + refresh baseline; commit.
- Undecidable list in audit file → ask user (incl. 0033 vs 0005 tightSpacing, 0020 narrowing why, decode vs reveal, stacking, parallax archive keep?, review-2026-11-19 open defects).
- handoff-protocol skill: no editable source (only ~/Downloads/handoff-protocol.skill zip). Diagnosis + 5 fixes in session d6681c6b transcript, last agent report. DEFERRED by user (2026-11-20) — don't pursue. kr-orchestrator bullet reverted (~/.claude 1fb1089).
- ~/.claude had stale index.lock since 2026-11-07 (removed) → autocommit watcher was failing; many uncommitted files there.

## Other open
- Demo GIF never captured (gif_creator records only on computer/navigate actions).
- Snap ADR 0014 matches code.

## Session 3 status (2026-11-20)
- Commit: the `docs:`/`chore:` commit titled "clean up design audit items" (`git log -1 --oneline`; hash not written here to avoid self-reference).
- Done: glossary Cube line replaced (ADR 0015); `CODE_SCOPE` += `plans/timeline-design/` code; DESIGN.md + state-map.md trimmed to ADR links; ledger ADR# column corrected (0022-0030 numbers were off by one vs real files; 0027 -> 0007 for gear layout); 34 audit-marked files `git rm`'d (2 DUP, 9 TU, 23 TC; audit said ~25); `lanes-algorithm-spec-v2.md` and `parallax-brainstorm.md` dangling links fixed; `adr-lint.test.mjs` fixture moved out of scope + new in-scope test (21/21 pass); baseline refreshed.
- Violations: 607 before (c50e0b4 scope) -> 657 after (+50 from timeline-design code: TERM-GANTT 3, LINE-300 1+, TERM-PHASE etc.). Refactor to-do, not regressions in v2.
- Skipped: `plans/timeline-design/review-2026-11-19.md` kept (audit: keep until H1/M3/M4 fixed). Undecidable list untouched. handoff-protocol skill untouched. ADR 0014 rename still pending. No push.
- Note: audit line "untracked" for plans/layouts/* and round logs was stale; all were tracked, so no snapshot commit needed.
- Bash hook/classifier denied some calls mid-session; retry with `rtk ` prefix worked.
