import {
  getDb,
  isIntegrationService,
  saveIntegration,
} from "@eve-super-agent/db"
import { cookies } from "next/headers"

import {
  appOrigin,
  callbackPath,
  clientOf,
  exchangeCode,
  SERVICES,
  STATE_COOKIE,
} from "@/lib/integrations/services"
import { serverSecret } from "@/lib/server-secret"
import { getSessionTenant } from "@/lib/session"

// GET /api/integrations/{service}/callback: where the service sends the person back (G2). The state must match the
// cookie set when they left; then the code becomes tokens, the service names the account, and the tokens are sealed for
// the person in the workspace the session is active in. Back on the page, a notice says how it went.

type Context = { params: Promise<{ service: string }> }

export async function GET(request: Request, { params }: Context) {
  const { service } = await params
  const url = new URL(request.url)
  const jar = await cookies()
  const [cookieService, cookieState, cookieLocale] = (
    jar.get(STATE_COOKIE)?.value ?? ""
  ).split(".")
  jar.delete({ name: STATE_COOKIE, path: "/api/integrations" })
  const locale = cookieLocale === "it" ? "it" : "en"
  const origin = appOrigin(request)
  const back = (query: string) =>
    Response.redirect(`${origin}/${locale}/settings/integrations?${query}`, 303)
  if (!isIntegrationService(service)) return new Response(null, { status: 404 })
  const tenant = await getSessionTenant()
  if (!tenant) return new Response(null, { status: 401 })
  const state = url.searchParams.get("state")
  if (!state || cookieService !== service || cookieState !== state)
    return back(`failed=${service}&reason=failed`)
  if (url.searchParams.get("error"))
    return back(`failed=${service}&reason=denied`)
  const code = url.searchParams.get("code")
  const client = clientOf(service)
  const secret = serverSecret()
  if (!code || !client || !secret)
    return back(`failed=${service}&reason=failed`)
  try {
    const tokens = await exchangeCode(
      service,
      client,
      origin + callbackPath(service),
      code
    )
    if (!tokens) return back(`failed=${service}&reason=failed`)
    const check = await SERVICES[service].whoami(tokens.access)
    if (check.outcome !== "passed")
      return back(`failed=${service}&reason=failed`)
    await saveIntegration(
      getDb(),
      secret,
      tenant.organizationId,
      tenant.userId,
      service,
      { account: check.account, tokens }
    )
  } catch {
    return back(`failed=${service}&reason=failed`)
  }
  return back(`connected=${service}`)
}
