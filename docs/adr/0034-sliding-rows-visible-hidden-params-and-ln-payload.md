# Sliding rows: slide behavior, visible vs hidden parameters, `ln` share payload

Status: accepted (user, 2026-11-05 to 2026-11-07). Dice-draw rules are in [0016](0016-gaps-only-at-row-ends-constant-probability.md), [0017](0017-row-shift-die-sides-from-1-3-5-7.md), [0018](0018-gaps-open-and-close-smoothly.md). Algorithm: `plans/lanes-algorithm-spec-v2.md`.

Behavior:
- Rows and columns slide in alternating rounds (rows, columns, rows, ...); every lane on the axis slides together.
- Dice are anonymous. Dice never cross or slide under each other ("avoid much of collisions"); order is preserved within a lane. A Dice that would jump across others is rejected as unrealistic.
- Glyphs are revealed only when Dice stop moving ([0019](0019-dice-have-no-message-until-reveal.md)).
- Holes fill at the end; the final shift closes all gaps; text blanks are Dice.
- The Sliding rows window ends when letters lock.
- Only the `fresh` pairing exists; `rigid` and PAIRING are deleted.

Parameters:
- Visible: rows, columns, seed, shifts K (default 5), gap chance (UI max 0.20, default 0.15); play/pause, loop (default off), scrub with tick marks at stage boundaries. T 5.5 s as defaults per the demo review.
- Hidden, config defaults only, never in the share payload or UI: LAMBDA, CAP_ROW, CAP_COL (1.9), W_LO, W_HI, Q_FULL (0).
- Panel: collapsible `<details>` under the feature, other controls collapsed by default.
- Share payload [one-way]: short key `ln` in the `?c=` token, only visible non-default values, defaults omitted so existing links never change. Hidden values are never serialized. Old tokens have no `ln` and are unchanged.
- Loop hold: `loopHold` default 2.0 s before restart; card-wide Loop is [0028](0028-loop-replays-whole-card-and-holds-final-message.md).

Source: `plans/lanes-user-quotes.md` Quotes 1-4 and `plans/lanes4-integration-plan.md` "User decisions (2026-11-07)", `plans/lanes4-card-wiring-notes.md` "Payload"; `plans/lanes-v2-critique.md` (all deleted 2026-11-19; recover with `git log --all -- <path>`). Quote 1 (50-80% of lanes tapering to 30-50%) was dropped: Dice with zero shift already leave lanes still.
