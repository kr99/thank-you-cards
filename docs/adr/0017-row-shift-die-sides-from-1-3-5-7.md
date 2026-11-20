# Row shift: one die per draw, sides from {1,3,5,7}, max = row size

Status: accepted (user, 2026-11-05 to 06).

Decision:
- Shift distance comes from a random roll whose max is the row size (not a fixed dice count).
- The number of sides is randomized per row from {1,3,5,7}. A 1-sided die means zero movement, which is wanted at times. 0 is always possible.
- If a row or column is smaller than 3*N, reduce the max sides rather than replacing more than the row holds.
- Speed of shifts follows a sine wave so dice slide smoothly.
- 3-cell columns: occasional N-1 shifts are allowed, rare. Minimum column size 4 even if the message does not use it.

Supersedes: "3 dice of 3 sides each (-1,0,1)" and "3d{2|3|4|5}" proposals in the same session.

Source: 0b86ffde-cc51-4820-b2c1-eb966b6d8ee7.jsonl ("number of sides can be 1,3,5,7"; "let's have the die roll be 3 dice chosen so the max is the size of the row").
