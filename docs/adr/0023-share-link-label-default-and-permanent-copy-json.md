# Share: link label "Thank you card" (configurable), HTML-link copy, Copy settings JSON stays forever

Status: accepted (user, 2026-11-10)

Decision:
- Split button: primary copies an HTML link; the side arrow offers other copy modes (plain URL).
- Link label is a text box, default "Thank you card", persisted in the share config (round-trips).
- Copy copies straight to clipboard with no input field. If the clipboard is unavailable, a compact textarea appears with the text auto-selected.
- "Copy settings JSON" stays permanently as a test feature.
- Debug readout sits small in the SHARE column under the buttons.
- Bug to fix: a Sub-message of long-grapheme emoji (ZWJ sequences) produced a share link that decoded with no config applied.
- The 2,000-character warning goes; see [0004](0004-chip-cap-and-link-limit.md) for the 8,000 Link limit.

Source: `plans/layout-decisions.html` "Share" section (deleted 2026-11-19; recover with `git log --all -- plans/layout-decisions.html`); ledger rows "Share link label", "Copy JSON stays"; user words `b5c339cc` "copy json stays as a test feature forever".
