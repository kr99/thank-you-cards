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
The data: the list of Chips (`chip[]`) that decides what the Card does over time. Contrast Timeline view.

**Timeline view**:
The editor UI that shows and edits the Timeline: Lanes, Tracks, Ruler, Playhead, Append zone.
_Avoid_: gantt (not a true representation)

**Lane**:
Message or Sub-message (`lane: 'm'|'s'`). Each Lane's text input sits left of it.

**Track**:
One horizontal row of the Timeline view; one per Effect (Chips of the same Effect are forced onto the same Track).
_Avoid_: row (clashes with Sliding rows)

**Effect**:
What a Chip does (code: `kind`), e.g. fade, crawl. The Palette lists Effects.
_Avoid_: chip type, kind (in UI text)

**Chip**:
One Effect placed on a Track, with its own start, duration, options and stable short id. Edges: **start handle**, **end handle**.

**Start field**:
The editable start-time box at the left of each Track, all aligned.

**Ruler** / **Playhead**:
Time scale across the top / the line showing current play time.

**Rebase**:
Typing a negative start: after confirmation, all Chips shift later so the typed Chip starts at 0. UI wording: "shift all later".

**Reveal**:
The point the Message is revealed (`revealAt`); position-changing Effects must end by it.

**Append zone**:
Empty space past the last Chip at the right edge; drop a Chip there to add it after everything else.
_Aliases (auto-correct to Append zone)_: tail, after zone, empty space at right edge, right padding, pad, runway, overhang, drop space

**Palette**:
The set of Effects available to drag into the Timeline view.

_Retired_: **Phase** (timed box holding Chips). Phases are gone; every Chip has its own start and duration.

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

- RESOLVED (round 6): one Track per Effect per Lane. Each Lane is its own timeline (own Ruler, Playhead, Palette, Append zone). `ONE_PER_KIND_SCOPE = 'lane'`. Same Effect may sit once in each Lane.
- RESOLVED (round 6): one Track holds several Chips in sequence (same-Effect Chips share their Lane's Track).
- "lanes" meant both Sliding rows (existing code) and the Message / Sub-message lanes of the Timeline. Resolved: Timeline lanes are Message and Sub-message; Sliding rows is the effect. Existing Sliding-rows code still says "lanes".
