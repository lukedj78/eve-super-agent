import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres"
import pg from "pg"

import * as schema from "./schema/index.ts"
import { verifiedSsl } from "./ssl.ts"

export type Db = NodePgDatabase<typeof schema>

/**
 * One pool per process, on the standard Postgres driver (portable off Neon). `url` is DATABASE_URL, the pooled
 * connection the Neon integration sets on Vercel. Migrations use DATABASE_URL_UNPOOLED (see migrate.ts).
 */
export function createDb(url: string): Db & { $client: pg.Pool } {
  return drizzle({ client: new pg.Pool({ connectionString: verifiedSsl(url), max: 5 }), schema })
}

const g = globalThis as unknown as { __eveDb?: Db }

/** Lazy, HMR-safe singleton: the env is read and the pool opened on first use, never on import (`next build`). */
export function getDb(): Db {
  if (!g.__eveDb) {
    const url = process.env.DATABASE_URL
    if (!url) throw new Error("DATABASE_URL is not set: run `vercel env pull .env.local` (see .env.example)")
    g.__eveDb = createDb(url)
  }
  return g.__eveDb
}
