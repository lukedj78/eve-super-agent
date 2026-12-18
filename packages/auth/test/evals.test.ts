import {
  evalModule,
  finishEvalRun,
  getEvalOverview,
  recordEvalResult,
  startEvalRun,
  type EvalVerdict,
} from "@eve-super-agent/db"
import { beforeAll, describe, expect, it } from "vitest"

import { setup } from "./helpers.ts"

// Evals per module (H11): runs recorded by the `eve eval` reporter, scored per module against its target, the change
// since the run before, the failing evals of the latest run, and a run under way shown as progress.

type Ctx = Awaited<ReturnType<typeof setup>>
let ctx: Ctx

beforeAll(async () => {
  ctx = await setup()
})

async function run(results: [string, EvalVerdict][], finish = true) {
  const id = await startEvalRun(ctx.db, {
    total: results.length,
    target: "local",
  })
  for (const [evalId, verdict] of results)
    await recordEvalResult(ctx.db, id, { evalId, verdict })
  if (finish) await finishEvalRun(ctx.db, id)
  return id
}

describe("evals", () => {
  it("names the module from the eval's first folder", () => {
    expect(evalModule("knowledge/cites-sources")).toBe("knowledge")
    expect(evalModule("browser/login/approval")).toBe("browser")
    expect(evalModule("smoke")).toBe("chat")
    expect(evalModule("unknown/thing")).toBe("chat")
  })

  it("shows nothing before the first run", async () => {
    expect(await getEvalOverview(ctx.db)).toMatchObject({
      latest: null,
      modules: [],
      running: null,
    })
  })

  it("scores the latest run per module, with the change since the one before", async () => {
    await run([
      ["smoke", "passed"],
      ["knowledge/a", "failed"],
      ["knowledge/b", "passed"],
    ])
    await new Promise((resolve) => setTimeout(resolve, 5))
    await run([
      ["smoke", "passed"],
      ["knowledge/a", "passed"],
      ["knowledge/b", "passed"],
      ["browser/login", "scored"],
      ["browser/skip", "skipped"],
    ])
    const overview = await getEvalOverview(ctx.db)
    expect(overview.latest).toMatchObject({
      cases: 4,
      passRate: 75,
      failing: 1,
      change: 8,
    })
    expect(
      overview.modules.map((m) => [m.module, m.passRate, m.change, m.cases])
    ).toEqual([
      ["chat", 100, 0, 1],
      ["knowledge", 100, 50, 2],
      ["browser", 0, 0, 1],
    ])
    expect(overview.failing).toEqual([
      { evalId: "browser/login", module: "browser", verdict: "scored" },
    ])
    expect(overview.earlier).toHaveLength(1)
  })

  it("shows a run under way as progress over the last finished one", async () => {
    await new Promise((resolve) => setTimeout(resolve, 5))
    await run(
      [
        ["smoke", "passed"],
        ["knowledge/a", "failed"],
      ],
      false
    )
    const overview = await getEvalOverview(ctx.db)
    expect(overview.running).toEqual({ done: 2, total: 2 })
    expect(overview.latest?.passRate).toBe(75)
  })
})
