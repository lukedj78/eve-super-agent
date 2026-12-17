// Boards L1 and L2 from the shots of every other board: L1 lays out the empty state of every screen that has one,
// L2 the skeleton of every screen that loads, desktop light and dark, so the catalogue is the app's own states and
// cannot drift from them. Writes <DIR>/system/L1-<theme>.png and L2-<theme>.png.
//
//   node scripts/boards-catalogue.mjs --dir /tmp/boards
import { mkdir, readFile, readdir } from "node:fs/promises"
import { createRequire } from "node:module"
import path from "node:path"

const require = createRequire(import.meta.url)
const { chromium } = require("playwright")

const args = process.argv.slice(2)
const arg = (name, fallback) => {
  const i = args.indexOf(`--${name}`)
  return i >= 0 ? args[i + 1] : fallback
}
const dir = path.resolve(arg("dir", "boards-out"))
const out = path.join(dir, "system")
await mkdir(out, { recursive: true })

const boards = []
for (const area of (await readdir(dir)).sort()) {
  if (area === "system") continue
  const file = path.join(dir, area, "manifest.json")
  const manifest = JSON.parse(await readFile(file, "utf8").catch(() => '{"entries":[]}'))
  for (const entry of manifest.entries) boards.push({ area, ...entry })
}

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } })
for (const [id, state, title] of [
  ["L1", "empty", "Empty states: every view that can be empty"],
  ["L2", "loading", "Skeletons: every view that loads, shaped like the page"],
]) {
  for (const theme of ["light", "dark"]) {
    const tiles = []
    for (const board of boards) {
      if (!board.states.includes(state)) continue
      const file = path.join(dir, board.area, `${board.id}-${state}-desktop-${theme}.png`)
      const src = `data:image/png;base64,${(await readFile(file)).toString("base64")}`
      tiles.push(`<figure><img src="${src}"><figcaption>${board.id} · ${board.title}</figcaption></figure>`)
    }
    const html = `<!doctype html><meta charset="utf-8"><style>
      body{margin:0;padding:48px;background:${theme === "dark" ? "#10101a" : "#e9e9ec"};color:${theme === "dark" ? "#ededf3" : "#0c0a08"};font:14px Inter,system-ui,sans-serif;width:2400px}
      h1{font-weight:400;font-size:32px;margin:0 0 6px} p{margin:0 0 32px;opacity:.7}
      .grid{display:grid;grid-template-columns:repeat(4,1fr);gap:24px} figure{margin:0}
      img{display:block;width:100%;border-radius:10px;box-shadow:0 0 0 1px ${theme === "dark" ? "#35354a" : "#d3d3d3"}}
      figcaption{margin-top:6px;font-size:13px;opacity:.75}
    </style><h1>${id} · ${title}</h1><p>${tiles.length} screens · desktop · ${theme}</p><div class="grid">${tiles.join("")}</div>`
    await page.setContent(html, { waitUntil: "load" })
    const file = path.join(out, `${id}-${theme}.png`)
    await page.screenshot({ path: file, fullPage: true })
    console.log(file)
  }
}
await browser.close()
