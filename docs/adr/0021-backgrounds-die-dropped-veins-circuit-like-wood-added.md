# Backgrounds: drop the "die" background, make "veins" more circuit-like, add stained wood

Status: accepted (user, 2026-11-07)

Decision:
- Drop the "die" background option.
- Tune "veins" slightly more circuit-like.
- Add a procedural stained-wood background (no assets). The layout record lists the themes magitech, pcb, veins, wood.
- The PCB theme is a 2-layer circuit board with components and blurred frosted-IC symbols that change brightness when a pulse arrives and are never legible. Its modules and rules: `plans/circuitboard-design.md`.

Status of work: whether "die" is deleted from v2 code is not checked here.

Source: `plans/adr-sources/user-prompts-raw.txt` (session 0b86ffde, 2026-11-07; ledger row "Dropped die background"); `plans/backlog-user-features-2026-11-07.md` B1-B3, B8 (deleted 2026-11-19, recover from git history).
