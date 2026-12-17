# Wireframes (version 5)

98 screens from `screen-inventory.md`, each in desktop (1440x900) and phone (390x844): 196 PNGs in `png/`, named `<ID>-desktop.png` and `<ID>-phone.png`. Style: Ramp light on pure white, Mercury dark (`DESIGN.md`).

They are generated from `src/` (a small kit of shadcn-shaped blocks plus one spec per screen): `python3 build.py specs_demo specs_AD specs_EG specs_HM` writes the artboards, `node shot.js` the PNGs. The same artboards are on the Claude Design canvas, one page per area.

Access pages (A1 to A6, A8, A9, A11) use a split layout: a generative splash (our own SVG, no third-party image) on the left, the form on the right; on the phone the splash is a band above the form.

Screens with a sidebar use the shadcn Sidebar from the ui-agent registry (`sidebar`, reference `sidebar-08`) in the inset variant: a muted rail on the left, the page as an inset card, a trigger button to collapse it to icons (B3 shows the collapsed rail). On the phone the sidebar is a sheet opened from the menu button.

Each artboard shows the main state and a small tag with the screen ID and route. Other states (loading, empty, error) appear as small variants or captions; the loading and empty patterns are defined once in boards L1 and L2.

The earlier 18-screen pass is gone: it was replaced by this one.
