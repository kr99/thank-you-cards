# Timeline UI is a React island built by Vite and deployed by GitHub Actions to Pages; no zoom

Status: accepted (user, 2026-11-19, confirmed 08:35, commit `871f942`)

Decision:
- Stack: React island built by Vite (shadcn/Tailwind chrome), deployed by GitHub Actions to Pages with actions pinned to commit SHAs. The other classic `<script>` pages are untouched. vitest (+ React Testing Library, happy-dom) for component tests only; `node:test` for the model and player.
- CI must run `node --test` as well as vitest before build (review H2 2026-11-19; not yet done).
- No zoom: fixed px-per-second scale. Zoom is out of scope (no px-to-seconds edge cases). Snap tolerance is therefore in seconds ([0014](0014-snap-magnet-0-25s-to-chip-edges-and-zero.md)).
- Tests are locked against the implementer; the user may change assertions when intent is kept.

Source: `plans/timeline-design/state-map.md` CONFIRMED block; `plans/timeline-design/main-handoff-2026-11-19.md` (S2, Rules, Round 4; deleted 2026-11-19; recover from git); `plans/timeline-design/review-2026-11-19.md` H2.
