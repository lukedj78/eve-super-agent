import { globalIgnores } from "eslint/config"

import { nextJsConfig } from "@eve-super-agent/eslint-config/next-js"
import { designSystemConfig } from "@eve-super-agent/eslint-config/design-system"

/** @type {import("eslint").Linter.Config[]} */
export default [
  ...nextJsConfig,
  ...designSystemConfig,
  // Recorded exception (.workflow/meta.json stack_config.lint_exceptions): the ui-agent blocks
  // under components/blocks/ are installed as published, as reference demos. A screen that uses one
  // is built in app/ from the primitives and is linted in full; the demo stays untouched so a
  // registry update is a plain diff.
  globalIgnores(["components/blocks/**"]),
]
