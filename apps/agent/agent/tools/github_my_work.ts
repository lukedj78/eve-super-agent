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

const KINDS = {
  review: "is:open is:pr review-requested:@me",
  assigned: "is:open assignee:@me",
  mine: "is:open author:@me",
  mentioned: "is:open mentions:@me",
} as const

type Item = {
  title?: string
  html_url?: string
  number?: number
  repository_url?: string
  pull_request?: unknown
  updated_at?: string
}

// The person's own GitHub (G2), read only: the pull requests waiting for their review, and what is assigned to them,
// opened by them or mentions them, as their own account sees it.
export default defineDynamic(async (ctx) => {
  const caller = await connectedCaller(ctx, "github", "github_my_work")
  if (!caller) return null
  return defineTool({
    // It only reads, with the person's own account: the workspace's rule for reading decides (on its own by default).
    approval: askFor("read"),
    description:
      "List the person's open GitHub work, as their own account sees it: pull requests waiting for their review (review), issues and pull requests assigned to them (assigned), opened by them (mine) or mentioning them (mentioned).",
    inputSchema: z.object({
      kind: z.enum(["review", "assigned", "mine", "mentioned"]),
    }),
    async execute({ kind }) {
      try {
        const found = (await callService(
          caller,
          "github",
          `${apiBase.github()}/search/issues?${new URLSearchParams({ q: KINDS[kind], sort: "updated", per_page: "20" })}`,
          { headers: { accept: "application/vnd.github+json" } }
        )) as { items?: Item[] }
        const items = (found.items ?? []).map((item) => ({
          title: item.title ?? "",
          repo: (item.repository_url ?? "").split("/repos/")[1] ?? "",
          number: item.number,
          pullRequest: Boolean(item.pull_request),
          updated: item.updated_at ?? "",
          link: item.html_url ?? "",
        }))
        return { ok: true, count: items.length, items: fenceService(items) }
      } catch (error) {
        return serviceFailure(error)
      }
    },
  })
})
