// Fails when an installed component, block or item has no panel on /showcase (rule R-1, .workflow/tasks.md).
// A panel names what it shows with `items={["button", ...]}` in components/showcase. Installed means:
//   - a primitive file in packages/ui/src/components (name = file name without .tsx),
//   - a block folder in components/blocks (name = folder), and
//   - a loose item file in components/ whose name ends in -NN or -variant-NN (name = file name).
import { readdirSync, readFileSync, statSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const web = join(dirname(fileURLToPath(import.meta.url)), "..")
const ui = join(web, "..", "..", "packages", "ui", "src", "components")

const walk = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    return statSync(path).isDirectory() ? walk(path) : [path]
  })

const shown = new Set()
for (const file of walk(join(web, "components", "showcase")).filter((one) => one.endsWith(".tsx"))) {
  for (const list of readFileSync(file, "utf8").matchAll(/items=\{\[([^\]]*)\]\}/g)) {
    for (const item of list[1].matchAll(/"([^"]+)"/g)) shown.add(item[1])
  }
}

const installed = [
  ...readdirSync(ui).filter((name) => name.endsWith(".tsx")).map((name) => name.slice(0, -4)),
  ...readdirSync(join(web, "components", "blocks"))
    .filter((name) => statSync(join(web, "components", "blocks", name)).isDirectory() && !name.startsWith("_"))
    .map((name) => name),
  ...readdirSync(join(web, "components"))
    .filter((name) => /-(variant-)?\d+\.tsx$/.test(name))
    .map((name) => name.slice(0, -4)),
]

const missing = installed.filter((name) => !shown.has(name))
if (missing.length > 0) {
  console.error(`check-showcase: ${missing.length} installed item(s) with no panel on /showcase:`)
  for (const name of missing) console.error(`  - ${name}`)
  console.error("Add a <Demo items={[...]}> for each in components/showcase/sections (rule R-1).")
  process.exit(1)
}
console.log(`check-showcase: ${installed.length} installed items, all on /showcase.`)
