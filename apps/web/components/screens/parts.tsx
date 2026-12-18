"use client"

import type { ReactNode } from "react"
import { useTranslations } from "next-intl"
import {
  Alert,
  AlertAction,
  AlertDescription,
  AlertTitle,
} from "@eve-super-agent/ui/components/alert"
import { Button } from "@eve-super-agent/ui/components/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@eve-super-agent/ui/components/empty"
import { Icon, type IconName } from "@eve-super-agent/ui/components/icon"
import { PageHeader } from "@eve-super-agent/ui/components/page-header"
import { Skeleton } from "@eve-super-agent/ui/components/skeleton"
import { cn } from "@eve-super-agent/ui/lib/cn"

// The pieces every screen of components/screens shares (DESIGN.md, «Testata di pagina», «Stati vuoti», «Caricamento»,
// «Messaggi di errore»): the page column under the top bar, the empty state in four parts, the error that blocks a
// view with its Try again, and the skeleton of the page head. A view takes its data and its state as props; the
// route (app/[locale]/(app)/…) reads the data, the boards (components/boards) pass sample data.

/** A failure that blocks the view: what happened, in the person's words, and a reference for whoever administers. */
export type ScreenError = { message?: string; digest?: string }

/**
 * The page under the top bar: the head, then the body, 32px apart. The column (1280px, the gutter, the scrolling
 * panel) is the route's `AppPage` (components/app/app-page.tsx), which the boards use too; `wide` is a note for the
 * route to pass `wide` to `AppPage`.
 */
export function ScreenPage({
  title,
  description,
  actions,
  badges,
  back,
  wide,
  className,
  children,
}: {
  title: ReactNode
  description?: ReactNode
  actions?: ReactNode
  badges?: ReactNode
  back?: ReactNode
  /** The page runs to the panel's edges (a board, a graph, a console): no max width. */
  wide?: boolean
  className?: string
  children?: ReactNode
}) {
  return (
    <div
      data-slot="screen-page"
      data-wide={wide ? "" : undefined}
      className={cn("grid min-w-0 content-start gap-8", className)}
    >
      <PageHeader
        title={title}
        description={description}
        actions={actions}
        badges={badges}
        back={back}
      />
      {children}
    </div>
  )
}

/** The page head while the page loads: the title and its line at their real height. */
export function ScreenPageSkeleton({
  actions = 1,
  back,
  badges,
  wide,
  children,
}: {
  actions?: number
  /** The page has a way back above the title (PageHeader `back`). */
  back?: boolean
  /** The page has a row of state badges under the title (PageHeader `badges`). */
  badges?: boolean
  wide?: boolean
  children?: ReactNode
}) {
  return (
    <div
      aria-busy="true"
      data-slot="screen-page"
      data-wide={wide ? "" : undefined}
      className="grid min-w-0 content-start gap-8"
    >
      {back && (
        <div className="flex items-center text-sm leading-label">
          <Skeleton shape="line" className="h-3 w-20" />
          {"\u200b"}
        </div>
      )}
      <div className="grid gap-3">
        <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
          {/* Each bar sits in a line of the real title's and description's type (a zero-width space gives the line its
            height), so the body starts where it will start once the page has loaded. */}
          <div className="grid flex-1 gap-1">
            <div className="flex items-center text-(length:--text-heading) leading-(--leading-heading) md:text-(length:--text-heading-lg) md:leading-(--leading-heading-lg)">
              <Skeleton shape="line" className="h-[0.7em] w-56" />
              {"\u200b"}
            </div>
            <div className="flex items-center text-base">
              <Skeleton shape="line" className="h-3.5 w-full max-w-96" />
              {"\u200b"}
            </div>
          </div>
          {actions > 0 && (
            <div className="flex gap-2 sm:pt-1">
              {Array.from({ length: actions }, (_, i) => (
                <Skeleton key={i} shape="field" className="w-28" />
              ))}
            </div>
          )}
        </div>
        {badges && <Skeleton shape="field" className="h-5 w-24" />}
      </div>
      {children}
    </div>
  )
}

/** One empty state per view: the icon, what is missing, the first step, one action. */
export function ScreenEmpty({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon: IconName
  title: ReactNode
  description: ReactNode
  action?: ReactNode
  className?: string
}) {
  return (
    <Empty className={className}>
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Icon name={icon} />
        </EmptyMedia>
        <EmptyTitle render={<h2 />}>{title}</EmptyTitle>
        <EmptyDescription>{description}</EmptyDescription>
      </EmptyHeader>
      {action && <EmptyContent>{action}</EmptyContent>}
    </Empty>
  )
}

/** The error that blocks a view: what happened, what to do, Try again, and the reference to pass on. */
export function ScreenErrorAlert({
  error,
  title,
  onRetry,
  className,
}: {
  error: ScreenError
  title?: ReactNode
  onRetry?: () => void
  className?: string
}) {
  const t = useTranslations("Screens.common")
  return (
    <Alert variant="destructive" live className={className}>
      <Icon name="circle-alert" />
      <AlertTitle>{title ?? t("errorTitle")}</AlertTitle>
      <AlertDescription>
        {error.message ?? t("errorDescription")}
        {error.digest && (
          <span className="block text-caption text-muted-foreground">
            {t("reference", { digest: error.digest })}
          </span>
        )}
      </AlertDescription>
      {onRetry && (
        <AlertAction>
          <Button variant="outline" size="sm" onClick={onRetry}>
            <Icon name="refresh-cw" />
            {t("tryAgain")}
          </Button>
        </AlertAction>
      )}
    </Alert>
  )
}
