// A throwaway Postgres for development with no account: PGlite (Postgres in WebAssembly) behind a TCP socket, the real
// migrations applied. Data lives in .pglite/ (ignored by git) so it survives a restart.
//   pnpm --filter @eve-super-agent/db db:dev-server
//   DATABASE_URL=postgres://postgres:postgres@localhost:5433/postgres pnpm dev:web
import { readdirSync, readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { PGLiteSocketServer } from "@electric-sql/pglite-socket"

import { createPglite } from "../src/pglite.ts"

const port = Number(process.env.PORT ?? 5433)
const db = await createPglite(
  fileURLToPath(new URL("../.pglite", import.meta.url))
)

const folder = new URL("../migrations/", import.meta.url)
await db.exec(
  "create table if not exists dev_migrations (name text primary key)"
)
for (const file of readdirSync(folder)
  .filter((f) => f.endsWith(".sql"))
  .sort()) {
  const done = await db.query("select 1 from dev_migrations where name = $1", [
    file,
  ])
  if (done.rows.length) continue
  for (const statement of readFileSync(new URL(file, folder), "utf8").split(
    "--> statement-breakpoint"
  )) {
    await db.exec(statement)
  }
  await db.query("insert into dev_migrations (name) values ($1)", [file])
  console.log(`applied ${file}`)
}

// More than one connection: the app's pool (max 5) reads in parallel; PGlite queues them on its one engine.
const server = new PGLiteSocketServer({
  db,
  port,
  host: "127.0.0.1",
  maxConnections: 10,
})
await server.start()
console.log(
  `Postgres (PGlite) on postgres://postgres:postgres@127.0.0.1:${port}/postgres`
)
