# Brief v4: Clockwork Christmas Card, feedback round 2 (2026-11-26)

Builds on v3 (BRIEF-v3.md, DESIGN-v3.md, public/ as published, version 1795662178-6ca1). Same rules: static ES modules, no build step, cfg.js blocks per owner, eased scroll everywhere, motion off static with no rAF, print sane, phone 390 px + laptop, Victorian steampunk, inline SVG, bandwidth over CPU, no premature optimisation. Pipeline: workflows/duet-coding-workflow.md (design → separate critic → implement → separate reviewer; ~2 agents at once; publish after each component).

## Owner's words (Kimball, 2026-11-26 14:07 UTC, verbatim)
> The origami items should be dispensed and scroll along. The folding machine should make 2 to 3 items per paragraph. And there should be a continue button (steampunk style) to go to the next paragraph (playing the animations for you).
>
> I can't explain which printing animations are slightly broken because there's no labels (testability toggle switch to show labels etc). But there are a couple that didn't fully work. Many did work and it's awesome.
>
> I wanted the background to feel more like machinery. With pistons, kinematics, etc, possibly interacting by implicitly moving the next machine into place but in the background. Brainstorming here, but maybe there can be richer things happening... Add a paragraph about travel in the last 2 to 3 years, including to Netherlands, and France. Before that paragraph maybe a map made of brass continents where the components of the map move independently. USA and Europe might move closer and further from the camera (size and parallax changes).
>
> In other cases there might just be steampunk machinery. Like pistons, valves, pressure containers, tubes, gears, kinematic motions.
>
> When I said clockwork it was an analogy. I see repeating clocks but that's not terribly useful. Sorry.

## Asks
1. **Test labels toggle (ship FIRST):** a switch (steampunk, beside or near the Motion toggle, or ?labels) that shows a label on every animated part: page number, machine name, feed, fold shape, glyph, phase, so the owner can name which print animations are broken. Off by default; zero cost when off.
2. **Continue button:** steampunk style; scrolls (eased) to the next paragraph so its full cycle plays for the reader. Works with Motion off (jumps), keyboard and screen readers.
3. **Origami dispenser:** folder makes 2–3 items per paragraph; finished items are dispensed and scroll along (e.g. a conveyor/chute carrying them with the page or down the margin), not just a tiny corner mark.
4. **Background = machinery, not clocks:** drop repeating clock faces/escapement wall clocks. Pistons, valves, pressure vessels, tubes, gears, linkages/kinematics. Ideally machines in the background implicitly move the next machine into place (a crane/rail/linkage bringing the next print machine in). Richer interplay welcome.
5. **Travel paragraph + brass map:** new paragraph about travel in the last 2–3 years incl. the Netherlands and France; before it, a map of brass continents whose pieces move independently; USA and Europe move nearer/farther from the camera (scale + parallax). Wording: only facts he gave; [bracket] everything else.

## Corrections log
- 2026-11-26: instead of clockwork clocks (wall clock, escapement) -> real steampunk machinery (pistons, valves, pressure vessels, tubes, gears, linkages). "Clockwork" was an analogy.
- 2026-11-26: instead of one origami shape per page in the corner -> 2–3 folded items per paragraph, dispensed and scrolling along.

## Travel facts found (2026-11-26, from Kimball's calendar + Gmail at his ask; not yet confirmed by him)
- Netherlands: Oct 15–22, 2024. Flew Delta into Amsterdam; Airbnb guesthouse in Hazerswoude-Rijndijk (countryside near Leiden), rental car Oct 16–22. Kari booked; Kimball a guest. Kids not shown.
- France: Paris, ~Oct 15–21, 2025. Airbnb apartment, Latin Quarter by the Panthéon. Eiffel Tower tickets bought (visit date unread). Who went not shown.
- Photos: no photo source reachable (no Google Photos/Drive search; Immich is home-LAN only).
- Draft wording (brackets = unconfirmed): "In October 2024 [we] flew to Amsterdam and stayed in a guesthouse in the Dutch countryside near Leiden, [with a rental car for exploring]. A year later [we] were in Paris, in an apartment in the Latin Quarter by the Panthéon, and [went up] the Eiffel Tower."

## Owner's travel words (Kimball, 2026-11-26 14:49 UTC, summary of his message; full text in thread cmsg_01RsXWYsPEUfTevWD9Cwe8xgBdTzKp16DUkvmjU8EK97r4)
- "Kari and I took the kids on both trips. Mention that we took advantage of price drops for both trips."
- NL Oct 2024 fall break: Amsterdam canals; Van Gogh Museum + Rijksmuseum; Efteling (Kaatsheuvel), storybook castles, carousels, Garrett rode a couple of the scariest coasters, worth it; Gouda (fresh stroopwafels), Delft, Leiden; Utrecht canals + climbed Dom Tower; Kinderdijk windmills; Airbnb countryside.
- France Oct 2025 fall break: Paris + Versailles (hours in halls, fountains, gardens; kids loved the open space; opulence); Louvre robbed the day before, closed, joke about souvenirs; Musée d'Orsay (Monet, Van Gogh...); view from the Eiffel Tower; Montmartre cobblestones, steps to Sacré-Cœur, street crêpes; dinner near the Panthéon; Notre-Dame; "We treasure the memories".
- Decision (coordinator, 2026-11-26): two travel paragraphs (NL then France) after the map; card goes 9 → 10 paragraphs. Final wording lives in index.html once he approves the draft in the thread.

## Corrections log (cont.)
- 2026-11-26: instead of [we] / Kari+Kimball only -> Kari, Kimball and all 3 kids on both trips (instead of "Garrett and Ellie" -> "all three kids"); add "price drops".
- 2026-11-26: third child is Parker (Kimball). Card text (index.html p1-p3) names Garrett and Ellie but not Parker; asked him what to say about Parker's year.

## Owner's words (Kimball, 2026-11-26 15:03 UTC, verbatim)
> I like the spacing of the paragraphs outside motion mode.  What if the next paragraph were always animated when reading the one above it (no scrolling required), with only the need for it to turn upward and into place, that close?  The machinery and background effects are still there, even if slightly obscured.  Each animation plays at a tap or at a scroll threshold both, but at a smooth constant pace.  Each has a replay button.
>
> The mechanisms all seem to be fixed and look wonderful. Thanks.

Reading (coordinator, to confirm with him): use the Motion-off flow spacing in motion mode too (no long pinned scroll per page). Each page's cycle is time-based at a constant pace, not scrubbed by scroll. It starts when the page nears (scroll threshold) or on a tap, so the next paragraph is printing while he reads the one above; it ends by turning up into place. Background machinery stays, partly hidden. Each page gets a replay button. No broken print animations to fix ("mechanisms all seem to be fixed").

## Corrections log (cont.)
- 2026-11-26: instead of scroll-scrubbed pinned cycles (long scroll per page) -> flow spacing as in Motion off; time-based constant-pace playback triggered by tap or scroll threshold; replay button per page.
- 2026-11-26: instead of a fix slot for broken print animations -> none needed (owner: mechanisms fixed).

## Owner's words (Kimball, 2026-11-26 15:09 UTC, verbatim)
> "and it finishes by turning up into place." Is the only thing to correct.  It prints and waits in the face up place until you scroll, which is when it lifts into place.
>
> Each origami should be dispensed and in place on the side of paragraphs, using a mechanical means, as a toggle switch I can turn on and off for that effect.  Brainstorm several ways to do that and pick the best one but show me the alternatives because I might ask for a second one to be added.

## Corrections log (cont.)
- 2026-11-26: instead of "cycle finishes by turning up into place" -> page prints, then waits face up; it lifts into place only when the reader scrolls (scroll-driven lift).
- 2026-11-26: instead of rail/bucket elevator carrying items along -> origami dispensed and placed beside each paragraph by a mechanical means, with its own on/off toggle switch; brainstorm several mechanisms, pick one, list the rest (he may add a second).

## Owner's words (Kimball, 2026-11-26 17:20 UTC, verbatim)
> Validate my prompts and instructions against the current version using a critic agent.  Also have the critic agent use the "improve codebase architecture" skill but adapted to a light version.  Then create a v3 of the card based on the results.  I'm specifically looking for a certain things of missing adherence to my instructions and seeing if they're caught and remedied. But despite all that I love the card.

## Owner's words (Kimball, 2026-11-26 17:22 UTC, verbatim)
> See if an separate agent can come up with more 3d looking gears and things, and show me a sample of options before using them in the card.

## Owner's words (Kimball, 2026-11-26 17:37 UTC, verbatim, on the Gear Depth Samples page)
> I like fixed sunlight, engraving, not patina. I like extruded rim and shaded. The tilted could work for a specific use case but not generally.  It does look good and I'd like to use it for something.  Maybe if the bg has 2 dimensions of gears that interact.  Or a machine.  Maybe try both in just one place each. Update the list of tasks or checklist items after thinking through it

## Corrections log (cont.)
- 2026-11-26: instead of one gear style (No. 2 Extruded rim alone) -> combined: extruded rim + fixed sunlight + engraving without patina; shaded piston cylinder and pressure vessel.
- 2026-11-26: instead of tilted deck as a general style -> tilted deck in one place each: (a) a background gear set meshing across two planes (flat deck gear driving an upright gear), (b) one tilted-deck machine.
- Cost note: fixed sunlight re-renders a mask per gear per frame; cap it at 2–3 gears on screen (near layer only).

## Owner's words (Kimball, 2026-11-26 17:38 UTC, verbatim)
> Nothing looks bad on my phone like you anticipated

## Corrections log (cont.)
- 2026-11-26: instead of limiting engraving/turned/shadow detail to laptops because it might blur on phones -> use the chosen styles on phones too (he checked: none look bad). The sunlight cap stays, for frame cost only.

## Owner's words (Kimball, 2026-11-26 17:39 UTC, verbatim)
> Output tray, no.  No need.
>
> Origami.  It fits fine on phone, above the paragraphs.  No need for concern.

## Corrections log (cont.)
- 2026-11-26: instead of an output tray (stack of printed pages) -> none; each page lifting into place replaces it. Adherence row 17 closed.
- 2026-11-26: instead of skipping origami on 4 of 10 phone pages (E4 coverage rule, need = 32 px) or adding space -> keep his spacing; origami goes above every paragraph on phones. E-r2a test changes to match.

## Owner's words (Kimball, 2026-11-26 19:47 UTC, verbatim, two messages)
> Yes fix the samples and make the samples possible to copy and adjust into the actual card.  Create a smaller sample file with the round of desired items and dropping the rest.

> Edit my page https://claude.ai/code/artifact/ea4cf140-2a1f-45fd-8503-3f44bb95fa49:
> The tilt ones should be almost side on.  Also I want a flat gear sample combining the ideas I liked.
> Also, question...Would it be simpler to use gl libraries and 3d for gears and such? Critique and analyze the idea from both sides.  It must be a popular library, libraries.

## Corrections log (cont.)
- 2026-11-26: instead of tilted plates seen from above (scale y .42) -> almost side on (low eye level, gear thickness visible).
- 2026-11-26: instead of a six-option catalogue page with its own copy of the gear code -> a smaller page with only his picks (flat combined gear, shaded cylinder and vessel, two side-on tilted uses), built from the card's own modules so tweaks carry into the card.

## Owner's words (Kimball, 2026-11-26 20:41 UTC, verbatim)
> The size isn't a concern compared to photos and other images I plan.  Constant 3d isn't a huge concern for most phones these days, but I suppose we can toggle from 3d to 2d to no animation, making it 3 states.  Remember that premature optimization is the root of... Much evil.  IE don't optimize for constraints you can't verify exist.  The critic agent has good ideas but needs to be based on facts and verified information and constraints.
>
> This card will be going to adults, meaning likely better phones.

## Standing rule for every agent (from 20:41)
- Don't optimise for constraints you can't verify exist. No byte budgets, phone-GPU worries, browser quirks or blur guesses unless measured or documented by a cited source. Critics: base each finding on a measured fact, a cited spec, or a test; mark anything else as a question, not a must/should.
- Audience is adults, likely newer phones.

## Corrections log (cont.)
- 2026-11-26: instead of "bandwidth over CPU" and byte budgets (M4 10 KB gzip cap, which dropped the map's compass) -> size is not a concern; drop byte-budget gates; restore the compass.
- 2026-11-26: instead of a 2-state Motion switch (on/off) -> 3 states: 3D, 2D, Off. 3D uses a popular 3D library (three.js) for gears and machinery; 2D is today's SVG; Off is static.

## Owner's words 2026-11-27 00:30 UTC (Kimball, verbatim, answering: map 3D?, print heads/stamp/placer arms 3D?, crown glint keep?)
> Go 3d, keep glint. It all looks good.

Corrections log:
- instead of map, print heads, stamp arm and placer arm staying 2D in every mode -> they go 3D in 3D mode too (2D and Off unchanged).
- instead of crown glint pending -> keep it (glint knob default 1).

## Owner's words 2026-11-27 00:34 UTC (Kimball, verbatim)
> The printing machines should not animate by means of scrolling.  They should trigger animation by scroll position and then complete their job.
>
> The testing tags toggle should be a testing and tuning toggle.  When toggled I can tune any variables of each independent machine by whichever variables you're unsure about.

Corrections log:
- instead of any print-machine motion scrubbed by scroll -> scroll position only triggers each machine; it then runs its job to completion on its own clock.
- instead of a Labels (testing tags) toggle -> a Testing & tuning toggle: labels plus live per-machine controls for the variables we're unsure about.

## Owner's words 2026-11-27 00:40 UTC (Kimball, verbatim)
> Can we defer those decisions and build?

Corrections log:
- instead of design/critic rounds settling every detail and open question before building -> pick a sensible default, expose it as a Testing & tuning control (or a cfg knob), note it, and build. Critics block only on real breakage (a failing check, a broken owner rule); everything else is deferred to tuning.

## Owner comment on card, 2026-11-27 15:50 UTC (verbatim)
> it was not kitchen or table.  no single space was "it".
- Correction: instead of "Our kitchen table spent most of the year as a workshop." → "Our workshop moved from room to room all year." (deferred: tunable wording; owner may edit)

## Owner comment on card, 2026-11-27 15:57 UTC (verbatim)
> please use these notes instead, and compose something better-worded and organized than this:  "Kimball had a stressful year at work.  His industry (software engineering) is changing fast with AI, which is both exciting and sometimes stressful;  however, due to management and financial stress across the company, it was stressful at chg, ended with being caught in a layoff in june.  his team was eliminated, and together with other events 3 levels of management above him parted with the company...  the job search was slow at first, but he landed a new job in Logan (remote 2 days a week), and basically got a raise in the end."
- Correction: instead of the old work paragraph → rewritten from these notes. The city of the new job is left out under the owner's privacy rule (no home state/city under public/); it will be added if the owner says so. "End of November" kept from the old text.

## Owner comment on card, 2026-11-27 15:58 UTC (verbatim)
> split this into 3 paragraphs for each child
- Correction: instead of one kids paragraph (Garrett, Ellie, Parker) → three paragraphs, one per child.

## Owner comment on card, 2026-11-27 16:01 UTC (verbatim)
> maybe wording like "the tv/craft room has constant cardboard detritus, which Kari has been patient about" and something about garrett's paper crafts occuping every corner of his room, and frequently making a temporary workshop of the hallway, great room, and other open spaces.
- Correction: instead of "[Our workshop moved from room to room all year.]" → "The TV and craft room is always covered in cardboard scraps, and Kari has been very patient about it. Garrett's paper crafts fill every corner of his room, and his workshop often spills into the hallway, the great room and any other open space."
