# Loop repeats the whole replay, holding the final message N seconds (default 10)

Status: accepted (user, 2026-11-10). Open: scope in the card today.

Decision: a Loop checkbox in the TEXT column repeats the whole replay. When on, an "every N s" number field appears (default 10). N is the gap after the replay completes, during which the final message stays visible. Loop does not change the seed. Loop uses new top-level config keys, not `ln.`. The scheduled-card behavior is the card's, not only the Sliding rows window.

Superseded detail: the Sliding rows panel `loopHold` default 2.0 s with loop limited to the Sliding rows window ([0034](0034-sliding-rows-visible-hidden-params-and-ln-payload.md)) is the interim widget; the card-wide Loop here is the decision.

Source: ledger row "Loop: play, hold final message n seconds"; `plans/layout-decisions.html` "Seed and Loop" (deleted 2026-11-19, recover from git history); `plans/layout-impl-report.md` row `loop-config` (git).
