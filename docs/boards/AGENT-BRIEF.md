# Brief for drawing one area of boards (working note, not product docs)

You draw the boards of one area of `docs/wireframes/screen-inventory.md` as real views of the app. Read first, in this order:
`docs/boards/README.md` (how the bench works), `DESIGN.md`, `docs/standards.md`, `AGENTS.md` (primitives only), the
inventory rows of your screens, the template origins in `docs/template-matrix.md` for those rows, and the old wireframe
spec of each screen in `docs/wireframes/src/specs_*.py` (content and layout ideas only: it had defects, see standards.md;
its "Also: …" notes are states you must draw, not text to show). Then study the model view
`apps/web/components/screens/work/e1-tasks.tsx`, its words in `apps/web/messages/screens/work.en.json`, its fixtures in
`apps/web/components/boards/fixtures/work.ts` and its board entry in `apps/web/components/boards/areas/work.tsx`.

## What you write (and only this)

- `apps/web/components/screens/<area>/<id>-<name>.tsx` per screen: `"use client"`, `export function <Name>View(props)`
  and `export function <Name>Skeleton()`. Data and state come in as props with exported types; no fetching, no
  router, no global stores. Empty when the list comes in empty, error with `error?: ScreenError` and `onRetry`, extra
  states (approval waiting, indexing, not configured, connecting…) as props too. A header comment: screen ID, route,
  what it does, and which Eve template it follows (or "ours") and what we do differently. Never copy template code.
- Use the shared parts from `apps/web/components/screens/parts.tsx` (`ScreenPage`, `ScreenPageSkeleton`,
  `ScreenEmpty`, `ScreenErrorAlert`). Do not edit that file; if you need a new shared part, write it in your area
  folder and say so in your report.
- Words: `apps/web/messages/screens/<area>.en.json` and `.it.json`, one key per screen ID (`useTranslations("Screens.<ID>")`).
  Natural Italian, not word-for-word. No developer words shown to people.
- Sample data: `apps/web/components/boards/fixtures/<area>.ts`. Invented people and companies only (no real
  emails, no real names of people). Use `example` domains.
- Board entries: `apps/web/components/boards/areas/<area>.tsx` (the module already exists, fill `entries`). Each entry:
  id, title, area, route, nav (a key of `components/boards/board-nav.ts`; pick the closest), crumbs, states
  (normally `["ready","loading","empty","error"]`, plus `extra-<name>` for the inventory's own states), and `render`.
  A component screen (dialog, card in the chat, popover) is drawn on the page where it appears: for a dialog, the page
  behind it plus the open dialog (render the Dialog with `open`); for a chat component, a conversation column (max 768px,
  centred) with one or two messages around it.

Do not touch any other file: not `parts.tsx`, `registry.ts`, `board-frame.tsx`, `board-nav.ts`, `areas/index.ts`,
`i18n/*`, the showcase, `packages/ui`, `components/chat/*`, or other areas. Do not run git commands that change
anything (no add, commit, checkout, stash, reset). Do not start another dev server and do not install packages.

## Rules that the lint enforces (it will refuse a write or fail)

- Only primitives from `packages/ui/src/components/` (list the folder). No hand-written `<button>`, `<input>`, `<a>`,
  `<label>`, `<img>`, `<hr>`, ARIA roles, or divs that redraw a Card, Badge, Alert or Separator. Plain `div` for layout
  is fine.
- No restyling a primitive's typography, spacing or colour through `className` (`shadcn/no-restyle`): use its variants
  and sizes (`Badge variant`, `Button variant/size`, `Card size`, `Item size/variant`, `TableCell ink/mono/numeric`,
  `Alert variant/appearance`, `Stat size`). Layout classes on a wrapper `div` are fine. If a primitive lacks a variant,
  pick the nearest one and list the gap in your report; never `eslint-disable`.
- Icons: only `<Icon name="…" />` with names that exist in `packages/ui/src/components/icon-names.ts`. No emoji, no
  glyphs (✓ ▸ ☰).
- One yellow button (`Button` default variant) per view at most, only for the main action; others `outline` or `ghost`.
  Status colours via Badge variants `success`, `warning`, `destructive`, `info`; never yellow for a state.
- Prefer the ready blocks already in the app where they fit (`apps/web/components/blocks/*`: approval-card-01,
  settings-list-01, choice-cards-01, chat-01; `apps/web/components/agent-approval-variant-01.tsx`,
  `questionnaire-01.tsx`), imported, not copied and not edited.
- Showcase coverage (`check-showcase`): every `@eve-super-agent/ui/components/<name>` you import must have a panel. Already
  covered: alert, alert-dialog, agent-attribution, agent-link, attachment, avatar, badge, breadcrumb, bubble, button,
  card, checkbox, code-block, collapsible, conversation-bar, dialog, dropdown-menu, empty, field, file-input, icon,
  input, input-group, input-otp, item, kbd, label, live-waveform, marker, message, message-scroller, meter,
  page-header, popover, progress, questionnaire, radio-group, segmented-control, select, separator, sheet, sidebar,
  skeleton, spinner, stat, switch, table, tabs, textarea, toggle-group, tooltip, trace, typography. If you need another
  one, use it and list it in your report (it will be added centrally).

## Look

Ramp light on pure white, Mercury dark. Flat surfaces with thin borders, no shadows. Page titles at the size `PageHeader`
gives. Desktop 1440x900 and phone 390x844 must both be designed: tables become item lists on the phone
(`max-md:hidden` / `md:hidden` on wrappers, as in E1), side columns stack, actions stay reachable. The skeleton has the
same blocks, sizes and rhythm as the filled page. Empty states have the four parts (`ScreenEmpty`), title naming what
is missing, one sentence with the first step, one action. Sample data should be realistic and dense enough to judge the
layout (5 to 8 rows), with one long title to test truncation.

## Verify (mandatory, every screen, every state)

The app runs at http://localhost:3100 (shared, already started; it hot-reloads). The board of a screen is
`http://localhost:3100/en/boards/<ID>?state=<state>`; `/it/…` for Italian.

1. `cd apps/web && npx tsc --noEmit -p . 2>&1 | grep -E "components/(screens|boards)/(areas/)?<your area>"` must
   print nothing for your files (others may be mid-work: ignore their errors).
2. `cd apps/web && npx eslint <your files>` with no warning.
3. `cd apps/web && node scripts/boards-shot.mjs --url http://localhost:3100 --out /tmp/boards --scale 1 --area <area>`
   then open (Read) every PNG in `/tmp/boards/<area>/`: desktop and phone, light and dark, every state. Fix what looks
   wrong (alignment, overflow, wrapping, truncation, empty space, contrast, a yellow that is not the main action) and
   shoot again. Also open one screen in Italian (`--locale it`) to check longer words.
4. When all is right, shoot the final set at `--scale 2` into `/tmp/boards` and run
   `node scripts/boards-sheet.mjs --dir /tmp/boards --area <area>`, then open each sheet once more.

## Report

End with: the screens done (ID, view file, states), the template each one follows and what is ours, primitive gaps or
showcase items needed, any defect of the old wireframe you corrected, and anything left undone. Keep it under 300 words.
