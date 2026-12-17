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

import { activeNavItem, NAV } from "@/components/app/nav"
import { Link, useRouter, usePathname } from "@/i18n/navigation"
import { authClient } from "@/lib/auth-client"

// The groups and entries come from nav.ts, one entry per screen that exists. Admin entries show only to workspace
// owners and admins.
export function AppSidebar({
  user,
  admin = false,
}: {
  user: { name: string; email: string }
  admin?: boolean
}) {
  const t = useTranslations("App")
  const menu = useTranslations("UserMenu")
  const pathname = usePathname()
  const router = useRouter()
  const groups = NAV.filter((group) => admin || !group.admin)
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => admin || !item.admin),
    }))
    .filter((group) => group.items.length > 0)
  const active = activeNavItem(pathname, groups)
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
        {groups.map((group) => (
          <SidebarGroup key={group.id}>
            <SidebarGroupLabel>{t(`groups.${group.id}`)}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {group.items.map((item) => (
                  <SidebarMenuItem key={item.id}>
                    <SidebarMenuButton
                      render={<Link href={item.href} />}
                      isActive={active?.id === item.id}
                      tooltip={t(`nav.${item.id}`)}
                    >
                      <Icon name={item.icon} />
                      <span>{t(`nav.${item.id}`)}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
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
