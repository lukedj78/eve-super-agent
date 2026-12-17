"use client"

import type { CSSProperties } from "react"

import { Badge } from "@eve-super-agent/ui/components/badge"
import { Icon } from "@eve-super-agent/ui/components/icon"
import { PageHeader } from "@eve-super-agent/ui/components/page-header"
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
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
  SidebarTrigger,
} from "@eve-super-agent/ui/components/sidebar"

import { Demo, Section } from "../demo"

// The sidebar sticks to the viewport; inside a sheet it is held to the frame's height instead.
const frame = { "--sidebar-height": "340px" } as CSSProperties

function Shell({ collapsed }: { collapsed?: boolean }) {
  return (
    <SidebarProvider defaultOpen={!collapsed} cookie="" style={frame} className="h-85 min-h-0 overflow-hidden">
      <Sidebar variant="inset" collapsible="icon" aria-label="Main navigation">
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
          <SidebarGroup>
            <SidebarGroupLabel>Work</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton isActive tooltip="Chat">
                    <Icon name="message-square" />
                    <span>Chat</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton tooltip="Approvals">
                    <Icon name="circle-check" />
                    <span>Approvals</span>
                  </SidebarMenuButton>
                  <SidebarMenuBadge>2</SidebarMenuBadge>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton tooltip="Schedules">
                    <Icon name="calendar" />
                    <span>Schedules</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>
        <SidebarFooter>
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton tooltip="Settings">
                <Icon name="settings" />
                <span>Settings</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarFooter>
        <SidebarRail />
      </Sidebar>
      <SidebarInset>
        <div className="flex flex-col gap-4 p-4">
          <div className="flex items-center gap-2">
            <SidebarTrigger />
          </div>
          <PageHeader
            as="h2"
            title="Chat"
            description="The page sits as an inset card beside the rail."
            badges={<Badge variant="success">connected</Badge>}
          />
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}

export function ShellSection() {
  return (
    <Section
      id="shell"
      title="App shell"
      description="The inset sidebar (B2) and its collapsed rail (B3). The toggle collapses it to icons."
    >
      <Demo title="Inset sidebar, open" items={["sidebar", "page-header"]} wide>
        <Shell />
      </Demo>
      <Demo title="Inset sidebar, collapsed to icons" items={["sidebar"]} wide>
        <Shell collapsed />
      </Demo>
    </Section>
  )
}
