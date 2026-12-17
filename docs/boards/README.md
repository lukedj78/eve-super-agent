# Boards drawn by the app

The boards of every screen outside access, chat (B1 to B3) and knowledge (N) are drawn by the app itself: each screen is a
view in `apps/web/components/screens/<area>/`, rendered with the primitives of `packages/ui` and sample data. The board
and the page are the same code, so they cannot drift apart (golden rule 3 in `AGENTS.md`).

## Parts

| Part | Where | What it does |
|---|---|---|
| View | `apps/web/components/screens/<area>/<id>-<name>.tsx` | `<Name>View` takes the data and the state as props; `<Name>Skeleton` is the loading shape. Empty when the list comes in empty, error with an `error` prop (`ScreenErrorAlert`, Try again calls `onRetry`). No data fetching. |
| Shared parts | `apps/web/components/screens/parts.tsx` | `ScreenPage` (page column and `PageHeader`), `ScreenPageSkeleton`, `ScreenEmpty` (the four parts of DESIGN.md), `ScreenErrorAlert`. |
| Words | `apps/web/messages/screens/<area>.<locale>.json` | Read under `Screens.<ID>`; English and Italian. Each area is listed in `apps/web/i18n/screens.ts`. |
| Sample data | `apps/web/components/boards/fixtures/<area>.ts` | Invented names and companies only. |
| Board entries | `apps/web/components/boards/areas/<area>.tsx` | One entry per screen: route, sidebar entry, trail, states, and how each state is drawn. Listed in `areas/index.ts`. |
| Bench | `apps/web/app/[locale]/(boards)/boards` | `/boards` lists every board, `/boards/<ID>?state=ready` draws one. Development only (or `EVE_BOARDS=1`). |
| Screenshots | `apps/web/scripts/boards-shot.mjs` | Every state at 1440x900 and 390x844, light and dark, plus `manifest.json` per area. |

The route of the real page (`app/[locale]/(app)/…`, with `loading.tsx` and `error.tsx`) imports the same view and gives it
real data.

## States

Each board shows, side by side: `ready` (the filled page), `loading` (the skeleton, the page's own shape), `empty` and
`error`. A state the inventory adds (approval waiting, indexing, not configured…) is an `extra-<name>` state. A screen
that never reads data (a dialog, a component in the chat) shows the states that can happen to it.

## Shooting

```sh
pnpm --filter @eve-super-agent/web dev            # in one shell
cd apps/web && node scripts/boards-shot.mjs --url http://localhost:3000 --out /tmp/boards [--area work] [--only E1,E2]
```

Files are named `<ID>-<state>-<desktop|phone>-<light|dark>.png`. Then `node scripts/boards-sheet.mjs --dir /tmp/boards`
lays each screen out on one sheet (states side by side; desktop light, desktop dark, then the phones), which is what goes
into `docs/boards/<area>/<ID>.png`. The single shots at 2x go to the project's shared files for the canvas.

## Checks for a board

- Only primitives; `pnpm lint` (no restyle of a primitive, no hand-made UI) and `pnpm typecheck` green.
- One yellow button per view at most, and only for the main action; states in their own colours.
- Hugeicons through `Icon`, no emoji.
- Open every screenshot: desktop and phone, light and dark, every state. The skeleton has the shape of the filled page.
- Compare with the screen's origin in `docs/template-matrix.md` (the inventory's Origin column) and note the template in
  the view's header comment.
