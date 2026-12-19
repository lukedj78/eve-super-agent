import { defineAgent } from "eve"
import { mockModel } from "eve/evals"

// The workspace-context eval's agent (P-8): the real agent with a scripted mock model, so nothing is spent.
// `CALL {"name": …, "input": …}` calls one tool and the reply repeats what the session's tools returned; `PROMPT` replies with the
// prompt the model was given, so the eval reads what Eve knew before answering; `TOOLS` lists the tools it was offered.
export default defineAgent({
  model: mockModel(({ lastUserMessage, messages, tools, toolResults }) => {
    const message = (lastUserMessage ?? "").trim()
    const call = /^CALL (\{.*\})$/s.exec(message)
    // A call once per message: after its result comes back, the reply.
    if (call && messages.at(-1)?.role !== "tool")
      return { toolCalls: [JSON.parse(call[1]!)] }
    if (message === "PROMPT")
      return `prompt: ${JSON.stringify(messages.map((m) => m.text))}`
    if (message === "TOOLS")
      return `tools: ${JSON.stringify(tools.map((t) => t.name))}`
    return `results: ${JSON.stringify(toolResults)}`
  }),
  defaultTools: false,
})
