# Clockwork Christmas Card: domain glossary

Glossary only. No implementation details. Source of every entry: the owner's words in the 2026-11-29 session.

**Machine**
An animated component. It can be set to specific progress points. It does not understand relative timing, scrolling or triggers. It owns its smoothing.

**Progress**
A machine's position along its whole animation, as a percentage (0 to 100%). Not a keyframe.

**Keyframe**
A pose a machine is defined to have at a specific progress. Internal to the machine. The TimelineDirector never names keyframes.

**Offset**
The percentage at which a keyframe sits.

**Segment**
A partial animation: one machine playing from one progress to another (for example 10% to 20%). Playing from a higher progress to a lower one plays in reverse.

**Speed multiplier**
How fast a segment plays (1 is normal). The only timing parameter a caller gives a segment.

**Duration**
How long a segment takes. A return value of playing, not a parameter. The machine knows how long it should take; it varies with the speed multiplier.

**Smoothing**
Smooth, time-based easing of motion (like a CSS transition). A detail machines own, hidden from the TimelineDirector. Not a parameter.

**TimelineDirector**
The separate module that orchestrates: relative timing of segments (together, in sequence, overlapping), tracking of scrolling, and triggers. It does not know how smoothing works.

**Trigger**
An event the TimelineDirector watches, such as a scroll position or a click, that starts playback. A trigger starts or redirects a segment; it never controls progress. A trigger can also force a scroll position.

**Stop**
A resting scroll position the page snaps or scrolls to. A machine animating is kept fully in view at its stop.

**Release**
The reader scrolling hard enough to break away from a stop, so the machine begins to leave the viewport.

## Playback rules (owner decisions)

- Scroll never directly changes progress. The TimelineDirector tracks scrolling with triggers; triggers play segments.
- A machine plays when it scrolls into view, or when a click scrolls it into view.
- Scrolling within a stop (machine still in view, snapping back) does not change playback.
- Release upward (machine moves down and out of view): the machine reverses from its current progress, at speed.
- Release downward (machine moves up and out of view): the machine plays to its end at 5x speed or more.
- If the reader reverses direction after a release, playback flips instantly and continues from the current progress.
- Hidden tab pauses playback. Tuning edits apply from the next segment.
- Off mode and reduced motion: no motion; machines go straight to the end state. (Owner, 2026-11-29: this line can be trusted as quoted.)
