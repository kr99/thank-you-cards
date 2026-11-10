# Layout variants plan (2026-11-09)

User: bottom dock rejected ("hate it", broke rendering). Want same settings as before, but a layout that CONTAINS a sidebar:
`div.card + div.settings > div.settings-sidebar > section.expandable-settings-section * N`.

## Requirements (user, verbatim intent)
- message, sub-message (msg2), Replay: ALWAYS visible/available.
- card grows/shrinks to fit typed message(s).
- HTML defined semantically ONCE; layouts only change how/where shown (CSS only, mostly or all).
- 5 layouts, click-swappable (toggle switches the layout stylesheet).
- All CSS: variables, modern features (container queries, :has(), dvh, clamp, nesting, @layer), semantic classes.
- Opus agents: low effort, DESIGN ONLY (docs, no code). Sonnet agents implement; each may ask its designer <=2 questions.
- Design 1,2 independent+unique. Design 3,4 see 1,2; differ from them; evolve + original ideas. Design 5 sees 1-4; two loops (draft, critique, revise) -> one final. Only design 5's Opus runs above low effort: MEDIUM (not high).

## Phases
P0 sonnet: semantic HTML, layout-swap infra (`v2/layouts/layout-N.css`, switcher, `layout` persisted in localStorage / `?layout=`), base layer, essentials always-visible, auto-grow card. Layout 0 = a plain working default.
P1 opus-lo x2 -> plans/layouts/design-1.md, design-2.md
P2 sonnet x2 implement 1,2 || opus-lo x2 design 3,4 (read docs 1,2)
P3 sonnet x2 implement 3,4; then opus (effort: medium) design 5 (read 1-4)
P4 sonnet implement 5
P5 user eyeballs.

Git: agents commit; no --amend. Tests: `cd v2 && node --test test/*.test.js`. No browser.
