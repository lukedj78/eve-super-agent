#!/usr/bin/env node
// Our own shadcn registry (M-30): the components this repo built to stand alone, served as registry items so any
// shadcn project can install them next to UI Agent Lab's kit. Today one item, knowledge-graph.
//
// The source stays where the app uses it (packages/ui/src/components). This script copies it into the registry's
// format: imports of this package are rewritten to the paths a ui-agent item uses (`@/lib/cn`, `@/components/ui/<name>`),
// which `shadcn add` then maps onto the receiving project's own aliases, and the kit's primitives it reads become
// registry dependencies on UI Agent Lab, so the item never ships a second copy of a Button or an Icon.
//
//   node scripts/registry.mjs          writes apps/web/public/r/{registry,knowledge-graph,knowledge-graph-demo}.json
//   node scripts/registry.mjs --check  fails when those files are not what the source gives (src/registry.test.ts)
//
// The web app serves public/r at /r/<name>.json, and the repository is public, so the same files are also installable
// from GitHub: see docs/registry/knowledge-graph.md.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const PACKAGE = join(dirname(fileURLToPath(import.meta.url)), "..")
const ROOT = join(PACKAGE, "../..")
export const OUT = join(ROOT, "apps/web/public/r")

const KIT = "https://ui-agent-lab.vercel.app/r"
const HOMEPAGE = "https://github.com/lukedj78/eve-super-agent"

/** The kit's items a file of ours may import, by our import path. Anything else of this package is refused. */
const KIT_ITEMS = {
  "@eve-super-agent/ui/lib/cn": { to: "@/lib/cn", item: "utils" },
  "@eve-super-agent/ui/components/button": {
    to: "@/components/ui/button",
    item: "button",
  },
  "@eve-super-agent/ui/components/card": {
    to: "@/components/ui/card",
    item: "card",
  },
  "@eve-super-agent/ui/components/icon": {
    to: "@/components/ui/icon",
    item: "icon",
  },
  "@eve-super-agent/ui/components/typography": {
    to: "@/components/ui/typography",
    item: "typography",
  },
}

/** Files of ours that travel inside the item, by our import path. */
const OWN_FILES = {
  "@eve-super-agent/ui/components/knowledge-graph-model":
    "@/components/ui/knowledge-graph-model",
  "@eve-super-agent/ui/components/knowledge-graph":
    "@/components/ui/knowledge-graph",
}

const ITEMS = [
  {
    name: "knowledge-graph",
    type: "registry:ui",
    title: "Knowledge graph",
    description:
      "A linked notebook's two views: notes, documents and tags as a graph (whole or around one note) with select, open, kind filters, search, pan, zoom and keyboard walk; and a note's markdown with its [[wikilinks]]. Data in as props, events out; tokens only, icons from the kit's Icon.",
    files: [
      {
        source: "src/components/knowledge-graph.tsx",
        path: "registry/eve/ui/knowledge-graph.tsx",
        type: "registry:ui",
      },
      {
        source: "src/components/knowledge-graph-model.ts",
        path: "registry/eve/ui/knowledge-graph-model.ts",
        type: "registry:ui",
      },
    ],
  },
  {
    name: "knowledge-graph-demo",
    type: "registry:example",
    title: "Knowledge graph demo",
    description:
      "A small notebook: the full graph with a search and a kind filter, the local graph of the chosen note and its body with [[wikilinks]].",
    registryDependencies: ["knowledge-graph"],
    files: [
      {
        source: "registry/knowledge-graph-demo.tsx",
        path: "registry/eve/examples/knowledge-graph-demo.tsx",
        type: "registry:example",
      },
    ],
  },
]

const IMPORT = /(from\s+|import\s*\(\s*)(["'])([^"']+)\2/g

/** One file's text with our import paths rewritten, and the kit items and own items it needs. */
function rewrite(source, text) {
  const kit = new Set()
  const own = new Set()
  const out = text.replace(IMPORT, (match, lead, quote, path) => {
    if (KIT_ITEMS[path]) {
      kit.add(KIT_ITEMS[path].item)
      return `${lead}${quote}${KIT_ITEMS[path].to}${quote}`
    }
    if (OWN_FILES[path]) {
      own.add(path)
      return `${lead}${quote}${OWN_FILES[path]}${quote}`
    }
    if (path.startsWith("@eve-super-agent/"))
      throw new Error(
        `${source} imports ${path}, which is neither a kit item nor part of the registry item`
      )
    return match
  })
  return { text: out, kit, own }
}

/** The npm packages a file imports (bare specifiers other than React), pinned to this package's versions. */
function npmDependencies(text) {
  const manifest = JSON.parse(
    readFileSync(join(PACKAGE, "package.json"), "utf8")
  )
  const versions = { ...manifest.dependencies, ...manifest.devDependencies }
  const found = new Set()
  for (const [, , , path] of text.matchAll(IMPORT)) {
    if (path.startsWith("@/") || path.startsWith(".")) continue
    const name = path.startsWith("@")
      ? path.split("/").slice(0, 2).join("/")
      : path.split("/")[0]
    if (name === "react" || name === "react-dom") continue
    const version = versions[name]
    if (!version) throw new Error(`no version of ${name} in packages/ui`)
    found.add(`${name}@${version.replace(/^[\^~]/, "")}`)
  }
  return found
}

export function buildRegistry() {
  const built = {}
  for (const item of ITEMS) {
    const kit = new Set(["base", "utils"])
    const npm = new Set()
    const files = item.files.map((file) => {
      const raw = readFileSync(join(PACKAGE, file.source), "utf8")
      const { text, kit: needs } = rewrite(file.source, raw)
      for (const name of needs) kit.add(name)
      for (const dep of npmDependencies(text)) npm.add(dep)
      return { path: file.path, type: file.type, content: text }
    })
    built[item.name] = {
      $schema: "https://ui.shadcn.com/schema/registry-item.json",
      name: item.name,
      type: item.type,
      title: item.title,
      description: item.description,
      author: "eve-super-agent",
      ...(npm.size ? { dependencies: [...npm].sort() } : {}),
      registryDependencies: [
        ...[...kit].sort().map((name) => `${KIT}/${name}.json`),
        ...(item.registryDependencies ?? []).map(
          (name) => `{registry}/${name}.json`
        ),
      ],
      files,
    }
  }
  const registry = {
    $schema: "https://ui.shadcn.com/schema/registry.json",
    name: "eve-super-agent",
    homepage: HOMEPAGE,
    items: Object.values(built).map(({ files, ...item }) => ({
      ...Object.fromEntries(
        Object.entries(item).filter(([key]) => key !== "$schema")
      ),
      files: files.map(({ path, type }) => ({ path, type })),
    })),
  }
  return { registry, items: built }
}

/** The files as written: "{registry}" stays a placeholder the host fills in, so one build serves every address. */
export function registryFiles(base = "{registry}") {
  const { registry, items } = buildRegistry()
  const fill = (value) =>
    JSON.stringify(value, null, 2).replaceAll("{registry}", base) + "\n"
  return {
    "registry.json": fill(registry),
    ...Object.fromEntries(
      Object.entries(items).map(([name, item]) => [`${name}.json`, fill(item)])
    ),
  }
}

/** Where the built files are served from, so `knowledge-graph-demo` can name `knowledge-graph` by a full URL. */
export const PUBLISHED =
  "https://raw.githubusercontent.com/lukedj78/eve-super-agent/main/apps/web/public/r"

if (import.meta.url === `file://${process.argv[1]}`) {
  const files = registryFiles(PUBLISHED)
  if (process.argv.includes("--check")) {
    const stale = Object.entries(files).filter(([name, text]) => {
      try {
        return readFileSync(join(OUT, name), "utf8") !== text
      } catch {
        return true
      }
    })
    if (stale.length) {
      console.error(
        `Registry out of date: ${stale.map(([n]) => n).join(", ")}. Run: pnpm --filter @eve-super-agent/ui registry`
      )
      process.exit(1)
    }
  } else {
    mkdirSync(OUT, { recursive: true })
    for (const [name, text] of Object.entries(files))
      writeFileSync(join(OUT, name), text)
    console.log(`Wrote ${Object.keys(files).length} files to ${OUT}`)
  }
}
