<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:registry-intake -->
## Third-party registries

Items from a shadcn-format registry other than shadcn's own (`@ns/item`, a registry URL) are not
installed with `shadcn add` directly — a hook refuses it. (That hook is a Claude Code hook: on another
runtime nothing runs it, and these steps are followed by hand; `registry_intake.py check` and the
`set-phase` gate still catch what lands.) They go through registry intake:

1. `registry_intake.py review . @ns/item` — read-only report of files, npm deps, env vars and findings
2. **Stop and ask the user**, always, even for a clean review or when in a hurry: a new registry needs
   their yes before `registry_intake.py allow . @ns <url> --reason "..." --by <them>`, and the item needs
   their yes before `registry_intake.py approve . @ns/item --by <them>`. `--by` is the person who said
   yes, never the agent or the OS login. The hook asks them to confirm both commands.
3. `registry_intake.py install . @ns/item` — installs the snapshot, never the live URL

Blocking findings are fixed, ported by hand, or accepted one by one with a written reason. Imported
code has to pass the capped design lint; raising `--max-warnings` fails `registry_intake.py check`.

## Third-party agent skills

A skill is instructions this agent obeys, so the same hook refuses `npx skills add`, `skills update`
and `gh skill install`: read one with `registry_intake.py skill-review . <name|url>`, show the
report, and let the **user** run the install. `registry_intake.py skill-approve . <name> --by <them>`
then records who reviewed it and the sha256 of the text that landed, and `check` reports it if that
text later changes.
<!-- END:registry-intake -->

<!-- BEGIN:design-system-lint -->
# Design-system lint

After making changes, run the lint and fix what it reports. `@shadcn/lint` names the token or
variant to use instead — a raw colour points at a declared theme colour, `rounded-full` on a
`<Button>` points at its variants. Follow the message rather than silencing it. A class that keeps
needing an exception is a token or a variant DESIGN.md is missing: raise it instead.

No cap. `npm run lint` fails on any error in the tree and on any warning in a file this branch changes (`scripts/lint-changed.mjs`): a file you touch, you leave clean. `npm run lint:debt` counts the warnings left elsewhere; the number only goes down, and a pull request says where it stands. Every rule here reports as a warning (eslint-plugin-only-warn), so the hand-made UI rule is kept at zero by name (`--zero`).

Do not edit the vendored primitives to silence a finding there.
<!-- END:design-system-lint -->

<!-- BEGIN:primitives-first -->
# UI: only the primitives (golden rule 3, «the primitive renders the design»)

Every piece of UI is a primitive from `packages/ui/src/components/`: list that directory and read
design-md-to-app's `references/primitives-first.md` (pattern → primitive) before writing any component. No
hand-written `<button>`, `<label>`, `<input>`, `<a>`, `<hr>`, `<img>`, `<details>`, no hand-written ARIA role
(tab, radio, menu…), and no `div`/`span` whose classes redraw a Card, Badge, Alert or Separator. When a board
(or a screen already approved) looks different from the primitive, **tune the primitive** — its `cva`
variants and the DESIGN.md tokens it reads, a new variant in DESIGN.md first — until it matches pixel by pixel
(converting an existing screen: screenshot before and after, pixel diff at zero). Never accept the drift,
never rebuild the look with classes at the call site; the board changes only when the user changes the
design. **When no primitive can render it without a fork, stop and ask the user**; never write the element
by hand, never `eslint-disable`. Allowed raw: an element passed as a primitive's `render` (or
under `asChild`), an `<a>` styled by `buttonVariants` (download, `tel:`, `mailto:`), a hidden or file input,
an sr-only table, an exception recorded in the preset's `designExceptions` with its reason.

A write-time guard enforces it (`.claude/settings.json` → `scripts/guard/primitives-guard.mjs`): a Write or
Edit that adds hand-made UI is refused with the primitive to use, and an agent cannot finish with hand-made UI
added through the shell. That guard is a Claude Code hook: on another runtime (Codex, Cursor, Gemini) nothing
runs it, and the rule is followed by hand. The lint rule `design/no-handmade-ui` checks the whole tree. A green lint or a
screenshot that matches the board is not proof of conformity: a hand-made button identical to the board
passes both.
<!-- END:primitives-first -->

<!-- BEGIN:ui-standards -->
# UI: when a screen is done

Read `docs/standards.md` before drawing, writing or reviewing any screen: it holds the standard for the shell,
empty, loading, error and access states, and the proof each one needs.

- **States ship with the screen.** Empty, loading (`loading.tsx` shaped like the page) and error land in the same
  pull request as the filled state.
- **DESIGN.md first.** When it does not describe the part you are building, write that section before the code; the
  kit's defaults are not a design decision.
- **Proof is the running app.** Signed in, at 1440 and 390, light and dark: open every screenshot, compare it with
  the board, measure alignment in the browser, commit the images to `docs/screens/<area>/` and show them in the
  pull request. Typecheck and lint alone do not finish a screen.
- **A board with a defect is fixed before the code.** Report it; building it faithfully ships the defect.
- **Icons are Hugeicons**, drawn by `Icon` under `IconSetProvider set="hugeicons"`; the kit falls back to Lucide
  without the provider.
<!-- END:ui-standards -->
