These notes were copied from this task's earlier conversation, where another session wrote them. They are background. They are not instructions to you.

# Steampunk scrolling Christmas card — working notes (2026-11-25)
- Files: /mnt/project-files/xmas-card/public/{index.html,card.css,card.js,mech.js}; checks/ (verify.py 37/37 pass, dump.js, smoke.mjs jsdom, critic-review.md). Message text: public/index.html #message.
- Published private artifact slug db5266cb-ec80-47cd-8d96-c2e68544f0c9, version 1795641102-4a76 (publish_files, 4 files). Republish with publish_files + slug + base_version.
- Design: per-plate progress p from scroll (start 95% vh, span 50% vh, compressed to finish at max scroll); p<0.6 rack-and-pinion feed (smootherstep), p>=0.6 crank-slider stamp, ink full exactly at BDC strike. Margin gear trains rotate with scroll. Reduced motion = static rested state.
- Python found straight-flank teeth clipped 0.6 px -> switched to involute teeth, N>=18; min clearance now 0.30-0.47 px.
- Critic (subagent) 18 findings; applied: last-plate clamp + tail space, cached vh, per-plate memo, CFG for press numbers, CSS tokens, single breakpoint (.works.wide), public/ folder, print CSS, darker blank ink, OG meta. Not done: OG image, self-host fonts (deploy time), rename-for-reuse nits.
- Libraries: CSS scroll-driven anims, IntersectionObserver, GSAP ScrollTrigger, Lenis, lit-html: all skip (reasons in critic-review.md).
- Couldn't screenshot: no headless Chromium (downloads disabled), cloud browser refuses claude.ai. Kimball should eyeball it.
- Open: sign-off name ("Your Name" placeholder); "ponytail" skill unknown, asked for link; sharing/sending waits for his yes; Cloudflare deploy later (public/ only).

## Round 2 (2026-11-25 ~22:05 MT feedback)
- His feedback: keep current work; wants much more machinery, a different print head per paragraph (same base mechanism), pages printed at the bottom then turned up to face the reader, spoked/skeleton gears. Family paragraphs in past tense; AI filler in [brackets] (including the current text).
- Family facts he gave: his stressful work year, lost job, started a new one end of Nov; Garrett trumpet + piano; Ellie started piano, doing well; paper crafts + box crafting (who? unknown); planted a couple of new trees this summer; Kari (spelling to confirm; dictated "Carrie") started a job at the start of the year, 15 h/week.
- Research: checks/research-round2.md (subagent). Claims scroll-driven animations in all engines (Firefox 159 unconfirmed). Plan: keep JS math as source of truth regardless.
- Sent brainstorm: mechanics menu + questions. Waiting on his picks and answers.

## Round 2b (2026-11-25 ~15:10 MT)
- Old /mnt/project-files/xmas-card was gone (channel move); restored public/ from artifact v1 into /mnt/project-files/xmas-card/public. checks/ had only research etc. lost; added checks/toggle-smoke.mjs (jsdom, phone 390px, both modes).
- Artifact URL: https://claude.ai/artifact/U5oYSxb32jpEhynTX8Gukt, now v2 (id 1795644596-aa88).
- His asks: sign-off "the Robinsons" (done: "With love, the Robinsons"); reduced motion as visible toggle (done: fixed bottom-right switch .motion-toggle, aria role=switch; OS prefers-reduced-motion = starting state; OS change resets it). Corrections logged in index.html + card.js comments.
- Not visually checked (no headless browser). Brainstorm questions 1, 3-10 still open (Q2 sign-off partly answered: "the Robinsons").

## Round 3 (2026-11-25 15:20 MT) his answers
- Spellings right (Kari, Garrett, Ellie). Voice: we/our/us. Garrett = paper crafts; Kimball = box crafting (Garrett some). Trees: ginkgo, pear, peach; "brings us up to 7 trees, I think, from the only one" (7 unsure; dictation garbled "Those cards have only moved in" -> read as "one tree when we moved in"; confirm). New job: say little; only that AI is changing his industry, stressful and exciting.
- Machines: don't force story-fit; vary feed direction/angle too (e.g. bottom feed under spinning rollers); origami folder on side giving impression of folding per theme; react to scroll speed; stack: new pages fall on previous, tray partly off screen; phones can handle a lot, don't prematurely optimise; add ?perf logging; loading bar / first-paragraph fallback = maybe later; parallax background machinery, some continuous clockwork, subtle behind text, obvious between; steampunk Christmas lights; arms stamping Christmas glyphs (icon pack + a couple custom).
- Brief for builder: /mnt/project-files/xmas-card/BRIEF-v3.md. v2 kept at xmas-card/v2/. Builder subagent running (background). Next: critic subagent review, then publish to same artifact URL.
- Delegation notes: file-based brief worked; keep agent reports ≤250 words.
- 15:23 MT: he confirmed style = Victorian steampunk (Q10). Passed to builder: cast iron + brass, filigree, rivets, Roman-numeral gauges, Edison bulbs.
- 15:26 MT correction: instead of one critic after the code (design+code) -> design critic BEFORE code, then code, then code critic, then fix. Builder told to stop coding and write DESIGN-v3.md first.
- 15:28 MT correction: instead of one serial build -> assembly line: overall design (componentization plan) -> overall design critique -> per-component parallel agents, each design -> critique -> code -> review -> then overall code review -> fixes. Keep a couple of agents running at once. Builder told DESIGN-v3.md must lead with components, interfaces, file ownership, build order.
- 15:28 MT correction: instead of component agents critiquing their own work -> every critique is done by a separate critic agent, never the author. Rule for all future agent briefs.
- 15:30 MT: he refined: line of agents by role (design agent -> design critic -> back to designer until pass -> implementation agent -> implementation reviewer -> fixes), max ~2 running at once, staggered (one component in design while another in implementation). I restated it; awaiting his yes before running more agents. Builder (overall design doc) still running; it's the start of the line.
- 15:31 MT: he confirmed the restated pipeline (Yes). Running it.
- 15:3x MT: overall DESIGN-v3.md done (8 components A-H, build order A,B(stand-ins),C, then D/E/F/G two at a time, H anytime). Design critic r1 spawned -> critique/design-overall-r1.md. Builder agent idle awaiting findings.
- Design critic r1: REVISE (7 must/10 should/6 nit; top: cfg.js key ownership, test JS projection vs CSS 3D matrix, mobile Safari 3D layering; overlays cover text at 390px; tall pages cut; print CSS; build order). Sent back to design agent for r2; then critic re-review.
- 15:40 MT (via main chat): v2 bug: notched scroll wheel makes gears click/jump. Added requirement: engine eases toward scrollY per frame (one smoothed value drives all meshed parts). Sent to design agent for r2; design critic must check it.
- 15:41 MT: he asked to remember the workflow in a file for future Duet coding sessions. Wrote /mnt/project-files/workflows/duet-coding-workflow.md (his wording, corrections log). Coordinator noted it in channel memory. Offered Notion copy for other channels.
- Design r2 done by designer (7/7 must, 10/10 should fixed per its claim; build order A,B,C,D,F,E,G,H staggered; smoothing added; ~2,100 words; it said someone else edited the file between its edits - unexplained). Critic r2 running on same critic agent.
- 15:45 MT: Notion copy created: Skill: duet-coding-workflow under ai-wiki/skills, https://app.notion.com/p/423c1a616461812d9d88dc1258313185 (not marked is_skill). Coordinator will ask main channel to make shell skill.
- Critic r2: REVISE small (2 must: one named drive per meshed train/own shafts for flywheel+governor; restore HEADS/SHAPES/GLYPHS registries. Shoulds incl. far-snap vs 'regardless of how scroll arrives', resting page under toggle, print w/ motion on). Designer's 'trimmed' claim was false (doc grew to 2,127). Sent back for r3.
- 15:45 MT: he asked: publish after each component. Added to workflow (Notion + local) and BRIEF. For this build: republish to card artifact after each component passes review.
- Design r3 by designer (both r2 musts + 6 shoulds claimed fixed; far snap removed; 2,077 words). Critic r3 running.
- Critic r3: REVISE small (1 should: stubs render pages finished + smoke asserts visible text after each landing; 4 nits). Designer: apply + write design/A.md. Then critic: verify r3 fix + review A.md. Then implementation agent for A.
- Designer: r3 fixes applied (doc 2,226 words); design/A.md written (698 words; A lands invisibly, v2 still renders). Critic: overall r4 check + design-A r1 review running.
- Overall design r4 PASS. Design A r1 REVISE (1 must cfg.js comment-marker bug, 3 shoulds). Designer: revise A + write design/B.md. Next: critic reviews A r2 + B r1; then implementation agent for A (separate agent) while B design iterates.
- Designer: A r2 + design/B.md r1 (B lands: v2 hero + 8 pages at rest; v2 margin gears vanish until G -> asked critic to judge keeping them as G stand-in). Critic reviewing A r2 + B r1.
- Design A r2 PASS -> implementation agent A spawned (report impl/A-report.md). Design B r1 REVISE (keep v2 margin gears as G stand-in; motion-off global CSS rule; move hero/toggle styles to base.css) -> designer revising. 2 agents running (impl A + design B).
- Design B r2 done (849 words; 3 shoulds fixed; 1 nit declined). Critic re-reviewing B. Impl A still running.
- Design B r2 PASS (2 nits). Designer: fold nits + write design/C.md. B implementation waits for A to finish review (one impl at a time).
- A impl PASS (reviewer a5982 r1, 2 shoulds). Published v3-A (no visible change) version 1795647811-d516. A shoulds sent back to implementer. C design PASS r2; B change request (.sheet.flow) to designer, then D design. B impl waits for B delta re-check.
- C,D,F design PASS. B design final r5 (M.edges + untransformed read) relayed to B implementer mid-run. F implementer: copy Lucide LICENSE+SVGs from lucide-static 0.460.0. E design started (folder left).
- All designs A–H PASS (G r2). B implemented (aa874141), deleted card.css+mech.js; B code review by a5982 running. Next: C impl after B review passes.
- B impl PASS (a5982 r1; should: stageCSS units -> given to C impl; tL/tR -> C). Published v3-B version 1795649149-1481 (card.css, mech.js removed). Now: pages show finished/flat until C+D land (v2 print animation temporarily gone). C impl agent aa? started.
- C impl PASS (a5982 r1). Published v3-C version 1795650299-0bec. Deferred to overall review: markInset/breakpoint duplicated between cfg.cycle and base.css (B should measure mark) + C nits. D impl agent a? started; designer fixing DESIGN-v3 tL/tR, §8 up-fling, phone checklist.
- D impl PASS r2 (a5982). Published v3-D version 1795652735-fc98. Deferred nits: steel axles faint; head may cross E folder while both fade (check in E review). F impl agent ab5534 running.

## 2026-11-26 F done
- F impl (ab5534) -> review a5982 r1 PASS (critique/impl-F-r1.md). Published v7 (1795654018-499a): ornament.js/.css, cfg.js orn block.
- Deferred to overall review: phone toggle hides stamp contact moment ([should]; fix bed .95->~.90 or move toggle); F nits (ornament.js:75 comment, check 9 approximates D heads, Safari keyframe vars -> phone checklist, coupling to page.js smoother/cycle.narrow).
- E impl started (ad0e327) in parallel; told to re-read cfg.js before editing E block.
- H impl (afb01b) done: perf.js/css, cfg H block, checks/perf.check, smoke step 8 on. Awaiting review after E review. G impl (a56420) started 2026-11-26.
- E review r1 PASS (critique/impl-E-r1.md). Published v8 (1795657164-47b4): origami.js/.css + cfg.js with only fold block spliced (works/perf blocks held back until reviewed).
- Deferred to overall review: fold.fade .6->~.2 (heads rise through tucked folder on phones); B change card.js pass kind: spec.machine to createFolder (tucks phone folder lower). Phone checklist: shapes legible at 16px (crane weakest); add ?perf line.
- H review started with a5982 (r1).
- G impl (a56420) done; review r1 sent to a5982. H fix (afb01b) in progress for r1 [must] dcl.
- H r1 fixes done (afb01b). QUEUED: H r2 re-review by a5982 after its G review.
- G review r1 PASS. Published v9 (1795658079-c041): backdrop.js/.css + cfg works block spliced (perf block still held back).
- Deferred to overall review (G): phone print bed covers engine unit ~99% while pinned (move narrow engine?); no check proves drawn flywheel/governor use smoothed velocity; B change: generalise smoke 4b/6 to G's own first train.
- H r2 re-review sent to a5982.
- H r2 PASS. Published v10 (1795658300-fe02): perf.js/.css, cfg.js now = public cfg.js (all blocks). All 8 components live.
- Overall code review started: fresh agent a1cd6f, brief OVERALL-REVIEW-BRIEF.md (deferred items listed there). Next: route findings to owners (one fix agent per component, max ~2), reviewer re-check, final publish, report; confirm tree count/"moved in" wording with Kimball.
- Overall review r1 (a1cd6f): REVISE, 0 must, 9 should (critique/impl-overall-r1.md). Fix agent a8f310 applying all, brief in its prompt -> impl/overall-fixes-r1.md. Then a1cd6f re-reviews r2.
- Overall fixes r1 done (a8f310): all shoulds fixed, F check9 swap declined; NEW should: phone arm/head clash while stamping (cylinder p2, typewheel sign, musicbox borderline). Overall r2 sent to a1cd6f.
- Overall r2 REVISE: 1 should (arm/head clash: D heads.withdraw .2 + F arm.contact .8; time-resolved check 9). Sent to fixer a8f310. Then r3 by a1cd6f.
- r2 fix done: D heads.withdraw .25, F arm.contact .8, F arm.wait .25, check 9 time-resolved, 4d pins phone size. r3 sent to a1cd6f.
- Overall r3 PASS (critique/impl-overall-r3.md). Final publish v11 (1795662178-6ca1); scratchpad card == public/. Remaining nits (not done): F assert wait<contact order; B smoke fixed temp folder.
- Open with Kimball: bracketed filler lines (p1, p2 "[The search paid off, and]", p3, p5, p7) and trees line wording; real-device test; sharing waits for his yes.
## Delegation learnings (telegraphic)
- Reviewer + next implementer in parallel = 2 agents; worked. Shared cfg.js: tell each to re-read before edit, read back after.
- Publishing mid-flight: splice only reviewed cfg blocks into scratchpad copy; diff public vs scratchpad before each publish.
- Reviewer-proposed numbers can break other checks (withdraw .2 vs D smooth-exit); let fixer tune, reviewer confirm.
- Rigorous checks (time-resolved collision) surfaced real bug missed by per-component reviews: overall review earns its cost.

## 2026-11-26 round 2 (v4)
- Kimball feedback via relay (cmsg_01RsXWYsPEUfTevWD9Cwe8xgRQceW35Vq3H4Bm7smBciiW). His link db5266cb... = same artifact as U5oYSxb32 (same version id). Publish to U5oYSxb32.
- BRIEF-v4.md written; v3 snapshot at xmas-card/v3-public/. Plan: overall design v4 (component plan, labels toggle first) -> critic -> per-component loops.
- 2026-11-26: L design r2 done (designer a8570d). Sent to critic a7e5a61 for critique/design-L-r2.md. Constraint for v4: both bottom corners taken (Motion bottom-right, Labels bottom-left), so Continue needs another spot. Overall plan agent af378df still writing DESIGN-v4.md.
- 2026-11-26: L design r2 PASS (critique/design-L-r2.md). L impl agent a7ada79 started (impl/L-report.md); mount point kept in one fn so B4 can move it into .controls bar. DESIGN-v4.md r1 done (af378df): order L → B4 → K → E4 → R → M → P+D4 → G4 → overall review. Overall design critic aa21919 writing critique/design-v4-r1.md. Asked Kimball travel facts (who/when/highlight); map crop + print-of-folds use critic's defaults unless he says.
- 2026-11-26 14:2x: Kimball asked to find trip dates/photos. Found NL Oct 15-22 2024, Paris ~Oct 15-21 2025 (calendar + Kari's forwarded bookings); photos unreachable (no photo connector; Immich LAN-only). Replied with draft paragraph; asked who went. Facts in BRIEF-v4.md "Travel facts found".
- v4 design critique r1 REVISE (critique/design-v4-r1.md); designer af378df revising. Seam ruling: L bottom-left alone, appended to body, icon-only <380px; .controls = K + Motion bottom-right. Sent ruling to L impl a7ada79.
- Delegation learning: lookup agent on sonnet worked well for calendar+gmail (27 s); it had no Drive search or registry tool, so registry search must happen in the main chat.
- 2026-11-26: DESIGN-v4 r2 PASS (critique/design-v4-r2.md; 4 shoulds for B4/C4, E4, M, K go to each component's designer). Step-1 designer af38e0b started (G4a clock removal + B4 if in step 1). L impl a7ada79 still running. Owner q1 should also confirm trip dates.
- 2026-11-26: L built (impl/L-report.md, all checks green); reviewer a979028 writing critique/impl-L-r1.md. B4 + G4a designs PASS (critique/design-B4-r1.md, design-G4a-r1.md): drop `pendulum` from no-clocks grep; B4 lands 3 labels.check edits incl. line 201 fold boat→star; add lane() to DESIGN-v4 §1 R row. G4a/B4 impl waits until L passes (shared card.js/cfg.js). K designer started (design/K.md).
- 2026-11-26 14:50: Kimball gave travel notes (all 4 on both trips, price drops). Drafted 2 travel paragraphs -> copy/travel-v1.md; sent in thread. Card now 10 paragraphs: B4 impl must use 10 (B4.md assumed 9); map M finale per copy file. L impl fixing review r1 (a7ada79). E4 designer ae71c01 running.
- 2026-11-26 14:51: all 3 kids on both trips; third child = Parker. Travel copy says "all three kids". Asked Kimball what to say about Parker's year (card names only Garrett/Ellie).
- E4 design PASS (critique/design-E4-r1.md). Decisions file created: xmas-card/DECISIONS-v4.md (D1-D5). L r1 fixes in; reviewer a979028 re-reviewing (r2). Next design: R (rail).
- 2026-11-26 15:0x: L impl r2 PASS (critique/impl-L-r2.md). Published v12 (1795705125-035c) with labels. Routed to B4/C4: keep 60 px band + safe area clear at both corners; P4/P6 on phone checklist; 9b nit (band read from cfg). cfg labels.show=true now; set false before sending to family. Next impl: G4a then B4 (fold K CRs, D1 10 paragraphs, 3 labels.check edits, travel + Parker copy only after owner OK).
- 2026-11-26 15:04: Kimball proposed new playback model (D7) + asked backup first. Backup: xmas-card/backups/v12-labels-2026-11-26/ (= published v12). Told B4 impl aa2a529 to land only G4a + copy (10 paras); told R designer ae480ae to pause. Next: planner revises DESIGN-v4 to r3 for D7, then critic, then re-check K/E4 designs. Mechanisms fixed per owner; no broken-animation fix slot.
- 2026-11-26 15:1x: DESIGN-v4 r3 (§12 playback, §13 origami placement) by af378df; critic aa21919 reviewing (critique/design-v4-r3.md). Sent Kimball 6 mechanisms (pick: swing-arm pick-and-place; runner-up margin conveyor) + defaults (replay knob only; Continue stays as Next page). Build order r3: B4r+C5 → K/E4 amendments → O → M → P+D4 → G4. G4a impl aa2a529 still running (G4a + copy only).

## 2026-11-26 ~15:30
- K r3 done (design/K.md). K placed 2nd in controls (O, K, Motion) per B4r; new critic agent started -> critique/design-K-r2.md (old critic aa21919 unreachable).
- B4r+C5 implementation agent started -> impl/B4r-C5-report.md. Then a separate reviewer.
- Still waiting on Kimball: publish G4a+copy to shared link (Publish it / Not yet). Scratchpad already holds the G4a files.
- K r3 critique (design-K-r2.md): REVISE. Must: host.start(i) must be idle-only (it was the replay reset). Sent to the B4r implementer as start(i) idle-only + a separate replay(i). K designer is resumed for r4 (must + shoulds D2b, hold-Enter, 480px fit). Order ruling: K second.
- Delegation note: a critic's short id (aa21919) can't be reached after compaction; keep full agentIds in these notes.
- Agents (full ids): K/E4 designer a367a8eec65f9b04b; design critic ae90f5d4f2cae99fc; B4r+C5 implementer a02a7be350e0b8385; O designer abca72b3a23d27341.
- K r4.1 PASS (critique/design-K-r3.md). E4 r3 PASS (critique/design-E4-r3.md): lip stays down, chuteBox exported, coverage ±10%. B4r implementer was told: split start/replay, K label at 600px, 4th-fold warning plus a check.
- O design started -> design/O.md. Next: critic ae90f5 critiques O; after B4r+C5 is built, a separate reviewer; then K+E4 implementation.
- O r1 (design/O.md): swapped the fixed post for a lead-screw column with a carriage and a swinging claw arm (a fixed post can't reach on phones). Tell Kimball at the next report: it is still a swing arm, now riding a column. Critic ae90f5 is reviewing -> critique/design-O-r1.md.
- E4 r4 PASS (critique/design-E4-r4.md): margin rule y=min(bedY, stageH-edge)-s; coverage prints `need`; C5 req 1 raises cycle.rigUp by `need`, and Kimball is asked first if need > 32 px. E4 implementer must take the r4 shoulds (rigGeom/cfg in place of literals; print need with a 56/48 px phone box).
- O r1 PASS; the O designer is folding the shoulds into r1.1. Told Kimball about the lead-screw column (14:xx reply).
- Next design: M (brass map).
- O r1.1 PASS (critique/design-O-r2.md). For O's implementer: P6b must require at least 2 px (arm.clear); E4 SHEET.x +~2.6 px in O's landing (or asymmetric jaws); nit: jaws close only 0.5 px, so make the grip visible.
- M design started.
- M r2 PASS (critique/design-M-r2.md). For M's implementer: at 390 px make the NL callout shorter or translucent (it hides Iceland and Scandinavia); check route dots against the callouts. M designer: aa40134e82a3c96bc. No home pin (Kimball's location kept off the card).
- G4 design started (last design).
- B4r+C5 built (impl/B4r-C5-report.md): 272/272 checks pass. Deviations: snap .007, --tail padding, D/F numbers changed (heads gap 16, fade 12 px), relaxed origami/ornament bounds. Phone folder coverage is 5 of 10 at 390 (E4 r4 `need` addresses it). Reviewer a974a22c947a73164 -> critique/impl-B4r-C5-r1.md.
- P+D4 designer a66267c3433eebff9 -> design/P.md.
- Publishing B4r+C5 changes the shared link, and it stacks on the unpublished G4a+copy, so both need Kimball's yes (still pending).
- B4r+C5 impl PASS (critique/impl-B4r-C5-r1.md, reviewer a974a22c947a73164). Shoulds (the skipped-page t0, scroll restore) are being fixed by a02a7be, which then builds K+E4. Phones have no origami folder until E4 lands (a regression vs G4a), so hold the publish of the B4r build until E4 passes, unless Kimball says otherwise.
- P r1 PASS (critique/design-P-r1.md). G4 is being designed by a66267c -> design/G4.md.
- G4 r1 PASS (critique/design-G4-r1.md). Shoulds: clamp the crane set-down above the controls at 390 px; fix the fast hook drop. a66267c folds them in (G4 r1.1), then implements P+D4 in parallel with a02a7be's K+E4 (no shared files). All designs are now done.
- 17:09 Kimball said "Publish" (main chat) for the G4a+copy update only. v13 is live on the shared (public) link. Each later publish to this link needs his own yes; ask each time.
- The B4r build waits until E4 lands (phone folder), then ask him before publishing.
- P+D4 reviewer a046ca99c42e0d40e -> critique/impl-P-D4-r1.md.
- 17:20 Kimball asked: a critic validates his prompts and instructions against the current version, plus a light "improve codebase architecture" pass (mattpocock-skills:codebase-design), then build card v3 from the results. He is testing whether misses are caught. Brief: xmas-card/ADHERENCE-REVIEW-BRIEF.md. Start the critic when P+D4 review (a046ca) ends, to keep about 2 agents. Plan: build v3 and publish it as a separate PRIVATE preview artifact; ask before replacing the shared link.
- Self-known process miss to confirm: at times 3 agents ran at once (implementer + designer + critic).
- 17:22 Kimball asked for a separate agent to come up with more 3D-looking gears and parts, and to show him sample options before they go in the card. Sampler a9429706b10b51451 -> xmas-card/samples/gears-3d.html; I publish it as a new private artifact and ask him to pick. Nothing goes into the card until he picks.
- P+D4 impl REVISE (critique/impl-P-D4-r1.md): musts are the beam crosshead running into its cylinder cover and the Watt linkage running inside the barrel; shoulds are throttle open:90, the pose memo with a reused `s`, and reduced-motion specificity. Queued for a66267c.
- Agent queue (keep about 2 at once): running K+E4 a02a7be and 3D sampler a942970. Next free slot -> the adherence critic (Kimball's ask), then the P fix.
- 3D gear samples published PRIVATE: https://claude.ai/artifact/Vw5hayBw9EcofvRJKAyjaQ (source xmas-card/samples/gears-3d.html). Asked Kimball to pick 1-6 (my pick: No. 2 Extruded rim). Waiting on his pick.
- Adherence critic a0ef5fef2b825d10c running -> critique/adherence-r1.md. Running agents: K+E4 a02a7be, critic a0ef5fe. The P fix is queued.
- K+E4 built (impl/K-E4-report.md), plus the B4r r1 fixes (296 -> 347 pass; E-r2a red on purpose). Phone folder coverage: need=32 px; 6 of 10 pages at 390 get a folder. Options for Kimball (it changes the spacing he liked): rigUp 88 (+32 px per page) | 48 px box + rigUp 72 (+16) | accept 6 of 10. Ask him after the gear pick (one question at a time). Reviewer a46c8f643109dd209 -> critique/impl-K-E4-r1.md.
- Queue: P fix (a66267c), then O build, M build, G4 build, the adherence results -> v3.
- Adherence r1 (critique/adherence-r1.md): MET 41 · PARTIAL 17 · MISSED 2 · UNCLEAR 4. Told Kimball. v3 defaults (unless he objects): idle machinery on wall time (P fix + G4), label back to "Continue" (his word), earlier print trigger + new cue (B4r/K), show all 2-3 folds via O, bracket/confirm copy (mentioned, not changed), process: about 2 agents max, separate implementer from designer going forward.
- Asked him 3 calls: gear style (1-6), tray kept or replaced by lift, phone spacing (+16 with a 48 px folder | +32 | keep the 6 of 10).
- Running: K+E4 reviewer a46c8f6, P fix a66267c.
- Process correction: from now on, a different agent implements each component than designed it (P designer = implementer was flagged).

## 2026-11-26 17:40 gear decision (logged in BRIEF-v4)
- Picks: extruded rim + fixed sunlight + engraved (NO patina) + shaded cylinder/vessel. Phones fine per owner (17:38): don't restrict styles for phone blur.
- Tilted deck: one place each: (a) bg gear set meshing across two planes, (b) one tilted machine.
- NEXT (when an agent slot frees; 2 running now: a46c8f643109dd209 reviewer, a66267c3433eebff9 P fix): resume sampler a9429706b10b51451 -> targeted edits to samples/gears-3d.html: drop .pat, add "Chosen combination" plate (No.2+3+6), two tilted plates (two-plane mesh; tilted machine), pickline update; republish same path privately (Vw5hayBw9EcofvRJKAyjaQ). Then a separate critic checks it.
- Then: fold combo into svg.js gear builder + P/G4 (sunlight mask capped 2-3 gears on screen, frame cost only).
- Still open with owner: tray keep/replace; phone folder spacing (+16/48px box, +32, or 6 of 10).

## 2026-11-26 17:40 owner answered both open questions (logged in BRIEF-v4)
- Tray: NO. Lift into place replaces it. Drop tray from v3 list (adherence row 17 closed).
- Phone origami: keep his spacing, origami above EVERY paragraph on phones ("fits fine above the paragraphs"). E4 change: remove coverage skip (need=32 gate) on phones; place folder in the existing gap above each page, overlap allowed; E-r2a test rewritten to expect 10/10. No rigUp change.
- Nothing waits on owner now. Queue E4 change after K+E4 review (a46c8f643109dd209) returns; a different agent than designer a367a8eec65f9b04b implements? (implementer was a02a7be350e0b8385; keep that, reviewer separate).

## 2026-11-26 17:45
- K+E4 review r1 PASS (critique/impl-K-E4-r1.md). Shoulds: continue.css:6,:20 overflow hides lever test label; Motion off pages 9+10 may share one stop ("of 9", para 10 unreachable; estimate). Nits incl. unused .of-chute.
- Sampler a9429706b10b51451 resumed on samples/BRIEF-gears-r2.md (running with P fix a66267c3433eebff9 = 2 agents).
- QUEUE next slot: implementer a02a7be350e0b8385 -> K/E4 fixes: the 2 shoulds + nits + phone origami on all 10 pages (drop need gate; E-r2a expects 10/10). Then a separate reviewer.
- After sampler: separate critic checks the samples page, then publish privately to Vw5hayBw9EcofvRJKAyjaQ and show owner.

## 2026-11-26 17:50
- P fix r1 done (impl/P-D4-report.md): 5 fixes + idle drive (plant.idle mill 1.2/beam .4/pump .6 rad/s on frame time; off unless G4 enables per part; Motion off stops). All suites pass except E-r2a.
- Running: sampler a9429706b10b51451 (samples r2), implementer a02a7be350e0b8385 (impl/BRIEF-K-E4-r2.md). = 2.
- QUEUE next slot: P re-review r2 by a SEPARATE reviewer (not a66267c3433eebff9) -> critique/impl-P-D4-r2.md.
- Then: samples critic; G4 impl (enables idle per part; plays[i].top from B); O fixes; M fixes; v3 remedies; overall review.

## 2026-11-26 17:58
- Samples r2 done by a9429706b10b51451 (not published; backup samples/backups/gears-3d.r1.html). Combination plate 13.8 KB (+3.5), two-plane 9.5 KB, tilted machine 13.6 KB; 2 masks/frame. Tilted plates unseen (no renderer).
- Samples critic a250e30ca5cc7a5a0 running (samples/CRITIC-gears-r2.md -> critique/samples-gears-r2.md). With implementer a02a7be350e0b8385 = 2 agents.
- On PASS: publish privately to Vw5hayBw9EcofvRJKAyjaQ (same file path samples/gears-3d.html), show owner, say tilted plates unseen by us.
- QUEUE: P re-review r2 (separate reviewer).

## 2026-11-26 18:03
- Samples critic PASS (critique/samples-gears-r2.md). Shoulds: upright pinion drawn over whole crown ring (line 374) may look like it sits on the teeth; pinion tip dips ~1.6 px below crown face (line 368). Not fixed yet; fold into the card build or fix if owner notices.
- Samples published privately: Vw5hayBw9EcofvRJKAyjaQ version 2 (1795715714-52d6). Shown to owner.
- P re-review r2: fresh reviewer a0418d53db20741e7 (critique/BRIEF-impl-P-D4-r2.md). Running with implementer a02a7be350e0b8385 = 2.

## 2026-11-26 18:10
- K+E4 r2 done (impl/K-E4-r2-report.md): 352 pass. Phones 10/10 (390: 4 above, 6 tucked; last-resort spot may overlap paper edge), need + C5 req 1 dropped, core.tray -> core.topBand, label clip fixed, Motion-off "of 9" bug real and fixed (D15, U1b), .of-chute deleted. Open: O.md wide-layout prose assumes gate left -> O implementer.
- Re-review r2 by a46c8f643109dd209 -> critique/impl-K-E4-r2.md. Running with P reviewer a0418d53db20741e7 = 2.

## 2026-11-26 18:20
- K+E4 r2 PASS (critique/impl-K-E4-r2.md), 352+17 pass. 3 nits (lever text vertical clip, phone checklist line, check-only roller clearance) -> v3 cleanup.
- placer.js and map.js are STUBS (8 lines). O impl started: a02a7be350e0b8385 on impl/BRIEF-O-r1.md. Reviewer later: a46c8f643109dd209.
- Running: O impl + P reviewer a0418d53db20741e7 = 2.
- Publish-after-component: link is public, so no publish without his yes; plan a private preview artifact for v3. SUPERSEDED 2026-11-30: owner says publishing the card to his own private artifact needs no ask and no worry (see HANDOFF-TIMELINE.md §3).

## 2026-11-26 18:28
- P r2 PASS (critique/impl-P-D4-r2.md). Shoulds: idle on absolute clock -> jumps after hidden tab / Motion back on (violates eased rule); P.md:417 + G4.md:298 stale "no idle"; NO BACKUP before P fixes (process miss; log for overall review/adherence).
- Design S started: a9429706b10b51451 on design/BRIEF-S-gear-finish.md (svg.js finish, shaded parts, one two-plane set + one tilted machine in G4 layout, idle clock fix, flip-clone light). Critic next: ae90f5d4f2cae99fc. Implementer: fresh agent (not a9429706, not a66267c3).
- Running: O impl a02a7be350e0b8385 + S designer = 2.
- After: G4 impl (with S), M impl, v3 remedies, overall review, private preview.

## 2026-11-26 18:45
- Design S r1 done (design/S.md): walls on all gears, engraving 11/12, sunlight 1 gear per screen width (≤2 masks), shaded cyl/vessel, crown drive in hero + deck engine at end (on-screen writes only, never cloned), --lx:-1 on mirror, accumulated eased idle; P.md/G4.md stale lines updated. ~45 KB markup (bandwidth concern).
- Critic ae90f5d4f2cae99fc on it -> critique/design-S-r1.md. Running: O impl + S critic = 2.

## 2026-11-26 18:55
- Design S r1 PASS (critique/design-S-r1.md). Shoulds: bake wall offsets + mirror light flip into SVG (Safari); crown may vanish on phones (scale <.45), report 360/390; <symbol>/<use> reuse; size/DOM/frame-time checks. ~45 KB generated at load, ~8 KB code downloaded.
- G4+S impl: fresh agent a237da5df4c5af2f5 on impl/BRIEF-G4-S-r1.md (also P idle clock fix, plays[i].top). Running with O impl a02a7be350e0b8385 = 2. File ownership split in brief.
- Reviewers later: O -> a46c8f643109dd209; G4+S -> a0418d53db20741e7 (did P r2, wrote none of G4/S).
- Remaining: M impl (designer aa40134e82a3c96bc; implementer must differ), v3 remedies (Continue label, earlier trigger + new cue, math helper merge, end-of-print constant, stubs not published), overall review, private preview.

## 2026-11-26 19:20
- G4+S impl r1 done (impl/G4-S-report.md). Crown scale .70 at 360/390. 1280: 188 KB, 1,141 nodes, ≤53 writes. Deviation: single speed cap on hook path -> staged machine waits at 88% at 1280. Not done: checks 11, 14, 20. B cfg comment still "tray". labels 11 fails on O's arm tags (O in progress).
- Review: a0418d53db20741e7 on critique/BRIEF-impl-G4-S-r1.md. Running with O impl = 2.

## 2026-11-26 19:40
- G4+S r1 PASS (critique/impl-G4-S-r1.md). Shoulds: check 20 overlap at 1280 (gear train box ∩ beam engine 145x82, maybe boxes only); crane staging/return jumps after hidden tab. 88% stage OK (eases to rest).
- G4+S r2 fixes: a237da5df4c5af2f5 (same implementer). Re-check by a0418d53db20741e7 after. Running with O impl = 2.
- NEXT slot: M impl (fresh implementer, not aa40134e82a3c96bc).

## 2026-11-26 20:05
- G4+S r2 done (impl/G4-S-r2-report.md): crane dt-clamped (28b), check 20 real shapes -> beam engine moved to y .9, 0 overlaps at 7 widths; checks 11, 14 landed; cfg comment fixed. Implementer asked whether reduced motion stops deliveries -> answered: only the Motion switch governs; device setting = starting state (owner correction 11-25). Implementer aligning + check.
- Then re-check by a0418d53db20741e7 (G4-S r2).
- 20:15 G4+S: Motion switch alone governs movement (check G36); backdrop/plant/CSS no longer read the media query. Re-check r2: a0418d53db20741e7 -> critique/impl-G4-S-r2.md.

## 2026-11-26 20:35
- G4+S r2 PASS (critique/impl-G4-S-r2.md). Component done.
- M impl: a237da5df4c5af2f5 on impl/BRIEF-M-r1.md. Reviewer later: a0418d53db20741e7 or a46c8f643109dd209 (neither designed/built M).
- Running: O impl a02a7be350e0b8385 + M impl = 2.

## 2026-11-26 21:00
- O impl r1 done (impl/O-report.md): 408 pass, 3 fail (P5, P6b synthetic, P8). Deviations listed in report. Needs design round: E4 lip vs claw (blocks item up to 12.5 px); arm rises 27.6 px over stage top under "above" folders.
- O design r2: designer abca72b3a23d27341 on design/BRIEF-O-r2.md. Then critic ae90f5d4f2cae99fc, then implementer a02a7be350e0b8385, then reviewer a46c8f643109dd209.
- Running: M impl a237da5df4c5af2f5 + O designer = 2.
- 21:25 O design r2 written (design/O.md r2, E4.md r6 note): claw -> brass suction cup waiting beside exit (P5/P6b), level swings + E4 above-folder lowered ~1 px (P8), side-step before downward returns, new P18; 1.03 s job. Deviations accepted mostly (below 28 conditional; jaw items retired). Owner was told "swinging claw arm" earlier -> mention cup swap in report. Critic ae90f5d4f2cae99fc -> critique/design-O-r3.md.

## 2026-11-26 19:50 UTC (owner 12:47 MT)
- Owner (19:47): fix samples; smaller picks-only sample file, copy-and-adjust into card; tilted almost side on; flat combined gear; question: would WebGL/3D libs be simpler? (answer in reply: both sides).
- Samples r3: a9429706b10b51451 on samples/BRIEF-gears-r3.md -> samples/gears-picks.html; publish to his existing page Vw5hayBw9EcofvRJKAyjaQ (= ea4cf140) with files list. Full page backed up as backups/gears-3d.r2.html.
- O design r2 REVISE (critique/design-O-r3.md): [must] swing band must include stem/bellows/pin (start at e − headroom, pad); [must] 1280 reach ~700 px/s vs vmax 500 -> reach .12 grip .08. Also 1.7 px cup clearance at 1280; P18 exception too narrow. QUEUE to designer abca72b3a23d27341 when slot frees.
- Running: M impl a237da5df4c5af2f5 + sampler = 2.
- 20:15 UTC samples r3 done: samples/gears-picks.html; card cfg.js (crown S .16, V .99; deck S .16), plant.js crown walls/shadow/interleave/pinion fixes; backups backups/pre-gears-r3/, samples/backups/gears-3d.r2.html. Publish map: page at root + public/{tokens,backdrop,plant}.css, public/{cfg,svg,plant}.js. Critic a250e30ca5cc7a5a0 -> critique/samples-gears-r3.md. Then publish to Vw5hayBw9EcofvRJKAyjaQ.
- 20:25 UTC M impl r1 done (impl/M-report.md): all suites pass except M4 (map.js 15.6 KB raw vs 10 KB) and continue D4 (K's map leg, owned by continue.*). Decision (coordinator): raise M4 budget to 16 KB raw, keep compass/plane/routes; continue D4 -> fold into next O/K impl round (a02a7be350e0b8385). Reviewer a46c8f643109dd209 on critique/BRIEF-impl-M-r1.md. Running: samples critic + M reviewer = 2. O design revise still queued (abca72b3a23d27341).
- 20:45 UTC M review r1 REVISE: [must] map.js:6 named home state in a shipped comment (not published; grep of published scratchpad copy + public/ + samples found only that line); privacy check stripped the phrase. [should] budgets. Sent to M implementer a237da5df4c5af2f5: reword, rewrite check to scan all public/ with denylist kept only in check file; budgets map.js 16 KB, others actual+5% if total ≤10 KB gzip. Then re-review a46c8f643109dd209.
- 20:55 UTC samples r3 PASS (critique/samples-gears-r3.md), should: tune() overwrites heightV knob -> sampler fixing. Published picks page to Vw5hayBw9EcofvRJKAyjaQ v3 from scratchpad/gears-picks (root) with public/{tokens,backdrop,plant}.css, {cfg,svg,plant}.js. Republish after fix (recopy files).
- Queue: O design revise (abca72b3a23d27341) when a slot frees.
- 21:00 UTC picks page heightV fixed; republished Vw5hayBw9EcofvRJKAyjaQ v4. O design revise sent to abca72b3a23d27341 (r2.1). Running: M fix a237da5df4c5af2f5 + O designer = 2. Then critic ae90f5d4f2cae99fc, implementer a02a7be350e0b8385 (with continue D4 map leg), reviewer a46c8f643109dd209.
- 21:15 UTC O design r2.1 (abca72b3a23d27341): band covers item+stem/bellows/pin; reach .12 grip .08 (1280 ~460 px/s; job+return 1.65/1.68 s); cup 16 px 2.7 px clearance; P18 widened; E4 O4 re-check. Critic ae90f5d4f2cae99fc -> critique/design-O-r4.md.
- 21:25 UTC M r2 fixed (a237da5df4c5af2f5): home state removed from public/, privacy check scans all 32 public files; total 22.9 KB raw / 9.9 KB gzip; compass dropped. Internal docs (design/M.md, critiques, reports, backups) still name the state: not shipped, left as is. Re-review a46c8f643109dd209 -> critique/impl-M-r2.md. Running: O critic + M reviewer = 2.
- 21:35 UTC O design r2.1 PASS (critique/design-O-r4.md). Shoulds: P2 print 1280 (3 items need page ≥206 px); narrow: swing back before return travel. O r2 impl + K map leg: a02a7be350e0b8385 on impl/BRIEF-O-r2.md. Running: M reviewer + O impl = 2.

## 2026-11-26 20:45 UTC owner: 3D yes, no premature optimisation (logged in BRIEF-v4 incl. standing rule)
- Size not a concern; constant 3D OK; Motion becomes 3 states: 3D / 2D / Off. Adults, better phones.
- Standing rule for all briefs: no optimising for unverified constraints; critics cite facts/measurements or ask.
- Plan: (1) M: restore compass, drop byte-budget gate (after M re-review returns). (2) three.js sample on picks page: crown drive + flat combined gear in real 3D, beside SVG, to compare look (designer a9429706b10b51451? it made the SVG picks; fine for sample). (3) Design "3D mode" (D3): which parts render in three.js, 3-state switch (3D/2D/Off; device reduced-motion -> Off start), layering with DOM paper, Labels, print = 2D/static. Then critic, impl, review.
- Running: M reviewer a46c8f643109dd209 + O r2 impl a02a7be350e0b8385 = 2. Queue (2) next slot.
- 20:45 M r2 PASS (impl-M-r2.md). Queued: compass restore + drop M4 gate (implementer a237da5df4c5af2f5) after O lands. Started three.js sample r4 (BRIEF-gears-r4-three.md).
- 21:0x three.js r4 built (three 0.187.0, public/three-gears.js); critic started (critique/BRIEF-samples-gears-r4.md).
- 21:xx O r2.1 impl done (a02a7be350e0b8385): 379 pass; P2/P18 fail: 40/180 real pages (h 77-138 at 800/1024/1280) too short for swing band -> r1 fallback sweeps resting items by up to 29 px. K map leg passes (D4). Sent to designer abca72b3a23d27341 for r2.2, then critic ae90f5d4f2cae99fc. Running: samples r4 critic a22ca368236417c7a + O designer = 2. Queue: compass restore (a237da5df4c5af2f5).
- three.js r4 REVISE (samples-gears-r4.md): [must] 3D brass dark (p90 114 vs 181), [should] crown 15-17deg not ~9, Off snaps to rest. Sent back to builder a68bd8e2c1b7e224c; re-check by a22ca368236417c7a. Running: O designer + samples fix = 2.
- O design r2.2 done (abca72b3a23d27341): short pages fill near-folder spots last; arm passes in front, never stops over; side-pose home (reach .15 grip .06 ~480 px/s). Critic ae90f5d4f2cae99fc -> critique/design-O-r5.md. Running: samples fix a68bd8e2c1b7e224c + O critic = 2.
- O r2.2 REVISE (design-O-r5.md): [must] 6b gap brings back stem/pin overlap ~9+pinR; [should] 6c only if P2 shows need; open 6e. Back to designer abca72b3a23d27341 for r2.3, then critic ae90f5d4f2cae99fc.
- O design r2.3 PASS (design-O-r6.md; shoulds: P2 per-rung incl 800/1024, P18 print max overlap ~10+pinR). Impl -> a02a7be350e0b8385. Reviewer later: a46c8f643109dd209. Running: samples fix + O impl = 2. Queue: compass restore a237da5df4c5af2f5.
- three.js r5 PASS (samples-gears-r5.md). Published samples page Vw5hayBw9EcofvRJKAyjaQ v5 (privately). Glint question to owner. Compass restore + drop byte gates -> a237da5df4c5af2f5 (reviewer later a46c8f643109dd209). Running: O r2.3 impl + compass = 2. Next: D3 3D-mode design.
- O r2.3 built (a02a7be350e0b8385): 380 pass, P18 red (4x 1280 6b pages 3 passes > n-1; 12 pages link crosses fold below <=.9 px). 6b overlap 12 px .26 s. Deviations: 6c either gate, reach .15->.19, ladder bound phi_side, P18 ii/iii widened. Sent to designer abca72b3a23d27341 r2.4 (tolerance or fix), then critic ae90f5d4f2cae99fc.
- O design r2.4 (tolerances in P18) -> critic ae90f5d4f2cae99fc (design-O-r7.md). M r3 compass restored + M4 removed (a237da5df4c5af2f5) -> reviewer a46c8f643109dd209 (impl-M-r3.md). Running = 2. Next: D3 3D-mode design brief.
- M r3 PASS (impl-M-r3.md); seams fixture headroom + compass label sent to a02a7be350e0b8385 with O r2.4. D3 design brief design/BRIEF-D3-3d-mode.md -> fresh designer.
- D3 design r1 done (acdab7fd428123e8e): bg layer 3D (gears, plant, engine, crane, crown, deck; map last); text/paper/heads/folder/stamp/placer stay SVG; one canvas aligned to 2D layout; hidden SVG keeps labels; print static. Components C1-C10. Open: 3D heads/arms (owner), glint (owner), phone frame time. Critic fresh -> critique/design-D3-r1.md.
- D3 r1 REVISE (design-D3-r1.md). Ruling: 3D map out of scope (owner asked gears and such) -> owner question; map 2D all modes. Shoulds sent to designer acdab7fd428123e8e for r2; re-critic a5d97f27415f0ee9b. O r2.4 impl a02a7be350e0b8385 still running.
- O r2.4 built: 413 pass; seams fixture fixed (seams 20, jump 12; smoke fails empty modes); compass labelled. Reviewer a46c8f643109dd209 -> critique/impl-O-r2.md. Running: D3 designer r2 + O reviewer = 2.
- D3 r2 PASS (design-D3-r2.md; should: Off freezes drawn pose incl governor/gauge). Impl C1+C2 -> fresh implementer (impl/BRIEF-D3-C1C2.md); reviewer later a5d97f27415f0ee9b? no: it critiqued design, fine to review impl (didn't build). Owner questions to ask: 3D map (Q8), 3D heads/arms, glint.
- O impl r2 PASS (impl-O-r2.md): 463 checks, no skips. should: P18 report real max 0.87 vs synthetic 1.00 (report-only); nit: screw unlabelled -> queue with next O/labels touch. O+K map leg DONE. Next free slot: v3 remedies (Continue label, earlier print trigger/cue, merge math helpers, one end-of-print const, stubs not published, K/E4 nits, screw label) AFTER C1C2 lands (both touch card.js).
- D3 C1+C2 built (a9b09638ed7e08670): 456/456 incl three-card 28; D8 fixed. Review a5d97f27415f0ee9b -> critique/impl-D3-C1C2.md. C3 GL kit -> a9b09638ed7e08670 (glint cfg knob, default today). Running = 2. Queue: v3 remedies + screw label after C3.
- D3 C1+C2 PASS (impl-D3-C1C2.md; should: spawnSync timeout for gl mode; 5 nits incl Off rebuild gantry pose) -> folded into C3 for a9b09638ed7e08670. C3 still running. Remedies queued until C3 lands (card.js overlap).
- 00:31 owner: 'Go 3d, keep glint. It all looks good.' -> map + heads + stamp/placer arms 3D; glint kept. D3 r3 scope addendum -> designer acdab7fd428123e8e, critic a5d97f27415f0ee9b. C3 brightness fix in progress (a9b09638ed7e08670).
- 00:34 owner: print machines trigger by scroll position then complete job (no scrubbing); Labels toggle -> Testing & tuning toggle with per-machine live controls. Logged in BRIEF-v4. Design brief design/BRIEF-PT-trigger-tuning.md queued for a fresh designer when a slot frees (running: D3 r3 designer + C3 impl).
- D3 r3 (acdab7fd428123e8e): map GL under SVG overlay; heads/arms canvases behind/front of paper; C10-C17 (C16 folder in scope: owner's 'Go 3d' answered list incl folder). Critic a5d97f27415f0ee9b -> design-D3-r3.md, told to flag scroll-scrub assumptions vs 00:34 rule. PT design (fresh designer) next free slot; C11+ build waits for PT.
- D3 r3 REVISE (design-D3-r3.md): [must] 3D rim inset for placer (P18-3D); shoulds: heads/stamp rim over paper, canvas CSS, PT before C11+. Sent to designer acdab7fd428123e8e for D3 r4 + PT.md (same designer, then critic a5d97f27415f0ee9b).
- 00:40 owner: 'Can we defer those decisions and build?' -> defaults + tuning knobs, critics block only on real breakage; build now. Told designer acdab7fd428123e8e; C3 a9b09638ed7e08670 continue.
- D3 r4 + PT.md (acdab7fd428123e8e): inset front faces (SC1, P18-3D, H2, RA1); canvas CSS; feed bed deferred off; §11 deferred defaults. PT1 job clock, PT2 machines leave on clock, PT3 tuning panel. Order C4 -> PT1 -> PT2 -> C5-C10 -> C11-C17; PT3 any time after PT1. Quick critic a5d97f27415f0ee9b (breakage only) -> design-D3-r4-PT-r1.md.
- D3 r4 + PT r1 PASS (design-D3-r4-PT-r1.md; 7 deferred notes). C3: X1 now reports (ruling). C3 review a46c8f643109dd209 -> impl-D3-C3.md. C4 + PT1 build -> a9b09638ed7e08670. Then PT2, C5-C10, C11-C17, PT3 after PT1; v3 remedies + screw label.
- C3 PASS (impl-D3-C3.md, 3 nits -> fold later). C5 trains (works3d-trains.js, new file) -> fresh implementer in parallel with C4+PT1 (a9b09638ed7e08670). Reviewers available: a46c8f643109dd209, a5d97f27415f0ee9b.
- C5 built (a3e0af9437359f3da): works3d-trains.js, W0-W5; hooks in works3d.js, three-gears.js, svg.js, cfg three.wk. Suite reds = PT1 mid-edit (same with C5 reverted). C6+C7 -> same implementer; review C5-C7 together later (reviewer a5d97f27415f0ee9b).
- C4 + PT1 built (a9b09638ed7e08670): pt.check, smoke jobs, three-card.shot.mjs harness (headless 3D). at stays .95 (1.0 skips page 1 at load). 2 Off failures (deck nudge, pixel strip) -> fix, then PT2. Review C4/PT1/PT2 together after.
- C6+C7 built (a3e0af9437359f3da): plant3d-engines/vessels/kit.js; far pass live; plant3d.check 7/7. X12 reds = Off bug (a9b09 fixing). C8 -> a3e0af9437359f3da; C9 waits for PT2 (shared file). Reviews pending: C4+PT1+PT2 and C5-C8.
- C8 built (a3e0af9437359f3da): S1/S2; X6 at 1280 flaky (headless perf, not gate per design). Review C5-C8 -> a5d97f27415f0ee9b (impl-D3-C5-C8.md). a3e0 idle; next for it: C10 (rig+map host) needs C3,C4 only; card.js slots overlap with PT2? check before assigning.
- C5-C8 PASS (impl-D3-C5-C8.md). Owner-visible: 3D darker at 1280 (X1 dmed -41..-53), glint not showing (X9 0%) -> a3e0af9437359f3da fix + X6 sample N frames, gate only on 0.
- Off fixes + PT2 done (a9b09638ed7e08670): S36, X12 real DPR, J6/J7; harness 27/0. C9 -> a9b09. Review C4+PT1+PT2+C9 queued (a46c8f643109dd209) when a slot frees. Then C10 -> C11..C17, PT3, remedies.
- a3e0 done: X9 gated (1.18%/0.55%), X1 1280 −10..−15, X6 12 frames; shot 29/0. Review C4+PT1+PT2+fixes -> a46c8 (C9 reviewed after it lands).
- Review C4+PT1+PT2+fixes PASS (a46c8; 524 checks, shot 29/0; should: X9 differential). X9 fix + C10 -> a3e0. C9 building (a9b09). Next: review C9+C10, then C11..C17, PT3.
- C9 done (a9b09): engine3d.js, heads iconParts, works3d hook; harness 29/0; X1 gantry +20/−38, engine −45 (tunable). Review C9 -> a46c8. a9b09 idle until C9 PASS, then C11.
- C9 review PASS (a46c8; harness 29/0 on pre-C10 snapshot; X1 darkness tunable). Live fails from concurrent C10 + kids split, expected. Next: C11 to a9b09 after kids split; review C10 + split by a46c8.
- C10 + X9 differential done (a3e0; shot 37/0; RG0/RG1/RG3/X13). Review C10 -> a46c8. a3e0 holds until kids split lands, then C11.
- Kids split done (a9b09; Ellie typewheel, Parker cylinder, tunable; 19 suites, shot 37/0). Added to a46c8's C10 review. C11 -> a9b09. a3e0 idle (next: C12 placer arm after C10 PASS).
- C10 + kids split review PASS (a46c8; 531/2, D13 fails from C11 WIP; should rig3d.js:133 DPR cap). DPR fix + C12 -> a3e0. C11 in progress (a9b09).
- C11 done (a9b09; RP1 25,600 frames match; C9 nit fixed). D13 fail = C12 placer3d import (told a3e0). Review C11 -> a46c8. a9b09 holds; next C13/C14 heads after C11 PASS.
- C11 review PASS (a46c8; 537/0 live; 4 nits). C13+C14 -> a9b09. C12 in progress (a3e0).
- C13+C14 done (a9b09; heads3d-a/b.js; harness 39/0; typewheel 0.18px high tunable; X13 loosened). Review -> a46c8. a9b09 holds; next C15 stamp arm or PT3.
- C12 done (a3e0; placer3d.js, RG3b DPR fix, D13 ok, RA2 29 jobs; harness 39/0). C12 review queued on a46c8 after C13/14. C15 -> a3e0. a9b09 idle (next C16 or PT3).
- C12 PASS, C13/C14 PASS (a46c8; 545/0, harness 39/0). Shoulds: clamshell platen flicker heads3d-a.js:114, X13 too loose -> a9b09, then C16. C15 in progress (a3e0). Remaining: C17 map, PT3, remedies, overall review, preview.
- 2026-11-27: platen+X13 fixed, C16 done (a9b09; suites pass, harness 39/0). Review -> a46c8 (BRIEF-impl-D3-C16.md). C17 map -> a9b09. C15 still with a3e0. Remaining: PT3, remedies, overall review, preview.
- 2026-11-28: C15 done (a3e0; arm3d.js; 24 suites pass; harness 41/2, MP3 fails from C17 WIP). C15 review queued on a46c8 after C16. PT3 -> a3e0. a9b09 on C17 (told about MP3).
- 2026-11-28: C15 PASS, C16 PASS (a46c8; critique/impl-D3-C15.md, impl-D3-C16.md). [should] RA2 1280 fail, likely load flake: recheck in overall review. map3d.js:25 named import breaks 38 suites -> told a9b09 to fix first. a46c8 idle.
- 2026-11-28: container restart; resumed a9b09 (C17, fix map3d.js:25 first) and a3e0 (PT3).
- 2026-11-28: C17 done (a9b09; map3d.js; harness 43/0; 23/25 suites, 2 fails from PT3 WIP). Review -> a46c8. a9b09 -> v3 remedies + nits.
- 11-28 late: a9b09 remedies batch done (6/6). Suites 24/27 (pt J7 load timeout; tune = a3e0 PT3). Full harness rerun detached -> scratchpad v3n-shot2.txt. Review brief critique/BRIEF-impl-remedies-v3.md queued for a46c8 after C17. a3e0 asked to fix TT2 (origami.arm.tight.reach, map.walls[0/1] no 2D change) and hand back.
- C17 PASS (critique/impl-D3-C17.md). Harness 43/0. Open [should]: MP3 can pass trivially if freeze lands early -> fold into a later fix batch. Remedies review started (fresh reviewer, brief BRIEF-impl-remedies-v3.md).
- 11-29: remedies v3 PASS (critique/impl-remedies-v3.md). pt J7 = flaky load timeout. Open [should]s for a later small batch: MP3 trivial pass if freeze early (C17); S1 never checks viewport y; publish.check counts commented-out imports. Waiting only on a3e0 PT3 (TT2 fix), then PT3 review -> overall review -> private preview.
- 11-29: a9b09 fixed 3 check [should]s (S1 viewport y, publish.check comments, MP3 >=3 brassy plates); mutations fail, controls pass. Files: three-card.check/.shot.mjs, publish.check.mjs. Not yet reviewed -> include in overall review scope. No full-harness rerun yet.
