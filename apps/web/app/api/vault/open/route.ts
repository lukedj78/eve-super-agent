import { getDb, vaultLinkOpenUntil } from "@eve-super-agent/db"
import { cookies } from "next/headers"

import { appOrigin } from "@/lib/integrations/services"
import { getSessionTenant } from "@/lib/session"
import { VAULT_COOKIE } from "@/lib/vault/data"

// GET /api/vault/open?token=…: the private link Eve sends to open the vault (G9). A link that is the signed-in
// person's own and still open is kept in an httpOnly cookie until it closes; then the browser goes to the vault, open
// or locked. The token leaves the address at once, so it is not left in the history.

export async function GET(request: Request) {
  const url = new URL(request.url)
  const locale = url.searchParams.get("locale") === "it" ? "it" : "en"
  const token = url.searchParams.get("token") ?? ""
  const origin = appOrigin(request)
  const tenant = await getSessionTenant()
  if (!tenant) return Response.redirect(`${origin}/${locale}/sign-in`, 303)
  const until = await vaultLinkOpenUntil(
    getDb(),
    token,
    tenant.organizationId,
    tenant.userId
  )
  if (until)
    (await cookies()).set(VAULT_COOKIE, token, {
      httpOnly: true,
      secure: origin.startsWith("https:"),
      sameSite: "lax",
      path: "/",
      expires: until,
    })
  return Response.redirect(`${origin}/${locale}/settings/vault`, 303)
}
