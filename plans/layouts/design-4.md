# Layout 4 -- "Lightbox & Palette" (design, Opus; implement in `v2/layouts/layout-4.css` only)

Contract: [README.md](README.md). HTML fixed ([v2/index.html](../../v2/index.html)). Reference: [layout-0.css](../../v2/layouts/layout-0.css).
Prior: [design-1](design-1.md) (Writer's Rail), [design-2](design-2.md) (Margin Notes).

## Critique of priors
- **Writer's Rail (1)**: + card alone on a centered "wall" = strongest card presence; + narrow sticky card preview.
  - Rail stacks essentials AND settings in one column: opening sections fights msg/msg2 for height (needs `min-height:0` chain, risk 4).
  - `:has()` rail widening re-sizes the card on every open/close.
- **Margin Notes (2)**: + slim spine with live `.acc-sum` = settings as a table of contents (best idea in either); + caption row msg|msg2|Replay.
  - Breathing spine shrinks the card while you tweak Look -- you lose the thing you are judging; width transition re-renders canvas per frame.
  - Replay last visually but first in DOM; `300px` magic number for the caption.
- **Shared flaw**: both put settings *in flow*, so settings state changes card size. Both are left-column layouts.

## Concept: Lightbox & Palette
Photo-editor metaphor. The card sits in a **lightbox** (dark, vignetted, centered, biggest space). Settings are a **tool palette**:
a slim right rail of section *chips* (title + live `.acc-sum`, stolen from 2). Opening a chip does NOT reflow anything: its fieldset
**floats out as a panel over the lightbox's right edge** (absolute, translucent, blurred). The card never resizes because of settings.
Essentials are a **masthead** across the top (Replay first = matches DOM, fixes 2's order issue). Narrow: chips wrap into a **tab strip**;
the open chip unfolds to full width (tabs-as-sections). No bottom dock, no sticky bars at the bottom.

## Wireframes
Wide (>=900px), Look open:
```
+---------------------------------------------------------------------------+
| [ REPLAY ] | Message  [YOUR MESSAGE HERE     ] | Msg2 [            ]  [0..5]|  .essentials masthead + .layout-switch
+------------------------------------------------------------+--------------+
|                                    +-- flyout ----------+  | Settings   x |  .settings rail (--rail-w, sticky)
|     +------------------------+     | v Look fieldset    |<-| v Look       |
|     |                        |     | Background [PCB..] |  | Message      |
|     |   #stage (grows w/ --ar)|    | Colors ...         |  |  off         |
|     |                        |     | (scrolls, max-h)   |  | Motion       |
|     +------------------------+     +--------------------+  |  3 phases    |
|              #status                    ^ overlays lightbox| Share / Lanes|
+------------------------------------------------------------+--------------+
   .card-area = lightbox (vignette bg), card centered; flyout covers its right edge only
```
Narrow (<900px):
```
[0][1][2][3][4][5]
[ REPLAY ] [msg.............] [msg2.......]  (container query stacks if <520px)
+------ card (<= 50dvh) ------+
 [Message|off] [v Look      ] [Motion|..] [Share] [Lanes]   <- chips wrap
 +-- Look fieldset, full width (open chip = flex-basis 100%) --+
```

## Placement
Wide `@media (min-width: 900px)`:
- `.app`: `grid-template-columns: minmax(0,1fr) var(--rail-w); grid-template-areas: "essentials switch" "card settings"; grid-template-rows: auto 1fr; align-items: start; min-block-size: calc(100dvh - 2*var(--pad));`
- `.essentials` -> `essentials`; `container: mast / inline-size;` `.essentials-row { display:grid; grid-template-columns: auto minmax(0,3fr) minmax(0,2fr); align-items:end; }` (DOM order Replay, msg, msg2 = visual order). `h1` stays (muted caps, base).
- `.layout-switch` -> `switch`; `align-self: center; justify-self: end;`
- `.card-area` -> `card`; lightbox: `align-self: stretch; place-content: center; padding: calc(var(--gap)*1.5); border-radius: var(--radius); background: radial-gradient(ellipse at center, color-mix(in oklab, var(--accent) 6%, var(--bg)), var(--bg) 70%);`
- `.settings` -> `settings`; `position: sticky; top: var(--pad); align-self: start; z-index: 3;` (only under `body:not(.clean)` if setting display).
- `.settings-sidebar`: `overflow: visible; --settings-max-h: none;` (MUST: overflow:auto would clip the flyouts). Chips = summaries; `.acc-sum` 12px, ellipsis.
- **Flyout** (core): `.settings-section { position: static }`; `.settings` is the containing block (`position: sticky` counts).
  `.settings-section > details[open] > fieldset { position: absolute; inset-block-start: 48px; inset-inline-end: calc(100% + var(--gap)); inline-size: var(--settings-w); max-block-size: var(--flyout-max-h); overflow-y: auto; overscroll-behavior: contain; background: color-mix(in oklab, var(--panel) 82%, transparent); backdrop-filter: blur(10px); border: 1px solid var(--line); border-radius: var(--radius); padding: 12px 14px; box-shadow: 0 12px 40px #0008; }`
  - Lanes: same rule on `#lanes-panel details.lp[open] > :not(summary)` (if lanes content is several siblings, wrap-free alternative: let the lanes section widen the rail via `:has` -- implementer may ask).
  - Several sections open -> flyouts stack at same spot; later DOM wins. Raise the one in use: `fieldset:focus-within, fieldset:hover { z-index: 1; }`. Open chip gets `border-inline-start: 3px solid var(--accent)` so the rail shows which flyouts exist.
- Narrow (default): areas `"switch" "essentials" "card" "settings"`; `--card-max-h: clamp(160px, 50dvh, 460px)`.
  `.ctrl { display:flex; flex-wrap:wrap; gap:6px; }` `.settings-section { flex: 1 1 9rem; border:1px solid var(--line); border-radius:var(--radius); padding-inline:10px; }`
  `.settings-section:has(details[open]) { flex-basis: 100%; }` -- fieldset stays in flow (no absolute below 900px).

## State
- `body.clean`: base hides `.settings`. Wide: `.app { grid-template-columns: minmax(0,1fr) auto; grid-template-areas: "essentials switch" "card card"; }`. Lightbox gets full width.
- `body.locked`: essentials + switch hidden by base -> `.app { grid-template-areas: "card"; grid-template-columns: 1fr; }`, card-area `min-block-size: calc(100dvh - 2*var(--pad))` = pure lightbox.
- `details[open]`: flyout only; grid untouched -> **no card resize on open/close** (key fix vs 1, 2).
- `#cleanbar` untouched.

## Variables
Set: `--app-max: 1600px; --settings-w: 380px` (flyout width); `--accent: #b8a4ff; --accent-ink: #160b33` (violet "darkroom safelight" -- distinct from teal 0 / amber 1,2; contrast > 7:1);
`--card-max-h: clamp(240px, 100dvh - 2*var(--pad) - 11rem, 80dvh)` wide (11rem = masthead + status + lightbox padding).
Introduce: `--rail-w: 13rem` (chip rail), `--flyout-max-h: calc(100dvh - 2*var(--pad) - 64px)`.

## Modern CSS (why)
- `@layer layout` -- contract. Nesting -- `.settings-section { & > details[open] > fieldset {...} }`, media query nested in `.app`.
- `:has()` -- narrow open-chip-goes-full-width; open-chip accent marker; `body.clean` not needed (class exists).
- Container query `mast` -- masthead stacks (Replay full width above msg/msg2) when < 520px, independent of viewport.
- `color-mix()` + `backdrop-filter` -- translucent palette over the card; card stays faintly visible behind it.
- `@starting-style` -- flyout fades/slides in 8px from the rail on open (`opacity, translate`; `transition .16s`); no layout transition, so no canvas re-render per frame (fix vs 2). Disable under `prefers-reduced-motion`.
- `dvh` + `clamp()` -- card cap and flyout max height.

## Accessibility / focus
- Flyout is the fieldset *inside* its details -> Tab order = summary then its controls, exactly DOM order. No visual/DOM mismatch anywhere on wide (masthead Replay-msg-msg2, then card, then rail).
- Esc closes settings (existing). Summaries keep 44px min height in the 13rem rail.
- Flyout over card: card is `role=img`, non-interactive under it; pointer users close chip or press Esc. Keep `#status` left of flyout (`text-align:start` wide) so status isn't hidden.
- Translucency: panel at 82% + blur keeps text contrast >= 4.5:1; if `backdrop-filter` unsupported, `@supports not (backdrop-filter: blur(1px))` -> panel 100% opaque.
- Focus rings: flyout has `overflow-y:auto` -> give fieldset `padding: 12px 14px` so rings aren't clipped.

## Risks
1. Any ancestor with `overflow` other than visible between `.settings` and fieldset clips flyouts (`.settings-sidebar` base sets `overflow-y:auto` -> override `visible`). Check `.ctrl`, `section`.
2. Multiple open sections overlap. Accepted; `:hover/:focus-within` z-raise. Fallback if user dislikes: `.settings-section:has(details[open]) ~ .settings-section:has(details[open]) > details > fieldset { inset-block-start: auto; inset-block-end: 0 }` (second panel bottom-aligned).
3. Flyout covers card right edge (by design). On 900-1100px wide, lightbox narrow -> flyout may cover most of card; then `--settings-w: min(380px, 40vw)`.
4. `fieldset` + `position:absolute` -- fieldset min-inline-size quirks: set `min-inline-size: 0`.
5. Lanes panel internal structure unverified (`lanes-panel.js` builds `details.lp`); confirm selector at implementation.
6. Tests: `cd v2 && node --test test/*.test.js` (essentials, switcher, card never hidden -- none are).
