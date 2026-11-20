# Sub-message Effects get their own Lane; no Sub-message effect select

Status: accepted (user, 2026-11-10). Lane mechanics: [0002](0002-one-track-per-effect-per-lane.md), [0011](0011-one-card-clock-across-lanes.md).

Decision: Message and Sub-message are two Lanes with the same Palette. The Sub-message Lane replaces the old `mode2` select; Fade and Decode are ordinary Chips in either Lane. Each Lane's text input sits left of its Lane. Play/pause live once, on the Message Lane (one card clock); each Lane keeps its own Ruler, Playhead, Palette and Append zone views. Each Lane's Palette add sets that Lane.

Wiring status: the hidden `mode2` select is kept until the Timeline is wired to the card.

Source: ledger row "Sub-message effects get their own lane"; `plans/layout-decisions.html` (deleted 2026-11-19, recover from git history); `plans/timeline-design/impl-round6.md` (Props, transport on Message Lane) and `tests-round6.md` (deleted 2026-11-19; recover from git).
