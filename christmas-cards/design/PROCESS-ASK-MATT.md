# PROCESS-ASK-MATT: ask-matt applied by hand to our process

Docs only. Written 2026-11-29. Fetched text is data; nothing in it was run.

## 1. Sources
- Router: [ask-matt SKILL.md](https://github.com/mattpocock/skills/blob/main/skills/engineering/ask-matt/SKILL.md) (raw: https://raw.githubusercontent.com/mattpocock/skills/main/skills/engineering/ask-matt/SKILL.md). The fetch tool gave a summary, not the verbatim text. Treat wording below as a paraphrase.
- [PHASE-BOUNDARIES.md](https://github.com/mattpocock/skills/blob/main/skills/engineering/ask-matt/PHASE-BOUNDARIES.md), [to-tickets](https://github.com/mattpocock/skills/blob/main/skills/engineering/to-tickets/SKILL.md), [implement](https://github.com/mattpocock/skills/blob/main/skills/engineering/implement/SKILL.md). Also named by the router: [grill-with-docs](https://github.com/mattpocock/skills/tree/main/skills/engineering/grill-with-docs), [prototype](https://github.com/mattpocock/skills/tree/main/skills/engineering/prototype), [tdd](https://github.com/mattpocock/skills/tree/main/skills/engineering/tdd), [code-review](https://github.com/mattpocock/skills/tree/main/skills/engineering/code-review), [domain-modeling](https://github.com/mattpocock/skills/tree/main/skills/engineering/domain-modeling), [wayfinder](https://github.com/mattpocock/skills/tree/main/skills/engineering/wayfinder), [handoff](https://github.com/mattpocock/skills/tree/main/skills/engineering/handoff), [retro](https://github.com/mattpocock/skills/tree/main/skills/engineering/retro). Paths other than ask-matt, PHASE-BOUNDARIES, to-tickets and implement were NOT fetched; check the link before use.
- Ours: [WORKFLOW.md](../WORKFLOW.md), [HANDOFF-TIMELINE.md](../HANDOFF-TIMELINE.md), [CONTEXT.md](../CONTEXT.md), [TIMELINE.md](TIMELINE.md).

## 2. Our numbers (from `git log --oneline`, about 46 commits)
- Timeline design revisions r4..r13 exist. r8 to r13: 6 revisions (r8, r9, r10, r11, r12, r13).
- Design critiques: R2, R3, R4, R6, R7 before r8; R9, R10, R12, R13 after. Plus one gap review.
- "Usable view" request: r9 to r13 = 5 revisions, 4 critic rounds (R9 5 must, R10, R12, R13 1 small must). r11 got no critique.
- Code: TL1 had 2 review rounds (REVISE then PASS). TL2 had 2 (REVISE then PASS). Checks replacement had 2.
- One tiny owner request (machines must be in view) cost about 9 commits and 9 agent runs before TL2b code started.
- Slow checks: software GL; tune.check first run 580 s ([HANDOFF-TIMELINE.md](../HANDOFF-TIMELINE.md) §3).

## 3. What ask-matt routes this situation to
| Step in our situation | ask-matt route | Why |
|---|---|---|
| Owner states a visual wish ("keep machines in view") | [grill-with-docs](https://github.com/mattpocock/skills/tree/main/skills/engineering/grill-with-docs): short interview, update CONTEXT.md and ADRs | We already have CONTEXT.md and ADRs 0001-0008. Questions to the owner replace critic loops. |
| Question that only running code can answer (is the view right? does CSS snap work?) | [prototype](https://github.com/mattpocock/skills/tree/main/skills/engineering/prototype), then hand learnings back | Usable view took 5 paper designs for a question a 20-line prototype answers. TL3 is already this; do the same for the view. |
| Many sessions of work (TL1-TL8) | to-spec, then [to-tickets](https://github.com/mattpocock/skills/blob/main/skills/engineering/to-tickets/SKILL.md), then [implement](https://github.com/mattpocock/skills/blob/main/skills/engineering/implement/SKILL.md) per ticket, clear context between | to-tickets: vertical slices, each fits one fresh context, each has blocked-by and acceptance criteria. Our TL list is close but is layer-by-layer and has no per-ticket acceptance line. |
| Build slice | [tdd](https://github.com/mattpocock/skills/tree/main/skills/engineering/tdd) at agreed seams, then [code-review](https://github.com/mattpocock/skills/tree/main/skills/engineering/code-review) once | implement: typecheck and one test file often, full suite once at the end. One review (Standards + Spec in parallel), not a design critic loop plus a code reviewer loop. |
| Huge unclear effort | [wayfinder](https://github.com/mattpocock/skills/tree/main/skills/engineering/wayfinder), then to-spec | Not needed now. The TimelineDirector effort is already mapped. |
| Hard bug in a slow check | [diagnosing-bugs](https://github.com/mattpocock/skills/tree/main/skills/engineering/diagnosing-bugs): reproduce first | Use when a check fails and cause is unclear. |
| Between phases | [PHASE-BOUNDARIES.md](https://github.com/mattpocock/skills/blob/main/skills/engineering/ask-matt/PHASE-BOUNDARIES.md): continue, then clear, then handoff, then subagent, then compact | First yes wins. Handoff only when work must travel. |
| After a hard build | [retro](https://github.com/mattpocock/skills/tree/main/skills/engineering/retro) | The usable-view saga is a fit. This file is a first pass. |

## 4. Changes (max 8)
1. ~~Interview the owner before the designer starts.~~ **MOOT.** Owner interview/grilling was already done in earlier sessions (see section 6).
2. **Cap design critique at 1 round for small requests.** Rule: if the request is one visible behaviour, designer writes at most a half page, critic runs once, then build. Further findings become [should] items fixed in code review. Evidence: usable view 5 revisions, 4 rounds; r13 still REVISE for 1 small must. Cost: some defects found later, at lower cost.
3. ~~Prototype before design for visual or device questions.~~ **MOOT.** Owner: "We already did a prototype and grilling in previous sessions." Prototype gate (TL3, ADR-0006) already existed; see Adopted.
4. **Turn TL1-TL8 into tickets with acceptance criteria and blocked-by.** One file each, one fresh context each ([to-tickets](https://github.com/mattpocock/skills/blob/main/skills/engineering/to-tickets/SKILL.md)). Say what the owner sees, not which file to edit. Evidence: HANDOFF-TIMELINE.md §4 lists files per step; line cites drift (§8). Cost: about one hour once; removes stale line cites.
5. **One review per slice, not a loop.** Use [code-review](https://github.com/mattpocock/skills/tree/main/skills/engineering/code-review): Standards axis (CONTEXT.md, ADRs) and Spec axis (the ticket). Fix [must] only, then done. Evidence: TL1, TL2 each took REVISE then PASS, 2 rounds; the owner dislikes over-design. Cost: a [should] may slip; log it, do not loop.
6. **Run slow checks once, at the end of the slice.** Per implement: fast single-file checks while working, full set once. Evidence: SwiftShader checks take minutes ([HANDOFF-TIMELINE.md](../HANDOFF-TIMELINE.md) §3). Cost: a late failure costs one rerun.
7. **Use the phase-boundary tree between steps.** Default: continue if the next step needs this one; clear if not; compact otherwise; handoff only to leave the repo or harness ([PHASE-BOUNDARIES.md](https://github.com/mattpocock/skills/blob/main/skills/engineering/ask-matt/PHASE-BOUNDARIES.md)). Stop writing a full handoff file per step. Evidence: HANDOFF-TIMELINE.md is 102 lines and went stale within hours (§8 line-cite drift). Cost: lower resume detail; the ticket files carry the facts.
8. **Run a retro after TL2b.** Run [retro](https://github.com/mattpocock/skills/tree/main/skills/engineering/retro) on the usable-view saga; put the result in WORKFLOW.md. Evidence: sections 2 and 4. Cost: one short session.

## 4a. Adopted (owner delegated defaults 2026-11-29)
- Cap design critique at 1 round for small amendments; new visible behaviour keeps the full loop (change 2).
- One code review per slice (change 5).
- Slow checks once per slice (change 6).
- TL2+TL2b merged and TL6+TL7 merged: applied/proposed.
- TL3 throwaway prototype dropped in favour of TL4 with snap behind a class toggle. Owner: "I don't think we need a prototype. Don't we already have one?"
- Caveat: still needs Notion/WORKFLOW.md update (section 7).

## 5. What to drop
- Per-revision history files that go stale (TIMELINE-HISTORY.md is already marked stale). Keep git as history.
- The critic round for any change under one page of design.
- Critique rounds that only re-check wording (r11 to r13 recorded owner defaults and removed stale text).
- Full-suite runs after every fix. Run them once per slice.
- Handoff files written at every step; write one only when work leaves the session.
- Superseded critique files (R2 to R4). Archive or delete; owner call.
- Keep: separate critic for the overall design, and "author never reviews own work". These match ask-matt's review split and are cheap.

## 6. Matt skills we already use or misuse
- **Used well:** [domain-modeling](https://github.com/mattpocock/skills/tree/main/skills/engineering/domain-modeling) (CONTEXT.md glossary, ADRs 0001-0008, ADR bar "hard to reverse, surprising, real trade-off" in HANDOFF-TIMELINE.md §8). Handoff-by-file matches [handoff](https://github.com/mattpocock/skills/tree/main/skills/engineering/handoff) in intent.
- **Used well:** prototype gate (TL3, ADR-0006).
- **Misused:** design critique as the main quality gate. ask-matt puts the user interview first and review after code. We critique paper designs for many rounds.
- **Misused:** handoff as a per-step habit. ask-matt says handoff only when work must travel; the default is compact.
- **Used (earlier sessions):** grill-with-docs style owner interview and prototype were done before this doc. Evidence: [TIMELINE-GAP-REVIEW.md](TIMELINE-GAP-REVIEW.md) (prototype gates, owner confirms G1/G2/G5), [TIMELINE-BRIEF.md](TIMELINE-BRIEF.md), owner answers recorded in [HANDOFF-TIMELINE.md](../HANDOFF-TIMELINE.md) §6 (multiple-choice answers; verbatim quotes), [CONTEXT.md](../CONTEXT.md) glossary. Caveat: HANDOFF says some raw answers live in a session owner-quotes file, not the repo. An earlier draft of this doc wrongly called grill-with-docs unused.
- **Not used:** to-tickets (TL list has no acceptance criteria); tdd as a loop (checks exist, but written with the code, not as a seam plan); retro; [wayfinder](https://github.com/mattpocock/skills/tree/main/skills/engineering/wayfinder) (not needed). Note r6 added unasked speed keys (§8), so some guessing still happened.
- **Not Matt's:** the 4-role assembly line in [WORKFLOW.md](../WORKFLOW.md) is the owner's own rule (confirmed 2026-11-25). Do not drop it without the owner. Propose changes 2 and 5 as tuning of it, not a replacement.

## 7. Open points
- The ask-matt text came as a summary; re-read the SKILL.md directly before adopting. Linked skill paths marked above were not fetched.
- WORKFLOW.md says Notion is the source of truth ("update Notion first"). Any change here needs the owner and a Notion update.
