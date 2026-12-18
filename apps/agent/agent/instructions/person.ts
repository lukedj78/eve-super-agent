import { defineDynamic, defineInstructions } from "eve/instructions"

import {
  personContext,
  personContextText,
  personWorkstreams,
  privateCaller,
} from "../lib/person-context"

// The person's agent context (G3) and their ongoing work (F11), read before each answer in a private conversation. A
// user-role message, so it joins the conversation only when its text changes and the prompt stays cached. Never in a
// channel, where other people read the reply.
export default defineDynamic(async (ctx) => {
  const caller = privateCaller(ctx)
  if (!caller) return null
  const [context, workstreams] = await Promise.all([
    personContext(ctx, caller),
    personWorkstreams(ctx, caller),
  ])
  const content = personContextText(context, workstreams)
  if (!content) return null
  return defineInstructions({ content, role: "user" })
})
