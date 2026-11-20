# Light sweep, Tight spacing, Reveal sub-message, Fade, Decode are Chips; options live in a config panel

Status: accepted (user, 2026-11-10). Terms follow later ADRs: Phases retired ([0001](0001-chip-timeline-without-phases.md)), Dice rotate not "cubes".

Decision:
- Palette Effects: Letters, Dice rotate, Crawl, Blur (now `blurBg`), Sliding rows, Wave, Light sweep, Tight spacing, Reveal sub-message, Fade, Decode (Parallax retired, [0010](0010-parallax-retired.md)). Fade and Decode are ordinary Chips usable in either Lane; no Sub-message effect select.
- Dice rotate, Crawl, Blur, Sliding rows are Chips; their knobs live in a config panel under the Timeline, visually linked to the selected Chip. Chip config opens by a config button; remove button sits beside it.
- Sliding rows: no Total time (the Chip duration owns time); Gap chance range 0 to 0.2. Crawl and Blur: no "start after message resolves" checkbox (the Chip start decides).
- Dice rotate has a glyph placement option: on faces or inside dice (replaces the "Link letter and dice rotation" toggle). Name is "Dice rotate" everywhere.
- Wave is one Effect (replaces separate droplet-wave and dice-wave). Config: affects (droplet ripple, dice turning, blur/unblur wave); direction inward or outward; origin (default center, off-board allowed); speed and falloff. Dice displace, tilt or roll with the displacement, then spring back having rolled to another face. Marked "not yet functional" until scheduled.
- Defaults seen in the record: crawl factor 1.5, blur 2.4 px, sliding rows rows 3, columns 4, shifts 5, gap 0.05.
- Chips have a stable 5-character base64url-style id shown small on the Chip; ids are serialized in the config JSON.
- An empty Timeline is allowed (the card shows its message).
- One Chip per Effect per Lane except Letters, which can repeat ([0002](0002-one-track-per-effect-per-lane.md)).

Not decided here: Effect states, ordering and stacking ([0033](0033-tight-spacing-exclusive-of-dice-shape-effects.md), `plans/adr-sources/effect-states.md`).

Source: `plans/layout-decisions.html` "Timeline" and "Chip config panels" (deleted 2026-11-19; recover with `git log --all -- plans/layout-decisions.html`); ledger row "Light sweep, tight spacing, reveal sub-message are chips".
