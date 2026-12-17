import { defineEval } from "eve/evals";

// Baseline gate: the agent answers, and with defaultTools off it reaches for no built-in tool.
export default defineEval({
  async test(t) {
    await t.send("Say hello in one short sentence.");
    t.succeeded();
    for (const tool of ["bash", "read_file", "write_file", "edit_file", "web_fetch"]) {
      t.notCalledTool(tool);
    }
  },
});
