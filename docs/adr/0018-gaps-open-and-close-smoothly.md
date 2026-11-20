# Gaps open and close smoothly with movement, never pop in

Status: accepted (user, 2026-11-07).

Decision: when gaps open, they grow smoothly, the inverse of how they close. Entering dice start contiguous behind the board edge (-m..-1). A die becomes visible only when it crosses the edge. Pop-in is a bug.

Supersedes: the first gap-opening implementation, which popped in (user report 2026-11-07).

Source: 0b86ffde-cc51-4820-b2c1-eb966b6d8ee7.jsonl ("they do not open smoothly ... instead pop in").
