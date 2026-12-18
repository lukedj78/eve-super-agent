"use client"

import type { ReactNode } from "react"
import { useTranslations } from "next-intl"
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@eve-super-agent/ui/components/alert"
import { Badge } from "@eve-super-agent/ui/components/badge"
import { Bubble, BubbleContent } from "@eve-super-agent/ui/components/bubble"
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
  MessageContent,
  MessageHeader,
} from "@eve-super-agent/ui/components/message"
import { Skeleton } from "@eve-super-agent/ui/components/skeleton"
import { Switch } from "@eve-super-agent/ui/components/switch"
import { Textarea } from "@eve-super-agent/ui/components/textarea"

import {
  ScreenEmpty,
  ScreenErrorAlert,
  ScreenPage,
  ScreenPageSkeleton,
  type ScreenError,
} from "../parts"

// K1 · Support console (/support, support agents): the conversations Eve handed to a person. On the left the
// escalation queue, oldest wait first; on the right the open conversation with why Eve escalated it, the takeover
// switch (while it is on Eve stays silent and the reply goes to the customer word for word), the reply and Resolve.
// Template: T27 Support Agent (agent/lib/dashboard.ts: escalation queue and side panel; agent/hooks/human-takeover.ts).
// Ours: the reason for the escalation sits on top of the conversation, the queue says how long each case has waited,
// and the reply box only opens while takeover is on, so nobody answers over Eve.

export type SupportCaseStatus = "escalated" | "specialist" | "eve" | "resolved"

export type SupportCase = {
  id: string
  customer: string
  email: string
  topic: string
  waiting: string
  channel: string
  order?: string
  status: SupportCaseStatus
}

export type SupportMessage = {
  id: string
  from: "customer" | "eve" | "specialist"
  name: string
  time: string
  text: string
}

export type SupportConversation = {
  caseId: string
  /** Why Eve handed it over, in a sentence; none when Eve never did. */
  escalation?: string
  messages: readonly SupportMessage[]
  /** Another person holds it: their name. The takeover switch is theirs. */
  heldBy?: string
  /** When it was resolved, for a resolved one. */
  resolvedOn?: string
}

const caseVariant = {
  escalated: "warning",
  specialist: "info",
  eve: "secondary",
  resolved: "success",
} as const

export function SupportConsoleView({
  cases,
  conversation,
  takeover = false,
  resolved = false,
  off,
  failure,
  error,
  onSelect,
  onTakeoverChange,
  onReply,
  onResolve,
  onShowResolved,
  onRetry,
}: {
  cases: readonly SupportCase[]
  /** The open conversation: one of the cases. */
  conversation?: SupportConversation
  takeover?: boolean
  /** The resolved conversations, the latest first, read only. */
  resolved?: boolean
  /** The support module is off in this workspace: what the page says instead (SupportOff). */
  off?: ReactNode
  /** The last change did not go through: why, in a sentence. */
  failure?: string
  error?: ScreenError
  onSelect?: (caseId: string) => void
  onTakeoverChange?: (on: boolean) => void
  onReply?: (text: string) => void | boolean | Promise<boolean>
  onResolve?: () => void
  onShowResolved?: () => void
  onRetry?: () => void
}) {
  const t = useTranslations("Screens.K1")
  const empty = cases.length === 0 && !error
  const waiting = resolved
    ? 0
    : cases.filter((c) => c.status === "escalated").length
  const open = cases.find((c) => c.id === conversation?.caseId)
  return (
    <ScreenPage
      wide
      title={t("title")}
      description={t("description")}
      badges={
        !error &&
        !off &&
        !empty &&
        waiting > 0 && (
          <Badge variant="warning">
            {t("waitingCount", { count: waiting })}
          </Badge>
        )
      }
      actions={
        !off &&
        (resolved ? (
          <Button variant="outline" onClick={onShowResolved}>
            <Icon name="inbox" />
            {t("backToQueue")}
          </Button>
        ) : (
          <Button variant="outline" onClick={onShowResolved}>
            <Icon name="circle-check" />
            {t("resolved")}
          </Button>
        ))
      }
    >
      {off ? (
        off
      ) : error ? (
        <ScreenErrorAlert
          error={error}
          title={t("errorTitle")}
          onRetry={onRetry}
        />
      ) : empty ? (
        resolved ? (
          <ScreenEmpty
            icon="circle-check"
            title={t("resolvedEmptyTitle")}
            description={t("resolvedEmptyDescription")}
            action={
              <Button variant="outline" onClick={onShowResolved}>
                {t("backToQueue")}
              </Button>
            }
          />
        ) : (
          <ScreenEmpty
            icon="inbox"
            title={t("emptyTitle")}
            description={t("emptyDescription")}
            action={
              <Button variant="outline" onClick={onShowResolved}>
                {t("seeResolved")}
              </Button>
            }
          />
        )
      ) : (
        <div className="grid gap-6">
          {failure && (
            <Alert variant="destructive" live>
              <Icon name="circle-alert" />
              <AlertTitle>{t("failureTitle")}</AlertTitle>
              <AlertDescription>{failure}</AlertDescription>
            </Alert>
          )}
          <div className="grid items-start gap-6 lg:grid-cols-[26rem_minmax(0,1fr)]">
            <Card size="sm" role="region" aria-labelledby="k1-queue">
              <CardHeader>
                <CardTitle id="k1-queue">
                  {resolved ? t("resolvedQueue") : t("queue")}
                </CardTitle>
                <CardDescription>
                  {resolved
                    ? t("resolvedQueueDescription")
                    : t("queueDescription")}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ItemGroup bleed>
                  {cases.map((c) => (
                    <Item
                      key={c.id}
                      size="row"
                      variant={c.id === open?.id ? "muted" : "default"}
                      aria-current={c.id === open?.id ? "true" : undefined}
                      nowrap
                      render={
                        <a
                          href={`?case=${c.id}`}
                          onClick={(event) => {
                            if (!onSelect) return
                            event.preventDefault()
                            onSelect(c.id)
                          }}
                        />
                      }
                    >
                      <ItemContent>
                        <ItemTitle>
                          <span className="truncate">{c.topic}</span>
                        </ItemTitle>
                        <ItemDescription>
                          {c.customer} ·{" "}
                          {resolved
                            ? t("resolvedAgo", { time: c.waiting })
                            : t("waited", { time: c.waiting })}
                        </ItemDescription>
                      </ItemContent>
                      <ItemActions>
                        <Badge variant={caseVariant[c.status]} size="sm">
                          {t(`status.${c.status}`)}
                        </Badge>
                      </ItemActions>
                    </Item>
                  ))}
                </ItemGroup>
              </CardContent>
            </Card>
            {open && conversation && (
              <Conversation
                open={open}
                conversation={conversation}
                takeover={takeover}
                onTakeoverChange={onTakeoverChange}
                onReply={onReply}
                onResolve={onResolve}
              />
            )}
          </div>
        </div>
      )}
    </ScreenPage>
  )
}

function Conversation({
  open,
  conversation,
  takeover,
  onTakeoverChange,
  onReply,
  onResolve,
}: {
  open: SupportCase
  conversation: SupportConversation
  takeover: boolean
  onTakeoverChange?: (on: boolean) => void
  onReply?: (text: string) => void | boolean | Promise<boolean>
  onResolve?: () => void
}) {
  const t = useTranslations("Screens.K1")
  const closed = open.status === "resolved"
  return (
    <Card size="sm" role="region" aria-labelledby="k1-conversation">
      <CardHeader>
        <CardTitle id="k1-conversation">{open.customer}</CardTitle>
        <CardDescription>
          {[
            open.email,
            open.order && t("order", { order: open.order }),
            open.channel,
          ]
            .filter(Boolean)
            .join(" · ")}
        </CardDescription>
        <CardAction>
          <Badge variant={caseVariant[open.status]}>
            {t(`status.${open.status}`)}
          </Badge>
        </CardAction>
      </CardHeader>
      <CardContent>
        <div className="grid gap-5">
          {conversation.escalation && (
            <Alert variant="warning" inset>
              <Icon name="triangle-alert" />
              <AlertTitle>{t("whyTitle")}</AlertTitle>
              <AlertDescription>{conversation.escalation}</AlertDescription>
            </Alert>
          )}
          <section aria-label={t("messages")} className="flex flex-col gap-4">
            {conversation.messages.map((m) => (
              <Message
                key={m.id}
                align={m.from === "customer" ? "start" : "end"}
              >
                <MessageContent>
                  <MessageHeader>
                    {m.name} · {m.time}
                  </MessageHeader>
                  <Bubble
                    align={m.from === "customer" ? "start" : "end"}
                    variant={
                      m.from === "customer"
                        ? "muted"
                        : m.from === "eve"
                          ? "outline"
                          : "secondary"
                    }
                  >
                    <BubbleContent>{m.text}</BubbleContent>
                  </Bubble>
                </MessageContent>
              </Message>
            ))}
          </section>
          {!closed && (
            <Item variant="outline" size="sm">
              <ItemMedia variant="icon">
                <Icon name="hand" />
              </ItemMedia>
              <ItemContent>
                <ItemTitle>{t("takeover")}</ItemTitle>
                <ItemDescription>
                  {conversation.heldBy
                    ? t("heldBy", { name: conversation.heldBy })
                    : takeover
                      ? t("takeoverOn")
                      : t("takeoverOff")}
                </ItemDescription>
              </ItemContent>
              <ItemActions>
                <Switch
                  aria-label={t("takeover")}
                  checked={takeover || !!conversation.heldBy}
                  disabled={!!conversation.heldBy}
                  onCheckedChange={(on) => onTakeoverChange?.(on)}
                />
              </ItemActions>
            </Item>
          )}
        </div>
      </CardContent>
      <CardFooter>
        {closed ? (
          <span className="text-sm text-muted-foreground">
            {t("resolvedOn", { time: conversation.resolvedOn ?? "" })}
          </span>
        ) : conversation.heldBy ? (
          <span className="text-sm text-muted-foreground">
            {t("heldFooter", { name: conversation.heldBy })}
          </span>
        ) : takeover ? (
          <form
            className="grid w-full gap-3"
            onSubmit={async (event) => {
              event.preventDefault()
              const form = event.currentTarget
              const text = new FormData(form).get("reply")
              if (typeof text !== "string" || !text.trim()) return
              // The reply box empties once the reply went through; a refused one stays to be sent again.
              if ((await onReply?.(text.trim())) !== false) form.reset()
            }}
          >
            <Textarea
              name="reply"
              rows={3}
              aria-label={t("reply")}
              placeholder={t("replyPlaceholder", { name: open.customer })}
            />
            <div className="flex flex-wrap items-center justify-end gap-2">
              <span className="me-auto text-caption text-muted-foreground">
                {t("wordForWord")}
              </span>
              <Button type="button" variant="outline" onClick={onResolve}>
                <Icon name="circle-check" />
                {t("resolve")}
              </Button>
              <Button type="submit">
                <Icon name="send" />
                {t("send")}
              </Button>
            </div>
          </form>
        ) : (
          <div className="flex w-full flex-wrap items-center justify-end gap-2">
            <span className="me-auto text-sm text-muted-foreground">
              {t("eveAnswering")}
            </span>
            <Button variant="outline" onClick={onResolve}>
              <Icon name="circle-check" />
              {t("resolve")}
            </Button>
          </div>
        )}
      </CardFooter>
    </Card>
  )
}

/** The shape of the console: the head, the queue of six rows, the conversation with its reply. */
export function SupportConsoleSkeleton() {
  return (
    <ScreenPageSkeleton wide badges>
      <div className="grid items-start gap-6 lg:grid-cols-[26rem_minmax(0,1fr)]">
        <Card size="sm">
          <div className="grid gap-2">
            <Skeleton shape="line" className="h-4 w-36" />
            <Skeleton shape="line" className="h-3 w-52" />
          </div>
          <ItemGroup bleed>
            {Array.from({ length: 6 }, (_, i) => (
              <Item key={i} size="row">
                <ItemContent>
                  <Skeleton shape="line" className="h-3.5 w-4/5" />
                  <Skeleton shape="line" className="h-3 w-1/2" />
                </ItemContent>
                <ItemActions>
                  <Skeleton shape="pill" className="h-5 w-16" />
                </ItemActions>
              </Item>
            ))}
          </ItemGroup>
        </Card>
        <Card size="sm" className="max-lg:hidden">
          <div className="grid gap-2">
            <Skeleton shape="line" className="h-4 w-40" />
            <Skeleton shape="line" className="h-3 w-72" />
          </div>
          <Skeleton shape="block" className="h-16 w-full" />
          <div className="grid gap-4">
            <div className="flex justify-start">
              <Skeleton shape="block" className="h-10 w-80" />
            </div>
            <div className="flex justify-end">
              <Skeleton shape="block" className="h-16 w-96" />
            </div>
            <div className="flex justify-start">
              <Skeleton shape="block" className="h-10 w-64" />
            </div>
          </div>
          <Skeleton shape="block" className="h-16 w-full" />
          <Skeleton shape="block" className="h-24 w-full" />
        </Card>
      </div>
    </ScreenPageSkeleton>
  )
}
