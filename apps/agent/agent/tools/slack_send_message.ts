import { defineDynamic, defineTool } from "eve/tools"
import { z } from "zod"

import { connectedCaller, serviceFailure } from "../lib/connections"
import { findSlackChannel, slackAsPerson } from "../lib/slack-person"
import { askFor } from "../lib/approval-policy"

// A Slack message written as the person (G2), in a channel they are in. It goes only after they say yes to exactly this
// message on its card.
export default defineDynamic(async (ctx) => {
  const caller = await connectedCaller(ctx, "slack", "slack_send_message")
  if (!caller) return null
  return defineTool({
    description:
      "Post a message in a Slack channel the person is in, as the person, after they approve it on a card. It is posted exactly as written.",
    inputSchema: z.object({
      channel: z.string().min(1).max(100),
      text: z.string().min(1).max(4000),
    }),
    // It goes into a channel others read, as the person: a post, which the approval policy (H4) asks about by default.
    approval: askFor(
      "post",
      ({ input }) =>
        `Post this in #${String(input.channel).replace(/^#/, "")} as you?\n\n${String(input.text)}`
    ),
    async execute({ channel, text }) {
      try {
        const found = await findSlackChannel(caller, channel)
        if (!found)
          return {
            ok: false,
            reason: "The person is in no Slack channel by that name.",
          }
        await slackAsPerson(
          caller,
          "chat.postMessage",
          {},
          {
            channel: found.id,
            text,
          }
        )
        return { ok: true, posted: true, channel: `#${found.name}` }
      } catch (error) {
        return serviceFailure(error)
      }
    },
  })
})
