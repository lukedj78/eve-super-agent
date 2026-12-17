// Fails when a design-system component the app uses has no panel on /showcase (rule R-1, .workflow/tasks.md).
// "Used" means imported from `@eve-super-agent/ui/components/<name>` by app code: everything under apps/web
// except the showcase itself, the catalogue blocks (components/blocks) and catalogue samples (*-NN.tsx).
// A panel names what it shows with `items={["button", ...]}` in components/showcase.
import { readdirSync, readFileSync, statSync } from "node:fs"
import { dirname, join, relative } from "node:path"
import { fileURLToPath } from "node:url"

const web = join(dirname(fileURLToPath(import.meta.url)), "..")
const skipDir = new Set(["node_modules", ".next", "showcase", "blocks", "scripts"])

const walk = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return skipDir.has(name) ? [] : walk(path)
    return /\.tsx?$/.test(name) && !/-(variant-)?\d+\.tsx$/.test(name) ? [path] : []
  })

const used = new Map()
for (const file of ["app", "components", "lib", "hooks", "i18n"].flatMap((dir) => {
  try {
    return walk(join(web, dir))
  } catch {
    return []
  }
})) {
  for (const hit of readFileSync(file, "utf8").matchAll(/@eve-super-agent\/ui\/components\/([a-z][a-z-]*)/g)) {
    if (!used.has(hit[1])) used.set(hit[1], relative(web, file))
  }
}

const shown = new Set()
const showcase = join(web, "components", "showcase")
const files = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    return statSync(path).isDirectory() ? files(path) : [path]
  })
for (const file of files(showcase).filter((one) => one.endsWith(".tsx"))) {
  for (const list of readFileSync(file, "utf8").matchAll(/items=\{\[([^\]]*)\]\}/g)) {
    for (const item of list[1].matchAll(/"([^"]+)"/g)) shown.add(item[1])
  }
}

const missing = [...used].filter(([name]) => !shown.has(name))
if (missing.length > 0) {
  console.error(`check-showcase: ${missing.length} component(s) used by the app with no panel on /showcase:`)
  for (const [name, file] of missing) console.error(`  - ${name} (used in ${file})`)
  console.error("Add a <Demo items={[...]}> for each in components/showcase/sections (rule R-1).")
  process.exit(1)
}
console.log(`check-showcase: ${used.size} components used by the app, all on /showcase.`)
