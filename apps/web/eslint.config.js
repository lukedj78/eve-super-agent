import { nextJsConfig } from "@eve-super-agent/eslint-config/next-js"
import { designSystemConfig } from "@eve-super-agent/eslint-config/design-system"

/** @type {import("eslint").Linter.Config} */
export default [...nextJsConfig, ...designSystemConfig]