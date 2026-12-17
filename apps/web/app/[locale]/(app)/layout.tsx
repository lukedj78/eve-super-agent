import { cookies } from "next/headers"
import { SIDEBAR_COOKIE, SidebarInset, SidebarProvider } from "@eve-super-agent/ui/components/sidebar"

import { AppSidebar } from "@/components/app/app-sidebar"

// The signed-in shell: the inset sidebar (B2/B3 wireframes) and the page as a card beside it.
// The sidebar remembers open or collapsed in a cookie, read here so the first paint is right.
export default async function AppLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  const store = await cookies()
  const defaultOpen = store.get(SIDEBAR_COOKIE)?.value !== "false"
  return (
    <SidebarProvider defaultOpen={defaultOpen}>
      <AppSidebar />
      <SidebarInset>{children}</SidebarInset>
    </SidebarProvider>
  )
}
