# Wireframes (version 6)

109 screens from `screen-inventory.md` (N1 to N11 included), each in desktop (1440x900) and phone (390x844), with their loading, empty and error states, named `<ID>-desktop.png` and `<ID>-phone.png`. Style: Ramp light on pure white, Mercury dark (`DESIGN.md`).

They are generated from `src/` (a small kit of shadcn-shaped blocks plus one spec per screen):

- `node src/export_icons.mts` (Node 24, run from the repo root) writes `src/icons.json`: the Hugeicons the boards draw, by the kit's icon names. Boards never use emoji or hand-drawn icons.
- `cd src && PROJ=project python3 build.py` writes the artboards. Every page that loads data (`states.py`, `KIND`) also gets its **loading** skeleton (shaped like the page), its **empty** state (`EMPTY`: icon, title, one line, one action) when it has one, and its **error** (`ERROR`, or "could not load" with Try again). They are drawn by `kit.VARIANT`, never as notes on the board. Screens in `DARK` are drawn again in the dark theme.
- `node shot.js` renders the PNGs into `png/`: `<ID>-desktop.png`, `<ID>-phone.png`, then `-loading`, `-empty`, `-error`, `-dark`. The repo keeps every normal state and all the states of the areas being built (Chat, Knowledge platform); the canvas holds them all.
- `python3 canvas.py <canvas.json> <real.json> <out>` lays out the Claude Design canvas: one page per area, one row per screen, one column per state (desktop, loading, empty, error, phone and its states, dark), then screenshots of the running app from `real.json`.

The shell follows DESIGN.md (Shell): the inset sidebar with icons at 24px from the window and labels at 48px, 32px rows, the active row as a card with a hairline, a 56px top bar with the sidebar button and a Breadcrumb, a PageHeader on non-chat pages, a 768px column for chat. On the phone the sidebar is a sheet opened from the one menu button, with the recent chats under the Chat group.

Access pages (A1 to A6, A8, A9, A11) use a split layout: a generative splash (our own SVG, no third-party image) on the left, the form on the right; on the phone the splash is a band above the form.

The earlier 18-screen pass is gone: it was replaced by this one.
