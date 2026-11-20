# Gaps only at row start and end, drawn at constant probability

Status: accepted (user, 2026-11-05).

Decision:
- A shifting row has gaps only at its start and end, never in the middle.
- Each position gets a gap with one constant probability (gap_p). No other rule decides gaps. Default chosen by user: 0.15.
- Row A and row B need not have equal cube (die) counts or gap counts. More than 3 gaps in a row is not expected.

Supersedes: earlier gap models (hidden-cube windows, transient "split" bumps), rejected by user in the same session.

Source: 0b86ffde-cc51-4820-b2c1-eb966b6d8ee7.jsonl ("gaps at start and end (not in the middle)"; "make that likelihood a constant"); later "T 5.5 and gap_p .15" from the demo review.
