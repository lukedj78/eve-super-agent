import "server-only"

import { getAgentContext, getDb, schema } from "@eve-super-agent/db"
import { eq } from "drizzle-orm"

import type {
  AgentContext,
  ContextUses,
} from "@/components/screens/settings/g3-agent-context"
import { getSessionTenant } from "@/lib/session"

// What the agent context page reads (G3): the person's own details in the workspace the session is active in. Before
// the first save the form starts from their profile: their name and their sign-in address.

/** YYYY-MM-DD as the form writes it, DD/MM/YYYY. */
export const birthdayForForm = (iso: string) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  return match ? `${match[3]}/${match[2]}/${match[1]}` : iso
}

export async function getAgentContextPage(): Promise<{
  context: AgentContext
  uses: ContextUses
  firstVisit: boolean
}> {
  const tenant = await getSessionTenant()
  if (!tenant) throw new Error("Not signed in")
  const db = getDb()
  const [record, [me]] = await Promise.all([
    getAgentContext(db, tenant.organizationId, tenant.userId),
    db
      .select({ name: schema.user.name, email: schema.user.email })
      .from(schema.user)
      .where(eq(schema.user.id, tenant.userId))
      .limit(1),
  ])
  const details = record?.details
  const filled =
    !!details && Object.values(details).some((value) => value.trim() !== "")
  return {
    context: {
      agentName: details?.agentName ?? "",
      yourName: filled ? details!.yourName : (me?.name ?? ""),
      about: details?.about ?? "",
      email: filled ? details!.email : (me?.email ?? ""),
      phone: details?.phone ?? "",
      address: details?.address ?? "",
      birthday: birthdayForForm(details?.birthday ?? ""),
    },
    uses: record?.uses ?? { address: false, birthday: false, learn: true },
    firstVisit: !filled,
  }
}
