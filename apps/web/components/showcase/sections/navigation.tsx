"use client"

import type { CSSProperties } from "react"

import { Button } from "@eve-super-agent/ui/components/button"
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
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
  SidebarTrigger,
} from "@eve-super-agent/ui/components/sidebar"

import { AppTopBar } from "@/components/app/app-top-bar"
import { ErrorView } from "@/components/app/error-view"
import { SystemPage } from "@/components/app/system-page"
import { UserMenu } from "@/components/app/user-menu"

import { Demo, Section } from "../demo"

// The sidebar sticks to the viewport; inside a panel it is held to the frame's height instead.
const frame = { "--sidebar-height": "320px" } as CSSProperties

function Rail({ collapsed, page }: { collapsed?: boolean; page?: boolean }) {
  return (
    <SidebarProvider defaultOpen={!collapsed} cookie="" style={frame} className="h-80 min-h-0 overflow-hidden">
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
        <SidebarFooter>
          <UserMenu user={{ name: "Maya Rossi", email: "maya@example.com", workspace: "Acme Studio" }} />
        </SidebarFooter>
        <SidebarRail />
      </Sidebar>
      <SidebarInset>
        {page ? (
          <>
            <AppTopBar
              crumbs={[{ label: "Settings", href: "/showcase" }, { label: "Workspace" }]}
              actions={<Button variant="outline" size="sm">Share</Button>}
            />
            <div className="px-6 pt-6">
              <PageHeader
                title="Workspace"
                description="Name, address and who can join."
                actions={<Button>Save</Button>}
              />
            </div>
          </>
        ) : (
          <div className="p-4">
            <SidebarTrigger />
          </div>
        )}
      </SidebarInset>
    </SidebarProvider>
  )
}

export function Navigation() {
  return (
    <Section id="navigation" title="Navigation" description="The inset sidebar of the app; the trigger collapses it to icons. Every page has the top bar (path and actions) and, when it is not a conversation, the page header.">
      <Demo title="Inset sidebar and user menu" items={["sidebar", "avatar", "dropdown-menu"]} wide>
        <Rail />
      </Demo>
      <Demo title="Top bar and page header" items={["breadcrumb", "page-header"]} wide>
        <Rail page />
      </Demo>
      <Demo title="System pages: not found and error" items={["alert"]} wide>
        <div className="grid gap-8">
          <SystemPage
            label="404"
            title="We could not find that page"
            description="The link may be old, or you may not have access to it."
            actions={
              <>
                <Button>Go to chat</Button>
                <Button variant="outline">Back</Button>
              </>
            }
          />
          <ErrorView error={Object.assign(new Error("sample"), { digest: "1234567890" })} retry={() => {}} />
        </div>
      </Demo>
    </Section>
  )
}
