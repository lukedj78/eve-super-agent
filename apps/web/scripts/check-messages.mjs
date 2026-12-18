// Fails when a literal translation key used in app code is missing from messages (en and it), or when en and it
// carry different keys. Mirrors i18n/request.ts: messages/<locale>.json plus messages/screens/<area>.<locale>.json
// under "Screens". Only literal keys are checked: `t("key")`, `t.rich("key")`, `t.raw("key")`, `t.has("key")` on a
// translator made by `useTranslations("NS")` / `getTranslations("NS")` / `getTranslations({ namespace: "NS" })`.
// Keys built at run time (`t(`a.${b}`)`) are out of reach and skipped.
import { readdirSync, readFileSync, statSync } from "node:fs"
import { dirname, join, relative } from "node:path"
import { fileURLToPath } from "node:url"

const web = join(dirname(fileURLToPath(import.meta.url)), "..")
const locales = ["en", "it"]
const skipDir = new Set(["node_modules", ".next", "scripts", "test"])

const read = (path) => JSON.parse(readFileSync(path, "utf8"))
const areas = [...readFileSync(join(web, "i18n/screens.ts"), "utf8").matchAll(/^\s+"([a-z]+)",$/gm)].map((m) => m[1])

const messages = Object.fromEntries(
  locales.map((locale) => {
    const base = read(join(web, `messages/${locale}.json`))
    const screens = Object.assign({}, ...areas.map((a) => read(join(web, `messages/screens/${a}.${locale}.json`))))
    return [locale, { ...base, Screens: { ...base.Screens, ...screens } }]
  }),
)

const flatten = (value, prefix = "", out = new Set()) => {
  if (value && typeof value === "object") {
    for (const [k, v] of Object.entries(value)) flatten(v, prefix ? `${prefix}.${k}` : k, out)
  } else out.add(prefix)
  return out
}
const flat = Object.fromEntries(locales.map((l) => [l, flatten(messages[l])]))
// A key is also fine when it names a branch (`t("group")` on an object is an error in next-intl, so leaves only).
const problems = []

for (const key of flat.en) if (!flat.it.has(key)) problems.push(`it is missing "${key}" (present in en)`)
for (const key of flat.it) if (!flat.en.has(key)) problems.push(`en is missing "${key}" (present in it)`)

const walk = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return skipDir.has(name) ? [] : walk(path)
    return /\.tsx?$/.test(name) ? [path] : []
  })

const make = /(?:const|let)\s+(\w+)\s*=\s*(?:await\s+)?(?:useTranslations|getTranslations)\(\s*(?:\{\s*(?:locale:[^,}]+,\s*)?namespace:\s*)?(?:"([\w.]+)")?/g
for (const file of ["app", "components", "lib", "hooks", "i18n"].flatMap((d) => {
  try {
    return walk(join(web, d))
  } catch {
    return []
  }
})) {
  const text = readFileSync(file, "utf8")
  const translators = new Map() // name -> Set of namespaces
  for (const m of text.matchAll(make)) {
    if (!translators.has(m[1])) translators.set(m[1], new Set())
    translators.get(m[1]).add(m[2] ?? "")
  }
  // `const [t, words] = await Promise.all([getTranslations("NS"), other()])`: the nth name takes the nth element.
  for (const m of text.matchAll(/const\s+\[([^\]]*)\]\s*=\s*await\s+Promise\.all\(\s*\[/g)) {
    const names = m[1].split(",").map((n) => n.trim())
    const elements = []
    let depth = 0
    let start = m.index + m[0].length
    for (let i = start; i < text.length; i++) {
      const c = text[i]
      if ("([{".includes(c)) depth++
      else if (")]}".includes(c)) {
        if (depth === 0) {
          elements.push(text.slice(start, i))
          break
        }
        depth--
      } else if (c === "," && depth === 0) {
        elements.push(text.slice(start, i))
        start = i + 1
      }
    }
    elements.forEach((el, i) => {
      const hit = /(?:useTranslations|getTranslations)\(\s*(?:\{\s*(?:locale:[^,}]+,\s*)?namespace:\s*)?(?:"([\w.]+)")?/.exec(el)
      if (!hit || !names[i]) return
      if (!translators.has(names[i])) translators.set(names[i], new Set())
      translators.get(names[i]).add(hit[1] ?? "")
    })
  }
  for (const [name, spaces] of translators) {
    const call = new RegExp(`(?<![\\w.])${name}(?:\\.(?:rich|raw|has|markup))?\\(\\s*"([\\w.-]+)"`, "g")
    for (const m of text.matchAll(call)) {
      const line = text.slice(0, m.index).split("\n").length
      // A name reused in one file for several namespaces: the key must exist in at least one.
      const found = [...spaces].some((ns) => locales.every((l) => flat[l].has(ns ? `${ns}.${m[1]}` : m[1])))
      if (!found) {
        const where = [...spaces].map((ns) => (ns ? `${ns}.${m[1]}` : m[1])).join(" | ")
        const missing = locales.filter((l) => ![...spaces].some((ns) => flat[l].has(ns ? `${ns}.${m[1]}` : m[1])))
        problems.push(`${relative(web, file)}:${line} ${where} missing in ${missing.join(", ")}`)
      }
    }
  }
}

if (problems.length) {
  console.error(`check-messages: ${problems.length} problem(s)\n` + problems.map((p) => `  ${p}`).join("\n"))
  process.exit(1)
}
console.log(`check-messages: ${flat.en.size} keys in en and it, every literal key used by the app exists.`)
