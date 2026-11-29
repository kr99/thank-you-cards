# Brief: Clockwork Christmas Card v3 (builder)

Budget: task-facing work as needed; your final report to me ≤ 250 words, telegraphic (honey style). Do NOT call any mcp__hearthbot__ tool, do not publish artifacts, do not message anyone. Write files only under /mnt/project-files/xmas-card/.

## Starting point
- Current v2 (live, works): /mnt/project-files/xmas-card/public/{index.html, card.css, card.js, mech.js}. Read all four first.
- mech.js = pure motion math + CFG (involute gears, meshPhase, crank-slider, progress()). Keep its approach: gears that mesh must stay correctly phased.
- card.js = DOM wiring; card.css = tokens. Keep: modular files, CSS custom properties for colours/sizes, one JS CFG for numbers/timings, Motion on/off switch (.motion-toggle; prefers-reduced-motion = starting state only), print CSS, static-files only (Cloudflare Pages later; no build step, no bundler).
- Code values (from owner): clean code, SOLID/DRY, deep modules, no overcomplication, prefer native APIs/healthy libs where they cut real code. Do NOT prematurely optimise for phones (target: newer phone). Bandwidth matters more than CPU: no heavy libraries/images; inline SVG.
- Log owner corrections in file comments as "instead of X -> Y" (see existing examples).

## Text (put in index.html #message, one <p> per page; [brackets] = AI filler for owner review, keep brackets visible)
Voice: we/our/us, past tense. Each <p> gets data-machine="<name>" so the machine per page is editable in HTML.
1. [Every year reminds us that the best things are built slowly, one careful turn at a time. Thank you for being one of the gears that kept our year moving.]
2. Kimball had a stressful year at work. Software engineering is changing fast with AI, which is exciting and sometimes stressful, and money and management pressures at CHG made it harder. In June his team was eliminated in a layoff, and three levels of management above him also left the company. The job search was slow at first, but at the end of November he started a new job that lets him work from home two days a week, and it came out to a raise.
3. Kari started a new job at the beginning of the year, working 15 hours a week. [It turned out to be a good fit for our family.]
4. Garrett kept the house full of music on trumpet and piano. Ellie started piano this year and did really well.
5. Garrett took up paper crafts, and Kimball took up box crafting, with a little help from Garrett. The TV and craft room is always covered in cardboard scraps, and Kari has been very patient about it. Garrett's paper crafts fill every corner of his room, and his workshop often spills into the hallway, the great room and any other open space.
6. This summer we planted a ginkgo, a pear tree and a peach tree. That brings us to seven trees, up from the one that was here when we moved in.
7. [Wishing you a joyful Christmas and a new year full of steady hands, good work and bright sparks.]
8. class="sign": With love, the Robinsons

## What to build (owner's own requests, 2026-11-25)
Base cycle shared by every page: FEED -> PRINT -> TURN UP -> STACK. Same mechanism skeleton; per-machine variation in more than the print head:
- FEED direction/angle varies per machine (from bottom straight up, left, right, top, a diagonal). Example from owner: paper feeds in straight from the bottom and is printed by spinning gear-like rollers as it passes under them.
- PRINT head varies per machine. Menu (pick per page, don't force story-fit too hard): crank press (existing), inked cylinder/roller, music-box drum with pins or cam-driven hammers, clamshell press, embossing die, type wheel with stop-and-go (Geneva-style) step for the signature. Ink appears at the moment of contact.
- TURN UP: page is printed lying flat-ish at the bottom of the screen (CSS 3D perspective, rotateX), then tilts up to face the reader.
- STACK: as you keep scrolling, finished pages fall in on top of the previous ones into an output tray that sits partly off screen (top edge), so pages mostly scroll off. Impression of stacking is enough; keep it not distracting.
- ORIGAMI FOLDER: a folding machine off to one side folds a small paper shape per paragraph theme (e.g. crane/boat, heart, music note or bird, box, tree, star). Needn't show each real fold; must give the impression of folding (flaps flipping, shape morphing via polygons). On a phone, keep it compact/tucked.
- CHRISTMAS GLYPH ARMS: little arms stamp Christmas glyphs (tree, star, bell, snowflake, gift, holly) onto page corners or margins. Use inline SVG: copy a few Lucide icon paths (ISC licence; add attribution comment) plus make 2 custom steampunk-Christmas glyphs.
- STEAMPUNK CHRISTMAS LIGHTS: strings of brass-capped coloured bulbs (red/green/gold/blue) between pages, gentle twinkle.
- BACKGROUND MACHINERY: parallax layers of varied machinery (spoked/skeleton gears with lightening holes, chains, flywheels, cams, pipes) moving past at different scroll rates. Some clockwork keeps moving on its own over time (escapement/tick feel) without advancing any page. Subtle behind paragraphs, more obvious in the gaps between paragraphs.
- SCROLL-SPEED REACTIVE: machinery speed reacts to scroll velocity (e.g. flywheel + centrifugal governor balls spread when scrolling fast; a little steam puff on overspeed). Smooth the velocity.
- GEARS: switch visible gears to spoked/skeleton style (spokes + lightening holes), meshing kept correct.
- Motion off: everything static, all pages shown finished and readable, no rAF loop running. Motion on/off must both work on a phone (≈390 px wide).
- PERF LOGGING (test aid, not optimisation): with ?perf in the URL, show a small overlay and console.log: load timings (DOMContentLoaded, fonts ready), FPS, long frames (>50 ms) count, worst frame, per-second summary; keep a summary in window.__cardPerf. No adaptive downgrades yet (owner: "not sure we need those optimizations yet").
- Readability: text must stay readable when a page is at rest; contrast as v2.

## Checks you must run (no headless browser here; npm works)
- node: unit-check mech.js math you add (gear phasing for any meshing pairs, progress monotone 0..1, each page reaches rest exactly at p=1, stack phase never covers a page that is still being read in the middle of the viewport).
- jsdom smoke run at 390x844 in both motion modes (pattern: /mnt/project-files/xmas-card/checks/toggle-smoke.mjs; jsdom install in a scratch dir, not in public/): no exceptions, toggle works, all 8 pages present, motion-off shows every page finished.
- Put checks in /mnt/project-files/xmas-card/checks/. Put the new site in /mnt/project-files/xmas-card/public/ (overwrite v2 files; v2 copy also kept at /mnt/project-files/xmas-card/v2/ — make that copy first).

## Report back (≤250 words)
Files changed, machine per page, what each check showed, known gaps/risks, anything you skipped and why.

## Corrections log
- 2026-11-25: instead of one critic after the code reviewing design and code -> design critic before any code, then code, then code critic, then fixes.
- 2026-11-25: style = Victorian steampunk (cast iron + brass, filigree, rivets, Roman-numeral gauges, Edison bulbs).
- 2026-11-25: instead of one serial build -> assembly line: overall design + componentization plan -> overall design critique -> parallel component agents (each: design -> critique -> code -> review) -> overall code review -> fixes.
- 2026-11-25: instead of agents critiquing their own design/code -> every critique by a separate critic agent; an author never reviews its own work.

## Pipeline (owner confirmed 2026-11-25 15:31 MT)
Roles, each a separate agent: design agent -> design critic (fail -> back to designer, repeat) -> implementation agent -> implementation reviewer (fixes -> back to implementer, repeat). Components go through one at a time, two lanes staggered: one component in design while the one ahead is in implementation. Max ~2 agents at once. Overall component plan gets a critic review first; whole card gets an overall code review last.
- 2026-11-25 (owner, laptop test of v2): instead of motion snapping to raw scroll (jumps with notched scroll wheels) -> all machinery eases smoothly toward the scroll position over time, regardless of how the scroll arrives.
- 2026-11-25: instead of publishing only at the end -> publish (same private link, new revision) after each component passes implementation review.
- 2026-11-26: instead of clockwork clocks -> real steampunk machinery (pistons, valves, pressure vessels, tubes, gears, linkages); "clockwork" was an analogy. Round 2 asks: BRIEF-v4.md.
