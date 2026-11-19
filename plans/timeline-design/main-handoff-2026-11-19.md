# main-handoff-2026-11-19 — timeline: player + component

Supersedes: `plans/main-handoff-2026-11-05.md` (stale).
Decisions: [state-map.md](state-map.md) CONFIRMED block = source of truth. Glossary: `v2/GLOSSARY.md`.
User prompts verbatim: `C:\Users\kimba\.claude\projects\C--projects-thank-you-cards\e6e17395-1152-4258-be25-a6c54306c071.jsonl`

## Done
| commit | what |
|---|---|
| 871f942 | decisions confirmed (snap 0.25s, no zoom) |
| bf40547 | timeline.js + timeline-rules.js (+ snap()) |
| 2d49171 | snap.test.js real tests |
Status: `node --test plans/timeline-design/*.test.js` → 45 pass / 0 fail / 23 todo. `cd v2 && node --test test/*.test.js` → 242 pass.

## Remaining — 2 parallel slices
**S1 player** (node:test, no deps)
1. test-writer: `player.test.js` 23 todo → real tests (names terse: `<verb> <part> <from→to> / <result>`). Commit. Tests now LOCKED.
2. implementer (different agent): pure player; input = exact timeline data object, fake clock. Reuse/extend `v2/lanes-player.js` `createPlayer` if it fits. Must not edit locked tests.

**S2 component** (React island, Vite, shadcn chrome, vitest + RTL + happy-dom)
1. scaffold: package.json/Vite/vitest in island dir only; other ~25 classic `<script>` tags untouched; GH Actions Pages deploy (`base: '/<repo>/'`).
2. test-writer: `component.stub.test.jsx` 28 it.todo → real tests. Lock.
3. implementer: thin component; pointer math stays in pure timeline fns (snap/drag/resize), component only wires.

## Rules
- Test writer ≠ implementer; locked tests not edited. Test/decision conflict → stop, report.
- Commit after every agent round. Minimum viable model (haiku trivial, sonnet impl).
- Replies ≤150 words; details via file path or command.
- Orchestrator hands off at ~110k context: update this file, terminate.

## Resume (new manager session)
An orchestrator (Sonnet, background) was launched 2026-11-19 on S1+S2; its report goes to the old session only.
1. `git log --oneline -15` + this file's Done/Status → what landed.
2. Re-run both test commands above (+ vitest if scaffolded).
3. Orchestrator still running? Check the Code tab sidebar/linked sessions first; don't launch a duplicate until it is confirmed stopped.
4. Resume: spawn a new orchestrator (skill `kr-orchestrator`) pointing at this file. Expect agent-contract hook to reject first Agent call; retry exact input.

## Open
- Unknown author of pre-existing `snap()` + snap tests in working tree (now committed). Check other sessions/autocommit watcher before assuming.
- Untracked `plans/layouts/design-1..5.md`, 8 `worktree-agent-*` branches: not this scope.

## Resume 2026-11-19 (round 2) — state found
- Landed: 667d6c8 player tests LOCKED; df858af component scaffold.
- BROKEN: `node --test plans/timeline-design/*.test.js` → `require is not defined in ES module scope` (scaffold package.json `"type":"module"`). Fix first, prefer scaffold-side (e.g. vite/vitest configs → .mjs, drop type:module); don't edit locked tests.
- `.github/workflows/pages.yml`: 5 actions still tag-pinned → pin to full SHA (look up via `gh api`), version in comment.
- Remaining: S1.2 player impl; S2.2 component tests (lock); S2.3 component impl.

## Round 2 result (orchestrator, STOPPED on test conflicts)
- e9a1b74 ESM fix; e8c0230 SHA-pinned actions; 2dba230 component tests locked (28).
- WIP (uncommitted-by-agents, committed as wip): player.js (67 pass/1 fail), src/Timeline.jsx + vitest.setup.js cleanup (27/1).
- CONFLICT 1: player.test.js:95 "seek forward past chip→3s" expects t=3, total=2; contradicts "seek past end→99s clamps cardTotal". Fix test (3→2?) or decide.
- CONFLICT 2: component.test.jsx:155 "confirm rebase" expects b 3→2 after -1; previewRebase (shift=-start) gives b=4. Fix test or model.
- component.test.jsx contract (props/testids) was invented by test writer: review.
- Untracked plans/timeline-design/.vitest/ (gitignored now).

## Round 3 (2026-11-19) — next manager start here
- 52c0e24: 2 locked tests fixed (user-approved): seek clamps to total; rebase shifts all +1. node:test 68/68, vitest 28/28.
- Review: review-2026-11-19.md (0C/2H/5M/10L). HIGH: no remove-chip UI; pages.yml CI runs vitest only (add node --test).
- Browser test BLOCKED: browser-test-2026-11-19.md. Vite dev serves timeline.js/timeline-rules.js/player.js (UMD/CJS) as ESM → no default export. src/main.jsx mount edit is UNCOMMITTED.
- Next: (1) fix dev-server CJS interop (vite.config.mjs CJS handling or ESM conversion; keep node --test passing), commit main.jsx mount; (2) re-run browser test; (3) remove-chip: test-writer then implementer; (4) CI gate node tests; (5) MEDIUMs.

- ESM fix: timeline.js/timeline-rules.js/player.js now ESM named exports; timeline.js also `export default` (self-import) only for locked component.test.jsx; vite.config.mjs `umd-as-esm` plugin wraps classic v2/motion-phases.js.
- Verified: node --test 68/0, vitest 28/0, vite build ok, v2 242/0, dev server (5201) renders with main.jsx mount, 0 console errors.
- Open: tests still `require` (works via Node 24 require(esm)); ESM test conversion + `"type":"module"` + dropping default export pending user-approved commit.

## Round 4 (2026-11-19) — next manager start here
- ab21080 tests ESM + type:module + default export dropped (no assertion changes). ecc2413 browser run 2: [browser-test-2026-11-19-r2.md](browser-test-2026-11-19-r2.md) 6 pass / 2 unit-only. node 68/0, vitest 28/0, v2 242/0, vite build ok.
- Chrome GIF (logic only, unstyled): ~/Downloads/timeline-demo-2026-11-19.gif. Dev server: `.claude/launch.json` "timeline" :5179.
- User verdict: "this is a text interface, not a ui. I want the actual ui". Rule now: user may change assertions if intent kept ("compatible, modern ts/js, that all works coherently, PERIOD").
- FOUND design: `plans/layout-decisions.html` (approved 2026-11-10, "go with it": transcript 58c1a8fa-2803-4138-812c-9bbbf16c6572.jsonl line 119) + gantt change in same msg: one ROW PER CHIP, aligned editable start box at row left, slider track, chip slides on it, right padding for "after" drops; each lane's message input LEFT of its lane; palette of +chip buttons (max 16); negative start → rebase confirm. Card on top (Replay, gear → settings drawer TEXT|BACKGROUND|SHARE; Loop lives there).
- USER DECISION (this session): "Gantt + keep playhead" → approved gantt rows AND keep ruler + playhead + play/pause.
- Current Timeline.jsx = row per LANE, 0 className → restructure + style (Tailwind/shadcn installed). component.test.jsx testids may change (keep intent).
- Next: (1) test-writer updates component tests for gantt rows; (2) implementer builds styled UI; (3) browser verify + Chrome GIF of styled UI; then old Next items (remove-chip, CI node tests, MEDIUMs).
