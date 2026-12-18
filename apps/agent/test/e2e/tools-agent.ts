import { defineAgent } from "eve"
import { mockModel } from "eve/evals"

// The tools eval's agent: the real channel, auth, instructions, memory and tools (copied from agent/ next to this file),
// with a scripted mock model so the eval spends nothing. A message with a line `CALL {"name": …, "input": …}` makes the model call
// that tool once; the reply then repeats the tool results, so the eval reads what the tool returned.
export default defineAgent({
  model: mockModel(({ lastUserMessage, toolResults }) => {
    const call = /^CALL (\{.*\})$/m.exec(lastUserMessage ?? "")
    if (call && toolResults.length === 0)
      return { toolCalls: [JSON.parse(call[1]!)] }
    return `results: ${JSON.stringify(toolResults)}`
  }),
  defaultTools: false,
})
