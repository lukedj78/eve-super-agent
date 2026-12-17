"use client"

import type { CSSProperties } from "react"

import { Icon } from "@eve-super-agent/ui/components/icon"
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
  SidebarTrigger,
} from "@eve-super-agent/ui/components/sidebar"

import { Demo, Section } from "../demo"

// The sidebar sticks to the viewport; inside a panel it is held to the frame's height instead.
const frame = { "--sidebar-height": "260px" } as CSSProperties

function Rail({ collapsed }: { collapsed?: boolean }) {
  return (
    <SidebarProvider defaultOpen={!collapsed} cookie="" style={frame} className="h-65 min-h-0 overflow-hidden">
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
            <SidebarGroupLabel>Chat</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton isActive tooltip="Chat">
                    <Icon name="message-square" />
                    <span>Chat</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>
        <SidebarRail />
      </Sidebar>
      <SidebarInset>
        <div className="p-4">
          <SidebarTrigger />
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}

export function Navigation() {
  return (
    <Section id="navigation" title="Navigation" description="The inset sidebar of the app; the trigger collapses it to icons.">
      <Demo title="Inset sidebar" items={["sidebar"]} wide>
        <Rail />
      </Demo>
    </Section>
  )
}
