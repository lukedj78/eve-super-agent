"use client"

import type { ReactNode } from "react"
import { Icon, type IconName } from "@eve-super-agent/ui/components/icon"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
} from "@eve-super-agent/ui/components/sidebar"

import { AppPage } from "@/components/app/app-page"
import { AppTopBar } from "@/components/app/app-top-bar"
import { UserMenu } from "@/components/app/user-menu"

import { BOARD_NAV, type BoardNavKey } from "./board-nav"

// The signed-in shell as the boards draw it: the app's own top bar, page frame (AppPage) and user menu, and a sidebar
// with every group of the inventory (the app's sidebar shows an entry only once its page exists, DESIGN.md). A page
// view sits in AppPage, as in its route; a panel view (a conversation, a call) fills the panel under the top bar.
export function BoardFrame({
  active,
  crumbs,
  wide,
  panel,
  children,
}: {
  active: BoardNavKey
  crumbs: readonly string[]
  wide?: boolean
  panel?: boolean
  children: ReactNode
}) {
  const trail = crumbs.map((label, i) => ({
    label,
    href: i < crumbs.length - 1 ? "/boards" : undefined,
  }))
  return (
    <SidebarProvider defaultOpen cookie={false} className="h-svh">
      <Sidebar variant="inset" collapsible="icon" aria-label="Sidebar">
        <SidebarHeader>
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton size="lg" tooltip="Eve">
                <Icon name="sparkles" />
                <span>Eve</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarHeader>
        <SidebarContent>
          {BOARD_NAV.map((group) => (
            <SidebarGroup key={group.label}>
              <SidebarGroupLabel>{group.label}</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {group.items.map((item) => (
                    <SidebarMenuItem key={item.key}>
                      <SidebarMenuButton
                        isActive={item.key === active}
                        tooltip={item.label}
                      >
                        <Icon name={item.icon as IconName} />
                        <span>{item.label}</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          ))}
        </SidebarContent>
        <SidebarFooter>
          <UserMenu
            user={{
              name: "Maya Rossi",
              email: "maya@acme.example",
              workspace: "Acme Studio",
            }}
          />
        </SidebarFooter>
      </Sidebar>
      <SidebarInset className="min-h-0">
        {panel ? (
          <div className="flex h-full min-h-0 flex-col">
            <AppTopBar crumbs={trail} />
            <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
          </div>
        ) : (
          <AppPage crumbs={trail} wide={wide}>
            {children}
          </AppPage>
        )}
      </SidebarInset>
    </SidebarProvider>
  )
}
