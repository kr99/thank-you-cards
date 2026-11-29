# HANDOFF: Clockwork Christmas Card (v3 / v4 "3D mode")

Paused 2026-11-29 16:16 UTC at owner's request ("Stop"). Nothing running. Resume only on owner's word.

## What it is
Scrolling web card, Victorian steampunk, signed "the Robinsons". Machines print/stamp/fold the family's Christmas paragraphs as you scroll. Motion switch: 3D / 2D / Off.
- Shared card (last published, v13, pre-3D): https://claude.ai/artifact/U5oYSxb32jpEhynTX8Gukt
- Samples page (private): artifact Vw5hayBw9EcofvRJKAyjaQ
- Source of truth for the card: `public/` (index.html + modules). Tests: `checks/`.

## Read first (in order)
1. `BRIEF-v4.md` - owner's requirements + standing rules (incl. no premature optimisation; critics cite facts).
2. `DECISIONS-v4.md` - owner decisions.
3. `WORKFLOW.md` - required agent process: designer -> separate critic (loop) -> implementer -> separate reviewer (loop); max 2 agents at once; never self-critique; publish after each component.
4. `WORKING-NOTES.md` - full chronological log (tail = latest state).
5. `design/D3.md`, `design/PT.md` - current 3D-mode and print-trigger/tuning designs. Reports in `impl/`, reviews in `critique/`.

## Status
Done + reviewed PASS: D3 C1-C17 (3D layer: gears, plant, engine, crane, crown, deck, map, heads, placer/stamp arms, folder), PT1 job clock, PT2 machines run on clock, v3 remedies batch, O placer arm, M map compass.
Done, NOT yet reviewed:
- PT3 testing & tuning panel: three tuning-panel fixes + "2D-only" label in (per thread 11-29). Needs second review.
- Check fixes (a9b09, 11-29): S1 viewport y, publish.check ignores commented imports, MP3 needs >=3 brassy plates. Fold into overall review.
No full-harness rerun since those.

## Remaining
1. Review PT3 (incl. TT2: origami.arm.tight.reach, map.walls[0/1] produced no 2D change).
2. Overall code review (brief: `OVERALL-REVIEW-BRIEF.md`), include the unreviewed check fixes; recheck RA2 1280 (likely load flake), pt J7 load timeout (flaky).
3. Full harness rerun (`checks/three-card.shot.mjs` headless 3D + all `checks/*.check.mjs`).
4. Publish v3 to a private preview for owner; only publish to the shared link on owner's yes.
5. Open owner question: name Logan in the work paragraph? (left out: rule to keep where they live off the card).

## Notes
- `backups/` = pre-change snapshots per component; safe to ignore.
- Old agent ids in notes (a9b09..., a3e0..., a46c8...) are dead; start fresh agents.
- three.js 0.187.0.
