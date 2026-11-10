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
The ordered plan of Phases and Chips that decides what the Card does over time. Has one lane for Message and one for Sub-message.

**Phase**:
A timed box in the Timeline; Chips placed in it run together for its duration.

**Chip**:
One effect item dragged from the Palette into a Phase; has its own options and a stable short id.

**Palette**:
The set of Chips available to drag into the Timeline.

**Glyph**:
A character (letter, emoji, rune) shown on a Dice.

**Base layout**:
Where each Dice rests between effects. Effects move Dice away from it by an **Offset** and back; a lasting rearrangement changes the Base layout itself.

**Offset**:
A temporary displacement of a Dice from its Base layout, ending at zero.

**Wave**:
Effect in which a ripple spreads from a point and makes Dice displace, tilt or roll with the displacement, then spring back having rolled to another face.

**Parallax shift**:
Effect that should feel like the Camera moves while rows or sections of Dice shift, even rotate, and most land in new empty positions; depth is revealed by shadows and refraction.

**Camera**:
The viewpoint onto the Card; Parallax shift motion is conveyed as Camera motion.

**Sliding rows**:
Effect in which rows of Dice slide sideways past each other.
_Avoid_: lanes (clashes with the Message / Sub-message lanes of the Timeline)

**Link limit**:
The maximum size of a shareable URL carrying the Card's configuration.
_Avoid_: share budget

## Flagged ambiguities

- "lanes" meant both Sliding rows (existing code) and the Message / Sub-message lanes of the Timeline. Resolved: Timeline lanes are Message and Sub-message; Sliding rows is the effect. Existing Sliding-rows code still says "lanes".
