// The eval harness of the modules (T-20): every `capabilities/<module>/evals/*.eval.ts` gets a one-line twin under
// `evals/<module>/`, so `eve eval` finds it and its id (`<module>/<name>`) counts for that module on the Evals page
// (H11). The twins are written fresh on each run and never committed (evals/.gitignore).
import {
  existsSync,
  mkdirSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const here = dirname(fileURLToPath(import.meta.url))
const capabilities = join(here, "../../../capabilities")
const evals = join(here, "../evals")
const MARK =
  "// Written by scripts/capability-evals.mjs: edit the module's own eval instead.\n"

let written = 0
for (const module of readdirSync(capabilities)) {
  const source = join(capabilities, module, "evals")
  if (
    !existsSync(join(capabilities, module, "manifest.ts")) ||
    !existsSync(source)
  )
    continue
  const target = join(evals, module)
  // Only a folder the harness wrote is replaced: an eval someone wrote by hand there stays.
  if (existsSync(target)) {
    for (const file of readdirSync(target)) {
      const path = join(target, file)
      if (statSync(path).isFile() && file.endsWith(".eval.ts")) rmSync(path)
    }
  }
  mkdirSync(target, { recursive: true })
  for (const file of readdirSync(source).filter((f) =>
    f.endsWith(".eval.ts")
  )) {
    writeFileSync(
      join(target, file),
      `${MARK}export { default } from "@eve-super-agent/capabilities/${module}/evals/${file}"\n`
    )
    written += 1
  }
}
console.log(
  `capability evals: ${written} module eval(s) ready under evals/<module>/`
)
