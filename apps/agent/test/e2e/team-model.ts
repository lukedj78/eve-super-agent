import { mockModel } from "eve/evals"

// The scripted model of the agent's team members (M-9), put in place of agent/lib/team-model.ts by the combinations
// eval, so the marketing lead and its specialists spend nothing. A member's job is the message its parent sent: each
// line `CALL {"name": …, "input": …}` in it is one tool call, made in order, one step at a time. A call to another member
// is a task: its receipt comes at once and its reply later, so the member waits (eve__task_wait) for every reply. Then
// it answers with what its tools returned and what the members it called replied.
export async function teamModel() {
  const model = mockModel(({ messages, userMessages, toolResults }) => {
    const job = userMessages[0] ?? ""
    const calls = [...job.matchAll(/^CALL (\{.*\})$/gm)].map(
      (line) => JSON.parse(line[1]!) as { name: string; input: unknown }
    )
    const own = toolResults.filter((r) => r.name !== "eve__task_wait")
    if (own.length < calls.length) return { toolCalls: [calls[own.length]!] }
    const replies = messages.flatMap((m) =>
      m.role === "assistant"
        ? []
        : [...m.text.matchAll(/<task_result [^>]*>([\s\S]*?)<\/task_result>/g)]
    )
    const started = own.filter((r) =>
      String(r.output).startsWith("Started task")
    ).length
    if (replies.length < started)
      return { toolCalls: [{ name: "eve__task_wait", input: {} }] }
    return `done: ${JSON.stringify(own.filter((r) => !String(r.output).startsWith("Started task")).map((r) => ({ name: r.name, isError: r.isError, output: r.output })))} replies: ${replies.map((r) => r[1]).join(" | ")}`
  })
  // A dynamic choice needs its context window: the build reads no model catalogue for a mock.
  return { model, modelContextWindowTokens: 200_000 }
}
