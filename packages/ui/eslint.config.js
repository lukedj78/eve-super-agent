import { config } from "@eve-super-agent/eslint-config/react-internal"
import { designSystemConfig } from "@eve-super-agent/eslint-config/design-system"

/** @type {import("eslint").Linter.Config[]} */
export default [
  ...config,
  ...designSystemConfig,
  {
    // Code installed from the ui-agent registry: its own conventions for `any` and `_`-prefixed
    // parameters stay as published, so an update is a plain diff.
    files: ["src/**/*.{ts,tsx}"],
    linterOptions: { reportUnusedDisableDirectives: "off" },
    rules: {
      "@typescript-eslint/no-explicit-any": "off",
      "@typescript-eslint/no-unused-vars": ["warn", { argsIgnorePattern: "^_" }],
    },
  },
]
