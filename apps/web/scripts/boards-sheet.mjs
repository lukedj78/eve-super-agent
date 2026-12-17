// Lays the screenshots of boards-shot.mjs out as one sheet per screen: the states side by side, desktop then phone,
// light then dark. Writes <DIR>/<area>/sheets/<ID>.png (and keeps the single shots).
//
//   node scripts/boards-sheet.mjs --dir /tmp/boards [--area work]
import { readFile, readdir, mkdir } from "node:fs/promises"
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
const onlyArea = arg("area")

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 })
for (const areaKey of await readdir(dir)) {
  if (onlyArea && areaKey !== onlyArea) continue
  const manifest = JSON.parse(await readFile(path.join(dir, areaKey, "manifest.json"), "utf8"))
  await mkdir(path.join(dir, areaKey, "sheets"), { recursive: true })
  for (const entry of manifest.entries) {
    const shots = new Map()
    for (const state of entry.states)
      for (const device of ["desktop", "phone"])
        for (const theme of ["light", "dark"]) {
          const file = path.join(dir, areaKey, `${entry.id}-${state}-${device}-${theme}.png`)
          shots.set(`${state}-${device}-${theme}`, `data:image/png;base64,${(await readFile(file)).toString("base64")}`)
        }
    // Inline, as data URLs: a page set from a string may not read files.
    const img = (state, device, theme) =>
      `<figure><img src="${shots.get(`${state}-${device}-${theme}`)}" class="${device}"><figcaption>${state} · ${theme}</figcaption></figure>`
    const row = (device, theme) => `<div class="row">${entry.states.map((s) => img(s, device, theme)).join("")}</div>`
    const html = `<!doctype html><meta charset="utf-8"><style>
      body{margin:0;padding:40px;background:#e9e9ec;font:14px Inter,system-ui,sans-serif;color:#0c0a08;width:max-content}
      h1{font-weight:400;font-size:28px;margin:0 0 4px} p{margin:0 0 24px;color:#6d6c6b}
      .row{display:flex;gap:24px;margin-bottom:24px} figure{margin:0} figcaption{margin-top:6px;color:#6d6c6b;font-size:12px}
      img{display:block;border-radius:10px;box-shadow:0 0 0 1px #d3d3d3} img.desktop{width:720px} img.phone{width:300px}
    </style><h1>${entry.id} · ${entry.title}</h1><p>${entry.route}</p>
    ${row("desktop", "light")}${row("desktop", "dark")}<div class="row">${entry.states.map((s) => img(s, "phone", "light")).join("")}${entry.states.map((s) => img(s, "phone", "dark")).join("")}</div>`
    await page.setContent(html, { waitUntil: "load" })
    const file = path.join(dir, areaKey, "sheets", `${entry.id}.png`)
    await page.screenshot({ path: file, fullPage: true })
    console.log(file)
  }
}
await browser.close()
