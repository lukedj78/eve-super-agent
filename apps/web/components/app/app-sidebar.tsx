"use client"

import { useTranslations } from "next-intl"
import { Icon } from "@eve-super-agent/ui/components/icon"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@eve-super-agent/ui/components/sidebar"

import { Link, useRouter, usePathname } from "@/i18n/navigation"
import { authClient } from "@/lib/auth-client"

// One entry per screen that exists. The groups of the wireframes (Work, Knowledge, Settings, Admin)
// fill in as their screens land; an entry that goes nowhere is not shown.
export function AppSidebar({
  user,
}: {
  user: { name: string; email: string }
}) {
  const t = useTranslations("App")
  const menu = useTranslations("UserMenu")
  const pathname = usePathname()
  const router = useRouter()
  return (
    <Sidebar variant="inset" collapsible="icon" aria-label={t("sidebar")}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              size="lg"
              render={<Link href="/chat" />}
              tooltip={t("brand")}
            >
              <Icon name="sparkles" />
              <span>{t("brand")}</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>{t("groups.chat")}</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton
                  render={<Link href="/chat" />}
                  isActive={pathname.startsWith("/chat")}
                  tooltip={t("nav.chat")}
                >
                  <Icon name="message-square" />
                  <span>{t("nav.chat")}</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              size="lg"
              tooltip={user.email}
            >
              <Icon name="user" />
              <span className="sr-only">{menu("account")}</span>
              <span className="flex min-w-0 flex-col text-start">
                <span className="truncate">{user.name}</span>
                <span className="truncate text-xs text-muted-foreground">
                  {user.email}
                </span>
              </span>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton
              tooltip={menu("signOut")}
              onClick={async () => {
                await authClient.signOut()
                router.replace("/sign-in")
              }}
            >
              <Icon name="log-out" />
              <span>{menu("signOut")}</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
