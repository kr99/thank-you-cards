# HANDOFF-TIMELINE: TimelineDirector build (orchestrator). Refreshed 2026-11-30. Docs only; paths relative to christmas-cards/.
Design: design/TIMELINE-CORE.md (+ appendices A-E; TIMELINE.md = index). Decisions + owner quotes: design/DECISIONS-TIMELINE.md. Glossary: CONTEXT.md. ADRs: docs/adr/0001-0008. Older paused-card handoff: HANDOFF.md.
Manager rule: ask owner only for OWNER-level items (visible behaviour, glossary). Record design choices as unconfirmed. Never relay an owner word you cannot quote.

## 1. State
- TL1 done: public/timeline.js; checks/timeline-director.check.mjs 25/25; timeline-invariants 6/6; timeline-still 4/4. Notes: design/TL1-IMPL-NOTES.md.
- TL2 + TL2b done: public/trigger-core.js; checks/trigger-core.check.mjs 49 checks. Notes: design/TL2-IMPL-NOTES.md.
- TL3 dropped. Owner: "I don't think we need a prototype. Don't we already have one?" Snap tested in real card behind `html.snap` (`?snap`), default OFF. Device feel (390x844 portrait, PageDown, find-in-page, VoiceOver) owed to owner.
- TL5 built, awaiting review, NOT green (core.check, trigger-core, timeline-director pass; smoke-v4 ~191 pass, ~8 fail; continue.check, pt.check J1/J3/J4, tune.check not yet rewritten). Notes + open: design/TL5-IMPL-NOTES.md.
- TL4 built, awaiting review (verified 2026-11-30: core 25, map 17, trigger-core, timeline-director 25/25, invariants 6/6, still 4/4, publish 4/4, smoke-v4 213 pass 0 fail; new checks/machine-height.check.mjs portrait: usable 788, only emboss p9 +23 and p10 +19 over). Map as Machine; `createTriggers` adapter in motion.js; `.stop`/`html.snap` in base.css. Notes + open items: design/TL4-IMPL-NOTES.md (measure() vs reseed, seed-far fix, TRIGGER defaults). Not run: three-card/tune/perf heavy checks, device snap feel.
- Baseline: HARNESS-RERUN-2026-11-29.md (smoke-v4, labels, continue pass after copy/ recreated; three-card PR1 passes with no PRIVATE_TERMS).
- Reviews TL1/TL2 done (PASS after 2 rounds); files deleted, facts in DECISIONS-TIMELINE.md.

## 2. Process v3 (WORKFLOW.md)
One review round per implementation; reviewer (different agent) and implementer debate findings directly via SendMessage (<=3 exchanges/finding, <=1 short message each, both write outcome to review file). Escalate to orchestrator only [must]/correctness/owner-visible items where one side states confidence + concrete need; orchestrator decides once. [should]/[nit]: implementer decides. Brief preamble: AGENT-BRIEF.md §1 (includes debate line). Reviewer rule, owner's words only: "reviewers can never be the same agent".

## 3. Next steps
1. Restart TL4 with AGENT-BRIEF preamble: implementer finishes + verifies WIP (checks: core.check adapter rows, map.check M12-M14, trigger-core.check, smoke-v4 S1/S5/T4); then ONE review round with a different reviewer, debate per v3.
2. TL5 page composite Machine + `next()` + scroll segment (card.js, continue.js, cfg.js; continue.check, pt.check J1-J7, three-card.shot 3D).
3. TL6 gantry System split (docs/adr/0004; backdrop.check unchanged). TL7 tune/labels handles + grep gate (design B§6). TL8 page lift Segment (docs/adr/0005; owner visual review).
4. Publish after each component passes review (orchestrator's call; sub-agents never publish). Overall code review after TL8.
- Publishing the card (family names, jobs, trips in its copy) to the owner's own private artifact 1HgGhofcpQrJmWXmraVFbC is routine and wanted. It is the owner's card, private by default. Do not hesitate, hedge, or ask first. Only the shared card U5oYSxb32jpEhynTX8Gukt needs an explicit yes. The PRIVATE_TERMS rule (no home state/city in public/ files) stays.
- Gates: gantry/page/K/trigger work needs B0 baseline green; (a),(b) owner-confirmed.

## 4. Commands
- `JSDOM_DIR=<dir with node_modules: jsdom 24, three 0.187.0>` for DOM/3D checks (outside repo); Playwright `NODE_PATH=/opt/node-tools`; shots `CHROME=/usr/bin/google-chrome`.
- Pure: `node checks/timeline-director.check.mjs`, `trigger-core.check.mjs`, `timeline-invariants.check.mjs`, `timeline-still.check.mjs`.
- Privacy: `PRIVATE_TERMS="<comma list>" JSDOM_DIR=<dir> node checks/three-card.check.mjs`; terms supplied locally by owner, never written in any file.
- checks/out/ must exist. Checks slow (software GL; tune.check first run 580s): run once, background, never two heavy at once.
- smoke-v4 / labels / continue need copy/parker-v1.md, copy/travel-v1.md (generated placeholders).

## 5. Owner decisions (verbatim; details design/DECISIONS-TIMELINE.md)
- "Scroll never directly changes progress. The TimelineDirector tracks scrolling with triggers; triggers play segments." (CONTEXT.md:43)
- "Continue goes to the next animation and starts it."
- "Machines can understand easing, or rather smooth transitions."
- "the orchestrator should not really care or understand about HOW easing works at all"
- Release up reverses; down "Downward: speed up to the end, like 5x or more speed."; hidden tab pauses; tuning applies from next segment; Off = no motion, end state (CONTEXT.md:46-50 glossary wording).
- "Private terms and copy placeholders are fine." Then: "Look at the past transcript for those two if you're not sure, because I already answered them quite clearly, and this should not be a question anymore." PR1/copy not blocking; do not ask again; no term values given.
- "I'm not wanting to keep dead code. Replace them with behavioral tests that are equivalent but adjusted to the new design and approach." (A.check, toggle-smoke replaced by timeline-invariants/-still.)
- "I'm wondering if it would simplify the interface if everybody used speed"
- CONFIRMED 2026-11-29 (multiple-choice labels): Continue at card end: do nothing; reload/restore passed machines END state; page lift = trigger Segment migrating last; `at` removal "A: No overlap key (Recommended)".
- "The animations happen just outside view because of buttons and things. Make sure the machines are in view for the animations, and be sure to count the space of buttons at bottom and the animation size."
- "If a machine is too big, I want to scale it down to fit until the paragraph page lifts up to view (and see it in normal size). Hopefully this is unnecessary and not even having to be implemented. But it's a future design consideration if it comes up"; earlier "Make sure it's a real problem for the printing animation, not page lift."; Q2a "Not now (Recommended)": NOT built. "Landscape matters not. Choose reasonable defaults for the rest"
- 2026-11-30: "reviewers can never be the same agent"; process v3 + "Only compress files that are needed immediately and ongoing" (WORKFLOW.md).
- DEFAULT under delegation (revisable): Q1 full row; Q3 gantry excluded from animation size; DONE stays done; mid-carry reverse ghosts; enter-at-rest band; Off: Continue scrolls instantly.

## 6. Open
- Real copy text to replace copy/ placeholders. v2/ (card.css, mech.js) no reader; delete is owner call.
- CONTEXT.md:30 "together, in sequence, overlapping" vs `at` removed: owner call whether to reword.
- Device testing, portrait only.

## 7. Pitfalls
- Use owner's exact words; do not embellish (r6 added speed keys unasked).
- Tell every agent: honey skill, docs-only vs source, no commit/publish.
- Cite sections, not line numbers; re-verify cites at write time.
- Privacy: no places where people live/work in any file; never write PRIVATE_TERMS values.
- `speed` keys never wired to vmax (design B§3). stepState replaced by stepTrigger.
