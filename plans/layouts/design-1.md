# Layout 1 -- "Writer's Rail"

File: `v2/layouts/layout-1.css` only. Contract: [README](README.md). Reference default: `v2/layouts/layout-0.css`.

## Vision
Flip the hierarchy: the left side is one continuous, full-height *rail* (like an editor's inspector or a writer's margin) holding
everything you *do* -- switcher, message, sub-message, Replay, then the expandable settings. The right side is a *viewing wall*:
the card alone, vertically + horizontally centered in the viewport, as large as the screen allows, never scrolling away.
You write on the left, the card answers on the right. Narrow screens invert into a *pinned preview*: the card sticks to the top
while you type and tweak below it, so the card is always in view while editing.

## Wireframes
Wide (>=900px) -- `.app` is exactly one viewport tall; only the settings list scrolls.
```
+--------------- rail (--rail-w) ---+------------------- wall (1fr) -------------------+
| [0][1][2][3][4][5]   .layout-switch|                                                  |
|----------------------------------- |                                                  |
| THANK-YOU CARD COVER               |       +----------------------------------+       |
| [ Replay                        ]  |       |                                  |       |
| Message                            |       |      #stage (grows with --ar)    |       |
| [ YOUR MESSAGE HERE             ]  |       |                                  |       |
| Secondary message                  |       +----------------------------------+       |
| [                               ]  |                 #status                          |
|----------------------------------- |                                                  |
| Settings                       [x] |   .card-area: sticky, 100dvh, place-content center|
| > Message details   (summary)      |                                                  |
| v Look                             |                                                  |
|   ...fieldset...      (scrolls)    |                                                  |
| > Motion / > Share / Sliding rows  |                                                  |
+------------------------------------+--------------------------------------------------+
```
Narrow (<900px) -- single column, card pinned.
```
[0][1][2][3][4][5]
+------ #stage (sticky top, <=38dvh) ------+   <- .card-area sticky, bg-filled
+------------------------------------------+
[ Replay ]
[ Message           ]
[ Secondary message ]
Settings [x]
> Message details ... (normal page scroll)
```

## Placement (wide)
| class | grid | notes |
|---|---|---|
| `.app` | `grid-template-columns: var(--rail-w) minmax(0,1fr)`; `grid-template-rows: auto auto minmax(0,1fr)`; `height: calc(100dvh - 2*var(--pad))`; `column-gap: calc(var(--gap)*2)` | `--app-max: none` (wall uses full width) |
| `.app::before` | `grid-column:1; grid-row:1 / -1; z-index:-1` | rail backdrop: `background: var(--panel)`, right border `var(--line)`, `border-radius: var(--radius)`. One visual column for 3 separate items. |
| `.layout-switch` | col 1, row 1 | padding `var(--pad)` inline |
| `.essentials` | col 1, row 2 | padding inline `var(--pad)`; bottom border `var(--line)` |
| `.settings` | col 1, row 3 | under `body:not(.clean)` only: `display:grid; grid-template-rows:auto minmax(0,1fr); min-height:0` |
| `.settings-sidebar` | inside `.settings` | `overflow-y:auto; min-height:0`; drop own bg/border (rail backdrop provides it): `background:none; border:0` |
| `.card-area` | col 2, rows `1 / -1` | `align-self:stretch; place-content:center` -> card centered on the wall |
| `#stage` | unchanged | sized by `--card-max-h` + `--ar` (app.js) |
| `#cleanbar` | unchanged | fixed bottom-right sits on the wall, not over the rail |

Narrow: `.app` default stacked flow + `order`: switch 0, card-area 1, essentials 2, settings 3.
`.card-area { position: sticky; top: 0; z-index: 2; background: var(--bg); padding-block: 6px; }` (bg so text scrolls under it).

## State
- `body.clean`: base hides `.settings`; rail keeps switcher + essentials (essentials never hide). Row 3 becomes empty `minmax(0,1fr)` --
  rail backdrop still spans full height = calm empty margin. Do NOT override `.settings` display outside `body:not(.clean)`
  (layer `layout` beats base's `body.clean .settings{display:none}`).
- `body.locked` (shared page): switcher + essentials hidden, settings normally closed -> rail is empty. Collapse it:
  `body.locked .app { grid-template-columns: minmax(0,1fr); }` and `body.locked .app::before { display:none }`; card-area `grid-column: 1 / -1`.
- `details[open]`: rail widens via `:has()` (below). No transition on columns: every width step fires the stage ResizeObserver re-render.
- Open many sections: only `.settings-sidebar` scrolls; essentials never scroll out of the rail.

## Variables
Set in `:root` (inside `@layer layout`):
- `--app-max: none`
- `--rail-w: clamp(300px, 26vw, 380px)` (NEW, layout-local) ; `--settings-w: var(--rail-w)` (keep contract var meaningful)
- `--card-max-h: calc(100dvh - 2*var(--pad) - 3em)` wide (room for #status) ; narrow: `38dvh`
- `--settings-max-h: none` (grid row constrains height instead)
- Optional palette nudge for identity: `--panel: #0b1018; --accent: #f2c76e; --accent-ink: #231802` (warm "lamp" accent vs layout-0 teal). Implementer: keep if contrast >= 4.5:1 on `--accent-ink`/`--accent` (it is, ~10:1).

## Modern CSS (and why)
- `@layer layout { ... }` wrap everything -- contract; wins over base without specificity.
- **Nesting**: group `.app { &::before {...} }`, `.settings { body:not(.clean) & {...} }` -- keeps rail rules in one block.
- **`:has()`**: `.app:has(.settings-section details[open]) { --rail-w: clamp(340px, 32vw, 460px); }` -- rail breathes only when a
  fieldset needs room; card gets the space back when all collapsed. Also `body:has(#sec:not([hidden]))` not needed (skip).
- **Container queries**: `.essentials, .settings-sidebar { container-type: inline-size; }`
  - `@container (width < 520px) { .essentials-row { flex-direction: column; align-items: stretch; } .essentials-row .msg { width:100% } }`
    -> same rule serves the rail AND phones; no duplicate media blocks.
  - `@container (width >= 400px) { .settings-sidebar .cc { grid-template-columns: 1fr 1fr; } }` when the rail is widened by `:has()`.
  - Caveat: `container-type` on `.essentials` must not be on an element whose width depends on its content (it is a grid item -> fine).
- **`dvh`**: `.app` height and `--card-max-h` -- mobile URL bar safe; card never taller than visible viewport.
- **`clamp()`**: rail width, narrow card cap.
- `@media (min-width: 900px)` stays the one structural breakpoint (layout-0 parity); everything inside it nested.

## Accessibility / focus
- DOM order unchanged (switch, essentials, card, settings); wide visual order matches (rail top->bottom, then wall).
  Narrow `order` moves card above essentials visually only -- acceptable (card is `role=img`, not focusable), Tab order still logical.
- Replay stays first in essentials, full-width in the rail (`#replay { width:100% }` under the container query) -- big target, >=44px.
- Sticky narrow card: on short landscape phones (`max-height: 500px`) drop sticky (`position: static`) so the keyboard + card don't
  eat the whole screen: `@media (max-width: 899px) and (max-height: 500px)`.
- Focus rings come from base; ensure rail `overflow` doesn't clip them: `.settings-sidebar { padding-inline: 4px; }` minimum.
- `scrollbar-gutter: stable` on `.settings-sidebar` so opening a section doesn't jiggle widths.

## Risks
1. `.app` fixed height + `min-height:0` chain: if any rail row is missing `min-height:0`, settings overflow the viewport instead of
   scrolling. Check with all 5 sections open.
2. `:has()` rail resize re-renders the card on each open/close (ResizeObserver) -- intended, but verify no flicker loop.
3. `.app::before` as grid item: it MUST have explicit `grid-column/row`, and all real items need explicit placement too, or
   auto-placement shifts them.
4. Very short viewports (<600px tall, wide): essentials alone may fill the rail; settings row gets ~0px. Mitigate:
   `@media (min-width:900px) and (max-height:640px) { .app { height:auto } .settings-sidebar { overflow:visible } }` (page scrolls).
5. Lanes panel (`#lanes-panel`, own `<details class=lp>`) may have wide content; give it `min-width:0; overflow-x:auto`.
6. Test: `cd v2 && node --test test/*.test.js` (essentials never hidden).
