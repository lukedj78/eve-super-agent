import { notFound } from "next/navigation"
import { getLocale } from "next-intl/server"

import { LoginApprovalScreen } from "@/components/screens/settings/login-approval-screen"
import { redirect } from "@/i18n/navigation"
import { getLoginApprovalPage } from "@/lib/approve/data"
import { pageTitle } from "@/lib/page-title"

export const generateMetadata = pageTitle("Screens.G7", "eyebrow")

// G7, outside the shell: the sign-in Eve asks the person to approve, from the link it sent. Only the person it was
// made for sees it; anyone else, or a link that does not exist, gets the page that does not exist.
export default async function LoginApprovalPage({
  params,
}: {
  params: Promise<{ token: string }>
}) {
  const [{ token }, locale] = await Promise.all([params, getLocale()])
  const page = await getLoginApprovalPage(token)
  if (page === null) return redirect({ href: "/sign-in", locale })
  if (page === "missing") notFound()
  return <LoginApprovalScreen token={token} {...page} />
}
