import { defineConfig } from "vitest/config"

// The cross-tenant isolation eval (T-14): builds and starts the agent, so it runs on its own, with Node 24 (eve's floor).
export default defineConfig({
  test: {
    include: ["test/e2e/**/*.e2e.ts"],
    testTimeout: 60_000,
    hookTimeout: 180_000,
    fileParallelism: false,
  },
})
