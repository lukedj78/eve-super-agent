// Read-only: which migrations are applied, and which tables exist. `pnpm --filter @eve-super-agent/db db:status`.
import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import pg from "pg"

import { verifiedSsl } from "./ssl.ts"

const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL
if (!url) {
  console.error("DATABASE_URL_UNPOOLED (or DATABASE_URL) is not set")
  process.exit(1)
}
const journal = JSON.parse(
  readFileSync(fileURLToPath(new URL("../migrations/meta/_journal.json", import.meta.url)), "utf8"),
) as { entries: { tag: string }[] }
const pool = new pg.Pool({ connectionString: verifiedSsl(url), max: 1 })
try {
  const applied = await pool
    .query<{ count: string }>(`select count(*)::text as count from drizzle.__drizzle_migrations`)
    .then((r) => Number(r.rows[0]?.count ?? 0))
    .catch(() => 0)
  const pending = journal.entries.length - applied
  console.log(`${applied} applied, ${pending} pending (${journal.entries.map((e) => e.tag).join(", ")})`)
  process.exitCode = pending > 0 ? 1 : 0
} finally {
  await pool.end()
}
