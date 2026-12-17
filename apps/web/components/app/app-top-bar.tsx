"use client"

import { Fragment, type ReactNode } from "react"
import { useTranslations } from "next-intl"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@eve-super-agent/ui/components/breadcrumb"
import { Separator } from "@eve-super-agent/ui/components/separator"
import { SidebarTrigger } from "@eve-super-agent/ui/components/sidebar"

import { Link } from "@/i18n/navigation"

export type Crumb = { label: string; href?: string }

// The top bar, the same on every page of the app (DESIGN.md, Top bar): 56px, the sidebar's button, a vertical
// separator, the path (area, then page) and the page's actions on the right, one primary at most. On a phone the
// button opens the sidebar sheet (44px) and the path keeps only the page, truncated.
export function AppTopBar({
  crumbs,
  actions,
}: {
  crumbs: Crumb[]
  actions?: ReactNode
}) {
  const t = useTranslations("App")
  const last = crumbs.length - 1
  return (
    <header
      data-slot="app-top-bar"
      className="flex h-14 flex-none items-center gap-2 px-4"
    >
      <SidebarTrigger aria-label={t("toggleSidebar")} />
      <Separator
        orientation="vertical"
        className="mx-1 data-[orientation=vertical]:h-4 data-[orientation=vertical]:self-center max-md:hidden"
      />
      <Breadcrumb aria-label={t("breadcrumb")} className="min-w-0 flex-1">
        <BreadcrumbList className="flex-nowrap">
          {crumbs.map((crumb, i) => (
            <Fragment key={`${i}-${crumb.label}`}>
              {i > 0 && <BreadcrumbSeparator className="max-md:hidden" />}
              {i < last ? (
                <BreadcrumbItem className="flex-none max-md:hidden">
                  {crumb.href ? (
                    <BreadcrumbLink render={<Link href={crumb.href} />}>
                      {crumb.label}
                    </BreadcrumbLink>
                  ) : (
                    crumb.label
                  )}
                </BreadcrumbItem>
              ) : (
                <BreadcrumbItem className="min-w-0">
                  <BreadcrumbPage>{crumb.label}</BreadcrumbPage>
                </BreadcrumbItem>
              )}
            </Fragment>
          ))}
        </BreadcrumbList>
      </Breadcrumb>
      {actions && (
        <div data-slot="app-top-bar-actions" className="flex flex-none items-center gap-2">
          {actions}
        </div>
      )}
    </header>
  )
}
