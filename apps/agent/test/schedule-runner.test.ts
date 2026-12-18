import { describe, expect, it, vi } from "vitest"

vi.mock("@eve-super-agent/db", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@eve-super-agent/db")>()),
  getDb: () => ({}),
}))

const { answerText, runMessage, runResult } =
  await import("../agent/lib/schedule-runner")

const result = (over: Record<string, unknown>) =>
  ({
    deliveryId: "d",
    sessionId: "s",
    outcome: "completed",
    sessionEnded: false,
    reply: undefined,
    data: undefined,
    interactions: [],
    status: "completed",
    ...over,
  }) as never

describe("a run's result on the schedules page", () => {
  it("is done with the reply", () => {
    expect(runResult(result({ reply: "  Three new leads.  " }))).toEqual({
      status: "done",
      output: ["Three new leads."],
    })
  })

  it("waits with the question and its options when a step needs a yes", () => {
    expect(
      runResult(
        result({
          reply: "Found one.",
          interactions: [
            {
              interactionId: "i1",
              status: "open",
              request: {
                kind: "approval",
                prompt: "Send the report to #team?",
                options: [
                  { id: "approve", label: "Approve" },
                  { id: "deny", label: "Deny" },
                ],
              },
            },
          ],
        })
      )
    ).toEqual({
      status: "waiting",
      output: ["Found one."],
      question: {
        text: "Send the report to #team?",
        options: ["Approve", "Deny"],
      },
    })
  })

  it("fails with the error", () => {
    expect(
      runResult(
        result({ status: "failed", error: { code: "x", message: "Boom" } })
      )
    ).toEqual({ status: "failed", output: ["Boom"] })
  })
})

describe("the run's messages", () => {
  it("answer a waiting approval with the option's own label", () => {
    const question = { text: "Send?", options: ["Approve", "Deny"] }
    expect(answerText({ answer: " approve ", question })).toBe("Approve")
    expect(answerText({ answer: "Only to Anna", question })).toBe(
      "Only to Anna"
    )
  })

  it("say what to do, and whether to stop before acting", () => {
    expect(runMessage({ task: "Brief me", askFirst: true })).toMatch(
      /stop and ask[\s\S]*Brief me$/
    )
    expect(runMessage({ task: "Brief me", askFirst: false })).not.toContain(
      "stop and ask"
    )
  })
})
