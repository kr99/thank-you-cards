# UX: one settings surface (v2 thank-you card)

Role: UX designer (kr-ux-designer). Read-only; no app code touched.
Evidence: index.html, controls.css, lanes-panel.js, side-panel.js, app.js L715-862; screenshot (desktop 1280, page loaded in clean mode: only stage + faint Replay / Show controls).
Namespaces: `recipient` (opens link on phone, wants the card) vs `author` (tunes card, desktop or phone).

## Today (problems, from code)
```
page: [h1][stage][status][#controls form: Message | Look | Share]   <- surface 1, inline, pushes page down
      [#sidepanel drawer (right, 320px): Sliding rows(lanes) + Motion] <- surface 2, fixed overlay
      [#cleanbar: Replay | Show controls]  <- surface 3, floating
```
- 3 surfaces, 2 toggles (`hidectl`/`showctl`/key `c` vs `.sp-tab`), 2 open-states (clean, sidePanelOpen).
- Look split: Background/Palette in #ctrl, Motion toggles in drawer. Rows/cols/seed live in lanes panel, circuit seed in Motion: two "seed"s.
- Timeline scrub (lanes Playback) is buried 3 clicks deep (drawer > Sliding rows > Playback) yet it is the core tool.
- Drawer is 100% width on <=700px: covers the card, so no live preview.
- Redundant: `setmsg` (submit -> applyMessages), `hidectl`, `incclean`.

## 1. Principles
| # | Principle | Consequence here |
|---|---|---|
| 1 | One surface (Jakob/Tesler: one mental model) | Single "Settings" container; no inline form + drawer |
| 2 | Live preview (feedback loop, no dirty state) | Every control applies on input; no Apply/Set; stage stays visible |
| 3 | Progressive disclosure (Hick/Miller) | Closed by default; 4 tabs; advanced (seed, crawl K, JSON) folded |
| 4 | Direct manipulation of time | Timeline = draggable scrub + phase blocks, not a form of numbers |
| 5 | Proximity grouping (Gestalt) | Group by task (Message/Look/Motion/Share), not by implementation module |
| 6 | Mobile-first (cards viewed on phones) | Bottom sheet <=700px, half-height snap so card stays visible; 44px targets |
| 7 | Recipient vs author | Recipient: stage + Replay + nothing else. Author: gear reveals settings |
| 8 | Share-link-first | Share tab = one big primary "Copy link"; JSON export is secondary |
| 9 | Recognition over recall | Visible gear (not only key `c`); keep `c` as power-user shortcut |

## 2. Inventory by task (ids = app.js wiring; keep)
### Message
| Control | id | Note |
|---|---|---|
| Message (3 lines, 260) | `msg`, `msgcnt`, `msgnote`, `emonote` | apply live (debounced) |
| Secondary message | `msg2`, `msg2cnt` | |
| Secondary effect | `mode2` | |
| ~~Set message~~ | `setmsg` | DELETE (a) |
| Replay | `replay` (+ floating `replayfloat`) | keep, see Q2 |
### Look
| Control | id |
|---|---|
| Background radio | `bg-magitech/pcb/veins/wood`, `name=bg` |
| Palette + 3 color pickers + reset | `palwrap`, `pal`, `pc-a/b/v`, `pc-reset` (only for circuit bgs) |
| Cubes rotate / letter-cube link | `t-cubes`, `t-link`, `.note` |
| Runes, Click/hover pulses, Pulse variation | `t-runes`, `t-cpulse`, `t-pvar` |
| Circuit seed + randomize | `cseed`, `reseed` |
| Grid rows / columns | lanes panel GRID rows R, C (no stable ids; built in lanes-panel.js) |
### Motion and timeline
| Control | id |
|---|---|
| Phase picklist (drag tags, durations) | `motionpicklist` (motion-picklist.js) |
| Circuit speed, crawl on/factor, blur on/amount | `spd`, `t-crawl`, `crawlK`, `t-blur`, `blurPx` |
| Lanes: T, K shifts, gaps (UI spec), lane seed + Reroll | lanes-panel rows |
| Playback: Play/Pause, Loop, Loop hold, scrub + ticks | lanes-panel `.lp-play`, loop, hold, scrub |
| Stage strip (0..total, ticks, stage list) | not in DOM yet (phase-plan.js / plan work); belongs here |
### Share
| Control | id |
|---|---|
| Copy share link | `copyqlink`, `linkout`, `linkwarn` |
| Copy JSON settings | `copylink`, `linknote` (author/Claude workflow; fold under "Advanced") |
| ~~Hide controls~~ | `hidectl` DELETE (b) |
| include hide controls | `incclean` -> see migration (share links are always clean) |
| Open settings | `showctl` + `c` key + `.sp-tab` -> ONE gear |
Finding: two seeds (circuit `cseed`, lane `seed`) confuse; label "Circuit pattern" vs "Row shuffle".

## 3. Layout options
### A. Tabbed dock (right on desktop, bottom sheet on mobile)
```
DESKTOP 1280                              MOBILE 390 (sheet half-open)
+--------------------------+-----------+  +------------------+
|                          | Message   |  |  [ card stage ]  |
|      [ card stage ]      | Look      |  |   (stays visible)|
|                          | Motion    |  |  [Replay]    (*) |
|                          | Share     |  +==drag handle=====+
|  [Replay]            (*) |-----------|  | Msg|Look|Motn|Shr|
+--------------------------+ panel body|  | panel body (scrl)|
| timeline ====|==|===|=== | (scrolls) |  | timeline strip   |
+--------------------------+-----------+  +------------------+
(*) gear = single open/close
```
Pros: stage never reflows; live preview on both; reuses `#sidepanel`/side-panel.js; scales to many controls; familiar (devtools, Figma).
Cons: stage narrower when open; tab switch hides Look while tuning Motion; timeline split across card/panel if not pinned.

### B. Bottom timeline dock (video-editor style)
```
DESKTOP                                    MOBILE
+-------------------------------------+   +------------------+
|            [ card stage ]           |   |  [ card stage ]  |
+-------------------------------------+   +------------------+
| [>][Loop] 0 |==|===|====|==|=== 9.2s |   |[>] 0 |==|==|= 9s |
| Msg | Look | Motion | Share  (chips)  |   | Msg Look Mot Shr |
| ...horizontal controls of active tab  |   | controls (2 rows)|
+-------------------------------------+   +------------------+
```
Pros: timeline always visible and big (principle 4); stage full width; natural for phase blocks.
Cons: eats vertical space (stage is 1.75:1, wide, so landscape phones suffer); horizontal control rows get cramped; Message textarea awkward; bigger rewrite.

### C. Floating on-stage inspector + inline editing
```
DESKTOP                                    MOBILE
+-------------------------------------+   +------------------+
|  [ card stage ]  click text = edit  |   |  [ card stage ]  |
|              +--------------+       |   |  tap text = edit |
|   (*)        | popover:     |       |   | (*) -> full-sheet|
|              | context ctrls|       |   +------------------+
+-------------------------------------+   (settings = modal)
```
Pros: most direct (click the card part you want to change); recipient view is already clean.
Cons: highest build cost (hit-testing GL scene, context popovers); discoverability of non-visual settings (timeline, seeds) poor; modal covers card on phone; tricky with canvas pointer pulses (`cpulse` already uses pointerdown).

## 4. Recommendation: A, with timeline pinned and tabs by task
Why: lowest migration cost (DOM moves, side-panel.js exists), mobile sheet solves "drawer covers card", keeps live preview. Pin the timeline strip at the panel/sheet foot (visible on every tab) to get B's main benefit.
Defaults: closed on load; recipients (share link / `LOCKED`) get no gear. Gear opens last tab (localStorage `sidePanelOpen` already).
Tab contents:
```
Message : msg, msg2, mode2, counters/notes
Look    : bg radios, palette+pickers (if circuit), cubes/link, runes, pulses, pvar, rows/cols, [Advanced v: cseed, reseed]
Motion  : picklist, spd, crawl+K, blur+px, lane T/K/gaps/seed (Advanced v: crawlK, lane seed)
Share   : [Copy share link] (primary, big), linkout, [Advanced v: Copy JSON]
Pinned  : Play/Pause | Loop | Hold | scrub+ticks (+ stage strip when built)    Replay in header
```
### Migration (move DOM, keep ids)
| # | Step | Detail |
|---|---|---|
| 1 | Delete `setmsg` | remove button; remove `$('ctrl').addEventListener('submit')`; add debounced (300-400 ms) `input` -> `applyMessages` for `msg`,`msg2`; `mode2` on `change`. Keep Ctrl+Enter (immediate). Add `<form onsubmit=false>` guard so Enter in text inputs never reloads |
| 2 | Delete `hidectl` | remove button + its click handler (app.js L812); `setClean(true)` remains, driven by default/LOCKED |
| 3 | Default hidden | init: always closed; replace `.clean` toggling for controls by sheet open/close. `showctl` becomes the gear (keep id, restyle icon); `c` key toggles the sheet |
| 4 | `incclean` | delete checkbox; `buildShareUrl(..., {hide:true})` always (recipients get clean). Keep `{hide:false}` only via Advanced JSON copy (`showJson` hide line) |
| 5 | One surface | repurpose `#sidepanel` as `#settings`; move `#ctrl` fieldsets (`data-group` message/look/share) into it as tab panels; `side-panel.js` addSection -> tab panels (details -> tabs); remove `#controls` inline section from `<main>` |
| 6 | Regroup | `#sp-motion` fieldset content stays Motion; move runes/pulses/pvar/cseed rows from Motion to Look (just DOM moves, ids unchanged); rows/cols: lanes-panel "Grid" group -> Look (mount a second host or `mount` option `groups`) |
| 7 | Timeline | pull lanes-panel "Playback" group out into a pinned footer (`mount` option); drawMarks/sync unchanged |
| 8 | CSS | controls.css selectors `:is(#ctrl, #sp-motion)` -> `#settings`; `.sp` -> bottom sheet <=700px (height 55vh, handle, `max-height` snap) instead of 100% width; drop `body.clean #controls` rule |
| 9 | Cleanbar | keep `replayfloat` (recipient Replay); `showctl` gear shown unless LOCKED |
Deleted: `setmsg`, `hidectl`, `incclean`, `.sp-tab` text tab, inline `#controls` section, `h1`/`#status` clutter stays as is.
Risks: debounced apply restarts the card on every pause while typing (see Q1); `saveState` on every `input` already debounced 400 ms (fine). Tests: new/changed UI tests for message-live apply, gear toggle, share link hide=1.

## 5. Open questions (assumptions to confirm)
1. Live message: should typing replay the whole animation (debounced ~600 ms) or only rebuild static text until the user presses Replay? (Rebuild+replay on each pause may be jarring.)
2. Replay: keep in header + floating for recipients, or also fire automatically on any change? (Assumed: manual, plus auto only for message.)
3. Share links: always recipient-clean (no gear) or should recipients be able to open settings and remix? (Assumed: clean, no gear; LOCKED stays.)
4. Mobile authoring is real? If author is desktop-only, drop the sheet snap work (ship A desktop first).
5. Where does stage strip (phase blocks) go in your mind: above the scrub only, or replace the picklist (drag blocks on the timeline = direct manipulation)? That could make Option B's timeline the real home later.
6. Keep "Copy JSON settings" (Claude workflow) visible or tuck under Advanced? (Assumed: tuck.)
7. Two seeds: merge into one "Shuffle" control, or keep circuit vs row seeds distinct?
8. Persist last-open tab/gear state across reloads for the author (assumed yes, localStorage)?
