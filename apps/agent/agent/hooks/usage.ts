import { defineHook } from "eve/hooks"

import {
  chatChannelOf,
  firstWords,
  messagesSent,
  sessionUsage,
} from "../lib/usage"

// Each conversation's usage (B4, B17): once a turn settles, its session's tokens and cost so far go on the person's
// conversation, so All conversations shows them. A channel's conversation the web never saw is added with its channel
// and first words. Only a person's own conversations: a session run for the workspace has nobody to show it to.

export default defineHook({
  events: {
    async "turn.settled"(_event, ctx) {
      const caller = ctx.session.auth.current
      const tenantId = caller?.attributes.tenantId
      if (
        !process.env.DATABASE_URL ||
        caller?.principalType !== "user" ||
        typeof tenantId !== "string"
      )
        return
      const channel = chatChannelOf(caller.attributes.channel)
      if (!channel) return
      const used = sessionUsage(ctx.view)
      try {
        const { getDb, recordChatUsage } = await import("@eve-super-agent/db")
        await recordChatUsage(
          getDb(),
          tenantId,
          caller.principalId,
          ctx.session.id,
          {
            channel,
            title: channel === "web" ? "" : firstWords(ctx.view),
            tokens: used.tokens,
            costMicros: used.costMicros,
            // The web and the Slack channel count their own messages.
            ...(channel === "web" || channel === "slack"
              ? {}
              : { messages: messagesSent(ctx.view) }),
          }
        )
      } catch (error) {
        // A conversation that misses its figures is better than a turn that fails.
        console.error("usage: could not record the conversation's usage", error)
      }
    },
  },
})
