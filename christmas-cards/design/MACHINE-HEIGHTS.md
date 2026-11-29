# MACHINE-HEIGHTS: is a too-tall machine a real problem for the PRINTING animation?

Measured 2026-11-29. Docs/measurement only; no source edited.

## Verdict

- Portrait 390x844 and tablet 768x1024: effectively NO real problem. Only 2 machines (emboss NL p10, clamshell FR p11) exceed usable height at 390x844, by 23 and 19 px (union incl. transient overflow); the Stop box (page) and the rig canvas box fit. 768x1024: none taller.
- Landscape 844x390: REAL problem for the printing animation: usable height is 334 px; 4 of 12 machines exceed it by union extent (cylinder p2 +29, emboss p7 +26, emboss NL p10 +191, clamshell FR p11 +180). Only the two travel machines are tall by a lot (their pages are 318/348 px in a short viewport); rig box 390/420 also exceeds 334 (+56/+86), page alone only for p11 (+14).
- Page lift/gantry is NOT part of these numbers (svg.works / .page transform excluded); that is TL8.
- Implication for Q2: scale-to-fit vs top-align+clip matters only in landscape, mainly the two travel machines (~180-190 px over, i.e. 35% clipped / scale ~0.64). Elsewhere a small over (<=29 px) is within animation overshoot (feed paper / arm travelling), arguably clip-tolerable. Not a portrait/tablet problem.

## Method

- python http.server on christmas-cards/public; Playwright + /usr/bin/google-chrome (headless, swiftshader); Motion toggled to 2D (3D not measured); fonts from Google unavailable offline (system fallback, text may wrap differently than live).
- For each of 12 sheets: scroll so the .page is centred, sample every 250 ms for 10 s (the page prints on its own clock on scroll-in), per sample take the union of getBoundingClientRect of every non-hidden, non-zero element under the sheet's `svg.rig` (back+front; lb-tag excluded) = drawn machine extent incl. overflow; report the MAX height over samples.
- usable = innerHeight - bottomSpace; bottomSpace = innerHeight - min(top of .controls, .lb-switch) = 56 px in all viewports (12 gap + 44 button). Usable: 788 (390x844), 334 (844x390), 968 (768x1024). TIMELINE floor .5*vh not hit (195 < 334).
- Columns: page = .page rect height (this is what trigger box/stop uses today, card.js readM box); stage box = .stage + rigUp 56 = `svg.rig` / `canvas.rig3d` CSS box (rig); union = max drawn extent.

## Results (px)

### 390x844 (usable 788)

| page/machine | page | rig box | union (max drawn) | union - usable |
|---|---|---|---|---|
| 1 crank | 153 | 225 | 326 | -462 ok |
| 2 cylinder | 352 | 424 | 520 | -268 ok |
| 3 clamshell | 125 | 197 | 230 | -558 ok |
| 4 musicbox | 97 | 169 | 210 | -578 ok |
| 5 typewheel | 97 | 169 | 201 | -587 ok |
| 6 cylinder | 238 | 310 | 379 | -409 ok |
| 7 emboss | 267 | 339 | 477 | -311 ok |
| 8 crank | 153 | 225 | 326 | -462 ok |
| 10 emboss (NL) | 494 | 566 | 811 | +23 TALLER |
| 11 clamshell (FR) | 550 | 622 | 807 | +19 TALLER |
| 12 cylinder | 125 | 197 | 239 | -549 ok |
| 13 typewheel (sign) | 69 | 141 | 177 | -611 ok |

### 844x390 (usable 334)

| page/machine | page | rig box | union (max drawn) | union - usable |
|---|---|---|---|---|
| 1 crank | 108 | 180 | 296 | -38 ok |
| 2 cylinder | 228 | 300 | 363 | +29 TALLER |
| 3 clamshell | 108 | 180 | 237 | -97 ok |
| 4 musicbox | 78 | 150 | 220 | -114 ok |
| 5 typewheel | 78 | 150 | 220 | -114 ok |
| 6 cylinder | 168 | 240 | 316 | -18 ok |
| 7 emboss | 198 | 270 | 360 | +26 TALLER |
| 8 crank | 108 | 180 | 304 | -30 ok |
| 10 emboss (NL) | 318 | 390 | 525 | +191 TALLER |
| 11 clamshell (FR) | 348 | 420 | 514 | +180 TALLER |
| 12 cylinder | 108 | 180 | 262 | -72 ok |
| 13 typewheel (sign) | 77 | 149 | 219 | -115 ok |

### 768x1024 (usable 968)

| page/machine | page | rig box | union (max drawn) | union - usable |
|---|---|---|---|---|
| 1 crank | 108 | 180 | 280 | -688 ok |
| 2 cylinder | 228 | 300 | 384 | -584 ok |
| 3 clamshell | 108 | 180 | 222 | -746 ok |
| 4 musicbox | 78 | 150 | 203 | -765 ok |
| 5 typewheel | 78 | 150 | 202 | -766 ok |
| 6 cylinder | 168 | 240 | 311 | -657 ok |
| 7 emboss | 198 | 270 | 375 | -593 ok |
| 8 crank | 108 | 180 | 286 | -682 ok |
| 10 emboss (NL) | 318 | 390 | 564 | -404 ok |
| 11 clamshell (FR) | 348 | 420 | 559 | -409 ok |
| 12 cylinder | 108 | 180 | 236 | -732 ok |
| 13 typewheel (sign) | 77 | 149 | 203 | -765 ok |

## Caveats

- Union includes ANY drawn element, even parked/low-opacity ones (feed paper waiting off to a side, arm at rest); it overstates the visible machine, e.g. tall unions above the page on p10/p11 (up to ~300 px above the page top). Max over time, not simultaneous with the Stop moment. Treat union as upper bound; page / rig-box columns as lower bound.
- In 3D the GL canvas is the rig box (clips at its CSS box), so there the visible machine never exceeds the rig box column (max 622 in portrait, fits; landscape p10 390 / p11 420 vs usable 334, still taller by 56 / 86; all other landscape rig boxes fit).
- Map figure (before p9) and hero are not machines; not measured. Gantry (svg.works) excluded by scope. Rects are layout px at DPR 1; one run per viewport; sampling 250 ms may miss peaks.
- Machine order = HTML order; sheet index 8-11 are paragraphs after the map (map is a figure, not a sheet).
