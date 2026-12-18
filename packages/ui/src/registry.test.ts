// Our shadcn registry (M-30), without a network: the files served at /r are what the source gives, and an item only
// ever names the kit's items for the primitives it reads, never a path of this package.
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { test } from "node:test"

// @ts-expect-error: a plain .mjs script, typed by what it returns
import { OUT, PUBLISHED, registryFiles } from "../scripts/registry.mjs"

const files = registryFiles(PUBLISHED) as Record<string, string>

test("the files at apps/web/public/r are built from the current source", () => {
  for (const [name, text] of Object.entries(files))
    assert.equal(
      readFileSync(join(OUT, name), "utf8"),
      text,
      `${name} is stale: run pnpm --filter @eve-super-agent/ui registry`
    )
})

test("knowledge-graph ships its two files and borrows the kit's primitives", () => {
  const item = JSON.parse(files["knowledge-graph.json"]!)
  assert.deepEqual(
    item.files.map((file: { path: string }) => file.path),
    [
      "registry/eve/ui/knowledge-graph.tsx",
      "registry/eve/ui/knowledge-graph-model.ts",
    ]
  )
  assert.deepEqual(item.registryDependencies, [
    "https://ui-agent-lab.vercel.app/r/base.json",
    "https://ui-agent-lab.vercel.app/r/button.json",
    "https://ui-agent-lab.vercel.app/r/icon.json",
    "https://ui-agent-lab.vercel.app/r/typography.json",
    "https://ui-agent-lab.vercel.app/r/utils.json",
  ])
  for (const file of item.files as { content: string }[]) {
    assert.doesNotMatch(file.content, /@eve-super-agent\//)
    assert.doesNotMatch(file.content, /lucide-react|@phosphor-icons/)
  }
})

test("the demo installs the item from where it is published", () => {
  const demo = JSON.parse(files["knowledge-graph-demo.json"]!)
  assert.ok(
    demo.registryDependencies.includes(`${PUBLISHED}/knowledge-graph.json`)
  )
  assert.match(
    demo.files[0].content,
    /from "@\/components\/ui\/knowledge-graph"/
  )
})
