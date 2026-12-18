"use client"

import { useTranslations } from "next-intl"
import { useRef, useState, useTransition } from "react"
import { Badge } from "@eve-super-agent/ui/components/badge"
import { Bubble, BubbleContent } from "@eve-super-agent/ui/components/bubble"
import { Button } from "@eve-super-agent/ui/components/button"
import {
  Card,
  CardAction,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@eve-super-agent/ui/components/card"
import { Field, FieldError } from "@eve-super-agent/ui/components/field"
import { Icon, type IconName } from "@eve-super-agent/ui/components/icon"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupTextarea,
} from "@eve-super-agent/ui/components/input-group"
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@eve-super-agent/ui/components/item"
import {
  Message,
  MessageAvatar,
  MessageContent,
  MessageHeader,
} from "@eve-super-agent/ui/components/message"
import {
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from "@eve-super-agent/ui/components/segmented-control"
import { Skeleton } from "@eve-super-agent/ui/components/skeleton"
import { cn } from "@eve-super-agent/ui/lib/cn"

import {
  ScreenEmpty,
  ScreenErrorAlert,
  ScreenPage,
  ScreenPageSkeleton,
  type ScreenError,
} from "../parts"
import { initials } from "./work-parts"

// E16 · Board (/board): every thread the factory takes part in, from GitHub issues and pull requests and from Slack, on
// one board: read a thread, see what Eve decided to do with it (answer, reproduce, open a pull request, review, stay
// silent) and reply. Follows T24 (`app/board/[[...path]]/route.ts`), whose interface comes from the `@vercel/board`
// package and is not in the template: the layout is ours. The list and the open thread sit side by side; on a phone
// the list fills the page and a thread opens on its own page.

export type ThreadSource = "github" | "slack"

export type BoardThread = {
  id: string
  source: ThreadSource
  title: string
  place: string
  updated: string
  state:
    | "needs-reply"
    | "answered"
    | "in-review"
    | "reproducing"
    | "silent"
    | "closed"
  /** What Eve decided to do with the thread, in a few words. */
  decision: string
}

export type ThreadMessage = {
  id: string
  author: string
  agent?: boolean
  at: string
  text: string
}

export type BoardFilter = "all" | ThreadSource

export function BoardView({
  threads,
  selectedId,
  messages,
  filter = "all",
  error,
  focused = false,
  onFilterChange,
  onSelect,
  onBack,
  onReply,
  onOpenFactory,
  onRetry,
}: {
  threads: readonly BoardThread[]
  selectedId?: string
  messages: readonly ThreadMessage[]
  filter?: BoardFilter
  error?: ScreenError
  /** The person opened a thread: on a phone it fills the page, with a way back to the list. */
  focused?: boolean
  onFilterChange?: (filter: BoardFilter) => void
  onSelect?: (id: string) => void
  onBack?: () => void
  onReply?: Reply
  onOpenFactory?: () => void
  onRetry?: () => void
}) {
  const t = useTranslations("Screens.E16")
  const empty = threads.length === 0 && !error
  const selected =
    threads.find((thread) => thread.id === selectedId) ?? threads[0]
  const waiting = threads.filter(
    (thread) => thread.state === "needs-reply"
  ).length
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
          icon="layout-grid"
          title={t("emptyTitle")}
          description={t("emptyDescription")}
          action={
            <Button variant="outline" onClick={onOpenFactory}>
              <Icon name="layers" />
              {t("openFactory")}
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4">
          {focused && (
            <div className="lg:hidden">
              <Button variant="link-plain" size="inline" onClick={onBack}>
                <Icon name="arrow-left" />
                {t("back")}
              </Button>
            </div>
          )}
          <div
            className={cn(
              "flex flex-wrap items-center justify-between gap-3",
              focused && "max-lg:hidden"
            )}
          >
            <SegmentedControl
              aria-label={t("filter")}
              value={filter}
              onValueChange={(next) =>
                next && onFilterChange?.(next as BoardFilter)
              }
            >
              <SegmentedControlIndicator />
              <SegmentedControlItem value="all">
                {t("all")}
              </SegmentedControlItem>
              <SegmentedControlItem value="github">GitHub</SegmentedControlItem>
              <SegmentedControlItem value="slack">Slack</SegmentedControlItem>
            </SegmentedControl>
            <span className="text-sm text-muted-foreground">
              {t("count", { count: threads.length, waiting })}
            </span>
          </div>
          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,460px)]">
            <Card size="sm" className={cn(focused && "max-lg:hidden")}>
              <ItemGroup bleed>
                {threads.map((thread) => (
                  <Item
                    key={thread.id}
                    size="row"
                    nowrap
                    variant={thread.id === selected?.id ? "muted" : "default"}
                    aria-current={
                      thread.id === selected?.id ? "true" : undefined
                    }
                    render={
                      <button
                        type="button"
                        className="text-start"
                        onClick={() => onSelect?.(thread.id)}
                      />
                    }
                  >
                    <ItemMedia variant="icon">
                      <Icon name={SOURCE_ICON[thread.source]} />
                    </ItemMedia>
                    <ItemContent>
                      <ItemTitle>
                        <span className="min-w-0 truncate">{thread.title}</span>
                      </ItemTitle>
                      <ItemDescription>
                        {thread.place} · {thread.updated}
                      </ItemDescription>
                    </ItemContent>
                    <ItemActions>
                      <ThreadState state={thread.state} />
                    </ItemActions>
                  </Item>
                ))}
              </ItemGroup>
            </Card>
            {selected && (
              <Card size="sm" className={cn(!focused && "max-lg:hidden")}>
                <CardHeader>
                  <CardTitle>{selected.title}</CardTitle>
                  <CardDescription>
                    {t(`source.${selected.source}`)} · {selected.place}
                  </CardDescription>
                  <CardAction>
                    <ThreadState state={selected.state} />
                  </CardAction>
                </CardHeader>
                <Item size="xs" variant="muted">
                  <ItemMedia>
                    <Icon name="sparkles" />
                  </ItemMedia>
                  <ItemContent>
                    <ItemTitle size="sm">
                      {t("decision", { decision: selected.decision })}
                    </ItemTitle>
                  </ItemContent>
                </Item>
                <div className="grid gap-4">
                  {messages.map((message) => (
                    <Message key={message.id}>
                      <MessageAvatar aria-hidden="true">
                        {message.agent ? (
                          <Icon name="sparkles" />
                        ) : (
                          initials(message.author)
                        )}
                      </MessageAvatar>
                      <MessageContent>
                        <MessageHeader>
                          {message.author} · {message.at}
                        </MessageHeader>
                        <Bubble variant={message.agent ? "tinted" : "muted"}>
                          <BubbleContent>{message.text}</BubbleContent>
                        </Bubble>
                      </MessageContent>
                    </Message>
                  ))}
                </div>
                <ReplyField key={selected.id} onReply={onReply} />
              </Card>
            )}
          </div>
        </div>
      )}
    </ScreenPage>
  )
}

const SOURCE_ICON: Record<ThreadSource, IconName> = {
  github: "code-xml",
  slack: "message-square-text",
}

/** A reply's answer: ok, or the key of what to say (Screens.E16.errors). */
type Reply = (
  text: string
) => Promise<{ ok: true } | { ok: false; error: string }>

const replied: Reply = async () => ({ ok: true })

function ReplyField({ onReply = replied }: { onReply?: Reply }) {
  const t = useTranslations("Screens.E16")
  const form = useRef<HTMLFormElement>(null)
  const [failure, setFailure] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  return (
    <form
      ref={form}
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        if (pending) return
        const text = String(
          new FormData(event.currentTarget).get("reply") ?? ""
        ).trim()
        if (!text) return setFailure("reply")
        setFailure(null)
        startTransition(async () => {
          const result = await onReply(text)
          if (!result.ok) return setFailure(result.error)
          form.current?.reset()
        })
      }}
    >
      <Field invalid={failure !== null}>
        <InputGroup>
          <InputGroupTextarea
            name="reply"
            aria-label={t("reply")}
            placeholder={t("replyPlaceholder")}
            maxLength={4000}
            onChange={() => failure && setFailure(null)}
          />
          <InputGroupAddon align="block-end">
            <span className="flex-1 text-caption">{t("replyHint")}</span>
            <Button type="submit" size="sm" pending={pending}>
              <Icon name="send" />
              {t("send")}
            </Button>
          </InputGroupAddon>
        </InputGroup>
        {failure && <FieldError>{t(`errors.${failure}`)}</FieldError>}
      </Field>
    </form>
  )
}

function ThreadState({ state }: { state: BoardThread["state"] }) {
  const t = useTranslations("Screens.E16")
  const variant =
    state === "answered"
      ? "success"
      : state === "needs-reply"
        ? "warning"
        : state === "in-review" || state === "reproducing"
          ? "info"
          : "outline"
  return <Badge variant={variant}>{t(`state.${state}`)}</Badge>
}

/** The shape of the loaded page: the filter, seven threads beside the open one. */
export function BoardSkeleton() {
  return (
    <ScreenPageSkeleton actions={0}>
      <div className="grid gap-4">
        <Skeleton shape="pill" className="w-56" />
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,460px)]">
          <Card size="sm">
            <ItemGroup bleed>
              {Array.from({ length: 7 }, (_, i) => (
                <Item key={i} size="row">
                  <Skeleton shape="box" className="size-8" />
                  <ItemContent>
                    <Skeleton shape="line" className="h-3.5 w-3/4" />
                    <Skeleton shape="line" className="h-3 w-1/3" />
                  </ItemContent>
                  <ItemActions>
                    <Skeleton shape="pill" className="h-5 w-20" />
                  </ItemActions>
                </Item>
              ))}
            </ItemGroup>
          </Card>
          <Card size="sm" className="max-lg:hidden">
            <div className="grid gap-2">
              <Skeleton shape="line" className="h-5 w-64" />
              <Skeleton shape="line" className="h-3.5 w-40" />
            </div>
            <Skeleton shape="block" className="h-8 w-full" />
            {Array.from({ length: 3 }, (_, i) => (
              <div key={i} className="flex gap-2">
                <Skeleton shape="circle" className="size-8" />
                <div className="grid flex-1 gap-2">
                  <Skeleton shape="line" className="h-3 w-24" />
                  <Skeleton shape="block" className="h-12 w-4/5" />
                </div>
              </div>
            ))}
            <Skeleton shape="block" className="h-28 w-full" />
          </Card>
        </div>
      </div>
    </ScreenPageSkeleton>
  )
}
