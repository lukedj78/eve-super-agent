import { readdirSync, readFileSync, statSync } from "node:fs"
import { join, relative } from "node:path"
import { describe, expect, it } from "vitest"

import { confirmText } from "../components/agent/confirm-text"

// T-16: an agent using the app through the UI bridge never takes an irreversible step on its own click. Every
// destructive control that does the deed carries `data-agent-confirm`, the sentence the person allows or refuses; a
// destructive control that only opens a dialog asking first needs none, because the dialog's action carries it.

const ROOT = join(__dirname, "..")
// The kit's examples and our copy of ui-agent's confirm parts are not screens of the app.
const SKIP = [
  "components/blocks/",
  "components/showcase/",
  "components/agent/",
  "components/agent-approval",
]

/** Destructive controls that only open the question asked before the deed, or that undo nothing, each with why. */
const OPENERS: Record<string, string> = {
  "components/chat/chat-screen.tsx:stop()":
    "stops the reply being written; nothing is lost",
  "components/screens/admin/h3-providers.tsx:onRemove":
    "providers-screen asks in a ConfirmDialog",
  "components/screens/admin/h7-channels.tsx:onRemove":
    "channels-screen asks in a ConfirmDialog",
  "components/screens/admin/h9-webhooks.tsx:onDelete":
    "webhooks-screen asks in a ConfirmDialog",
  "components/screens/memory/f2-team-memory.tsx:onDelete":
    "team-memory-screen asks in a ConfirmDialog",
  "components/screens/memory/f5-schedules.tsx:onDelete":
    "schedules-screen asks in a ConfirmDialog",
  "components/screens/memory/f7-library.tsx:onDelete":
    "library-screen asks in a ConfirmDialog",
  "components/screens/memory/f6-sources.tsx:onRemove":
    "sources-screen asks in a ConfirmDialog",
  "components/screens/memory/f10-data-catalogue.tsx:onRemove":
    "data-catalogue-screen asks in a ConfirmDialog",
}

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory())
      return name === "node_modules" ? [] : files(path)
    return path.endsWith(".tsx") ? [path] : []
  })
}

// An opening tag of a control, its props included: `=>` first, so an arrow inside a prop does not end the tag.
const CONTROL =
  /<(Button|AlertDialogAction|DropdownMenuItem|ContextMenuItem|CommandItem)\b((?:=>|[^<>]|\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\})*?)\/?>/gs

type Found = { where: string; key: string; props: string }

function destructiveControls(): Found[] {
  const found: Found[] = []
  for (const path of [
    ...files(join(ROOT, "components")),
    ...files(join(ROOT, "app")),
  ]) {
    const file = relative(ROOT, path)
    if (SKIP.some((skip) => file.startsWith(skip))) continue
    const source = readFileSync(path, "utf8")
    for (const match of source.matchAll(CONTROL)) {
      const props = match[2] ?? ""
      if (!/\bdestructive\b|"destructive(-outline)?"/.test(props)) continue
      const line = source.slice(0, match.index).split("\n").length
      const handler =
        /onClick=\{\s*(?:\(\)\s*=>\s*)?(?:void\s+)?([\w.]+(?:\(\))?)/.exec(
          props
        )?.[1] ?? ""
      found.push({
        where: `${file}:${line}`,
        key: `${file}:${handler.replace(/\?$/, "")}`,
        props,
      })
    }
  }
  return found
}

describe("irreversible actions ask before an agent takes them", () => {
  const controls = destructiveControls()

  it("finds the destructive controls of the app", () => {
    expect(controls.length).toBeGreaterThan(20)
  })

  it.each(controls.map((c) => [c.where, c] as const))(
    "%s",
    (_where, control) => {
      const opensDialog = /onClick=\{\s*\(\)\s*=>\s*set[A-Z]\w*\(/.test(
        control.props
      )
      const exempt = Object.keys(OPENERS).some((key) =>
        control.key.startsWith(key)
      )
      if (opensDialog || exempt) return
      expect(control.props).toContain("data-agent-confirm=")
    }
  )

  it("lists no opener that is gone", () => {
    for (const key of Object.keys(OPENERS))
      expect(
        controls.some((c) => c.key.startsWith(key)),
        key
      ).toBe(true)
  })
})

describe("confirmText", () => {
  it("drops the dialog's own closing mark, since the question adds “. Allow it?”", () => {
    expect(confirmText("Delete “Q3 plan”?")).toBe("Delete “Q3 plan”")
    expect(confirmText("  Remove Ann from the workspace. ")).toBe(
      "Remove Ann from the workspace"
    )
    expect(confirmText("x".repeat(300))).toHaveLength(200)
  })
})
