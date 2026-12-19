import { defineCapability } from "../lib/define.ts"

// The analyst module (H2): off until an owner or admin turns it on for the workspace. Its tools live with the agent
// (apps/agent/agent/tools/estimate_query.ts, run_query.ts), offered only when this module is on and a warehouse is
// connected (EVE_WAREHOUSE); its evals in ./evals, run by `pnpm --filter @eve-super-agent/agent eval` (T-20).
export default defineCapability({
  id: "analyst",
  instructions:
    "The Data analyst module is on: you may answer questions from the tables documented in the data catalogue, with read-only queries planned with estimate_query and run with run_query, within each table’s access. A table set to ask first, a query over the free limit and a query in a shared conversation ask the person on the query card.",
  evalTarget: 90,
  tools: {},
})
