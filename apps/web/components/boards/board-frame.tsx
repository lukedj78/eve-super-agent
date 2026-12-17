"use client"

import type { ReactNode } from "react"
import { Avatar, AvatarFallback } from "@eve-super-agent/ui/components/avatar"
import { Icon, type IconName } from "@eve-super-agent/ui/components/icon"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@eve-super-agent/ui/components/breadcrumb"
import { Separator } from "@eve-super-agent/ui/components/separator"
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
  SidebarTrigger,
} from "@eve-super-agent/ui/components/sidebar"

import { BOARD_NAV, type BoardNavKey } from "./board-nav"

// The signed-in shell as the boards draw it (DESIGN.md, «Shell dell'app» and «Barra superiore»): the inset sidebar with
// every group of the inventory, the 56px top bar with the trail, the page as an inset card. It is a stand-in for the
// app's own shell while that one grows its groups, and draws with the same primitives, so a board and the page match.
export function BoardFrame({
  active,
  crumbs,
  children,
}: {
  active: BoardNavKey
  crumbs: readonly string[]
  children: ReactNode
}) {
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
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton size="lg" tooltip="Maya Rossi">
                <Avatar size="sm" aria-hidden="true">
                  <AvatarFallback>MR</AvatarFallback>
                </Avatar>
                <span className="flex min-w-0 flex-col text-start">
                  <span className="truncate">Maya Rossi</span>
                  <span className="truncate text-xs text-muted-foreground">
                    maya@acme.example
                  </span>
                </span>
                <Icon name="chevrons-up-down" className="ms-auto" />
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarFooter>
      </Sidebar>
      <SidebarInset className="min-h-0">
        <header className="flex h-14 flex-none items-center gap-2 px-4">
          <SidebarTrigger className="max-md:size-11" />
          <Separator orientation="vertical" className="h-4 max-md:hidden" />
          <Breadcrumb className="min-w-0">
            <BreadcrumbList className="flex-nowrap">
              {crumbs.map((crumb, i) => {
                const last = i === crumbs.length - 1
                return last ? (
                  <BreadcrumbItem key={crumb} className="min-w-0">
                    <BreadcrumbPage>{crumb}</BreadcrumbPage>
                  </BreadcrumbItem>
                ) : (
                  [
                    <BreadcrumbItem key={crumb} className="max-md:hidden">
                      <BreadcrumbLink href="#">{crumb}</BreadcrumbLink>
                    </BreadcrumbItem>,
                    <BreadcrumbSeparator
                      key={`${crumb}-sep`}
                      className="max-md:hidden"
                    />,
                  ]
                )
              })}
            </BreadcrumbList>
          </Breadcrumb>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
      </SidebarInset>
    </SidebarProvider>
  )
}
