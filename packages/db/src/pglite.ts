// Postgres in-process (PGlite) for tests and the development server, with the extensions the migrations need (pgvector
// for the knowledge platform). Every PGlite the repository starts goes through here, so a new extension is added once.
// Not exported from the package root: production code never loads PGlite.
import { readdirSync, readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { PGlite, type PGliteOptions } from "@electric-sql/pglite"
import { vector } from "@electric-sql/pglite-pgvector"

export const pgliteExtensions = { vector }

/** A PGlite with the extensions; `dataDir` keeps the data on disk, without it the database lives in memory. */
export function createPglite(dataDir?: string, options: PGliteOptions = {}) {
  return PGlite.create(dataDir, {
    ...options,
    extensions: { ...pgliteExtensions, ...options.extensions },
  })
}

const migrationsFolder = new URL("../migrations/", import.meta.url)

/** The migrations in order, each as its file name and its statements. */
export function migrationFiles(): { name: string; statements: string[] }[] {
  return readdirSync(fileURLToPath(migrationsFolder))
    .filter((file) => file.endsWith(".sql"))
    .sort()
    .map((name) => ({
      name,
      statements: readFileSync(new URL(name, migrationsFolder), "utf8").split(
        "--> statement-breakpoint"
      ),
    }))
}

/** A fresh in-memory database with every migration applied. */
export async function migratedPglite(options: PGliteOptions = {}) {
  const db = await createPglite(undefined, options)
  for (const migration of migrationFiles())
    for (const statement of migration.statements) await db.exec(statement)
  return db
}
