import { existsSync, readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"

import { SCREENS, TEMPLATES, type ScreenId } from "../lib/templates/catalogue"

// H13 tells the owner how far each screen is built: a "live" row must have its page, and every word it shows must
// exist in both languages.
const APP = join(__dirname, "../app/[locale]")

/** Every route the app serves, with the route groups taken out: "/admin/templates", "/chat/[id]". */
function routes(dir = APP, prefix = ""): string[] {
  const found: string[] = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue
    const segment = /^\(.*\)$/.test(entry.name) ? "" : `/${entry.name}`
    const path = join(dir, entry.name)
    if (existsSync(join(path, "page.tsx"))) found.push(prefix + segment || "/")
    found.push(...routes(path, prefix + segment))
  }
  return found
}

const messages = (locale: string) =>
  JSON.parse(
    readFileSync(
      join(__dirname, `../messages/screens/admin.${locale}.json`),
      "utf8"
    )
  ).H13

describe("Eve templates catalogue (H13)", () => {
  const served = new Set(routes())

  it("gives every live page and part a page that exists", () => {
    const missing = Object.entries(SCREENS)
      .filter(([, s]) => s.kind !== "channel" && s.state === "live")
      .filter(([, s]) => !served.has(s.where))
      .map(([id, s]) => `${id} ${s.where}`)
    expect(missing).toEqual([])
  })

  it("does not call a screen drawn or planned when its page is served", () => {
    const served_ = Object.entries(SCREENS)
      .filter(([, s]) => s.kind === "page" && s.state !== "live")
      .filter(([, s]) => served.has(s.where))
      .map(([id]) => id)
    expect(served_).toEqual([])
  })

  it("numbers the templates T1 to T28, once each", () => {
    expect(TEMPLATES.map((t) => t.id)).toEqual(
      Array.from({ length: 28 }, (_, i) => `T${i + 1}`)
    )
  })

  it("names every template and screen in English and Italian", () => {
    for (const locale of ["en", "it"]) {
      const h13 = messages(locale)
      for (const template of TEMPLATES) {
        expect(h13.templates[template.id]?.summary).toBeTruthy()
        expect(h13.templates[template.id]?.change).toBeTruthy()
        for (const id of template.screens as ScreenId[])
          expect(h13.screens[id], `${locale} ${id}`).toBeTruthy()
      }
    }
  })
})
