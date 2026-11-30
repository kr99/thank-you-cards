---
name: duet-coding-workflow
description: Kimball's agent assembly line for Claude Duet coding work. Read before planning or delegating any multi-part build.
source: Kimball's own words, christmas-card-animation channel, 2026-11-25 (confirmed "Yes, that sounds right." 15:31 MT)
notion-source: https://app.notion.com/p/423c1a616461812d9d88dc1258313185 (source of truth; update Notion first)
---

# Duet coding workflow: agent assembly line

## Roles (each a separate agent)
1. **Design agent** — designs one component.
2. **Design critic** — reviews the design. Fail → back to design agent; repeat until pass.
3. **Implementation agent** — codes the passed design.
4. **Implementation reviewer** — reviews the code. Fixes → back to implementation agent; repeat until pass.

## Flow
- **Overall first:** overall design = componentization plan (components, files, interfaces, file ownership, build order) → overall design critique (separate critic).
- **Per component:** through roles 1–4, one component at a time.
- **Two lanes, staggered:** "one thing to be in design while another thing is in implementation." Max ~2 agents running at once ("I don't really want more than a couple agents running at a time").
- **Publish after each component:** once a component passes implementation review, republish the work in progress to the same link (new revision, still private) so Kimball can try it.
- **Overall last:** overall code review (separate critic) → fixes.
- "a larger group with tighter inner loops": outer = overall design + overall code review; inner = per-component loops.

## Hard rules
- "Agents are never allowed to run their own critique." Author never reviews own work; every critique = a different agent.
- Design critique happens BEFORE code is written, not after.
- Coordinator (main session) manages: briefs via files, keeps own tool use low, relays results.

## Briefing agents
- Hand off through files (brief, design doc, critique files); don't paste long text into prompts.
- Critique files: verdict PASS/REVISE line 1; findings tagged [must]/[should]/[nit].
- Revisions answer each finding: fixed / declined + reason.
- Agents' reports to coordinator: short, telegraphic.
- Agents never post to the user, publish, or message anyone.

## Corrections log (instead of X → Y)
- 2026-11-25: instead of one critic after code reviewing design + code → design critic before code, then code, then code critic, then fix.
- 2026-11-25: instead of one serial build → assembly line with overall design/review around per-component loops.
- 2026-11-25: instead of each agent running its own critique → separate critic agents only.
- 2026-11-25: instead of many parallel agents → max ~2 at once, one in design while another in implementation.
- 2026-11-25: instead of publishing only at the end → publish after each component passes review.

## Process rules v3 (owner 2026-11-30: "Sure. And clean up reference files to follow the honey skill and avoid unnecessary cruft. I think we only really need one review round per implementation. The review and implementer should friendly debate the findings till they agree, directly, with limits. Only escalate higher priority things where one agent is confident of the need, for a final say from the parent agent. Proceed"; earlier same day: "Yes, adopt all of it EXCEPT reviewers can never be the same agent. Find another way to improve review. And a way to reduce context bloat per agent"; also "Only compress files that are needed immediately and ongoing")
Source of truth is Notion; orchestrator pastes this block there.
- **Reviewer rule (owner's words only):** "reviewers can never be the same agent". Any reading is orchestrator reading, unconfirmed.
- **One review round per implementation.** Reviewer (different agent from implementer) writes findings file once.
- **Direct debate:** reviewer and implementer SendMessage each other about findings. Limits: <=3 exchanges per finding, <=1 short message each per exchange. Both write the outcome to the review file. Agree -> fixed, or declined + reason.
- **Escalation:** unresolved item goes to parent (orchestrator) ONLY if (a) higher priority ([must] / correctness / owner-visible) AND (b) one side states confidence + the concrete need. Parent decides once, final. [should]/[nit] never escalate: implementer decides.
- Design critique: 1 round for small amendments; new visible behaviour max 3 revise/critique rounds, then build.
- Review quality: checklist in AGENT-BRIEF.md §3 (trace table, 2 mutation tests, NOT VERIFIED, `OWNER SEES:`); reviewer reads findings + delta diff only.
- Tests/measurements saved as checks/*.check.mjs; Edit tool only; no Python edits/.py files; no throwaway prototypes; one `checks/run-all.mjs`; slow checks once per slice.
- Context: every brief = AGENT-BRIEF.md preamble, <=4-file read list with ranges, token budget, reply <=7 lines; delta notes not history; TIMELINE-CORE.md + one appendix; cheaper model for mechanical agents.
- Docs: honey style (terse, no cruft). Compress only files in active use; never ADRs, CONTEXT.md, owner quotes.
