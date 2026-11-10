# Glossary

## Language

**Dice**:
The individual tiles that make up the card's grid and display glyphs. Canonical term.
_Avoid_: Cube (accepted synonym, but dice may not always be cubic; the formal word for a non-cubic shape is **polyhedron**)

**Card**:
The animated greeting itself: the grid of Dice showing the Message. Sits above everything else on the page.

**Replay**:
The always-visible control below the Card that restarts the animation. Not part of Settings.

**Settings**:
The hidden-until-opened panel of controls (text, background, sharing, Timeline) below the Card.

**Message**:
The main text the Card displays.

**Sub-message**:
Secondary text revealed after the Message.

**Timeline**:
The ordered plan of Phases and Chips that decides what the Card does over time. Has one row for Message and one for Sub-message.

**Phase**:
A timed box in the Timeline; Chips placed in it run together for its duration.

**Chip**:
One effect item dragged from the Palette into a Phase; has its own options and a stable short id.

**Palette**:
The set of Chips available to drag into the Timeline.

**Glyph**:
A character (letter, emoji, rune) shown on a Dice.

**Sliding rows**:
Effect in which rows of Dice slide sideways past each other.
_Avoid_: lanes (clashes with the Message / Sub-message rows of the Timeline)

**Link limit**:
The maximum size of a shareable URL carrying the Card's configuration.
_Avoid_: share budget

## Flagged ambiguities

- "lanes" meant both Sliding rows (existing code) and the Message / Sub-message rows of the Timeline. Resolved: Timeline rows are the Message and Sub-message rows; Sliding rows is the effect. Code still says "lanes".
- Wave has a "dice" mode meaning random per-die delay, which clashes with **Dice** (the tiles). Proposed rename: **scatter**. Not yet renamed.
