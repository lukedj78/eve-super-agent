import { linearChannel } from "eve/channels/linear"

import { channelWorkspace, memberAuth } from "../lib/channels/people"

// Linear (I6). Delegated an issue or mentioned in one, Eve works in the issue's own Agent Session: a thought with its
// plan, an action for each step as it goes (read, found, edited, tested), and the one step that needs a person (opening
// the pull request) as an elicitation in the issue, answered there. eve's Linear channel already posts each of these;
// here is who it answers: only a member of the Eve workspace that installed the app in that Linear organization (H7),
// found by the email Linear holds for the person who delegated or replied, and as them. The app's token and webhook
// secret come from the server (LINEAR_AGENT_ACCESS_TOKEN, LINEAR_WEBHOOK_SECRET): eve's channel acts with one token, so
// a deployment serves one Linear organization until the token can be chosen per organization.

const PLAN = [
  "You were given this Linear issue. Start with a one-line plan, then work step by step.",
  "Ask for approval before the step that needs a person, such as opening the pull request.",
].join(" ")

export default linearChannel({
  ...(process.env.LINEAR_API_BASE_URL
    ? { api: { apiBaseUrl: process.env.LINEAR_API_BASE_URL } }
    : {}),
  async onAgentSession(_ctx, event) {
    if (event.action !== "created" && event.action !== "prompted") return null
    const organizationId = await channelWorkspace(
      "linear",
      event.organizationId ?? event.agentSession.organizationId
    )
    if (!organizationId) return null
    // A reply is the replier's; a new session is the person who delegated it.
    const person =
      event.action === "prompted"
        ? (event.agentActivity?.user ?? event.agentSession.creator)
        : event.agentSession.creator
    const auth = await memberAuth({
      channel: "linear",
      organizationId,
      email: person?.email,
      via: {
        linear_user: person?.id ?? "",
        linear_issue: event.agentSession.issue?.identifier ?? "",
      },
    })
    if (!auth) return null
    return event.action === "created" ? { auth, context: [PLAN] } : { auth }
  },
})
