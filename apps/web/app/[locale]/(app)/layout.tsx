import { cookies } from "next/headers"
import { getLocale } from "next-intl/server"
import {
  SIDEBAR_COOKIE,
  SidebarInset,
  SidebarProvider,
} from "@eve-super-agent/ui/components/sidebar"

import { AppSidebar } from "@/components/app/app-sidebar"
import { ChatHistoryScope } from "@/components/chat/chat-history-scope"
import { redirect } from "@/i18n/navigation"
import {
  getSessionCaller,
  getSessionTenant,
  getSessionWorkspace,
} from "@/lib/session"

// The signed-in shell: the inset sidebar (B2/B3 wireframes) and the page as a card beside it.
// The sidebar remembers open or collapsed in a cookie, read here so the first paint is right. The shell is exactly
// the window's height: the inset card fills what its margin leaves, and only panels inside it scroll.
// Nobody gets past this layout without a verified session and a workspace (tenant): the session is read from the
// database here, on the server, not inferred from the presence of a cookie, and so is the membership of the workspace.
export default async function AppLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  const [locale, caller] = await Promise.all([getLocale(), getSessionCaller()])
  if (!caller) return redirect({ href: "/sign-in", locale })
  // No workspace, or removed from the one the session points at (membership is read again, as the agent does).
  const tenant = await getSessionTenant()
  if (!tenant) return redirect({ href: "/sign-up/workspace", locale })
  const [store, workspace] = await Promise.all([cookies(), getSessionWorkspace()])
  const defaultOpen = store.get(SIDEBAR_COOKIE)?.value !== "false"
  return (
    <ChatHistoryScope owner={`${tenant.organizationId}:${tenant.userId}`}>
      <SidebarProvider defaultOpen={defaultOpen} className="h-svh">
        <AppSidebar
          user={{
            name: tenant.name,
            email: tenant.email,
            workspace: workspace?.name,
          }}
          admin={tenant.role === "owner" || tenant.role === "admin"}
        />
        <SidebarInset className="min-h-0">{children}</SidebarInset>
      </SidebarProvider>
    </ChatHistoryScope>
  )
}
