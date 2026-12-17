// Shoots the boards (app/[locale]/(boards)/boards): every screen in every state it lists, at 1440x900 and 390x844,
// light and dark, into OUT/<area>/<ID>-<state>-<desktop|phone>-<light|dark>.png, and writes OUT/<area>/manifest.json.
//
//   node scripts/boards-shot.mjs [--url http://localhost:3000] [--out DIR] [--scale 2] [--area work] [--only E1,E2]
//
// The app must be running (`next dev`). Playwright comes from the machine (`require("playwright")`).
import { mkdir, writeFile } from "node:fs/promises"
import { createRequire } from "node:module"
import path from "node:path"

const require = createRequire(import.meta.url)
const { chromium } = require("playwright")

const args = process.argv.slice(2)
const arg = (name, fallback) => {
  const i = args.indexOf(`--${name}`)
  return i >= 0 ? args[i + 1] : fallback
}
const base = arg("url", "http://localhost:3000")
const out = path.resolve(arg("out", "boards-out"))
const scale = Number(arg("scale", "2"))
const onlyArea = arg("area")
const only = arg("only")?.split(",")
const locale = arg("locale", "en")

const VIEWPORTS = [
  { device: "desktop", width: 1440, height: 900 },
  { device: "phone", width: 390, height: 844 },
]
const THEMES = ["light", "dark"]

const browser = await chromium.launch()
const index = await browser.newPage()
await index.goto(`${base}/${locale}/boards`, { waitUntil: "networkidle" })
// The index lists every entry; the manifest comes from the same registry through the page's data attribute.
const manifest = await index.evaluate(() => JSON.parse(document.querySelector("[data-boards-manifest]")?.textContent ?? "[]"))
await index.close()

for (const area of manifest) {
  if (onlyArea && area.key !== onlyArea) continue
  const dir = path.join(out, area.key)
  await mkdir(dir, { recursive: true })
  for (const theme of THEMES) {
    for (const vp of VIEWPORTS) {
      const context = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        deviceScaleFactor: scale,
        colorScheme: theme,
        reducedMotion: "reduce",
      })
      // The boards show the app, not the framework: no development indicator in the corner.
      await context.addInitScript(() => {
        addEventListener("DOMContentLoaded", () => {
          const style = document.createElement("style")
          style.textContent = "nextjs-portal{display:none!important}"
          document.head.append(style)
        })
      })
      const page = await context.newPage()
      for (const entry of area.entries) {
        if (only && !only.includes(entry.id)) continue
        for (const state of entry.states) {
          await page.goto(`${base}/${locale}/boards/${entry.id}?state=${state}`, { waitUntil: "networkidle" })
          await page.evaluate(() => document.fonts.ready)
          await page.waitForTimeout(250)
          const file = path.join(dir, `${entry.id}-${state}-${vp.device}-${theme}.png`)
          await page.screenshot({ path: file })
          console.log(path.relative(process.cwd(), file))
        }
      }
      await context.close()
    }
  }
  await writeFile(path.join(dir, "manifest.json"), JSON.stringify(area, null, 2))
}
await browser.close()
