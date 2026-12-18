import { defineDynamic, defineTool } from "eve/tools"
import { always } from "eve/tools/approval"
import { z } from "zod"

import {
  connectedCaller,
  personSaysYes,
  serviceFailure,
} from "../lib/connections"
import { findSlackChannel, slackAsPerson } from "../lib/slack-person"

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
    approval: {
      request: always(),
      prompt: ({ input }) =>
        `Post this in ${input.channel.startsWith("#") ? input.channel : `#${input.channel}`} as you?\n\n${input.text}`,
      response: personSaysYes(caller),
    },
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
