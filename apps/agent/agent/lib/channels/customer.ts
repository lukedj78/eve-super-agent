import type { SessionAuthContext } from "eve/context"

import { workspaceAuth } from "./people"

// The customer's chat (I9): who a customer session is. A customer is nobody in the workspace: the session runs as the
// workspace's customer channel for one conversation (a support case), so member tools refuse it (`tenantCaller` takes
// only a person) and the customer tools read only that conversation's customer.

export type CustomerCase = { organizationId: string; caseId: string }

/** The auth of a customer's conversation. */
export function customerAuth(input: CustomerCase): SessionAuthContext {
  return workspaceAuth({
    channel: "customer",
    organizationId: input.organizationId,
    who: input.caseId,
    via: { support_case: input.caseId },
  })
}

/** The conversation a session answers, when it is a customer's; null for anyone else. */
export function customerCaseOf(ctx: {
  session: { auth: { current: SessionAuthContext | null } }
}): CustomerCase | null {
  const caller = ctx.session.auth.current
  const { tenantId, channel, support_case: caseId } = caller?.attributes ?? {}
  if (
    caller?.principalType !== "service" ||
    channel !== "customer" ||
    typeof tenantId !== "string" ||
    typeof caseId !== "string" ||
    caller.principalId !== `customer:${caseId}`
  )
    return null
  return { organizationId: tenantId, caseId }
}
