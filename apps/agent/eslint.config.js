import { config } from "@eve-super-agent/eslint-config/base"

/** @type {import("eslint").Linter.Config[]} */
export default [
  ...config,
  {
    // guards.ts is copied verbatim from dev-flow: its sanitiser matches control characters on purpose.
    files: ["agent/lib/guards.ts"],
    rules: { "no-control-regex": "off" },
  },
  { ignores: [".eve/**", ".output/**", ".nitro/**", ".isolation/**"] },
]
