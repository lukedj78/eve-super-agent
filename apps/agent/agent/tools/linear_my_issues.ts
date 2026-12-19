import { defineDynamic, defineTool } from "eve/tools"
import { z } from "zod"

import {
  apiBase,
  callService,
  connectedCaller,
  fenceService,
  serviceFailure,
} from "../lib/connections"
import { askFor } from "../lib/approval-policy"

const QUERY = `query {
  viewer {
    assignedIssues(first: 25, filter: { state: { type: { nin: ["completed", "canceled"] } } }) {
      nodes { identifier title url priorityLabel dueDate state { name } }
    }
  }
}`

type Issue = {
  identifier?: string
  title?: string
  url?: string
  priorityLabel?: string
  dueDate?: string | null
  state?: { name?: string }
}

// The person's own Linear (G2), read only: the open issues assigned to them.
export default defineDynamic(async (ctx) => {
  const caller = await connectedCaller(ctx, "linear", "linear_my_issues")
  if (!caller) return null
  return defineTool({
    // It only reads, with the person's own account: the workspace's rule for reading decides (on its own by default).
    approval: askFor("read"),
    description:
      "List the open Linear issues assigned to the person, with their state, priority and due date.",
    inputSchema: z.object({}),
    async execute() {
      try {
        const answer = (await callService(
          caller,
          "linear",
          `${apiBase.linear()}/graphql`,
          { body: { query: QUERY } }
        )) as {
          data?: { viewer?: { assignedIssues?: { nodes?: Issue[] } } }
        }
        const issues = (answer.data?.viewer?.assignedIssues?.nodes ?? []).map(
          (issue) => ({
            id: issue.identifier ?? "",
            title: issue.title ?? "",
            state: issue.state?.name ?? "",
            priority: issue.priorityLabel ?? "",
            due: issue.dueDate ?? "",
            link: issue.url ?? "",
          })
        )
        return { ok: true, count: issues.length, issues: fenceService(issues) }
      } catch (error) {
        return serviceFailure(error)
      }
    },
  })
})
