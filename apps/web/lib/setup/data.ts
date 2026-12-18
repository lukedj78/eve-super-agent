import "server-only"

import { getDb, listIntegrations, schema } from "@eve-super-agent/db"
import { and, eq, inArray } from "drizzle-orm"
import { getFormatter, getTranslations } from "next-intl/server"
import { headers } from "next/headers"

import type {
  SetupFacts,
  SetupStep,
} from "@/components/screens/settings/g5-setup"
import { personTimeZone } from "@/lib/schedules/data"
import { isManager } from "@/lib/admin/audit"
import { getSessionTenant } from "@/lib/session"

// Setup (G5), for owners and admins: each step is checked on the server every time the page loads, from what Eve can
// see without asking anyone or anything outside: the sign-up mode and the app's address in its environment, and the
// GitHub and Slack connections the person made in Integrations (G2).

const REGIONS: Record<string, string> = {
  fra1: "Europe (Frankfurt)",
  cdg1: "Europe (Paris)",
  dub1: "Europe (Dublin)",
  lhr1: "Europe (London)",
  arn1: "Europe (Stockholm)",
  iad1: "US East (Washington)",
  cle1: "US East (Cleveland)",
  pdx1: "US West (Portland)",
  sfo1: "US West (San Francisco)",
  gru1: "South America (São Paulo)",
  hnd1: "Asia (Tokyo)",
  icn1: "Asia (Seoul)",
  sin1: "Asia (Singapore)",
  bom1: "Asia (Mumbai)",
  syd1: "Australia (Sydney)",
}

export type SetupPage = {
  steps: SetupStep[]
  facts: SetupFacts
  suggestion: string
}

/** G5 for the session's workspace; null for a member: the page is not theirs. */
export async function getSetupPage(
  now: Date = new Date()
): Promise<SetupPage | null> {
  const tenant = await getSessionTenant()
  if (!tenant) throw new Error("Not signed in")
  if (!isManager(tenant)) return null
  const db = getDb()
  const [connections, [workspace], admins, timeZone, format, t, request] =
    await Promise.all([
      listIntegrations(db, tenant.organizationId, tenant.userId),
      db
        .select({ name: schema.organization.name })
        .from(schema.organization)
        .where(eq(schema.organization.id, tenant.organizationId))
        .limit(1),
      db
        .select({ name: schema.user.name })
        .from(schema.member)
        .innerJoin(schema.user, eq(schema.user.id, schema.member.userId))
        .where(
          and(
            eq(schema.member.organizationId, tenant.organizationId),
            inArray(schema.member.role, ["owner", "admin"])
          )
        ),
      personTimeZone(tenant.userId),
      getFormatter(),
      getTranslations("Screens.G5"),
      headers(),
    ])
  const configured =
    process.env.BETTER_AUTH_URL ??
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : undefined)
  const host = configured
    ? new URL(configured).host
    : (request.get("x-forwarded-host") ?? request.get("host") ?? "")
  const invite = process.env.SIGNUP_MODE === "invite"
  const connection = (service: "github" | "slack"): SetupStep => {
    const row = connections.find((item) => item.service === service)
    return row
      ? {
          id: service,
          status: row.status === "connected" ? "passed" : "failed",
          target: row.account,
        }
      : { id: service, status: "waiting" }
  }
  const region = process.env.VERCEL_REGION
  return {
    steps: [
      {
        id: "protect",
        status: invite ? "passed" : "failed",
        target: host,
        fixedElsewhere: true,
      },
      {
        id: "hosting",
        status: configured ? "passed" : "failed",
        target: host,
        fixedElsewhere: true,
      },
      connection("github"),
      connection("slack"),
      { id: "first-task", status: "waiting" },
    ],
    facts: {
      workspace: workspace?.name ?? "",
      region: region ? (REGIONS[region] ?? region) : t("regionLocal"),
      admins: admins
        .map((admin) => admin.name)
        .sort((a, b) => a.localeCompare(b))
        .join(", "),
      lastCheck: format.dateTime(now, {
        timeZone,
        hour: "numeric",
        minute: "2-digit",
      }),
    },
    suggestion: t("suggestion"),
  }
}
