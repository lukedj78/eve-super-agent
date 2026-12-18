"use client"

import { useTranslations } from "next-intl"
import { Alert, AlertDescription } from "@eve-super-agent/ui/components/alert"
import { Badge } from "@eve-super-agent/ui/components/badge"
import { Button } from "@eve-super-agent/ui/components/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@eve-super-agent/ui/components/card"
import { Icon } from "@eve-super-agent/ui/components/icon"
import {
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from "@eve-super-agent/ui/components/segmented-control"
import { Skeleton } from "@eve-super-agent/ui/components/skeleton"

import {
  ScreenEmpty,
  ScreenErrorAlert,
  ScreenPage,
  ScreenPageSkeleton,
  type ScreenError,
} from "../parts"
import { ConfirmDialog } from "./memory-parts"

// F11 · Ongoing work (/knowledge/work): the pieces of work that span many chats (a launch, an offsite, a
// reconciliation) and what Eve remembers of each: where it stands, the next step, who is waiting. Ours: T21 and T28
// keep this memory for the agent only, with no page. We add the cards, the state of each (in progress, waiting on
// you, paused, done), the way back to its chats, and Forget, which drops what Eve remembers without deleting the chats.
// It is the person's own: their chats, their work.

export type WorkstreamStatus = "active" | "waiting" | "paused" | "done"

export type Workstream = {
  id: string
  name: string
  status: WorkstreamStatus
  /** Where it stands, in a sentence or two. */
  summary: string
  next?: string
  touched: string
  chats: number
}

export type WorkstreamFilter = "open" | "all"

export function WorkstreamsView({
  workstreams,
  total = workstreams.length,
  filter = "open",
  error,
  failure,
  forgetting,
  onFilterChange,
  onOpen,
  onForget,
  onConfirmForget,
  onCancelForget,
  onStart,
  onRetry,
}: {
  /** The pieces of work the filter keeps. */
  workstreams: readonly Workstream[]
  /** All of them, whatever the filter: none at all is the empty page. */
  total?: number
  filter?: WorkstreamFilter
  error?: ScreenError
  /** A write that did not go through: the key of its message (Screens.F11.errors). */
  failure?: string | null
  /** The piece of work Eve is about to forget, waiting for a yes. */
  forgetting?: Workstream
  onFilterChange?: (filter: WorkstreamFilter) => void
  onOpen?: (id: string) => void
  onForget?: (id: string) => void
  onConfirmForget?: (id: string) => void
  onCancelForget?: () => void
  onStart?: () => void
  onRetry?: () => void
}) {
  const t = useTranslations("Screens.F11")
  const empty = total === 0 && !error
  return (
    <ScreenPage title={t("title")} description={t("description")}>
      {error ? (
        <ScreenErrorAlert
          error={error}
          onRetry={onRetry}
          title={t("errorTitle")}
        />
      ) : empty ? (
        <ScreenEmpty
          icon="layers"
          title={t("emptyTitle")}
          description={t("emptyDescription")}
          action={
            <Button onClick={onStart}>
              <Icon name="message-square" />
              {t("start")}
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4">
          {failure && (
            <Alert variant="destructive" appearance="soft-tone" live>
              <Icon name="circle-alert" />
              <AlertDescription>{t(`errors.${failure}`)}</AlertDescription>
            </Alert>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <SegmentedControl
              aria-label={t("filter")}
              value={filter}
              onValueChange={(next) =>
                next && onFilterChange?.(next as WorkstreamFilter)
              }
            >
              <SegmentedControlIndicator />
              <SegmentedControlItem value="open">
                {t("open")}
              </SegmentedControlItem>
              <SegmentedControlItem value="all">
                {t("all")}
              </SegmentedControlItem>
            </SegmentedControl>
            <span className="text-sm text-muted-foreground">
              {t("count", { count: workstreams.length })}
            </span>
          </div>
          {workstreams.length === 0 && (
            <ScreenEmpty
              icon="layers"
              title={t("noOpenTitle")}
              description={t("noOpenDescription")}
              action={
                <Button
                  variant="outline"
                  onClick={() => onFilterChange?.("all")}
                >
                  {t("showAll")}
                </Button>
              }
            />
          )}
          <div className="grid items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
            {workstreams.map((work) => (
              <Card key={work.id} size="sm">
                <CardHeader>
                  <CardTitle>{work.name}</CardTitle>
                  <CardDescription>
                    {t("touched", { date: work.touched })} ·{" "}
                    {t("chats", { count: work.chats })}
                  </CardDescription>
                  <CardAction>
                    <Status status={work.status} />
                  </CardAction>
                </CardHeader>
                <CardContent>
                  <div className="grid gap-3 text-sm">
                    <p className="m-0">{work.summary}</p>
                    {work.next && (
                      <p className="m-0 flex gap-2 text-muted-foreground">
                        <Icon name="arrow-right" />
                        <span>
                          {t("next")} {work.next}
                        </span>
                      </p>
                    )}
                  </div>
                </CardContent>
                <CardFooter>
                  <div className="flex w-full flex-wrap justify-end gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => onForget?.(work.id)}
                    >
                      {t("forget")}
                    </Button>
                    {work.chats > 0 && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => onOpen?.(work.id)}
                      >
                        {t("openChats")}
                        <Icon name="arrow-right" />
                      </Button>
                    )}
                  </div>
                </CardFooter>
              </Card>
            ))}
          </div>
        </div>
      )}
      <ConfirmDialog
        open={Boolean(forgetting)}
        destructive
        title={t("forgetTitle")}
        description={t("forgetDescription", { name: forgetting?.name ?? "" })}
        confirmLabel={t("forgetConfirm")}
        cancelLabel={t("cancel")}
        onConfirm={() => forgetting && onConfirmForget?.(forgetting.id)}
        onOpenChange={(open) => !open && onCancelForget?.()}
      />
    </ScreenPage>
  )
}

function Status({ status }: { status: WorkstreamStatus }) {
  const t = useTranslations("Screens.F11")
  const variant =
    status === "active"
      ? "info"
      : status === "waiting"
        ? "warning"
        : status === "done"
          ? "success"
          : "secondary"
  return <Badge variant={variant}>{t(`state.${status}`)}</Badge>
}

/** The shape of the loaded page: the filter, then six cards in three columns (head, two lines, the footer). */
export function WorkstreamsSkeleton() {
  return (
    <ScreenPageSkeleton actions={0}>
      <div className="grid gap-4">
        <Skeleton shape="pill" className="w-44" />
        <div className="grid items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <Card key={i} size="sm">
              <div className="flex items-start justify-between gap-3">
                <div className="grid flex-1 gap-1.5">
                  <Skeleton shape="line" className="h-3.5 w-40" />
                  <Skeleton shape="line" className="h-3 w-32" />
                </div>
                <Skeleton shape="pill" className="h-5 w-16" />
              </div>
              <div className="grid gap-2">
                <Skeleton shape="line" className="h-3.5 w-full" />
                <Skeleton shape="line" className="h-3.5 w-3/4" />
              </div>
              <div className="flex justify-end gap-2">
                <Skeleton shape="field" className="h-8 w-20" />
                <Skeleton shape="field" className="h-8 w-28" />
              </div>
            </Card>
          ))}
        </div>
      </div>
    </ScreenPageSkeleton>
  )
}
