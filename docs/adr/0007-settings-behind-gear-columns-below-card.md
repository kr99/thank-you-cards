# Settings sit behind a gear as columns below the Card; bottom dock rejected

Status: accepted

The Card is the only thing above the fold. Replay is centered below it, and a gear at the far end of the same row toggles Settings, which open as TEXT, BACKGROUND and SHARE columns with a full-width TIMELINE row beneath. A bottom dock with accordions was built (`a695e7c`, `90b3de3`) and then rejected, and layouts 1-5 were all rejected; the layout switcher exists only to pick a winner and must be removed afterwards. The record gives no explicit reason for the dock rejection.

Source: `plans/layout-decisions.html` ("Rejected", "Page structure", "Layout drawing"); commits `5a78a9e` (bottom-dock design), `a695e7c` (dock shell), `90b3de3` (dock accordions), `4ce9a5d` (gear at far end of Replay row), `127213e` (layout decisions record). The reason for the dock rejection is inferred from the wording of the record, not an explicit quote.
