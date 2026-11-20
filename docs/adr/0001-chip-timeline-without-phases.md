# Timeline is a flat list of Chips; Phases are retired

Status: accepted. Supersedes (by date) the 2026-11-10 "phase split dropped, phases as text/JSON" refinement with the 2026-11-19 user words "We are replacing phases with individual start and duration". Chip id: 5 characters `[A-Za-z0-9_-]`, stable, serialized in the config. Ops and invariants: `plans/timeline-design/DESIGN.md`.

The Timeline is pure data, `chip[]`, where each Chip carries its own `start`, `duration`, `lane` and `kind`. The earlier model grouped Chips into timed Phase boxes, and the card clock was the sum of Phase durations. We dropped Phases so every Chip owns its timing and the Timeline has one shape. Rationale for the rejection is inferred from the docs, not quoted.

Source: `plans/timeline-design/DESIGN.md` (ChipPlan absorbed table); `v2/GLOSSARY.md` (Retired: Phase); commits `67eb4a9` (phases as strict clock, superseded), `ac474c4` (phase list dropped), `8782b3d` (two-lane chip plan), `9ae514b` (retire Phase term); earlier phase-box layout in `plans/layouts/`, `plans/layout-decisions.html` (Timeline section, 2026-11-10, now superseded).
