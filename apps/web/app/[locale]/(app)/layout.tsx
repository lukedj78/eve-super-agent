import { cookies } from "next/headers"
import { getLocale } from "next-intl/server"
import {
  SIDEBAR_COOKIE,
  SidebarInset,
  SidebarProvider,
} from "@eve-super-agent/ui/components/sidebar"

import { AppSidebar } from "@/components/app/app-sidebar"
import { redirect } from "@/i18n/navigation"
import { getSessionCaller } from "@/lib/session"

// The signed-in shell: the inset sidebar (B2/B3 wireframes) and the page as a card beside it.
// The sidebar remembers open or collapsed in a cookie, read here so the first paint is right.
// Nobody gets past this layout without a verified session and a workspace (tenant): the session is read from the
// database here, on the server, not inferred from the presence of a cookie.
export default async function AppLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  const [locale, caller] = await Promise.all([getLocale(), getSessionCaller()])
  if (!caller) return redirect({ href: "/sign-in", locale })
  if (!caller.organizationId)
    return redirect({ href: "/sign-up/workspace", locale })
  const store = await cookies()
  const defaultOpen = store.get(SIDEBAR_COOKIE)?.value !== "false"
  return (
    <SidebarProvider defaultOpen={defaultOpen}>
      <AppSidebar user={{ name: caller.name, email: caller.email }} />
      <SidebarInset>{children}</SidebarInset>
    </SidebarProvider>
  )
}
