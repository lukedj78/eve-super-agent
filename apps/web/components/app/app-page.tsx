import type { ReactNode } from "react"
import { PageHeader } from "@eve-super-agent/ui/components/page-header"
import { cn } from "@eve-super-agent/ui/lib/cn"

import { AppTopBar, type Crumb } from "@/components/app/app-top-bar"

// The frame of every page in the shell that is not a conversation (DESIGN.md, Top bar and page header): the top bar,
// then the only scrolling panel, then the content at most 1280px wide with the page gutter (24px, 16px on a phone).
// With a title, the PageHeader opens the content and takes the actions; without one the view draws its own head
// and the actions go on the top bar. `barActions` always go on the top bar. `wide`: the content runs to the panel's
// edges (a console, a board of columns), without the 1280px measure.
export function AppPage({
  crumbs,
  title,
  description,
  actions,
  barActions,
  wide,
  children,
}: {
  crumbs: Crumb[]
  title?: ReactNode
  description?: ReactNode
  actions?: ReactNode
  barActions?: ReactNode
  wide?: boolean
  children?: ReactNode
}) {
  return (
    <div data-slot="app-page" className="flex h-full min-h-0 flex-col">
      <AppTopBar
        crumbs={crumbs}
        actions={barActions ?? (title ? undefined : actions)}
      />
      {/* Focusable, so the page scrolls from the keyboard even when it holds nothing else to focus. */}
      <div
        data-slot="app-page-scroll"
        tabIndex={0}
        className="min-h-0 flex-1 overflow-y-auto outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
      >
        <div
          className={cn(
            "mx-auto grid w-full gap-8 px-(--page-gutter) pt-4 pb-12 md:pt-6",
            !wide && "max-w-(--page-max-width)"
          )}
        >
          {title && (
            <PageHeader
              title={title}
              description={description}
              actions={actions}
            />
          )}
          {children}
        </div>
      </div>
    </div>
  )
}
