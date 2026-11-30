# DECISIONS-TIMELINE: durable decisions (replaces deleted critique/review rounds; detail in git history)
Status: OWNER = owner said/confirmed; DEFAULT = chosen under owner delegation, revisable; DESIGN = designer's, revisable.
| decision | reason | owner quote | status |
|---|---|---|---|
| Scroll never sets progress; triggers play Segments | core model | "Scroll never directly changes progress. The TimelineDirector tracks scrolling with triggers; triggers play segments." | OWNER |
| Continue = plain next Stop, starts it; at card end do nothing | owner wording | "Continue goes to the next animation and starts it." | OWNER (end: confirmed 2026-11-29) |
| Machines own smoothing; Director linear, no easing | owner | "the orchestrator should not really care or understand about HOW easing works at all" | OWNER |
| Speed multiplier in, Duration out; `at` removed, 18 names | simple interface; no caller needs delay/overlap | owner "CHOSE A" (label) | OWNER |
| Reload/restore: passed machines END state | confirmed | label "Passed in end state (Recommended)" | OWNER |
| Page lift = trigger Segment, migrates last (TL8) | no scroll-proportional lift | label "Accept (Recommended)" | OWNER |
| Usable view: count fixed bottom bars + animation size (wrapper el, `targetOffset`, `armed`) | animations ran just outside view | "The animations happen just outside view because of buttons and things. Make sure the machines are in view for the animations, and be sure to count the space of buttons at bottom and the animation size." | OWNER behaviour; mechanism DESIGN |
| Scale-to-fit too-big machines: NOT built | only if real problem for printing animation | "If a machine is too big, I want to scale it down to fit until the paragraph page lifts up to view (and see it in normal size). Hopefully this is unnecessary and not even having to be implemented. But it's a future design consideration if it comes up"; Q2a "Not now (Recommended)" | OWNER |
| Landscape out of scope; defaults for rest (Q1 full row, Q3 gantry excluded from size) | owner delegation | "Landscape matters not. Choose reasonable defaults for the rest" | OWNER / DEFAULT |
| Gantry, flywheels = Systems (history/velocity, not p) | gantry pure in history not p (G5) | none | DESIGN (ADR-0004) |
| CSS proximity snap + observe-only Release; no JS resistance | native momentum/keyboard/find-in-page | none | DESIGN (ADR-0006); TL3 prototype dropped, tested via `html.snap` |
| Release up reverses; down finishes at RELEASE=5x; DONE stays done; mid-carry reverse ghosts out | glossary / cheapest | "Downward: speed up to the end, like 5x or more speed." | OWNER (5x) / DESIGN |
| `then` on natural completion only; zero duration next frame; still drops `then` | no re-entrancy, no chains under Off | none | DESIGN |
| No per-machine speed keys; speed never wired to vmax | vmax is reach geometry, not time (r6 added unasked) | none | DESIGN |
| TL3 prototype dropped | snap tested on real card | "I don't think we need a prototype. Don't we already have one?" | OWNER |
| Replace dead checks with equivalent behavioural tests | no dead code | "I'm not wanting to keep dead code. Replace them with behavioral tests that are equivalent but adjusted to the new design and approach." | OWNER |
| PR1 PRIVATE_TERMS / copy placeholders not blocking | answered | "Private terms and copy placeholders are fine." | OWNER |
| Review process v3: one round, direct debate | cost | see WORKFLOW.md | OWNER 2026-11-30 |
Review history (deleted files): critique R2-R7 found structural holes (still, durations, `at`, names, shadow p, Systems); R9-R13 polished usable-view (bottomSpace over `.controls`+`.lb-switch`, zero-rect guard, `armed`, nextStop tol, breakAway>=band, h>uh no branch); TL1 review 2 rounds (3 small fixes), TL2 2 rounds (REVERSING ping-pong, band<=breakAway).
