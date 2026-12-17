"use client"

import { useTranslations } from "next-intl"
import { Icon } from "@eve-super-agent/ui/components/icon"
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@eve-super-agent/ui/components/sidebar"

import { Link, usePathname } from "@/i18n/navigation"

// One entry per screen that exists. The groups of the wireframes (Work, Knowledge, Settings, Admin)
// fill in as their screens land; an entry that goes nowhere is not shown.
export function AppSidebar() {
  const t = useTranslations("App")
  const pathname = usePathname()
  return (
    <Sidebar variant="inset" collapsible="icon" aria-label={t("sidebar")}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" render={<Link href="/chat" />} tooltip={t("brand")}>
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
      <SidebarRail />
    </Sidebar>
  )
}
