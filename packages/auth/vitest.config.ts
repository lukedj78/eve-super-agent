import { defineConfig } from "vitest/config"

// Every test opens its own Postgres in WebAssembly (PGlite) and runs the migrations: the first of each file also compiles
// it, about a second on a laptop and over five, vitest's default limit, on a CI runner.
export default defineConfig({
  test: { include: ["test/**/*.test.ts"], testTimeout: 30_000 },
})
