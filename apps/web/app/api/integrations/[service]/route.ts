import {
  getDb,
  isIntegrationService,
  listIntegrations,
} from "@eve-super-agent/db"

import { getSessionTenant } from "@/lib/session"

// GET /api/integrations/{service}: whether the signed-in person has the service connected in the workspace their
// session is active in. The chat's connect card (B7) asks when the person comes back from the app's sign-in tab.

type Context = { params: Promise<{ service: string }> }

export async function GET(_request: Request, { params }: Context) {
  const tenant = await getSessionTenant()
  if (!tenant) return new Response(null, { status: 401 })
  const { service } = await params
  if (!isIntegrationService(service)) return new Response(null, { status: 404 })
  const connected = (
    await listIntegrations(getDb(), tenant.organizationId, tenant.userId)
  ).some((row) => row.service === service)
  return Response.json(
    { connected },
    { headers: { "cache-control": "no-store" } }
  )
}
