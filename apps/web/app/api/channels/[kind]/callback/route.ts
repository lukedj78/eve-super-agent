import {
  getDb,
  isInstalledChannelKind,
  saveWorkspaceChannel,
} from "@eve-super-agent/db"
import { cookies } from "next/headers"

import { isManager, recordChange } from "@/lib/admin/audit"
import { channelCallbackPath, completeInstall } from "@/lib/channels/apps"
import { appOrigin } from "@/lib/integrations/services"
import { serverSecret } from "@/lib/server-secret"
import { getSessionTenant } from "@/lib/session"

// GET /api/channels/{kind}/callback: where the service sends the admin back (H7). The state must match the cookie set
// when they left, for the same workspace; then the answer becomes what the channel acts with, the service names where
// it is installed, and it is sealed for the workspace. Back on the page, a notice says how it went.

type Context = { params: Promise<{ kind: string }> }

const COOKIE = "eve_channel_state"

export async function GET(request: Request, { params }: Context) {
  const { kind } = await params
  const url = new URL(request.url)
  const jar = await cookies()
  const [cookieKind, cookieState, cookieLocale, cookieWorkspace] = (
    jar.get(COOKIE)?.value ?? ""
  ).split(".")
  jar.delete({ name: COOKIE, path: "/api/channels" })
  const locale = cookieLocale === "it" ? "it" : "en"
  const origin = appOrigin(request)
  const back = (query: string) =>
    Response.redirect(`${origin}/${locale}/admin/channels?${query}`, 303)
  if (!isInstalledChannelKind(kind)) return new Response(null, { status: 404 })
  const tenant = await getSessionTenant()
  if (!tenant) return new Response(null, { status: 401 })
  if (!isManager(tenant)) return new Response(null, { status: 403 })
  const state = url.searchParams.get("state")
  if (
    !state ||
    cookieKind !== kind ||
    cookieState !== state ||
    cookieWorkspace !== tenant.organizationId
  )
    return back(`failed=${kind}&reason=failed`)
  if (url.searchParams.get("error")) return back(`failed=${kind}&reason=denied`)
  const secret = serverSecret()
  if (!secret) return back(`failed=${kind}&reason=notConfigured`)
  try {
    const result = await completeInstall(
      kind,
      url.searchParams,
      origin + channelCallbackPath(kind)
    )
    if (!result) return back(`failed=${kind}&reason=failed`)
    await saveWorkspaceChannel(
      getDb(),
      secret,
      tenant.organizationId,
      tenant.userId,
      kind,
      result
    )
    await recordChange(tenant, {
      action: "channel.added",
      area: "channels",
      params: { channel: kind, account: result.account },
    })
  } catch {
    return back(`failed=${kind}&reason=failed`)
  }
  return back(`connected=${kind}`)
}
