# Layout swap contract (v2)

HTML is defined ONCE (`v2/index.html`); a layout is a CSS file only. `<link id="layout-css">` href is swapped by `v2/layout-switch.js` (no card rebuild; stage ResizeObserver just re-renders).
Choice: `?layout=N` > `localStorage.layout` > 0. Switcher `#layout-switch` (buttons 0-5) is rendered by the script.

## Structure (class names)
```
body[.clean][.locked]
 div.app
  nav.layout-switch#layout-switch      ALWAYS visible (hidden only on body.locked = shared view page)
  header.essentials                    ALWAYS visible: h1, button#replay, textarea#msg (+#msgcnt/#msgnote/#emonote), textarea#msg2 (+#msg2cnt)
    div.essentials-row > .msg, .msg.small
  main.card-area > div#stage (canvas#gl, #sec) + p#status
  div.settings#controls > div.settings-head (#settings-close) + aside.settings-sidebar > form#ctrl
    section.settings-section[data-section=message|look|motion|share] > details > summary(.acc-t,.acc-sum) + fieldset[data-group]
    section.settings-section[data-section=lanes] > #lanes-panel   (Sliding rows, own <details class=lp>)
 div#cleanbar (fixed: #replayfloat [locked only], #showctl gear)
```
State classes (not layouts): `body.clean` = settings closed (`.settings` display:none; gear/`c` opens, Esc/x closes); `body.locked` = shared page (essentials, switcher, gear hidden).

## Rules
- Never hide / put inside a closed `<details>` / `display:none`: `.essentials` (#msg, #msg2, #replay), `.layout-switch`, `.card-area`/#stage. Test: `v2/test/layout-switch.test.js`.
- Only CSS in `@layer layout { ... }`. base.css is `@layer base` (order `base, layout`), so layouts win without specificity fights. No unlayered CSS, no inline `<style>`, no JS.
- Settings sections may be re-placed (grid areas, columns, drawer), restyled; `.acc-sum` shows only while closed.
- Keep the `body.clean .settings` closed state working (base hides it; only override `.settings` display under `body:not(.clean)`).

## Variables a layout may set (defaults in base.css :root)
`--bg --panel --line --fg --muted --accent --accent-ink --field --display --body --gap --pad --radius --app-max --card-max-h --settings-w --settings-max-h`
Card sizing: `#stage` width = `min(100%, var(--card-max-h) * var(--ar))`; `--ar` is set live by app.js from message + msg2 (cols/rows/secondary strip). Change `--card-max-h` (dvh/clamp) to change the cap.

## Add a layout
1. Edit `v2/layouts/layout-N.css` (stubs 1-5 exist; COUNT=6 in layout-switch.js).
2. Wrap everything in `@layer layout {}`; place `.layout-switch .essentials .card-area .settings` (grid-area; layout-0.css is the reference).
3. Handle `body.clean` if the grid reserves a settings column.
4. `cd v2 && node --test test/*.test.js`.
