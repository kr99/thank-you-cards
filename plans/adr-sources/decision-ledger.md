# Decision ledger (partial, pass 1)

Source: top-level sessions only, user text, via user-prompts-raw.txt (line numbers = that file).
Session short IDs: 06cc=06cc7555, 0b86=0b86ffde, b8b7=b8b7b06a, abc0=abc0d1bd, b5c3=b5c339cc, e2f5=e2f58082, 58c1=58c1a8fa, 74ea=74eac867, c7fd=c7fd83a0, e6e1=e6e17395, a59c=a59ccc94, e408=e408f9d2, 28b9=28b987f0, 4059=40597dd4.

| decision | date | session:line | quote (<=15 words) | ADR# | superseded-by |
|---|---|---|---|---|---|
| Blank message cells are "cubes"; holes fill at end | 11-05 | 06cc:22 | "Text blanks (spaces) in the message are cubes." | 0015 (term) | rename 11-19 |
| Gaps only at row start/end, never middle | 11-05 | 0b86:56 | "gaps at start and end (not in the middle)" | 0016 | - |
| Gap probability is one constant, no other gap rules | 11-05 | 0b86:57-58 | "make that likelihood a constant, and base gaps on that" | 0016 | - |
| Shift die: sides from {1,3,5,7}; 1-sided = zero motion | 11-05/06 | 0b86:59-61 | "number of sides can be 1,3,5,7" | 0017 | - |
| Die max = row size; no fixed dice count | 11-05 | 0b86:61 | "let's have the die roll be 3 dice chosen so the max is the size of the row" | 0017 | - |
| Min column size 4; 3-cell columns rare N-1 shifts | 11-05 | 0b86 (col prompt) | "a min col size of 4 even if the message does not use it" | 0017 | - |
| Gaps open/close smoothly with movement (no pop-in) | 11-05 to 11-07 | 0b86 (demo prompts) | "they do not open smoothly ... instead pop in" | 0018 | - |
| Dice have NO message until reveal; reveal = assign+reveal | 11-11 | 58c1:236 | "Dice have NO assigned message until the reveal phase" | 0019 | - |
| decode/unscramble blocks x/y/face changes in current and later steps | 11-11 | 58c1:239 | "decode/unscramble prevents x/y/face changes" | 0020 | - |
| Scrambling ignored for the spec (reveal-only tracking) | 11-11 | 58c1 (answer) | "ignore scrambling" | 0019 | - |
| Dropped "die" background; veins more circuit-like; add stained wood | 11-07 | 0b86:94 | "drop \"die\" background" | 0021 | - |
| No backward compatibility; second card page is fine | 11-07 | 0b86:95 | "no backward compatibility - a new second card page is fine" | 0003 | - |
| Blank-then-message fade kept; letter-travels-with-cube look dropped | 11-07 | 0b86:95 | "yes I like this for now" | 0022 | - |
| Always commit after each agent round | 11-05 | 0b86 (commit prompts) | "always commit" | (memory, not ADR) | - |
| Share link: 2k warning removed, 8k is the assumption | 11-10 | b5c3:175 | "A 2k warning is unnecessary, just stick with 8k" | 0004 (refines) | - |
| Share link label "Thank you card", configurable text box | 11-10 | b5c3 (share prompt) | "The link label is \"Thank you card\" by default" | 0023 | - |
| Copy JSON stays as a test feature forever | 11-10 | b5c3 (share prompt) | "copy json stays as a test feature forever" | 0023 | - |
| Light sweep, tight spacing, reveal sub-message are chips | 11-10 | b5c3:188 | "light sweep, tight spacing, and reveal sub-message are chips" | 0024 | - |
| Sub-message effects get their own lane | 11-10 | b5c3 (lanes prompt) | "sub-message effects gets its own lane of phases" | 0025 | - |
| Message+submessage+seed as own column; replay below card, gear far right same line | 11-10 | b5c3 (layout prompts) | "the replay button ... gear all the way on the right-hand side" | 0007 | - |
| Background section owns theme, palette, colors, runes, pulses; cubes rotate is its own chip | 11-10 | b5c3 (layout) | "Cubes doesn't belong in that" | 0026 | - |
| Every slider paired with locked integer box | 11-10 | b5c3 (layout) | "anytime there's a slider, there should also be an integer entry box" | 0027 | - |
| Loop: play, hold final message n seconds, then replay | 11-10 | b5c3 (loop prompt) | "after n seconds from completing" | 0028 | - |
| Phase split dropped; phases shown as text/JSON | 11-10 | b5c3 (phases prompt) | "the phase split concept should be dropped" | 0001 (refines) | 11-19 (phases replaced by start+duration, 58c1:~) |
| Chips have variable duration, draggable start and edges | 11-19 | 58c1 (chip prompt) | "We are replacing phases with individual start and duration" | 0001 / 0009 | - |
| Snap magnetic 0.25 s, Alt disables | 11-18/19 | 74ea:103, e6e1:52/64, 28b9:100 | "I guess there's a snap range or something." | 0014 | supersedes snap=no (58c1:190) |
| One chip TYPE per row (no doubling effects) | 11-19 | e408:295 | "a chip TYPE being forced to the same row" | 0002 / 0009 | - |
| Timeline view, not gantt, is the term | 11-19 | e408:295 | "a timeline view is a more accurate description" | 0031 | - |
| "append zone" term; alt terms tail, empty space at right edge | 11-19 | e408 (terms) | "append zone is good" | 0031 | - |
| Parallax retired; test requires parallax removed | 11-19 | 4059 (tests prompt) | "add a test requiring that parallax is removed" | 0010 | - |
| Drag left must not reflow rows (ordering confusion); drag shows motion | 11-19 | 28b9 (drag prompt) | "I don't really like how if I drag something left, it shifts up" | 0032 | - |
| Drag-in fix and drop rejection shown | 11-19 | 28b9 | "Yes, show rejection" | 0032 | - |
| tightSpacing exclusive of dice shapes; not exclusive of message lock | 11-19 | 4059:316 | "Tight spacing is exclusive of dice shape effects" | 0033 | - |
| reveal locks the die face | 11-19 | 4059:316 | "reveal makes the dice face locked" | 0033 | - |
| cubesRotate -> diceRotate (fadeCubes etc. likewise); cubes term banned | 11-19 | 4059:316 | "so cubesRotate->diceRotate" | 0015 | - |
| Snap rule was solved in a prior session "twice" | 11-19 | 4059 | "snapping was also solved in a prior session, twice" | 0014 (note) | - |
| Old 16-chip cap, one track per effect per lane | 11-05..10 | repo docs | (DESIGN.md invariant 6) | 0004, 0002 | - |

## Contradictions resolved
- snap=no (58c1:190) vs snap 0.25 s (e6e1:52/64, 11-19): later wins, 0014.
- Phases kept (11-10) vs phases replaced by start+duration (11-19): later wins; 0001 stands.
- Parallax on hold (11-10) vs retired (11-19): later wins, 0010.
- cubes (11-05 term, 11-10 "cubes/dice glossary term" e2f5:221) vs dice (11-19): later wins, 0015.

## Not found
- Original "previous convo" where cubes->dice was decided (4059:316 says "in a previous convo"). Searched keywords across all top-level jsonl; no hit yet. Open item.
- Subagent jsonl files (167) not walked for user quotes. Open item.
- Pass 2 not run.

## Corrections (2026-11-20 pass 2)
- cubes->dice TERM origin is 11-10 22:53:56 (e2f58082 raw:225): "dice is what I will go for. cube is a synonym... so dice it is." Row "rename 11-19" above = code-identifier rename only.
- "so cubesRotate->diceRotate" is 11-20 03:12:00 (40597dd4 raw:316), not 11-19. Quote verified verbatim.
- raw file `user-prompts-raw.txt` is STALE: ends 40597dd4 03:12; omits 101a6fea, d6681c6b, 3b5b7fd8, 725e4661, 4aabb962, 1c9a773c. Source of truth for new rows = main jsonl (ts given).
- Subagent jsonl = 191 files (not 167). Subagent "user" text is agent-authored; only relays traced to a human line below count.

## Pass 2-3 additions (rows: decision | ts UTC | source | quote | ADR | status)
| decision | ts | source | quote | ADR | status |
|---|---|---|---|---|---|
| Cubes term -> dice (origin) | 11-10 22:53:56 | e2f58082 raw:225 | "dice is what I will go for... so dice it is." | 0015 | ORIGIN |
| Code rename cubesRotate->diceRotate | 11-20 03:12:00 | 40597dd4 raw:316 | "so cubesRotate->diceRotate." | 0015 | date fixed |
| Effect rename blur->blurBg | 11-20 00:07:27 | 40597dd4 raw:311 | "(rename it blurBg!)" | 0024 cites it; 0003 | NEW term; scope CONFLICT C1 |
| State is per Message, not Lane; agree answers 1-6 | 11-20 03:18:16 | 40597dd4 jsonl only (raw stale) | "it is state per *message*. I agree with answers 1-6." | NEW ADR (state model) supersedes 0005 in part | NEW |
| tightSpacing exclusive of dice shape; reveal locks face | 11-20 03:12:00 | 40597dd4 raw:316 | "reveal makes the dice face locked." | 0033 | covered |
| decode = reveal except ??? | 11-20 03:12:00 | 40597dd4 raw:316 | "decode is like reveal except ???" | none | OPEN C2 |
| Reveal only when cubes stop moving; letters untracked | 11-05 23:16:01 | 06cc7555 raw (23:16 msg) | "forcing letters to \"reveal\" only when the cubes stop moving" | 0005 origin; 0019 | ORIGIN |
| Letters tied to grid slots, not cubes | 11-07 19:25:35 | 0b86ffde raw:95 | "yes I like this for now" (accepts slot reveal) | NEW ADR candidate (slot letters) | NEW |
| Message cubes stay visible; blank cubes fade first | 11-07 19:01:07 | 0b86ffde raw:88 | "the others should resolve to the message BEFORE..." | 0022 | covered |
| Dock rejected: contain a sidebar; card expands to message | 11-10 00:26:55 | abc0d1bd raw:132 | "I hate the bottom dock... only to CONTAIN a sidebar." | 0007 (fills "no reason given") | covered, partly superseded (C3) |
| Message+sub-message hidden with settings; Replay below card always visible | 11-10 20:44 | b5c339cc jsonl | "They are not visible alongside the replay button." | 0007 | later wins over 00:26 "always available" |
| All 5 layout variants rejected | 11-10 20:37 | b5c339cc jsonl | "I hated all 5 layouts." | 0007 | covered |
| Wave = one Effect; "proposal accepted" | 11-10 23:14:29 | 58c1a8fa raw:236 | "wave: proposal accepted." | 0024, 0035 | covered |
| Timeline module design accepted as proposed | 11-10 23:34:53 | 58c1a8fa raw:238 | "I agreed to the timeline module design as proposed." | 0012, 0036 | covered |
| Chip plan accepted | 11-10 23:34:53 | 58c1a8fa raw:238 | "chip plan: same thing - I agreed to it." | 0024 | covered |
| Files ~100 target, 200 very high, 300 unacceptable; lint it | 11-10 23:45:27 | 58c1a8fa raw:239 | "200 is very high, 300 is unacceptable" | 0013 | covered |
| Chips may overlap; 0 s start; negative start rebases w/ confirm; snap=no | 11-11 00:50:50 | 58c1a8fa jsonl | "chips CAN overlap, with the exclusions I noted." | 0009, 0008; snap=no -> 0014 | covered; snap=no superseded |
| Parallax revive intent: columns slide past each other | 11-11 00:47:02 | 58c1a8fa raw:241 | "columns in parallax that slide past each other" | 0010 (revive note) | covered |
| lettersRotate linked to diceRotate as panel option | 11-10 20:58 | b5c339cc jsonl | "Linking the letter and the key rotation should be an option..." | none found | NEW (amend 0024) |
| v1 stays in own folder; linter checks v2 only | 11-20 03:25:37 | 101a6fea jsonl | "The v1 shall remain supported in its own folder." | 0003 / NEW process | NEW |
| Permanent design files comply; transient cleaned; ADRs = design record | 11-20 03:28:39; 20:12:05 | 101a6fea jsonl; 3b5b7fd8 jsonl | "adr's yes, temporary design files no." | NEW ADR (docs policy) | NEW |
| slidingRows/slidingLanes repeatable in one Lane; others one per Lane | 11-20 00:07:27 + 03:18 | 40597dd4 raw:311; jsonl 03:18 | "add slidingRows/slidingLanes in multiple times" | 0002 amend; state ADR | covered by answers 1-6 |
| Drag keeps row; drop rejection visible | 11-19 20:50:14, 21:38:56 | 28b987f0 jsonl | "Yes, fix drag-in" | 0032 | covered |
| Phase concept origin (phase list example) | 11-05 22:36 | 06cc7555 raw:19 | (quote not re-verified) | 0001 | ORIGIN, verify |

## Not user-decided (relay claims, no human line found)
- "Live message edit jumps to finished" (a4124391 "user decision"): no human quote. ADR 0007 says undecided.
- "ARCHIVE VIA GIT approved" (ac054095): not in human lines; only 58c1a8fa 00:47 "please archive it to a backlog-thing".
- "Lanes end when letters lock, D=3s" (a1b8a889 "USER DECISION"): human basis = 06cc 23:16 only; D=3s is agent default.

## Conflicts / needs user call
- C1 blurBg scope: user "rename it blurBg!" (40597dd4 00:07) vs agent kept config/share key `blur` (00:13 report).
- C2 decode vs reveal difference unknown (03:12 "except ???").
- C3 ADR 0007 columns vs user 00:26 "CONTAIN a sidebar": 20:44 later wins on message visibility; confirm column layout is final.
- C4 no-zoom: user "unsure we need zoom" (e6e1 11-19 15:33:15), then "i accept defaults" (q5-9). Hedged.
- C5 16-chip cap: user "may have to be relaxed, and was this decided upon using data?" (40597dd4 00:07). Open.
- C6 native color pickers: question only (0b86ffde raw:94). No acceptance found.
- C7 live edit jump-to-finished: no user decision (see Not user-decided).

## Pass log
| pass | scope | new rows |
|---|---|---|
| A | subagent jsonl: 3206 user-type msgs, 191 files; keyword scan of relayed "user decision/said/wants"; each traced to human line | 0 new (6 relays traced or flagged unverified) |
| B | pass-2 terms (dice, diceRotate, reveal, decode, tightSpacing, slidingRows/Lanes, state, motion phase, blur) over 194 human msgs incl. 6 uncovered sessions | 9 |
| C | fine skim of human openers, sessions 06cc, 0b86, b5c3, e2f5, 58c1 | 3 (lettersRotate link, layouts rejected, 20:44 supersede) |
| D | zero-new recheck of residual terms (stack, repeat, agree, zoom, archive, one wave) | 0 |
