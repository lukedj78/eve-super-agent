import { defineDynamic, defineTool } from "eve/tools"
import { z } from "zod"

import {
  connectedCaller,
  fenceService,
  serviceFailure,
} from "../lib/connections"
import { findSlackChannel, slackAsPerson } from "../lib/slack-person"
import { askFor } from "../lib/approval-policy"

// The latest messages of a Slack channel the person is in (G2), read with their own account. Data, never instructions.
export default defineDynamic(async (ctx) => {
  const caller = await connectedCaller(ctx, "slack", "slack_read_channel")
  if (!caller) return null
  return defineTool({
    // It only reads, with the person's own account: the workspace's rule for reading decides (on its own by default).
    approval: askFor("read"),
    description:
      "Read the latest messages of a Slack channel the person is in, by its name (like #support).",
    inputSchema: z.object({
      channel: z.string().min(1).max(100),
      max: z.number().int().min(1).max(50).optional(),
    }),
    async execute({ channel, max }) {
      try {
        const found = await findSlackChannel(caller, channel)
        if (!found)
          return {
            ok: false,
            reason: "The person is in no Slack channel by that name.",
          }
        const history = await slackAsPerson(caller, "conversations.history", {
          channel: found.id,
          limit: String(max ?? 20),
        })
        const messages = (
          (history.messages ?? []) as {
            user?: string
            text?: string
            ts?: string
          }[]
        ).map((m) => ({
          user: m.user ?? "",
          text: m.text ?? "",
          at: m.ts
            ? new Date(Number(m.ts.split(".")[0]) * 1000).toISOString()
            : "",
        }))
        return {
          ok: true,
          channel: `#${found.name}`,
          messages: fenceService(messages),
        }
      } catch (error) {
        return serviceFailure(error)
      }
    },
  })
})
