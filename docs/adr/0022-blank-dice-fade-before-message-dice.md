# At the end of the card, blank Dice fade first, then Message Dice fade behind the letters

Status: accepted (user, 2026-11-07)

Decision: Message Dice stay visible while blank Dice resolve and fade first (about 250 ms). After a short gap (about 80 ms) the Message Dice fade behind the letters. The look where a letter travels with its Dice is dropped ("yes I like this for now"). Existing constants: `blankFadeMs`, `fadeGapMs`. Per-class values `blankBevel` and `messageBevel` are computed and unit-tested in `v2/card-timing.js` but not yet read by the renderer. No UI for these values.

Source: ledger row "Blank-then-message fade kept" (`plans/adr-sources/decision-ledger.md`); user request #22 and clarifying question 4 in `plans/user-request-audit.md` (deleted 2026-11-19, recover from git history).
