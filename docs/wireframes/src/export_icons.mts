// Writes icons.json: the app's Hugeicons glyphs as SVG inner markup, so the wireframes draw the same icons as the app.
// Kit names come from packages/ui's icon-names.ts (the names <Icon name="..."> takes); EXTRA adds Hugeicons the kit
// has no name for yet (wireframe-only areas). Node 24:
//   node docs/wireframes/src/export_icons.mts   (from the repository root)
import { writeFileSync } from "node:fs"
import { createRequire } from "node:module"
import { iconNames } from "../../../packages/ui/src/components/icon-names.ts"

// Hugeicons is installed in packages/ui, not beside this file.
const Huge = createRequire(new URL("../../../packages/ui/package.json", import.meta.url))("@hugeicons/core-free-icons")

const EXTRA: Record<string, string> = {
  brain: "Brain02Icon",
  factory: "Factory01Icon",
  server: "ServerStack01Icon",
  history: "WorkHistoryIcon",
  graph: "HierarchyCircle01Icon",
  wiki: "BookOpen01Icon",
  upload: "CloudUploadIcon",
  filter: "FilterIcon",
  "file-search": "FileSearchIcon",
  plug: "Plug01Icon",
  note: "Note01Icon",
}

type Glyph = [string, Record<string, string>][]
const svg = (glyph: Glyph) =>
  glyph
    .map(([tag, attrs]) => {
      const a = Object.entries(attrs)
        .filter(([k]) => k !== "key")
        .map(([k, v]) => `${k.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase())}="${v}"`)
        .join(" ")
      return `<${tag} ${a}/>`
    })
    .join("")

const out: Record<string, string> = {}
for (const [name, glyphs] of Object.entries(iconNames)) {
  const glyph = (glyphs as { hugeicons?: Glyph }).hugeicons
  if (glyph) out[name] = svg(glyph)
}
for (const [name, id] of Object.entries(EXTRA)) {
  const glyph = (Huge as unknown as Record<string, Glyph>)[id]
  if (!glyph) throw new Error(`missing Hugeicon ${id}`)
  out[name] = svg(glyph)
}
writeFileSync(new URL("./icons.json", import.meta.url), JSON.stringify(out))
console.log(Object.keys(out).length, "icons")
