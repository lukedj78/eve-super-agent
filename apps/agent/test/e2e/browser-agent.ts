import { defineAgent } from "eve"
import { mockModel } from "eve/evals"

// The agent of the browser tests (apps/web/e2e): the real channel and auth (agent/), with a mock model that answers with the last
// message and some markdown, so a test can read its own words back and nothing is spent.
export default defineAgent({
  model: mockModel(
    ({ userMessages }) =>
      `You asked: ${userMessages.at(-1)}\n\n- **First** point\n- Second point\n\n\`\`\`ts\nconst answer = 42\n\`\`\``
  ),
  defaultTools: false,
})
