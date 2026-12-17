"use client"

import { useTranslations } from "next-intl"
import { Fragment, type ReactNode } from "react"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@eve-super-agent/ui/components/breadcrumb"
import { Separator } from "@eve-super-agent/ui/components/separator"
import { SidebarTrigger } from "@eve-super-agent/ui/components/sidebar"

// TEMPORARY: the page's frame until the shell's AppTopBar and AppPage land (thread "Allineare le schermate ai
// wireframe"). Same parts and measures as DESIGN.md, "Barra superiore e testata di pagina"; replaced, not extended.
export function PageFrame({
  crumbs,
  children,
}: {
  crumbs: string[]
  children: ReactNode
}) {
  const t = useTranslations("Chat")
  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex h-14 flex-none items-center gap-2 px-4">
        <SidebarTrigger aria-label={t("toggleSidebar")} />
        <Separator
          orientation="vertical"
          className="data-[orientation=vertical]:h-4 data-[orientation=vertical]:self-center"
        />
        <Breadcrumb className="min-w-0">
          <BreadcrumbList>
            {crumbs.map((crumb, i) =>
              i < crumbs.length - 1 ? (
                <Fragment key={crumb}>
                  <BreadcrumbItem className="max-md:hidden">
                    {crumb}
                  </BreadcrumbItem>
                  <BreadcrumbSeparator className="max-md:hidden" />
                </Fragment>
              ) : (
                <BreadcrumbItem key={crumb}>
                  <BreadcrumbPage>{crumb}</BreadcrumbPage>
                </BreadcrumbItem>
              )
            )}
          </BreadcrumbList>
        </Breadcrumb>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-7xl px-4 pt-2 pb-12 md:px-6">
          {children}
        </div>
      </div>
    </div>
  )
}
