import { defineAgent } from "eve"
import { mockModel } from "eve/evals"

// The isolation eval's agent: the real channel, auth and dynamic instructions (copied from agent/ next to this file),
// with a mock model in place of the workspace's choice, so the eval spends nothing. The reply repeats every user-role
// message the model received, the workspace's own instruction included, which makes what reached the model visible to
// the eval.
export default defineAgent({
  model: mockModel(({ userMessages }) => `seen: ${userMessages.join(" || ")}`),
  defaultTools: false,
})
