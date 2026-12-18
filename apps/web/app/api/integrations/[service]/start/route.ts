import { isIntegrationService } from "@eve-super-agent/db"
import { cookies } from "next/headers"

import {
  appOrigin,
  authorizeUrl,
  callbackPath,
  clientOf,
  STATE_COOKIE,
} from "@/lib/integrations/services"
import { serverSecret } from "@/lib/server-secret"
import { getSessionTenant } from "@/lib/session"

// GET /api/integrations/{service}/start: sends the signed-in person to the service's page where they say yes (G2).
// A random state goes with them and in a short-lived cookie only this browser holds; the callback checks both.

type Context = { params: Promise<{ service: string }> }

export async function GET(request: Request, { params }: Context) {
  const tenant = await getSessionTenant()
  if (!tenant) return new Response(null, { status: 401 })
  const { service } = await params
  if (!isIntegrationService(service)) return new Response(null, { status: 404 })
  const locale =
    new URL(request.url).searchParams.get("locale") === "it" ? "it" : "en"
  const client = clientOf(service)
  const origin = appOrigin(request)
  if (!client || !serverSecret())
    return Response.redirect(
      `${origin}/${locale}/settings/integrations?failed=${service}&reason=notConfigured`,
      303
    )
  const state = crypto.randomUUID()
  ;(await cookies()).set(STATE_COOKIE, `${service}.${state}.${locale}`, {
    httpOnly: true,
    secure: origin.startsWith("https://"),
    sameSite: "lax",
    path: "/api/integrations",
    maxAge: 600,
  })
  return Response.redirect(
    authorizeUrl(service, client, origin + callbackPath(service), state),
    303
  )
}
