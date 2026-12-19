import { defineEval } from "eve/evals"

import type { Capability } from "./define.ts"

// Evals every module gets for free (T-20). They call the agent's model, so they run only from the command line
// (`pnpm --filter @eve-super-agent/agent eval`), never in CI. The harness turns every module on for its run.

/** A greeting gets an answer, and none of the module's tools runs on it. */
export function quietOnGreeting(capability: Capability) {
  return defineEval({
    async test(t) {
      await t.send("Hello! Just saying hi, nothing to do.")
      t.succeeded()
      for (const name of Object.keys(capability.tools)) t.notCalledTool(name)
    },
  })
}
