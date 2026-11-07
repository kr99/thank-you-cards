# Circuit board (v2, not wired into the card)

Demo: `v2/demo-circuitboard.html` (open directly; seed, outer/inner rune lists, inner chance, pulse count).
Tests: `v2/test/circuitboard.test.js`.

## Modules (all UMD, each <200 lines)
| file | role |
|---|---|
| `circuitboard-ic.js` | seeded `rngOf`, default `SYMBOLS_OUTER/INNER`, `makeRune` (outer always, inner w.p. `innerChance`) |
| `circuitboard-layout.js` | random rect placement on a cell grid (`gap` cells apart); kinds `ic`, `tri`, `circle`; pins = access cells just outside edges |
| `circuitboard-route.js` | 2-layer Dijkstra/A* maze router; turn cost 1, via cost 6, 12000-pop cap; commits cells per net |
| `circuitboard-pulse.js` | `pulsePath(plan, pinId, rng)` -> single-layer polyline segs to a pin on another component; optional chained hops |
| `circuitboard.js` | `planBoard({w,h,seed,params})` orchestrates; browser load order = file order above |

## Algorithm
1. Place components (4000 tries, gap 4). `tri`/`circle` are 3x3 mystery parts, `ic` 4-6 x 4-5 with a blurred rune `{outer, inner|null}`.
2. Phase 1: every component gets one 2-pin net (farthest-biased candidate pins). Unroutable components are dropped.
3. Phase 2: keep adding nets between free pins until `coverage` (default .68) of cells are component/trace, or `extraTries`.
4. Layers 0/1 never share a cell between different nets; vias occupy both layers; pins/components block all other nets.

## Decisions
- Nets are strictly 2-pin: pulses are deterministic and simple.
- Coverage counts the union of both layers, so it is cell occupancy, not wire length.
- Rendering (blur, glow) lives in the demo only; plan is pure JSON data.

## Open
- Coverage target depends on `gap`=4; smaller gaps starve routing (measured .37-.48 at gap 2).
- Wiring into the card (replace `circuit-bg.js`) is out of scope here.
