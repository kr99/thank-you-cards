# Card length is the latest chip end across both Lanes (one clock)

Status: accepted (agent-derived, not quoted from the user)

The card total is `max(start + duration)` over every Chip in both Lanes. This replaces per-Lane clocks. Each Chip is its own span, so no per-Lane clock is needed. The brief calls this "closing the per-lane-clock gap".

Source: `plans/timeline-gantt-brief.md:27`; `plans/timeline-design/DESIGN.md:33` (`cardTotal`) and `:81` (ChipPlan `derive` replaced); `plans/timeline-design/timeline-rules.js` exports.
