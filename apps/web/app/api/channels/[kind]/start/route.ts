import { isInstalledChannelKind } from "@eve-super-agent/db"
import { cookies } from "next/headers"

import { isManager } from "@/lib/admin/audit"
import {
  channelCallbackPath,
  channelConfigured,
  installUrl,
} from "@/lib/channels/apps"
import { appOrigin } from "@/lib/integrations/services"
import { serverSecret } from "@/lib/server-secret"
import { getSessionTenant } from "@/lib/session"

// GET /api/channels/{kind}/start: sends an owner or admin to the service's page where they add Eve's app for the
// workspace (H7). A random state goes with them and in a short-lived cookie only this browser holds; the callback
// checks both, and the workspace.

type Context = { params: Promise<{ kind: string }> }

const CHANNEL_STATE_COOKIE = "eve_channel_state"

export async function GET(request: Request, { params }: Context) {
  const tenant = await getSessionTenant()
  if (!tenant) return new Response(null, { status: 401 })
  if (!isManager(tenant)) return new Response(null, { status: 403 })
  const { kind } = await params
  if (!isInstalledChannelKind(kind)) return new Response(null, { status: 404 })
  const locale =
    new URL(request.url).searchParams.get("locale") === "it" ? "it" : "en"
  const origin = appOrigin(request)
  if (!channelConfigured(kind) || !serverSecret())
    return Response.redirect(
      `${origin}/${locale}/admin/channels?failed=${kind}&reason=notConfigured`,
      303
    )
  const state = crypto.randomUUID()
  ;(await cookies()).set(
    CHANNEL_STATE_COOKIE,
    `${kind}.${state}.${locale}.${tenant.organizationId}`,
    {
      httpOnly: true,
      secure: origin.startsWith("https://"),
      sameSite: "lax",
      path: "/api/channels",
      maxAge: 600,
    }
  )
  return Response.redirect(
    installUrl(kind, origin + channelCallbackPath(kind), state),
    303
  )
}
