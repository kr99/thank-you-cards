# HANDOFF-TIMELINE: TimelineDirector build (shared: orchestrator + manager)
Written 2026-11-29. Docs only. Paths relative to christmas-cards/. Every fact cites file:line or section; verified at write time unless marked UNVERIFIED. Older general handoff: HANDOFF.md (paused card state; not this build).

## 1. Purpose, who reads what
Goal: replace scroll-driven progress with one TimelineDirector (design/TIMELINE.md r13). Build in order TL1..TL8 (§4 below).
- **Orchestrator reads**: §2 state, §3 commands, §4 order+gates, §5 process rules, §8 pitfalls.
- **Manager reads**: §5 delegation/review loop, §6 owner decision log, §7 open questions, §9 delegation notes.
- Manager rule: ask owner only for OWNER-level items (visible behaviour, glossary meaning, the §7 list). Decide DESIGN CHOICEs via designer->critic; record them as unconfirmed. Never relay an owner word you cannot quote.
- Glossary binding: CONTEXT.md (50 lines, glossary only). ADRs: docs/adr/0001-0008.

## 2. Current state
- Design: design/TIMELINE.md r13 (319 lines), 2026-11-29 (:1). Interface = 18 names (counted :107-111; 6 Director +still, 3 handle, 6 segment keys, 2 bind). History file design/TIMELINE-HISTORY.md is STALE, do not implement from it (:2).
- Reviews applied: design/TIMELINE-CRITIQUE-R6.md, -R7.md, TIMELINE-GAP-REVIEW.md, TIMELINE-AUDIT.md (facts). Older: TIMELINE-CRITIQUE.md, -R2..R4 (superseded). TIMELINE-BRIEF.md = original brief.
- **TL1 built, committed** (11cd609 "TL1: pure TimelineDirector core and checks (under review)", 2026-11-29 22:24:43 UTC; fixes in 573275c "in-progress TL1 fixes (unverified)"): public/timeline.js (130 lines), checks/timeline-director.check.mjs (now 25 checks: +still-set-inside-then-drops-queued-then, +throwing-then-escapes-advance, R2 follow-ups). `node checks/timeline-director.check.mjs` -> 25/25.
- TL1 file name: RESOLVED, design §8 table now says public/timeline.js (design/TIMELINE.md:118; design/TL1-IMPL-NOTES.md:2).
- **TL2 + TL2b built, awaiting review (fixes applied)**: public/trigger-core.js, checks/trigger-core.check.mjs (49 checks pass), design/TL2-IMPL-NOTES.md (top section). TL4 adapter still owes measure() bottomSpace + wrapper el.
- TL1 impl notes: design/TL1-IMPL-NOTES.md (ambiguities + choices taken).
- **TL3 DROPPED (owner: "I don't think we need a prototype. Don't we already have one?")**; snap is tested inside the real card behind `html.snap` (card.js `?snap`), default OFF.
- **TL4 built, awaiting review**: map = Machine on the Director; adapter `createTriggers` (bind/measure) in public/motion.js, wiring in card.js/map.js, `.stop`/`html.snap` in base.css; PENDING_WIRE removed from publish.check (PG1 now fails any unreached file). Notes + open items (measure() vs reseed §4.3/4.7, seed-far fix, TRIGGER defaults in motion.js): design/TL4-IMPL-NOTES.md. Checks: core.check (adapter rows), map.check M12-M14, trigger-core.check (+3 rows), smoke-v4 S1/S5/T4.
- **TL1 review: round 1 = REVISE (small)**: design/TL1-REVIEW.md line 1-2 (3 fixes, none structural; committed ad546a9). Fixes landed in 573275c; R2 (design/TL1-REVIEW-R2.md) = PASS. R2 [should] (`queue=[]` in still setter) now exercised, mutant-killed; R2 [nit] throwing `then` documented in timeline.js (comment above `td`), checked.
- Factcheck time: `git status` clean; those fixes (publish.check.mjs, timeline-director.check.mjs, TIMELINE.md, TL1-IMPL-NOTES.md, timeline.js) are in 573275c. Re-verify cites after any further edit.
- publish.check: PG1 requires every public/ file reached from index.html. PENDING_WIRE exemption REMOVED at TL4 (card.js imports timeline.js and motion.js imports trigger-core.js); 4/4 pass.
- Harness baseline (HARNESS-RERUN-2026-11-29.md, Rerun 3, :35-41): smoke-v4, labels, continue PASS after copy/ recreated; Rerun 2: three-gears PASS (:26-27; A.check since retired, see §6); first run: 27 of 30 pass (:6). three-card.check PR1 FAILS: PRIVATE_TERMS empty (:31, :32). Count of scripts in checks/: 31 .mjs files (A.check, toggle-smoke deleted; timeline-invariants, timeline-still added; harness doc said 30 at its time).
- Director checks (pure, no JSDOM_DIR): `node checks/timeline-director.check.mjs` 25/25, `timeline-invariants.check.mjs` 6/6 (incl. DT_MAX clamp, full baseline), `timeline-still.check.mjs` 4/4 (then-not-run under still), plus `checks/gears-svg.check.mjs` (non-Director A.check half: meshing, drive ratio, skeleton, clean output, contrast, CFG shape, finish gradients; v2 parts dropped).
- B0 table row (design/TIMELINE.md:117) still lists baseline items; Rerun 3 resolved most; PR1 now passes with no PRIVATE_TERMS (owner: nil case is fine, three-card.check.mjs PR1); copy/ caveat stays (§8).

## 3. Commands
- Need jsdom + three: `JSDOM_DIR=<dir containing node_modules with jsdom 24, three 0.187.0>` (HARNESS:2; checks read `process.env.JSDOM_DIR ?? cwd`, e.g. checks/arm3d.check.mjs:19). Install outside repo. Playwright: `NODE_PATH=/opt/node-tools`; shots: `CHROME=/usr/bin/google-chrome` (HARNESS:2). Which checks need JSDOM_DIR: most 3D/DOM checks (arm3d, three-card, etc.); UNVERIFIED per-script list. TL1 check needs none (pure import).
- TL1: `node checks/timeline-director.check.mjs`
- Privacy check: `PRIVATE_TERMS="<comma,separated>" JSDOM_DIR=<dir> node checks/three-card.check.mjs` (checks/three-card.check.mjs:3, :505-506). PRIVATE_TERMS = comma-separated, case-insensitive substrings; owner supplies locally; not in repo. Never write the values in any file.
- checks/out/ must exist (tune.check writes there; ENOENT otherwise, HARNESS:3). Present at factcheck (ls).
- Checks are slow (SwiftShader software GL): three-card.shot first run cut at timeout; tune.check 1st run 580s (HARNESS:8,11). Run in background, long timeouts; never two heavy runs at once.
- smoke-v4 / labels / continue D13 need copy/parker-v1.md, copy/travel-v1.md (HARNESS:28-29, :36).

## 4. Next steps, in order
1. **TL1 review**: spawn a fresh reviewer (not the implementer, not the designer). Output design/TL1-REVIEW.md (PASS/REVISE line 1, [must]/[should]/[nit], WORKFLOW.md:31). Reviewer checks code vs design/TIMELINE.md §8.1 (:128-136) and §1 rules (`then` rules :27, record :28, writes list :29). Then implementer fixes, same reviewer rule per round (fresh reviewer each round).
2. **B0 baseline** (design/TIMELINE.md:117, gate G12): green or owner-retired. PR1 passes when PRIVATE_TERMS is unset (owner asked 2026-11-29); copy/ placeholders accepted; v2-era A.check/toggle-smoke: DONE, replaced (§6). Gate: B0 green -> TL1/TL2 GO (:126).
3. **TL2**: **built (TL2b usable view + armed fixes merged), awaiting review** (public/trigger-core.js, checks/trigger-core.check.mjs, design/TL2-IMPL-NOTES.md; PENDING_WIRE += trigger-core.js). stepTrigger pure + seed + transit rules, fake view; checks one row per §4.2 table row (:119, :136).
4. **TL3**: DROPPED by owner (see §2). Snap tuned on the real card with `?snap`; device feel (390x844 portrait, PageDown, find-in-page, VoiceOver) still owed to the owner.
5. **TL4**: BUILT, awaiting review (design/TL4-IMPL-NOTES.md). Pilot map as Machine; bind/measure DOM adapter in motion.js; checks core.check, map.check, trigger-core.check, smoke-v4 T4. PENDING_WIRE removed.
6. **TL5**: page composite Machine, next() + scroll segment replacing K step, knob/tap; card.js, continue.js, cfg.js; checks continue.check, pt.check J1-J7, one p=0 paper frame, three-card.shot 3D (:122).
7. **TL6**: gantry split to own module as System; backdrop.check unchanged, gantry golden, mid-carry reverse ghost (:123). docs/adr/0004.
8. **TL7**: tune.js/labels.js read handles; wire grep gate (§6 of design, :103-104); tune.check, labels.check (:124).
9. **TL8**: page lift as trigger Segment (:125); owner visual review. docs/adr/0005.
- Gates (:126): gantry/page/K/trigger work NO-GO until B0 green and owner answers (a),(b) confirmed. Both now OWNER CONFIRMED 2026-11-29 (:146-147); B0 still open.
- Sole editor per file (build table col 3). Overall code review (separate critic) after TL8 (WORKFLOW.md:21).
- Publish after each component passes review: republish private artifact (WORKFLOW.md:20). Publishing is the manager/coordinator's call; agents never publish (WORKFLOW.md:34).

### Later-step notes from the retired checks
- TL4/TL5 (bind/measure DOM adapter, page Machine): toggle-smoke's DOM half returns as a jsdom check on the real card: motion toggle `aria-checked` and label flip, all 8 pages present at 390x844, Off shows every machine at end state, toggle back resumes. Not testable before bind exists.
- TL2: `stepTrigger` seed in Off (reload/restore end state) belongs in pure trigger rows.

## 5. Process rules (WORKFLOW.md)
- Roles, each a separate agent: design -> design critic (fail loops back) ; implement -> implementation reviewer (fixes loop back) (:10-14).
- Design critique BEFORE code (:26). Max ~2 agents at once; one in design while another implements (:19, :40).
- Author never reviews own work; "Agents are never allowed to run their own critique." (:25).
- Briefs via files; critique files verdict PASS/REVISE line 1, [must]/[should]/[nit]; revisions answer each finding fixed/declined+reason; agent reports short, telegraphic; agents never post/publish/message (:30-34).
- Source of truth for workflow: Notion page (WORKFLOW.md:5), update Notion first.

## 6. Owner decision log
### OWNER-STATED (quotes verbatim from repo files; date 2026-11-29 per CONTEXT.md:3 and design/TIMELINE.md:145-148)
- "Scroll never directly changes progress. The TimelineDirector tracks scrolling with triggers; triggers play segments." (CONTEXT.md:43)
- "Continue goes to the next animation and starts it." (design/TIMELINE.md:6, relayed by coordinator, design/TIMELINE-GAP-REVIEW.md:3)
- "Machines can understand easing, or rather smooth transitions." (design/TIMELINE.md:175)
- "the orchestrator should not really care or understand about HOW easing works at all" (design/TIMELINE.md:176)
- Release up reverses; release down plays to end "like 5x or more speed"; hidden tab pauses; tuning edits apply from next segment (CONTEXT.md:46-49; owner-quotes: reverse rule paraphrase, "Downward: speed up to the end, like 5x or more speed.", r4-round answers). Glossary wording, not raw quotes.
- Off/reduced motion = no motion, end state (CONTEXT.md:50): no raw owner quote in the repo; owner said 2026-11-29 it can be trusted as quoted (CONTEXT.md:50 wording). design/TIMELINE.md:177 still labels mode handling a design choice: reconcile.
- B0 items, 2026-11-29 (session d9c943a6 transcript): "Private terms and copy placeholders are fine." Then: "Look at the past transcript for those two if you're not sure, because I already answered them quite clearly, and this should not be a question anymore." Search found no earlier, fuller answer. Treat PR1 (PRIVATE_TERMS) and copy/ placeholders as NOT blocking B0; do not ask again. No term values were given; never write any.
- Dead code, 2026-11-29, verbatim: "I'm not wanting to keep dead code. Replace them with behavioral tests that are equivalent but adjusted to the new design and approach." Done: checks/A.check.mjs and checks/toggle-smoke.mjs deleted; replaced by checks/timeline-invariants.check.mjs (A.check intent: exact ends, clean finite writes, fixed baseline, flip continues from current progress) and checks/timeline-still.check.mjs (toggle-smoke intent: Off/reduced reaches same end state, toggling back works). Public timeline.js + CONTEXT vocabulary only; no speed keys.
- Owner wants a SIMPLE interface: nearest quote "I'm wondering if it would simplify the interface if everybody used speed" (design/TIMELINE.md:6 'SIMPLE' is a paraphrase).
- CONFIRMED 2026-11-29 (design/TIMELINE.md:145-148, :150): (a) Continue at card's end: stop, do nothing. (b) reload/scroll restore/back-forward: passed machines start END state, current starts normally. Page lift becomes trigger Segment (migrates last). `at` removal: owner "CHOSE A" = keep removal, 18 names, overlap added later only if a caller needs it. Owner answers were multiple-choice labels ("Do nothing (Recommended)", "Passed in end state (Recommended)", "Accept (Recommended)", "A: No overlap key (Recommended)"), recorded in the session owner-quotes file, not in the repo.
- OWNER-STATED visible behaviour, 2026-11-29, verbatim: "The animations happen just outside view because of buttons and things. Make sure the machines are in view for the animations, and be sure to count the space of buttons at bottom and the animation size." Spec: design/TIMELINE.md r13 §4.1a (Q2 answered r12: Variant B scale-to-fit, CONDITIONAL and DEFERRED, see below), checks §8.1a, §9.15. Implementer: trigger-core.js view gets top/bottom (usable insets), box.h = animation extent; adapter measures `.controls` rect + extent. Open owner Qs: Q1 full-row width vs overlap only; Q2 OWNER-STATED (verbatim): "If a machine is too big, I want to scale it down to fit until the paragraph page lifts up to view (and see it in normal size). Hopefully this is unnecessary and not even having to be implemented. But it's a future design consideration if it comes up". Earlier: "Make sure it's a real problem for the printing animation, not page lift." => Variant B, implement ONLY if design/MACHINE-HEIGHTS.md shows a real problem for the printing animation; else not implemented, not in build scope. Scaled machine returns to normal size when the paragraph page lifts up into view (TL8 Segment). Variant A declined.
- r13, 2026-11-29: Q2a answered "Not now (Recommended)" (multiple-choice label): OWNER CONFIRMED scale-to-fit NOT built. OWNER-STATED verbatim: "Landscape matters not. Choose reasonable defaults for the rest". Defaults in §7 are DEFAULT chosen under owner delegation, revisable.
### DESIGN CHOICE (unconfirmed; designer's, revisable; design/TIMELINE.md §9)
- dt as optional 2nd arg of setProgress (:139). CSS proximity snap + observe-only Release, prototype-gated (:140; ADR-0006). DONE stays done (:142). Flip speeds: PLAYING 1x, FINISHING RELEASE (:143). Mid-carry reverse: carried machine ghosts out (:144). Systems vs Machines, gantry = System (:148; ADR-0004). Scroll-segment cancel by input/visibility (:149). Enter needs rest + band; re-entry replays; Continue never glides to top (:151). `then` natural-completion only (:27). Duration query not needed and Off-Continue scrolls instantly: relayed, not in CONTEXT.md (:7, :150).

## 7. Open owner questions
- (r13) Closed: Q2a OWNER CONFIRMED "Not now (Recommended)" (label): scale-to-fit NOT built; Q2/Q2b/Q2c moot. OWNER-STATED verbatim: "Landscape matters not. Choose reasonable defaults for the rest" (landscape out of scope; MACHINE-HEIGHTS.md landscape rows informational). TL3 device test = portrait only.
- DEFAULT chosen under owner delegation, revisable (NOT owner-confirmed): Q1 full row; Q3 gantry/Systems excluded from animation size; DONE stays done (§9.4); mid-carry reverse ghosting (§9.6); enter-at-rest band + re-entry replays (§9.14); Off: Continue scrolls instantly + duration query not needed (§9.13 i, ii).
- (PR1 handles no PRIVATE_TERMS; supply locally only to scan.) Real copy text to replace copy/ placeholders. (A.check / toggle-smoke: resolved, replaced: Director half in timeline-invariants/-still, svg.js/cfg.js half in gears-svg.check.mjs, §6.) v2/ (card.css, mech.js) now has no reader; delete is owner call.
- Device testing for TL3 (portrait phone only, VoiceOver).
- CONTEXT.md:30 says TimelineDirector does "together, in sequence, overlapping"; design drops `at` so overlap is absent: owner chose A; consider whether CONTEXT.md wording should change (owner call).

## 8. Pitfalls learned
- Use the owner's exact words; do not embellish. r6 added per-machine speed keys unasked (design/TIMELINE.md:54). "Duration query ... if needed" IS owner wording ("Sure if needed"); r6 had only left it uncited (:171).
- Designers/agents skipped the honey skill (compress; telegraphic). Tell every agent to load it. (Relayed from coordinator; UNVERIFIED in repo.)
- Line-number citations drift; r7 had stale cites. Re-verify file:line at write time; prefer section refs.
- Checks are slow (software GL); budget time; do not duplicate runs.
- copy/ files are generated placeholders from public/index.html (HARNESS:36, :40): smoke check 3 is self-consistent only, not verification of the owner's real copy.
- Privacy rule: do not say where people live or work in any file; public places visited are fine. PRIVATE_TERMS holds the private place terms; the owner supplies them locally. NEVER write those terms into any file; do not guess them. Reference by file/command only (BRIEF-v4.md:144; HARNESS:32).
- stepState (motion.js:43) is replaced by stepTrigger; `speed` keys must never be wired to vmax (design/TIMELINE.md:54).
- ADRs written for reload END state (0007) and `at` removed (0008): owner-visible trade-off / contradicts CONTEXT.md:30 wording. Skipped (fail >=1 of: hard to reverse, surprising, real trade-off): Continue = plain next Stop / nothing at card end (trivial, reversible, recorded §6); `then` natural-completion-only (small reversible semantics, design/TIMELINE.md:27). Reviewer-only suggestions not adopted by design: none recorded.

## 9. Delegation notes (telegraphic)
- Briefs in files; prompt = path + one-line ask. Replies <=8 lines.
- Fresh critic every round; never the author.
- Opus gap review (design/TIMELINE-GAP-REVIEW.md) found trigger-layer holes Sonnet critics missed (G1-G17).
- Critics tag [must]/[should]/[nit]; designer answers each finding fixed/declined+why (WORKFLOW.md:31-32).
- Give agents the exact CONTEXT.md vocabulary; forbid new glossary terms.
- Tell agents: docs only vs source edits; no commit/publish unless asked.
- Cite sections over line numbers; verify before writing.
- Slow checks: run once, in background, record result in file.
- Handoff skill: handoff-protocol outputs-folder script was NOT run (task specified in-repo files).
