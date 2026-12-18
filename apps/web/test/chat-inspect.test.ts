import { describe, expect, it } from "vitest"

import { clock, inspectTurns, type StreamFact } from "../lib/chat/inspect"

const at = (ms: number) => ({
  at: new Date(1_800_000_000_000 + ms).toISOString(),
})

const turn: StreamFact[] = [
  { type: "turn.started", data: { turnId: "t1" }, meta: at(0) },
  {
    type: "model.started",
    data: { runId: "r1", modelId: "example-large", attempt: 1 },
    meta: at(10),
  },
  { type: "content.delta", data: { partId: "p0", delta: "Let" }, meta: at(20) },
  {
    type: "call.requested",
    data: {
      callId: "c1",
      capability: { kind: "tool", name: "search_orders" },
      input: { id: 4471 },
    },
    meta: at(410),
  },
  {
    type: "call.settled",
    data: { callId: "c1", outcome: "completed" },
    meta: at(622),
  },
  {
    type: "usage.recorded",
    data: {
      kind: "model",
      usage: {
        inputTokens: 900,
        outputTokens: 304,
        cacheReadTokens: 0,
        cacheWriteTokens: 0,
        costUsd: 0.004,
      },
    },
    meta: at(2000),
  },
  {
    type: "content.completed",
    data: {
      partId: "p1",
      kind: "text",
      phase: "reply",
      value: "The order was paid.",
    },
    meta: at(2210),
  },
  {
    type: "turn.settled",
    data: { turnId: "t1", outcome: "completed" },
    meta: at(3020),
  },
]

describe("stream inspector (B16)", () => {
  it("times a line from the turn's start", () => {
    expect(clock(0)).toBe("00:00.00")
    expect(clock(61_205)).toBe("01:01.20")
  })

  it("reads a turn's model, time, tokens, cost and events", () => {
    const inspection = inspectTurns(turn, "en", "—").get("t1")
    expect(inspection?.state).toBe("finished")
    expect(inspection?.figures).toMatchObject({
      runId: "t1",
      model: "example-large",
      latency: "3.0s",
      tokens: "1,204",
      cost: "$0.004",
    })
    expect(
      inspection?.figures.events.map((e) => `${e.at} ${e.kind} ${e.detail}`)
    ).toEqual([
      "00:00.00 start t1",
      "00:00.01 model example-large",
      '00:00.41 tool search_orders {"id":4471}',
      "00:00.62 result search_orders completed · 212 ms",
      "00:02.00 usage 900 in · 304 out",
      '00:02.21 text "The order was paid."',
      "00:03.02 finish completed",
    ])
  })

  it("keeps a turn streaming until it settles, and marks a failure", () => {
    const open = inspectTurns(turn.slice(0, 4), "en", "—").get("t1")
    expect(open?.state).toBe("streaming")
    expect(open?.figures.latency).toBe("—")
    expect(open?.figures.cost).toBe("—")

    const failed = inspectTurns(
      [
        ...turn.slice(0, 4),
        {
          type: "call.settled",
          data: {
            callId: "c1",
            outcome: "failed",
            error: { code: "x", message: "timed out" },
          },
          meta: at(10_000),
        },
        {
          type: "turn.settled",
          data: { turnId: "t1", outcome: "failed" },
          meta: at(11_400),
        },
      ],
      "en",
      "—"
    ).get("t1")
    expect(failed?.state).toBe("failed")
    expect(
      failed?.figures.events.filter((e) => e.failed).map((e) => e.detail)
    ).toEqual(["search_orders failed · timed out", "failed"])
  })

  it("keeps two turns apart", () => {
    const second = turn.map((fact) =>
      fact.type.startsWith("turn.")
        ? { ...fact, data: { ...(fact.data as object), turnId: "t2" } }
        : fact
    )
    const turns = inspectTurns([...turn, ...second], "en", "—")
    expect([...turns.keys()]).toEqual(["t1", "t2"])
    expect(turns.get("t2")?.figures.events).toHaveLength(7)
  })
})
