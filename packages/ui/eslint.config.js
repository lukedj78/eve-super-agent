import { config } from "@eve-super-agent/eslint-config/react-internal"
import { designSystemConfig } from "@eve-super-agent/eslint-config/design-system"

/** @type {import("eslint").Linter.Config} */
export default [...config, ...designSystemConfig]