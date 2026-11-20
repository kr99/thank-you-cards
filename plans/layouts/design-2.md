# Layout 2 -- "Margin Notes" (design, Opus; implement in `v2/layouts/layout-2.css` only)

Contract: [README.md](README.md). HTML fixed ([v2/index.html](../../v2/index.html)). Reference: [layout-0.css](../../v2/layouts/layout-0.css).

## Vision
The card is the page; the settings are notes in its **left margin**, and the message is the **caption written under the picture**.
Layout 0 puts essentials above the card and a fixed fat sidebar on the right. Margin Notes flips three things:
1. **Settings on the left, as a slim "spine"** (~15rem) that reads as a table of contents with live values (`.acc-sum`), not a wall of controls.
2. **The spine breathes**: it widens to `--settings-w` only while a section is open (`:has(details[open])`), and the card column gives the room back when all close. No JS.
3. **Essentials sit under the card as its caption** (msg | msg2 | Replay in one row), so editing text and watching the card grow happen in one eye-line. Card height is capped so the caption is always above the fold. No sticky/fixed bottom bar (not a dock).

## Wireframes
Wide (>=900px), all sections closed:
```
+-----------+---------------------------------------------+
| Settings x|                         [0][1][2][3][4][5]  | <- .layout-switch (top right, small)
| Message   |   +-------------------------------------+   |
|  off      |   |                                     |   |
| Look      |   |          #stage (card, grows)       |   | <- .card-area, centered
|  PCB,cubes|   |                                     |   |
| Motion    |   +-------------------------------------+   |
|  3 phases |                 #status                     |
| Share     |  +-----------------+-------------+--------+ |
|  none     |  | msg  (3 rows)   | msg2        | REPLAY | | <- .essentials = caption
| Sliding.. |  +-----------------+-------------+--------+ |
+-----------+---------------------------------------------+
  spine 15rem (sticky, full height)
```
Wide, one section open (spine -> `--settings-w`, others drop their summaries):
```
+-----------------+-----------------------------------+
| Settings      x |                       [0]..[5]    |
| Message         |   +---------------------------+   |
| v Look ======== |   |   card (narrower col,     |   |
|  Background ... |   |   same --ar)              |   |
|  Colors ...     |   +---------------------------+   |
| Motion          |  | msg        | msg2   |REPLAY|  |
| Share           |                                   |
+-----------------+-----------------------------------+
```
Narrow (<900px): single column, order = switch, card, caption, settings (full-width accordion list).
```
[0][1][2][3][4][5]
+------------------+
|   card (<=45dvh) |
+------------------+
 msg (full width)
 msg2 (full width)
 [ REPLAY (full) ]
-- Settings x --
 Message / Look / Motion / Share / Sliding rows
```

## Placement (wide, `@media (min-width: 900px)`)
- `.app`: `grid-template-columns: var(--spine-w) minmax(0, 1fr); grid-template-areas: "settings switch" "settings card" "settings essentials"; grid-template-rows: auto auto 1fr; align-items: start; column-gap: calc(var(--gap) * 1.5);`
- `.settings` -> `settings`; `position: sticky; top: var(--pad); align-self: start;`
- `.settings-sidebar`: `--settings-max-h: calc(100dvh - 2 * var(--pad) - 48px);` (48px = .settings-head).
- `.layout-switch` -> `switch`; `justify-self: end;` (small, out of the way, still always visible).
- `.card-area` -> `card`.
- `.essentials` -> `essentials`; `container: caption / inline-size;` `h1` hidden? NO -- keep it, but restyle as tiny label above the row (it's already muted caps). Do not `display:none` anything in `.essentials`.
- `.essentials-row` (caption row): `display: grid; grid-template-columns: minmax(0, 3fr) minmax(0, 2fr) auto; grid-template-areas: "msg msg2 replay"; align-items: stretch;`
  - `.msg:not(.small)` -> `msg`; `.msg.small` -> `msg2`; `#replay` -> `replay` (DOM has Replay first; areas reorder visually -- see a11y).
  - `#replay`: full row height, `min-inline-size: 7rem`, `writing-mode` normal, large display font (`font: 600 15px var(--display)`, letter-spacing .12em). It is the caption's "send" button.
  - `@container caption (width < 560px)`: `grid-template-columns: 1fr; grid-template-areas: "msg" "msg2" "replay";` (also covers narrow viewports).
- Narrow (default, outside media query): `.app { grid-template-areas: "switch" "card" "essentials" "settings"; }` + assign the four `grid-area`s outside the query too.

## The breathing spine (core trick)
```css
:root { --spine-w: 15rem; --settings-w: 380px; }
.app { transition: grid-template-columns .22s ease; }
.app:has(.settings-sidebar details[open]) { --spine-w: var(--settings-w); }
```
- Selector `details[open]` also catches `#lanes-panel`'s own `<details class=lp>` (Sliding rows).
- Variable is set on `.app`, consumed by its own `grid-template-columns` (fine: same element). Transition needs explicit track sizes on both states -- they are (`15rem` <-> `380px`, both lengths). If a browser won't interpolate, it snaps: acceptable.
- Focus mode in spine: `.settings-sidebar:has(details[open]) details:not([open]) .acc-sum { display: none; }` -- closed siblings shrink to titles so the open section gets the height. Open section: `details[open] { border-inline-start: 3px solid var(--accent); padding-inline-start: 10px; }`.
- Closed spine: `.acc-sum` in `--muted`, 12px, `text-overflow: ellipsis; white-space: nowrap; overflow: hidden;` so live summaries fit 15rem.

## Card sizing (caption always visible)
- Wide: `--card-max-h: clamp(220px, 100dvh - 2 * var(--pad) - 300px, 78dvh);` (300px ~= switch + status + caption row + gaps). Card still follows `--ar` (width = min(col, cap * ar)); long msg2 -> taller card, capped.
- Narrow: `--card-max-h: clamp(160px, 45dvh, 420px);`.
- `body.clean` (wide): no spine -> `--card-max-h: clamp(240px, 100dvh - 2 * var(--pad) - 260px, 82dvh);` card gets the stage.

## State
- `body.clean` (settings closed, wide): `.app { grid-template-columns: minmax(0, 1fr); grid-template-areas: "switch" "card" "essentials"; }`. Do not touch `.settings` display (base hides it). Caption row is capped `max-inline-size: 960px; margin-inline: auto` so it doesn't stretch absurdly wide.
- `body.locked`: base hides essentials + switch; grid leaves just card. Add `body.locked .app { grid-template-rows: auto; align-content: center; min-block-size: calc(100dvh - 2 * var(--pad)); }` -> shared card centered vertically.
- `details[open]`: drives spine width (above). `.acc-sum` open/closed behavior stays from base.
- `#cleanbar` untouched (base).

## Variables
Set: `--app-max: 1600px; --settings-w: 380px; --card-max-h` (per above); `--accent: #f2b766; --accent-ink: #2a1a04;` (amber "ink in the margin" -- visually tells layout 2 apart at a glance).
Introduce (layout-local, on `:root`): `--spine-w` (current left column width, 15rem default).
Optional: `--caption-max: 960px` for the body.clean caption cap.

## Modern CSS used (why)
- `@layer layout` -- contract; beats base without specificity.
- `:has()` -- spine width + sibling-summary collapse from details state, zero JS.
- Container query (`caption`) -- caption row stacks by its own width (spine open vs closed changes it), not viewport.
- `dvh` + `clamp()` -- card cap keeps caption above the fold on mobile URL-bar resize.
- Nesting -- group `.essentials-row { & .msg.small {} & #replay {} }` and `.settings-sidebar { ... }`.
- `transition` on `grid-template-columns` -- spine breathes; disabled under `prefers-reduced-motion: reduce`.

## Accessibility / focus
- DOM order (switch, essentials, card, settings) != visual order (spine left first; Replay rendered after msg2). Keep DOM order: Tab reaches the message first, which is the primary task. Do NOT use `order`/`reading-flow` to "fix" it. Note: Replay is first in DOM but last visually; accepted (it's a single control, label is clear).
- Focus-visible: `outline: 2px solid var(--accent)` on summaries already (base); add same for `#replay`, `.layout-switch button`.
- Spine summaries: keep min-height 44px (base) even at 15rem.
- Amber accent on `--bg` dark: contrast > 7:1; `--accent-ink` on amber > 7:1.
- Reduced motion: `@media (prefers-reduced-motion: reduce) { .app { transition: none; } }`.

## Risks
- Width transition reflows the canvas each frame (stage ResizeObserver re-renders). If janky: drop the transition (snap), keep `:has`.
- Opening a section shrinks the card column -> card shrinks while user tweaks Look. Intended ("focus on the note"), but if user dislikes, cap: `--settings-w: 340px`.
- 300px caption estimate in `--card-max-h` is a magic number; long `#msgnote`/`#emonote` warnings can push Replay below fold on short screens. Accept; the caption row stays in normal flow (no fixed positioning).
- `.essentials h1` in caption: if it looks odd, shrink to 11px; never hide (contract test).
- Lanes panel internals (`.lp`) may assume ~360px width; at 15rem only its summary shows, so fine; open -> 380px.
