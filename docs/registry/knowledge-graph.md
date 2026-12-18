# knowledge-graph: a registry item

A linked notebook's two views, packaged as a shadcn registry item that sits next to UI Agent Lab's kit (M-30, US-22).

- `<KnowledgeGraph>`: notes, documents and tags as a graph, whole (`variant="full"`, with pan, zoom and controls) or
  around one note (`variant="local"`, `focusId`, `depth`). Select, open, filter by kind, highlight what a search matches,
  move between nodes with the keyboard. Labels are placed where they cross no line or node.
- `<KnowledgeNoteBody>`: a note's markdown with its `[[wikilinks]]` as links, or as "not written yet" when no note has
  the title.

Data comes in as props and everything that happens goes out as events: no fetching, no router, no store. Colours, type
and radii are the kit's tokens; icons are the kit's `Icon`, so the set (Hugeicons, Lucide, Phosphor) follows the app's
`IconSetProvider`. The specification is DESIGN.md, «Grafo della wiki».

## Install

In a project set up for UI Agent Lab (`components.json` with the `@ui-agent` registry and its `base` installed):

```bash
npx shadcn@latest add https://raw.githubusercontent.com/lukedj78/eve-super-agent/main/apps/web/public/r/knowledge-graph.json
# with the example page as well
npx shadcn@latest add https://raw.githubusercontent.com/lukedj78/eve-super-agent/main/apps/web/public/r/knowledge-graph-demo.json
```

The same files are served by the web app at `/r/knowledge-graph.json` and `/r/knowledge-graph-demo.json`, and listed in
`/r/registry.json`. The item brings `knowledge-graph.tsx` and `knowledge-graph-model.ts` into `components/ui`, and asks
the kit for what it reads: `base`, `utils`, `button`, `icon`, `typography` (the demo adds `card`). No second copy of a
primitive travels with it.

## Props

| `KnowledgeGraph` | |
|---|---|
| `nodes`, `edges` | `{ id, label, kind?: "note" \| "document" \| "tag", status?: "stale" \| "draft" }`, `{ source, target, kind?: "link" \| "source" \| "tag" }` |
| `selectedId`, `onSelect`, `onDeselect` | The chosen node; its neighbours stay bright and the rest fade. Click or Space selects, Escape clears. |
| `onOpen` | Double click or Enter on a node. |
| `focusId`, `depth` | Show only the neighbourhood of one node (a note's local graph). |
| `kinds`, `query` | Kinds to show; words that keep matching nodes lit and named. |
| `variant` | `full` or `local`. |
| `labels` | `auto` (default), `all` or `none`. |
| `text` | The words for controls and screen readers, in the page's language. |
| `aria-label` | Required: what the graph shows. |

| `KnowledgeNoteBody` | |
|---|---|
| `source` | The note's markdown. |
| `resolve(title)` | `{ href }` for a note that exists, `null` for one not written yet. |
| `renderLink` | Draw a resolved link with the app's own link component (Next's `Link`). |
| `missingLabel` | The tooltip of a link to a note not written yet. |

## How it is built and checked

`packages/ui/scripts/registry.mjs` builds the item from the source the app uses (`packages/ui/src/components`):
imports of this repo become the paths of a ui-agent item (`@/lib/cn`, `@/components/ui/<name>`), and the kit's
primitives become registry dependencies on UI Agent Lab. Run `pnpm --filter @eve-super-agent/ui registry` after changing
the component; `packages/ui/src/registry.test.ts` fails when the served files are stale or an item names a path of this
repo.

Checked on 18 December 2026 in an empty Vite and Tailwind 4 project: `shadcn add` installed the item and the kit's items
it names, `tsc` passed on the installed files, and the demo rendered with no console error in both themes (UI Agent
Lab's default design, Paper):

![Demo, light](./knowledge-graph-demo-light.png)
![Demo, dark](./knowledge-graph-demo-dark.png)

To list it in UI Agent Lab's own registry, see `docs/upstream/ui-agent-lab-knowledge-graph.md`.
