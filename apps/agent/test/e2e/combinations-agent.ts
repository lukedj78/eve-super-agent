import { defineAgent } from "eve"
import { mockModel } from "eve/evals"

// The combinations eval's agent (M-12): the real channels, auth, instructions, memory and tools, with a scripted mock
// model so nothing is spent. On any channel, a message with a line `CALL {"name": …, "input": …}` makes the model call
// that tool once and then repeat what it returned; RECALL <word> says whether the memory Eve was given before the turn
// holds that word, and the line it is on; TOOLS lists the tools Eve was offered this turn. A team member's result is
// repeated as `task: …`. Anything else is echoed.
export default defineAgent({
  model: mockModel(({ lastUserMessage, messages, tools, toolResults }) => {
    // The person's last scripted line, and only this turn's tool results: a text thread is one session over many turns,
    // and an answer given on the web to an approval comes in as a message of its own after the call.
    // A team member's reply (a task's result, M-9) arrives as a message of its own once the call's receipt is answered:
    // say it as it came, so a test can read what the member did.
    const last = messages.at(-1)
    if (last && last.role !== "assistant" && /<\/task_result>/.test(last.text))
      return `task: ${last.text.replace(/\s+/g, " ").slice(-1500)}`
    // A team member's reply (M-9) is a task's result: it arrives after the call's receipt was answered, as a message of
    // its own. Say it as it came, so a test can read what the team did.
    const lastReply = messages
      .map((message) => /<\/task_result>/.test(message.text))
      .lastIndexOf(true)
    if (
      lastReply >
      messages.map((message) => message.role === "assistant").lastIndexOf(true)
    )
      return `task: ${messages[lastReply]!.text.replace(/\s+/g, " ").slice(0, 3000)}`
    const scripted = /^(CALL|RECALL|TOOLS)\b/m
    const lastAsk = messages
      .map((message) => message.role === "user" && scripted.test(message.text))
      .lastIndexOf(true)
    const asked = lastAsk >= 0 ? messages[lastAsk]!.text : ""
    const text =
      lastAsk >= 0 &&
      !messages
        .slice(lastAsk + 1)
        .some(
          (message) =>
            message.role === "assistant" && !/^\s*$/.test(message.text)
        )
        ? asked
        : (lastUserMessage ?? "")
    const turnTools = messages
      .slice(Math.max(lastAsk, 0) + 1)
      .filter((message) => message.role === "tool").length
    const results = turnTools ? toolResults.slice(-turnTools) : []
    const call = /^CALL (\{.*\})$/m.exec(text)
    if (call && results.length === 0)
      return { toolCalls: [JSON.parse(call[1]!)] }
    if (call) return `results: ${JSON.stringify(results)}`
    const recall = /^RECALL (\S+)/m.exec(text)
    if (recall) {
      // Memory comes as context messages of the turn; the person's own words and Eve's earlier answers are left out.
      const line = messages
        .filter((message) => message.role !== "assistant")
        .flatMap((message) => message.text.split("\n"))
        .find((line) => line.includes(recall[1]!) && !/RECALL|CALL /.test(line))
      return line ? `remembered: ${line.trim()}` : "remembered: nothing"
    }
    if (/^TOOLS\b/m.test(text))
      return `tools: ${tools
        .map((tool) => tool.name)
        .sort()
        .join(",")}`
    return `echo: ${text.slice(-80)}`
  }),
  defaultTools: false,
})
