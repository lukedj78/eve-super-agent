import { describe, expect, it } from "vitest"

import { workAskOf, workOutcomeOf } from "../lib/chat/work-cards"

// The cards of the agent's own query and publication tools (E7, E9, P-8): what run_query and cms_publish send, field for
// field, draws the boards' cards.
describe("work cards from the agent's tools (E7, E9)", () => {
  const cost = { estimate: "no charge", rows: "4 rows", time: "about a second" }
  const sql = "SELECT week, sum(signups) AS signups FROM analytics.signups GROUP BY week"

  it("asks on the query card with what run_query takes, and answers with its chart and table", () => {
    const ask = workAskOf({
      ui: "query-cost",
      askedBy: "Alice",
      description: "It reads the weekly signups.",
      sql,
      cost,
      chart: { title: "Signups per week", description: "Last four weeks" },
    })
    expect(ask).toMatchObject({ ui: "query-cost", result: { askedBy: "Alice", sql, cost } })
    const outcome = workOutcomeOf({
      ok: true,
      ui: "analyst-answer",
      askedBy: "Alice",
      sql,
      cost: { ...cost, charged: "$0.00" },
      chart: {
        title: "Signups per week",
        description: "Last four weeks",
        bars: [
          { label: "W45", value: 160, display: "160" },
          { label: "W46", value: 171, display: "171" },
        ],
      },
      table: { head: ["week", "signups"], rows: [["W45", "160"], ["W46", "171"]] },
      rows: 2,
    })
    expect(outcome).toMatchObject({
      ui: "analyst-answer",
      result: { cost: { charged: "$0.00" }, table: { head: ["week", "signups"] } },
    })
  })

  it("asks on the publication card with what cms_publish takes, and says how it went", () => {
    const item = {
      draftId: "d1",
      title: "Introducing Acme Studio 2.0",
      kind: "entry",
      icon: "file-text",
      detail: "Blog post · version 1",
      change: "new",
    }
    expect(
      workAskOf({ ui: "publication", destination: "the Acme website", items: [item] })
    ).toMatchObject({ ui: "publication", destination: "the Acme website", items: [{ title: item.title }] })
    const shown = { ...item, draftId: undefined }
    expect(
      workOutcomeOf({
        ok: false,
        ui: "publication-result",
        items: [{ ...shown, result: "failed" }],
        decided: { by: "Alice", at: "10:42" },
        failure: '"Introducing Acme Studio 2.0" did not publish: The CMS refused publishing it: the slug is taken.',
      })
    ).toMatchObject({ ui: "publication-result", decided: { by: "Alice" }, items: [{ result: "failed" }] })
  })
})
