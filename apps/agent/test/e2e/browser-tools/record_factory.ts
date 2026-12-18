import {
  getDb,
  recordFactoryPullRequest,
  recordFactoryRun,
  recordFactoryThread,
  recordRepoSetup,
  onboardRepo,
} from "@eve-super-agent/db"
import { defineTool, type ToolContext } from "eve/tools"
import { z } from "zod"

// The tools are copied into the built agent's tools/ (apps/agent/test/e2e/stack.ts), so the caller is read here, as
// agent/lib/tenant.ts reads it: only from route auth, never from the model.
function caller(ctx: ToolContext) {
  const current = ctx.session.auth.current
  const tenantId = current?.attributes.tenantId
  if (current?.principalType !== "user" || typeof tenantId !== "string")
    throw new Error("An authenticated workspace member is required.")
  return { tenantId, userId: current.principalId }
}

// Records what the software factory did in the person's workspace, for the browser tests (E15, E16, E5): two repos
// (one set up, one whose setup failed), its pull requests, threads from GitHub and Slack this week and the week before,
// and two runs (one waiting for an answer, one stopped after a station failed). The agent's factory records them the
// same way (a separate step). The runs' ids come back, so a test opens them.
const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000)
const DAY = 24 * 60

export default defineTool({
  description: "Record example work of the software factory.",
  inputSchema: z.object({}),
  label: { start: () => "Recording factory work", complete: () => "Factory work recorded" },
  async execute(_input, ctx) {
    const { tenantId } = caller(ctx)
    const db = getDb()
    for (const name of ["acme/web", "acme/mobile"])
      await onboardRepo(db, tenantId, name, ago(10 * DAY)).catch(() => undefined)
    await recordRepoSetup(db, tenantId, "acme/web", { state: "active", setupPullRequest: 12 }, ago(9 * DAY))
    await recordRepoSetup(db, tenantId, "acme/mobile", { state: "failed", setupPullRequest: 3 }, ago(3 * DAY))
    const prs = [
      { number: 483, title: "Round prices in cents", state: "open" },
      { number: 479, title: "Add retry to the payment webhook", state: "merged" },
      { number: 477, title: "Fix the typo on the pricing page", state: "merged" },
      { number: 474, title: "Try a new date picker", state: "closed" },
    ] as const
    for (const [index, pr] of prs.entries())
      await recordFactoryPullRequest(db, tenantId, { repo: "acme/web", ...pr }, ago(30 + index * 600))

    await recordFactoryThread(
      db,
      tenantId,
      {
        source: "github",
        title: "#471 Prices round wrong on checkout",
        place: "acme/web",
        state: "answered",
        decision: "reproduce the bug, then open pull request #483",
        createdAt: ago(45),
        messages: [
          { author: "Maya Rossi", at: ago(45).toISOString(), text: "Totals show $19.00 instead of $19.99 when the cart has one item." },
          { author: "Eve", agent: true, at: ago(42).toISOString(), text: "Reproduced on the staging checkout: the price is rounded before the cents are added. I opened pull request #483 with a fix and a test." },
        ],
      },
      ago(42)
    )
    await recordFactoryThread(
      db,
      tenantId,
      {
        source: "slack",
        title: "Refund policy question from a customer who paid twice",
        place: "#support",
        state: "needs-reply",
        decision: "wait for a person: refunds need approval",
        createdAt: ago(20),
        messages: [
          { author: "Noah Bianchi", at: ago(20).toISOString(), text: "A customer paid twice for the annual plan. Can we refund one?" },
        ],
      },
      ago(20)
    )
    await recordFactoryThread(
      db,
      tenantId,
      {
        source: "slack",
        title: "Lunch order for Friday",
        place: "#random",
        state: "silent",
        decision: "stay silent: not about the code",
        createdAt: ago(8 * DAY),
        messages: [{ author: "Sara Neri", at: ago(8 * DAY).toISOString(), text: "Pizza or sushi?" }],
      },
      ago(8 * DAY)
    )

    const stations = (states: string[], results: (string | undefined)[]) =>
      (["classifier", "researcher", "analyst", "implementer", "reviewer"] as const).map((key, i) => ({
        key,
        state: states[i] as "done" | "running" | "waiting" | "asking" | "failed",
        ...(results[i] ? { result: results[i] } : {}),
      }))
    const asking = await recordFactoryRun(db, tenantId, {
      number: 2041,
      title: "Round prices in cents at checkout",
      source: "GitHub issue #471",
      status: "paused",
      startedAt: ago(4),
      stations: stations(
        ["done", "done", "asking", "waiting", "waiting"],
        ["Bug in pricing, medium", "3 files and 2 past fixes found", "Needs a rule for small prices"]
      ),
      steps: [
        { title: "Compared checkout totals with the order history", detail: "1,204 orders", status: "done" },
        { title: "Found 3 orders priced below $1.00", status: "done" },
        { title: "Waiting for your answer", status: "running" },
      ],
      question: { station: "analyst", text: "Should prices below $1.00 be allowed?" },
    })
    const failed = await recordFactoryRun(db, tenantId, {
      number: 2038,
      title: "Show the order total in the confirmation email",
      source: "GitHub issue #466",
      status: "failed",
      startedAt: ago(22),
      stations: stations(
        ["done", "done", "done", "failed", "waiting"],
        ["Feature, small", "2 files found", "Total missing from the template", "Tests failed twice"]
      ),
      steps: [
        { title: "Edited emails/confirmation.tsx", detail: "+6 −2", status: "done" },
        { title: "Ran the test suite", detail: "2 failed", status: "error" },
      ],
      failure: "The implementer's patch failed the tests twice, so the run stopped.",
    })
    return { asking, failed }
  },
})
