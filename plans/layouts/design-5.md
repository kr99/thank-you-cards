# Layout 5 -- "Studio Desk" (design, Opus medium; implement in `v2/layouts/layout-5.css` only)

Contract: [README.md](README.md). HTML fixed ([v2/index.html](../../v2/index.html)). Reference: [layout-0.css](../../v2/layouts/layout-0.css).
Rivals: [1 Writer's Rail](design-1.md), [2 Margin Notes](design-2.md), [3 Triptych](design-3.md), [4 Lightbox & Palette](design-4.md).

## Critique table
| # | Strengths | Flaws |
|---|---|---|
| 1 Rail | card alone on a centered wall, never scrolls; narrow sticky card while typing | essentials + settings share one column height (short screens: settings ~0px); `:has` rail widening reflows card |
| 2 Margin | spine = TOC with live `.acc-sum`; focus mode (closed siblings drop summaries) | card shrinks exactly when you tweak Look; Replay last visually / first in DOM; 300px magic number |
| 3 Triptych | counterweight keeps center constant; `field-sizing` textareas mirror card growth | needs >=1280px + a mid breakpoint (3 layouts in 1); composer shrinks while you type |
| 4 Lightbox | settings state never resizes card; masthead in DOM order; narrow chips | flyout covers the card you are judging; stacked flyouts; `overflow:visible` sidebar fragile |
| all | -- | every card cap is a magic-number guess (3em, 300px, 6em/16em, 11rem) at what sits around the card |

Keep: wall-centered card (1), live-summary TOC + focus mode (2), invariant card column (3's goal, 4's means), masthead in DOM order (4),
field-sizing textareas (3), narrow sticky card (1,3), narrow chips (4). Drop: breathing columns, flyouts, 3rd column.

## Loop 1 draft (short)
"Gallery Label": viewport-tall desk. Card column: switch / card / **caption under card** (Replay, msg, msg2). Fixed-width right sidebar:
inline accordion TOC (no breathing, no flyout). Card cap = `cqh` of a size-container `.card-area` (no magic number).

## Loop 2 critique of draft (short)
- FAIL: caption under card in a viewport-locked grid = pinned to viewport bottom = reads as the rejected **dock**. Also when `--ar` changes,
  everything below the card jumps while typing. -> Move essentials to a **masthead above** the card (auto row; card absorbs the change, not the text).
- FAIL: too close to layout 0 / 4 (right sidebar + top text). -> Add differentiators that fix rival flaws, not decoration:
  (a) **leftover-fit card** via `cqh` (zero magic numbers), (b) **sticky open summary** in sidebar (close button always in reach),
  (c) **smooth accordion** via `::details-content` + `interpolate-size` -- safe only because the card column is invariant,
  (d) **wide-screen 2-column sidebar** by container query (width from viewport, never from open state),
  (e) switcher lives atop the sidebar column, the desk's "drawer label".
- PASS: msg/msg2/Replay always visible (masthead never scrolls; `.app` is viewport tall on wide). Card grows with message (`--ar` + leftover-fit).

## FINAL -- "Studio Desk"
**Vision.** A drafting desk: the **masthead** (Replay + both messages) is the line you write on; directly below it the **card** fills every
pixel left over, centered on its wall; on the right a **drawer cabinet** (sidebar) of labelled drawers -- each label shows its live
contents (`.acc-sum`), a drawer slides open in place, and nothing on the desk moves when it does. One viewport, no page scroll on wide.

### Wireframes
Wide (>=900px), Look open; `.app` height = viewport; only the sidebar scrolls.
```
+------------------------------- desk (1fr) --------------------------+---- cabinet (--settings-w) ----+
| THANK-YOU CARD COVER                                                | [0][1][2][3][4][5]  .layout-sw |
| [ REPLAY ] [ Message (grows to 6lh)   ] [ Secondary (grows 6lh) ]   | Settings                     x |
| 12/260                                                              |--------------------------------|
|---------------------------------------------------------------------| Message details        off     |
|                                                                     |== v Look ===== (sticky) ======|
|          +-------------------------------------------+              |   Background [PCB] ...         |
|          |                                           |              |   Colors ...  (slides open)    |
|          |   #stage: width min(100%, 100cqh*--ar)    |              | Motion                3 phases |
|          |   fills leftover height, centered         |              | Share                 none     |
|          +-------------------------------------------+              | Sliding rows                   |
|                          #status                                    |   (scrolls; scrollbar-gutter)  |
+---------------------------------------------------------------------+--------------------------------+
```
Narrow (<900px): stacked page scroll; card sticky.
```
[0][1][2][3][4][5]
THANK-YOU CARD COVER
[ REPLAY (full width) ]          <- masthead stacks via @container mast (<560px)
[ Message           ]
[ Secondary         ]
+--- #stage sticky top:0, <=40dvh, bg-filled ---+
Settings x
[Message|off] [Look|PCB] [Motion|3] [Share] [Sliding rows]   <- chips wrap
+--- open chip: flex-basis 100%, fieldset in flow ---+
```
Order note: narrow keeps DOM order (essentials above card) so the sticky card sits right under the text you type.

### Placement
| class | wide `@media (min-width:900px)` | narrow (default) |
|---|---|---|
| `.app` | cols `minmax(0,1fr) var(--settings-w)`; areas `"essentials switch" "essentials settings" "card settings"`; rows `auto auto minmax(0,1fr)`; `block-size: calc(100dvh - 2*var(--pad))`; `--app-max: none` | areas `"switch" "essentials" "card" "settings"` |
| `.layout-switch` | `switch`; `justify-content: end` | `switch` |
| `.essentials` | `essentials` (rows 1-2); `container: mast / inline-size`; `align-self: start`; bottom border `var(--line)`, padding-block-end `var(--gap)` | `essentials`, same container |
| `.essentials-row` | `@container mast (width >= 560px)`: `display:grid; grid-template-columns: auto minmax(0,3fr) minmax(0,2fr); align-items: start` (DOM = visual: Replay, msg, msg2) | `< 560px`: `flex-direction: column; align-items: stretch` |
| `#replay` | `min-block-size: 3lh` square-ish, display font, `--accent` fill | full width, >=44px |
| `textarea#msg, #msg2` | `field-sizing: content; min-block-size: 2lh; max-block-size: 6lh; overflow-y: auto` | same |
| `.card-area` | `card`; `container-type: size; min-block-size: 0`; `grid-template-rows: minmax(0,1fr) auto; place-items: center` | `container-type: normal`; sticky top 0, `z-index:2`, `background: var(--bg)` |
| `#stage` | unchanged rule; `--card-max-h` resolves in its container (below) | unchanged |
| `.settings` | `settings`; `body:not(.clean) &`: `display:grid; grid-template-rows: auto minmax(0,1fr); min-block-size:0` | default block |
| `.settings-sidebar` | `container: cabinet / inline-size; overflow-y:auto; min-block-size:0; scrollbar-gutter: stable; overscroll-behavior: contain; --settings-max-h: none` | `.ctrl {display:flex; flex-wrap:wrap; gap:6px}`; `.settings-section {flex: 1 1 9rem}`; `:has(details[open]) {flex-basis:100%}` |
| `#cleanbar` | untouched (base) | untouched |

### Card fit (core trick, replaces every rival's magic number)
`.card-area` is a size container whose height is exactly the leftover `minmax(0,1fr)` row. Set **on `.card-area`**:
`--card-max-h: calc(100cqh - 1.5em - var(--gap));` (1.5em = `#status` min-height, a base fact, not a guess).
Unregistered custom props resolve where used, so `#stage` width `min(100%, var(--card-max-h) * var(--ar))` reads `cqh` of `.card-area`.
Long message -> `--ar` wider -> card widens to the column, then height follows; msg2 strip -> taller `--ar` -> capped by leftover. Textareas growing
(6lh cap) shrink the leftover a little = card yields to text, never the reverse. Narrow: `--card-max-h: clamp(160px, 40dvh, 420px)` on `:root`.

### Cabinet behaviour
- Focus mode (from 2): `.settings-sidebar:has(details[open]) details:not([open]) .acc-sum { display:none }`.
- Sticky label: `.settings-section > details[open] > summary { position: sticky; top: 0; z-index:1; background: var(--panel); border-inline-start: 3px solid var(--accent) }`.
- Smooth drawers: `:root { interpolate-size: allow-keywords }` (inside layer); `details::details-content { block-size:0; overflow:clip; transition: block-size .2s, content-visibility .2s allow-discrete }`,
  `details[open]::details-content { block-size: auto }`. Progressive: unsupported = instant open. Card column untouched -> no ResizeObserver churn.
- Wide cabinet: `--settings-w: clamp(320px, 26vw, 460px)` (viewport-driven only). `@container cabinet (width >= 420px) { .cc { grid-template-columns: 1fr 1fr } }`.
- Lanes: `#lanes-panel { min-inline-size:0; overflow-x:auto }`; its `details.lp` gets the same sticky/accent via `details[open] > summary` (nested `details` inside lanes too -- fine).

### State
- `body.clean`: base hides `.settings`. Wide: `.app { grid-template-columns: minmax(0,1fr) auto; grid-template-areas: "essentials switch" "card card"; grid-template-rows: auto minmax(0,1fr) }` -> card gets full width. Never touch `.settings` display outside `body:not(.clean)`.
- `body.locked`: base hides essentials + switch. `.app { grid-template-columns: 1fr; grid-template-areas: "card"; grid-template-rows: minmax(0,1fr) }` -> pure leftover-fit = whole viewport.
- `details[open]`: sticky label, focus mode, drawer animation, narrow chip full width. Grid untouched -> **card never resizes on open/close**.
- Many sections open: only `.settings-sidebar` scrolls; masthead and card fixed in place.

### Variables
Set on `:root`: `--app-max: none; --settings-w: clamp(320px, 26vw, 460px); --settings-max-h: none; --card-max-h` (narrow value);
`--accent: #a3e635; --accent-ink: #172502` (lime "cutting-mat" -- distinct from teal 0, amber 1/2, rose 3, violet 4; ink on lime ~11:1, lime on `--bg` ~13:1).
On `.card-area` (wide): `--card-max-h` (cqh formula). Introduce: none needed (container names `mast`, `cabinet` are not variables).

### Modern CSS (why)
- `@layer layout` -- contract; beats base w/o specificity. Nesting -- one `.app {}` block holds media, clean, locked.
- Size container + `cqh` -- card fills leftover exactly; first layout with no hand-tuned height budget.
- Inline-size containers `mast`, `cabinet` -- masthead stacking + 2-col motion grid by own width, not viewport.
- `:has()` -- focus mode, narrow chip expansion. `dvh` -- viewport-tall desk safe with mobile URL bar. `clamp()` -- cabinet width, narrow cap.
- `field-sizing: content` + `lh` -- textareas grow with text (card grows too: both answer the same typing).
- `::details-content` + `interpolate-size` + `transition-behavior: allow-discrete` -- animated drawers, only safe because the card column is invariant.
- `scrollbar-gutter: stable`, `overscroll-behavior: contain` -- no width jiggle, sidebar scroll doesn't chain.
- `prefers-reduced-motion: reduce` -> drawer transition none.

### Accessibility / focus
- Wide visual order = DOM order except switcher (top-right; already first in DOM, so Tab still hits it first). No `order` on interactive items.
- Replay first in masthead, >=44px, `outline: 2px solid var(--accent); outline-offset: 2px` on `#replay`, textareas, `.layout-switch button`.
- Sticky open summary keeps the close affordance in reach for keyboard and pointer; summaries keep base 44px min-height.
- Sidebar `padding-inline: 4px+` so `overflow-y:auto` doesn't clip focus rings; open fieldset never overlays the card (rival 4 flaw fixed).
- Narrow sticky card: drop sticky at `(max-width: 899px) and (max-height: 500px)` (landscape phone + keyboard).

### Risks
1. `container-type: size` on `.card-area` needs a definite height: `.app` block-size + `minmax(0,1fr)` + `min-block-size:0` chain. If it collapses to 0, card vanishes -> verify; never apply size containment outside the wide media query.
2. `cqh` in an unregistered var resolves at `#stage` (nearest container = `.card-area`). Do NOT `@property`-register `--card-max-h` (would resolve on `:root`).
3. Short wide screens (<600px tall): masthead + 6lh textareas leave little card. Mitigate `@media (min-width:900px) and (max-height:620px) { textareas max-block-size: 3lh }`.
4. `::details-content` / `interpolate-size` Chromium-only for now -- degrades to instant; `field-sizing` likewise.
5. Sticky summary inside `overflow-y:auto` sidebar sticks to the sidebar scrollport (intended); needs opaque `--panel` bg.
6. Tests: `cd v2 && node --test test/*.test.js` (essentials, switcher, card never hidden -- none are). Add `v2/test/layout-5.test.js` mirroring `layout-4.test.js`.
