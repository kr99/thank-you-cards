# UX: bottom dock settings (v2 thank-you card)

Role: UX designer (kr-ux-designer). Read-only on app code. Supersedes the layout choice in [ux-settings-layout.md](ux-settings-layout.md) (its inventory + deletions still valid; its "right dock" option A is replaced by the user's bottom dock).
Evidence: v2/index.html, controls.css, side-panel.js, lanes-panel.js, app.js (wiring L652-882), screenshot tyc-shots2/panel.png (inline form + right drawer, 1400px: card pushed off-screen by form; drawer covers the card on mobile).
Namespaces: `author` (tunes) vs `recipient` (opens a shared link; now also gets the gear).

## 0. My reading of the decision (flag if wrong)
```
+---------------------------------------------------+
|                CARD (always visible)              |  <- stage resizes to the space ABOVE the dock
+---------------------------------------------------+
| ==handle==                                  [gear]|  <- DOCK header: transport (Play, scrub, Loop, Replay)
| MAIN COLUMN (scroll)            | TAB-IN PANEL    |
|  v Message  "SEE YOU SOON..."   | (slides in from |  <- inside the dock only; scrolls on its own
|  > Look     [sw][sw][sw] PCB 3x14| the dock's right|
|  > Motion   lanes 4s . sweep 1s | edge; detail of |
|  > Share    link not copied     | one accordion)  |
+---------------------------------------------------+
```
- Dock = ONE settings surface (replaces #controls inline form, #sidepanel drawer, #cleanbar's Show-controls).
- Main column = accordions; collapsed = live 1-3 line summary. Both columns scroll independently.
- Tab-in panel = "details" for one accordion (advanced/long controls), opened from that accordion's header. NOT a second set of tabs on the dock.
- Ambiguity: "tab-in" read as "slides in like a drawer tab" (not browser-tab-like). Ambiguity 2: "both scrollable" = column and side panel each own a scroll area. If you meant a tab STRIP inside the dock, say so; migration slice 5 is the only thing that changes.

## 1. Design principles applied
| # | Principle | Consequence |
|---|---|---|
| 1 | One surface (Jakob, Tesler) | One dock, one gear, one `c` key; no drawer, no inline form |
| 2 | Live preview, no dirty state (feedback loop) | Every control applies on input; card never covered; message debounced 250 ms |
| 3 | Progressive disclosure (Hick, Miller) | Closed on load; 4 accordions; advanced in tab-in panel; 1-3 line summaries give scent without opening |
| 4 | Information scent / recognition over recall | Collapsed summary shows current VALUES, so most "what is it set to?" never needs an expand |
| 5 | Direct manipulation of time | Transport (Play, scrub with phase ticks) pinned in dock header, visible at every height |
| 6 | Proximity by task (Gestalt) | Message / Look / Motion / Share, not by module (lanes-panel vs motion vs ctrl) |
| 7 | Fitts / mobile-first | Dock anchored to bottom edge (thumb); 44 px targets; handle 24 px tall hit area |
| 8 | Card is the content; settings are the chrome | Dock height is subtracted from the stage's space, never overlays it |
| 9 | Recipient = author UI, smaller surface | Same gear on shared cards; no separate "view" mode; hidden by default so the card is first |
| 10 | Error prevention | No Apply/Set; Enter in text never submits; invalid values clamp (existing) |

## 2. Accordions and exact control membership
Dock header (not an accordion, always visible when dock is not hidden):
`replay` (primary), lanes-panel Playback: Play/Pause `.lp-play`, scrub + `.lp-marks`, Loop checkbox, `gear` (= `showctl`, restyled; toggles dock). Loop hold moves to Motion details.

| Accordion | MAIN column (quick, high-frequency) | TAB-IN details ("More") |
|---|---|---|
| **Message** (open by default) | `msg`, `msgcnt`, `msgnote`, `emonote`, `msg2`, `msg2cnt`, `mode2` | none (no details link) |
| **Look** | `bg-magitech` `bg-pcb` `bg-veins` `bg-wood` (+`bgopt-magitech`), `palwrap`: `pal`, `pc-a`, `pc-b`, `pc-v`, `pc-reset`; `t-cubes`, `t-link`, `t-runes` | Grid: lanes-panel `R`, `C` (rows/cols); Interaction: `t-cpulse`, `t-pvar`; Circuit pattern: `cseed`, `reseed`; the chain `.note` text (becomes tooltip/help line) |
| **Motion** | read-only Stage strip (new: phase blocks from `MPTAGS`, ticks match scrub); `spd`, `spd-o`; `t-crawl`; `t-blur` | `motionpicklist` (phase editor: drag, durations, add, JSON io), `crawlK`, `blurPx`, `blurPx-o`, lanes-panel `T`, `K`, `GAP_P` (lane timing/gaps), lane `seed` + Reroll (label "Row shuffle"), Loop hold (lanes-panel `hold`), `ccnote` |
| **Share** | `copyqlink` (primary, full width), `linkout`, `linkwarn` | `copylink` ("Copy JSON settings"), `linknote`, `debug` |

Deleted / renamed (every other id in index.html is kept, DOM moved only):
| id | Fate |
|---|---|
| `setmsg` | DELETE (live apply) |
| `hidectl` | DELETE (gear closes the dock) |
| `incclean` | DELETE; share links always carry `hide:true`; JSON copy keeps `hide` only via details |
| `.sp-tab` | DELETE (text tab replaced by gear) |
| `#controls`, `form#ctrl` | DELETE as page section; form element survives inside the dock only as an `onsubmit=return false` guard |
| `#sidepanel` | REPLACED by `#dock` (+ `#dock-side` tab-in pane) |
| `#cleanbar` / `showctl` / `replayfloat` | `cleanbar` DELETE; `showctl` kept as the gear (id kept for tests/app.js); `replayfloat` kept only while the dock is hidden (floating Replay), removed from view when dock open since header has `replay` |
| `#sp-motion`, `#lanes-panel` | Dissolved: contents redistributed above (lanes-panel needs a `groups` mount option, slice 4) |
| `h1`, `#status`, `#stage`, `#sec`, `#gl` | Stay in page; `h1`+`#status` hidden while dock open at `tall` (space) |
Dropped duplicate: two "seed"s relabeled: `cseed` "Circuit pattern", lane `seed` "Row shuffle" (open q left out: merging them is a data change).

## 3. Collapsed-summary spec
Rule: summary = current VALUES, not labels. Max 2 lines (Message may use 2, others 1-2), `line-clamp:2`, ellipsis. Muted color, 12.5 px; swatches/chips are inline elements, not text. Summary hidden when the accordion is open (the controls are the summary). Rendered as `<span class="acc-sum" data-acc="message">` inside the `<summary>`/header button; `aria-describedby` from the header so screen readers hear it.

| Accordion | Line 1 | Line 2 | Truncation |
|---|---|---|---|
| Message | first line of `msg`, quoted: `"YOUR MESSAGE HERE"` (30 chars, then `...`) ; extra lines shown as ` +2 lines` | `+ secondary: fade, 36 chars` only if `msg2` set (else omitted); warn count `! 1 note` if `msgnote`/`emonote` visible | 30 / 40 chars |
| Look | 3 color swatches (`pc-a/b/v`, only for circuit bgs) + `PCB` + palette name `tron` | `grid 3x14 . cubes rotate . runes` (only ON features listed; `all off` if none) | features beyond width drop from the right |
| Motion | phase chain from `MPTAGS` using short names and seconds: `lanes 4s . sweep 1s . tight 1.5s` + `= 6.5s` | `speed 0.6x . crawl . blur 1.5px` (off features omitted) | phases: show first 3, then `+2`; total always shown |
| Share | `link not copied` / `link copied (412 chars)` / `long link (2,100 chars)` (warn color) | `hides controls for recipients` constant, omitted after first copy | none |

Short-name map (single source, in dock-summary.js): lettersRotate=`rotate`, slidingLanes=`lanes`, lightSweep=`sweep`, tightSpacing=`tight`, revealMsg2=`msg2`; unknown tag = tag text truncated to 8 chars.
Live update: pure `DockSummary.summarize(state)` -> `{message,look,motion,share}` (strings + a few chips). app.js builds `state` from `S`, `MPTAGS`, `PAL`, `PC`, `LV`, DOM `msg`/`msg2`, share flag. `refreshSummaries()` is rAF-coalesced and called from: one delegated `input`/`change`/`click` listener on `#dock` (covers every control), `applyMp` (picklist change), `onLanesChange`, `syncUI()`, and after a share-link copy. No polling. Test: node unit test on `summarize` (no DOM).

## 4. Tab-in side panel ("More")
Purpose: detail/advanced of ONE accordion so the main column stays short. Not a navigation level; never required for the common path (principle 3).
Open: a small `More >` button at the right end of an accordion header (only Look, Motion, Share have one). Opening replaces any current content (single pane, title = accordion name, `< Back`/close button top-left).
Close: its own close button; `Esc` (closes this first, before dock); re-click the same `More`; switching dock to `hidden`. Persist: not restored on load.
```
DESKTOP >= 900px: pane PUSHES (column shrinks to remaining width), 380 px wide
MOBILE  <  900px: pane OVERLAYS the column inside the dock (stack-nav), slides from right, 220 ms (none under prefers-reduced-motion)
```
Contents per source accordion = the "TAB-IN details" column in section 2. Motion details are the heavy one: phase picklist (`.mp-*` rows) then lane timing/gaps then seeds. Pane has own `overflow-y:auto`, own scroll position per accordion (kept while open).
Focus: opening moves focus to the pane heading (`tabindex=-1`); closing returns focus to the originating `More` button. `aria-expanded` + `aria-controls="dock-side"` on the button.

## 5. Wireframes
Dock collapsed / hidden (default on load; recipient too):
```
+------------------------------------------+
|                                          |
|             [   CARD  full  ]            |
|                                          |
|                         [Replay]  [gear] |   <- floating, 35% opacity (existing cleanbar look)
+------------------------------------------+
```
PEEK (header only, ~56 px):
```
+------------------------------------------+
|             [   CARD   ]                 |
+==========================================+
| ---- [>] |==|===|====|==| 6.5s [Loop] [Replay] [gear] |
+------------------------------------------+
```
EXPANDED desktop (half, ~40vh, accordions collapsed, summaries live):
```
+------------------------------------------------------------+
|                  [      CARD      ]                        |
+============================================================+
| ---- [>] |==|===|====|==| 6.5s  [x]Loop   [Replay]  [gear] |
+------------------------------------------------------------+
| v MESSAGE                                                  |
|   [ YOUR MESSAGE HERE            ] 1/3  17/160             |
|   [ secondary...                 ] [Fade v]                |
| > LOOK    [#][#][#] PCB . tron                  [More >]   |
|           grid 3x14 . cubes rotate . runes                 |
| > MOTION  rotate 4s . lanes 1s . sweep 1.5s +2 = 6.5s      |
|           speed 0.6x . crawl . blur 1.5px       [More >]   |
| > SHARE   link not copied                       [More >]   |
+------------------------------------------------------------+
```
EXPANDED with side panel (desktop, tall):
```
+------------------------------------------------------------+
|              [   CARD (smaller)   ]                        |
+============================================================+
| ---- [>] |==|===|====|==| 6.5s  [x]Loop  [Replay]  [gear]  |
+--------------------------------+---------------------------+
| > MESSAGE "YOUR MESSAGE..."    | MOTION details       [x]  |
| > LOOK  [#][#][#] PCB 3x14     | Phases                    |
| v MOTION  (open)               |  1 rotate  [4 ]s  ^ v x   |
|   [stage strip ||rot|lan|swp|] |  2 lanes   [1 ]s  ^ v x   |
|   Speed ---o--- 0.6x           |  [+ add phase v]          |
|   [sw] Crawl   [sw] Blur       | Lane timing / gaps        |
| > SHARE link not copied        |  T --o--  K --o--  gaps   |
|    (scrolls)                   |  Row shuffle 7 [Reroll]   |
+--------------------------------+-- (scrolls) --------------+
```
MOBILE portrait 390x844 (half = 45dvh):
```
+------------------+
|   [  CARD  ]     |  <- ~223 px tall, fully visible above dock
|                  |
+==================+
| ----- (handle)   |
| [>] |==|==| [R] [gear]
| v MESSAGE        |
|  [ msg textarea ]|
| > LOOK  [#][#][#]|
|   PCB . 3x14     |
| > MOTION lanes.. |
|   (scrolls)      |
+------------------+
Mobile More: pane overlays dock, "< Motion" header, full dock width, own scroll.
```

## 6. Dock behaviors
| Aspect | Spec |
|---|---|
| States | `hidden` (default on load, always) / `peek` (header 56 px) / `half` (40dvh) / `tall` (70dvh desktop, 65dvh mobile). `data-h` attribute on `#dock` |
| Auto-fit | Until the user drags, `half` grows to content (accordion expand) up to `tall` cap, then scrolls. After a manual drag, height is the dragged px (snap within 24 px of a snap point) |
| Drag handle | Top bar, `role="separator" aria-orientation="horizontal" aria-valuenow`; pointer drag (touch-action:none); release snaps; double-click/tap cycles peek <-> half. Keyboard on handle: Up/Down = next/prev state |
| Gear | `showctl` (always visible except LOCKED, see Q1): hidden -> last non-hidden state (default `half`); open -> hidden. Same on shared cards (recipients) |
| Keys | `c` toggles gear (existing; ignored while typing in input/textarea/select, existing guard retained, still disabled when LOCKED). `Esc`: side pane open -> close it; else dock open -> hidden, focus to gear. `Ctrl/Cmd+Enter` in message = apply now (cancels debounce) |
| Focus | Open via gear/`c`: focus first accordion header (NOT the textarea; avoids mobile keyboard pop). Non-modal: no focus trap, page behind stays interactive (card pulses still work). Region `role="region" aria-label="Settings"` |
| Card never covered | `ResizeObserver` on `#dock` sets `--dock-h` on `<html>`; `body{padding-bottom:var(--dock-h)}`; `#stage{width:min(100%,calc((100dvh - var(--dock-h) - var(--chrome)) * var(--ar))}` replaces `72vh`; call existing `resize()` on change (setClean already does `setTimeout(resize,0)`). Card is vertically centered in the space above the dock. During drag, resize throttled to rAF |
| Card too small | Min stage height 120 px: dock max = `100dvh - 120px - safe-area`; `h1`/`#status` hidden at `tall` |
| Persist | localStorage `dockState` = `{h, px|null, open:[accordionIds], last:'half'}` (separate from card settings; written for recipients too, but card settings still are not, existing `LOCKED||SHARED` rule). Load: ALWAYS starts `hidden`, restores `last`, `px`, open accordions. Side pane never restored |
| Reduced motion | No slide/height animation under `prefers-reduced-motion` |
| Safe area | `padding-bottom: env(safe-area-inset-bottom)` in dock |

Message live (decision): debounce 250 ms on `msg`/`msg2` `input`, `change` on `mode2`; calls `applyMessages()` then jumps card to FINISHED state (not replay) while editing; `Replay` in header restarts the animation. `replay` handler's "apply if text changed" branch (app.js L720-722) becomes dead and is simplified.

## 7. Migration: small committable slices (each = one commit, tests green; `node --test v2/test` per repo convention)
| # | Slice | Detail | Test hook |
|---|---|---|---|
| 1 | Delete cruft + live message | remove `setmsg`, `hidectl`, `incclean` (+handlers L730, L812, L822, L834); share URL always `hide:true`; 250 ms debounce -> `applyMessages` + jump-to-finish; form guard `onsubmit` | update `controls.test.js`, `share-url.test.js` (hide always); new `message-live.test.js` with fake timers; `smoke.js` still loads |
| 2 | `dock-summary.js` (pure) | `summarize(state)` + short-name map, UMD like side-panel.js; not wired | `dock-summary.test.js`: cases per accordion, truncation, ON/OFF features, phase `+N` |
| 3 | `dock.js` state (pure) + shell | UMD `Dock`: states, `nextState`, `snap`, `parse/serialize` (key `dockState`), esc/gear transitions; `#dock` markup wraps existing fieldsets unchanged (ids kept), gear = `showctl`, header holds `replay`; `--dock-h` + stage sizing in `index.html`/controls.css; `#controls` and `#sidepanel` shell removed; accordions still static-open | `dock.test.js` (state machine), `smoke.js` screenshot at 1280 + 390 with dock half: assert `#stage` rect bottom <= `#dock` rect top |
| 4 | Accordions + summaries wired | `<details>`/button accordions per section 2, `.acc-sum` slots, `refreshSummaries()` delegated listener; Look/Motion DOM moves (runes/pulses/seed groups); lanes-panel `groups` mount option (Grid -> Look details, Timing+Playback split) | `dock.test.js` DOM (jsdom if present, else shot): collapse Look -> `.acc-sum[data-acc=look]` text contains `PCB`; `lanes-panel.test.js` for `groups` option |
| 5 | Transport header | mount lanes-panel Playback group (Play, scrub, marks, Loop) into dock header; `hold` -> Motion details; Replay beside it | `lanes-panel.test.js` (header mount), `lanes-player.test.js` unchanged |
| 6 | Tab-in side panel | rework `side-panel.js` from drawer to pane (`open(accId)`, `close()`, title, push/overlay by `matchMedia(min-width:900px)`); `More >` buttons; move picklist, lane T/K/gaps/seed, `crawlK`, `blurPx`, seeds, `copylink`, `debug` | `side-panel.test.js` rewritten (open/close/esc order); shot `picklist-shot.js` retargeted to pane |
| 7 | Drag/snap + persist + keys | handle pointer/keyboard, auto-fit, `ResizeObserver`, `Esc`/`c` rules, persist `dockState` | `dock.test.js` (snap, parse bad JSON -> default), key test for `c` while typing |
| 8 | Recipients + cleanup | gear on SHARED, LOCKED rule (Q1), floating `replayfloat` only when hidden; delete `.sp*`, `#cleanbar` css, `body.clean` rules, README note | `contract.test.js` (ids kept), `share-unapplied.js` |
Ordering logic: 1-2 are risk-free (behavior + pure code); 3 is the walking skeleton (surface exists, content unchanged); 4-6 move content; 7 polish. Commit after each slice (repo memory: always commit).
Risks: stage sizing change touches `resize()`/GL sizing (slice 3, verify with golden test); `lanes-panel` mount is the only module needing API change; accordion DOM moves must keep ids (app.js finds by id only, per controls.css header).

## 8. Open questions (max 5; recommended default applied above)
1. LOCKED pages (author baked `lock:true`): gear hidden or shown? Default: hidden on LOCKED (author said lock), shown on plain SHARED links (recipients).
2. While editing message, "jump to finished" vs replay-with-short-timing? Default: jump to finished; `Replay` plays it. (Matches your decision; confirms the Replay button stays prominent in header.)
3. Side pane on wide screens: push the column or overlay it? Default: push at >=900 px (both visible while tuning), overlay below.
4. Accordions: multi-open or one-at-a-time? Default: multi-open on desktop, one-at-a-time on mobile (height), Message open by default.
5. Dock width on desktop: full-width or capped (e.g. 980 px centered like `main`)? Default: full-width, content column capped at 980 px so the side pane stays at the right edge.
