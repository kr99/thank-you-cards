# Layout 3 -- "Triptych" (design, Opus; implement in `v2/layouts/layout-3.css` only)

Contract: [README.md](README.md). HTML fixed ([v2/index.html](../../v2/index.html)). Reference: [layout-0.css](../../v2/layouts/layout-0.css). Prior: [design-1](design-1.md), [design-2](design-2.md).

## Critique of prior designs
**Layout 0 (default)** -- works: simple, stable. Fails: essentials span above the card, so the card is pushed down; fat right sidebar always open.
**Design 1 "Writer's Rail"**
- + Card alone on a centered "wall", never scrolls away; narrow sticky card keeps preview in view while typing.
- - One rail holds essentials AND settings: they fight for height; on short screens settings get ~0px (its own risk #4).
- - Text is typed far left, card answers far right: long eye travel. `:has()` rail widening shrinks/re-renders the card on every open.
**Design 2 "Margin Notes"**
- + Live-summary "spine" reads as a table of contents; closed-sibling summaries collapse when one opens (focus mode). Caption under card = one eye-line.
- - 15rem spine is cramped; opening a section shrinks the card while you tweak its look (exactly when you want to see it).
- - Card cap uses a 300px magic number; caption can fall below the fold; animated column width re-renders the canvas each frame.

## Concept: Triptych
Three panels, like an altarpiece: **composer | card | inspector**. Text on the left wing, settings on the right wing, the card in
the center panel, vertically centered and full height. Each wing is adjacent to the card, so typing and tweaking are both one short glance away.
Stolen: card-as-wall + narrow sticky preview (1); live-summary TOC + focus-mode collapse (2).
Fixed: essentials and settings no longer share a column (1); card never shrinks when a section opens (2).
Original:
1. **Counterweight**: when an inspector section opens, the inspector widens and the composer narrows by the SAME amount
   (`:has()` + `calc`). Center column width is invariant -> card does not resize, no ResizeObserver churn, transition is safe.
2. **Growing textareas**: `field-sizing: content` (progressive) so msg/msg2 grow with what you type, mirroring the card growing.
3. Rose accent so layout 3 is recognizable at a glance (1 and 2 are both amber).

## Wireframes
Wide (>=1280px) -- `.app` one viewport tall; wings sticky, center centered.
```
+-- composer (--compose-w) --+------------- center (1fr) -------------+-- inspector (--inspect-w) --+
| THANK-YOU CARD COVER       |          [0][1][2][3][4][5]            | Settings                  x |
| [ Replay               ]   |                                        | Message details             |
| Message                    |   +--------------------------------+   |   off                       |
| [ YOUR MESSAGE HERE    ]   |   |                                |   | Look                        |
| [ (grows with text)    ]   |   |   #stage (grows with --ar)     |   |   PCB, cubes                |
| Secondary message          |   |                                |   | Motion   3 phases           |
| [                      ]   |   +--------------------------------+   | Share    none               |
| 12/260                     |              #status                   | Sliding rows                |
+----------------------------+----------------------------------------+-----------------------------+
```
Wide, a section open (counterweight: composer -88px, inspector +88px, center unchanged):
```
+- composer -+------------- center (same) -----------+-- inspector (--settings-w) ----+
| [Replay]   |                                        | Message details                |
| Message    |   +--------------------------------+   | v Look ======================= |
| [ ...    ] |   |   card: same size, no reflow   |   |   Background [PCB] ...         |
| Secondary  |   +--------------------------------+   | Motion / Share / Sliding rows  |
+------------+----------------------------------------+--------------------------------+
```
Mid (900-1279px) -- two columns; essentials become a caption row under the card.
```
+------------- center (1fr) ------------+-- inspector --+
|          [0]..[5]                      | Settings    x |
|   +-------------- card -------------+  | Message ...   |
|   +---------------------------------+  | Look ...      |
| [Replay] [ msg        ] [ msg2     ]   | Motion ...    |
+----------------------------------------+---------------+
```
Narrow (<900px): stacked, order switch, card (sticky top, <=40dvh), essentials, settings accordion.

## Placement
| class | wide >=1280 | mid 900-1279 | narrow |
|---|---|---|---|
| `.app` | cols `var(--compose-w) minmax(0,1fr) var(--inspect-w)`; areas `"essentials switch settings" "essentials card settings"`; rows `auto 1fr`; `min-height: calc(100dvh - 2*var(--pad))`; `align-items: start` | cols `minmax(0,1fr) var(--inspect-w)`; areas `"switch settings" "card settings" "essentials settings"` | areas `"switch" "card" "essentials" "settings"` |
| `.layout-switch` | `switch`, `justify-self: center` | same | `switch` |
| `.essentials` | `essentials`; sticky `top: var(--pad)`; `container: composer / inline-size`; panel bg + border + `--radius`, padding `var(--pad)` | `essentials` (caption row via container query) | `essentials` |
| `.card-area` | `card`; sticky `top: var(--pad)`; `min-height: calc(100dvh - 2*var(--pad) - 48px)`; `align-content: center` | `card` | `card`; sticky top 0, `z-index: 2`, `background: var(--bg)` |
| `.settings` | `settings`; sticky `top: var(--pad)` | same | `settings` |
| `.settings-sidebar` | `--settings-max-h: calc(100dvh - 2*var(--pad) - 48px)`; `scrollbar-gutter: stable` | same | default |
| `.essentials-row` | `@container composer (width < 560px)`: `flex-direction: column; align-items: stretch` (Replay, msg, msg2 full width, DOM order). `>= 560px`: grid `auto 3fr 2fr` (Replay, msg, msg2) | (container >= 560 -> row) | (container < 560 -> column) |
| `#cleanbar` | untouched (base) | | |

Counterweight (wide only, nested in the 1280 media block):
```css
.app { --compose-w: clamp(240px, 20vw, 320px); --inspect-w: 17rem;
  transition: grid-template-columns .2s ease;
  &:has(.settings-sidebar details[open]) {
    --inspect-w: var(--settings-w);
    --compose-w: max(200px, calc(clamp(240px, 20vw, 320px) - (var(--settings-w) - 17rem))); } }
```
Focus mode (from 2): `.settings-sidebar:has(details[open]) details:not([open]) .acc-sum { display: none; }`; open details gets `border-inline-start: 3px solid var(--accent)`.
`details[open]` also matches `#lanes-panel`'s `<details class=lp>` -- intended.

## Card sizing
- Wide: `--card-max-h: calc(100dvh - 2*var(--pad) - 6em)` (switch + status only above/below; no essentials in the column).
- Mid: `--card-max-h: clamp(220px, 100dvh - 2*var(--pad) - 16em, 70dvh)` (caption row under card).
- Narrow: `--card-max-h: clamp(160px, 40dvh, 420px)`.
- Card width still `min(col, cap * --ar)` (app.js sets `--ar`); tall msg2 -> taller card, capped.

## State
- `body.clean` (wide): `.app { grid-template-columns: var(--compose-w) minmax(0,1fr); grid-template-areas: "essentials switch" "essentials card"; }`. Mid: single column `"switch" "card" "essentials"`. Never set `.settings` display (base hides it).
- `body.locked`: essentials/switch hidden by base. `body.locked .app { grid-template-columns: minmax(0,1fr); grid-template-areas: "card"; align-content: center; }`; card fills center.
- `details[open]`: counterweight + focus mode (above). `.acc-sum` hides when open (base).
- `field-sizing` textareas: cap with `max-block-size: 10lh; overflow-y: auto` so a 1200-char msg2 doesn't push the composer off-screen.

## Variables
Set on `:root`: `--app-max: none; --settings-w: 360px; --card-max-h` (per breakpoint); `--accent: #ff8fa3; --accent-ink: #2b0610` (rose; ~9:1 on ink, >7:1 vs `--bg`).
Introduce (layout-local): `--compose-w`, `--inspect-w` (on `.app`).

## Modern CSS (why)
- `@layer layout` -- contract; no specificity fights.
- Nesting -- one `.app {}` block holds tracks, counterweight, clean override.
- `:has()` -- counterweight + focus mode from details state, zero JS.
- Container query `composer` -- essentials switch stacked/row by their own width (wing vs caption row), one rule for all breakpoints.
- `field-sizing: content` + `lh` unit -- textareas grow with text; unsupported browsers keep `rows` (fine).
- `dvh` + `clamp()`/`max()`/`calc()` -- card cap and wing heights safe with mobile URL bar.
- `scrollbar-gutter: stable` -- opening a section never jiggles inspector width.
- `transition` on `grid-template-columns` -- safe here because the center track is constant; off under `prefers-reduced-motion`.

## Accessibility / focus
- DOM order (switch, essentials, card, settings) vs wide visual (essentials, switch, card, settings): only the switch moves; Tab still hits message before settings. No `order` on interactive items.
- Replay stays first in composer, full width, >=44px tall. Focus ring `outline: 2px solid var(--accent); outline-offset: 2px` on `#replay`, `.layout-switch button`, textareas.
- Narrow sticky card: drop sticky on `(max-width: 899px) and (max-height: 500px)` (landscape phone + keyboard).
- Wing panels need `padding-inline` >= 4px so `overflow` doesn't clip focus rings.

## Risks
1. Counterweight math: if `--settings-w - 17rem` > composer slack, `max(200px, ...)` kicks in and center shrinks slightly -- acceptable, card then re-renders once.
2. Sticky items in a grid with `align-items: start` -- each needs `align-self: start` or sticky won't stick.
3. 1280-1400px: composer 240px + inspector 360px leaves ~640px center; card for long msg is height-capped anyway, fine. Below that, mid layout.
4. `field-sizing` support (Chromium yes, Firefox/Safari partial) -- without it textareas just don't grow; no breakage.
5. Short wide screens (<640px tall): composer may overflow; `.essentials { max-block-size: calc(100dvh - 2*var(--pad)); overflow-y: auto }`.
6. Verify: `cd v2 && node --test test/*.test.js`.
