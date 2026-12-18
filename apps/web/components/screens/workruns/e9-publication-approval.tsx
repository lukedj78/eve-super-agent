"use client"

import { useTranslations } from "next-intl"
import { Badge } from "@eve-super-agent/ui/components/badge"
import { Icon, type IconName } from "@eve-super-agent/ui/components/icon"
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@eve-super-agent/ui/components/item"
import { Skeleton } from "@eve-super-agent/ui/components/skeleton"

import { ApprovalCard } from "@/components/blocks/approval-card-01/approval-card"

import {
  ChatColumn,
  EveMessage,
  PersonMessage,
  type ChatStep,
} from "./chat-column"

// E9 · Publication approval (a component in the chat): before Eve publishes, the person sees every entry and asset that
// goes out, new or changed, where to and who can see it, and approves once. The versions shown are the ones published.
// States: waiting for approval, the card being prepared, published, publishing stopped at a failure.
// Origin: ours. T19 (Contentful) posts a "Content Preview" card in Slack with entries and linked references, freezes
// the approved versions and stops at the first failure with no rollback; T20 asks for publish in Slack. We keep T19's
// rules and say them on the card. The card is the app's approval card (blocks/approval-card-01).

export type PublicationItem = {
  title: string
  kind: "entry" | "asset"
  icon: "file-text" | "mail" | "image" | "film"
  detail: string
  change: "new" | "changed"
  result?: "published" | "failed" | "not-published"
}

export type Publication = {
  request: string
  destination: string
  steps: readonly ChatStep[]
  items: readonly PublicationItem[]
  decided?: { by: string; at: string }
  failure?: string
}

export type PublicationState = "waiting" | "loading" | "published" | "stopped"

const resultBadge = {
  published: "success",
  failed: "destructive",
  "not-published": "secondary",
} as const

export function PublicationApprovalView({
  publication,
  state = "waiting",
  onApprove,
  onReject,
}: {
  publication: Publication
  state?: PublicationState
  onApprove?: () => void
  onReject?: () => void
}) {
  const t = useTranslations("Screens.E9")
  return (
    <ChatColumn busy={state === "loading"}>
      <PersonMessage>{publication.request}</PersonMessage>
      <EveMessage
        steps={
          state === "loading"
            ? [{ title: t("preparing"), status: "running" }]
            : publication.steps
        }
        text={
          state === "loading"
            ? undefined
            : state === "published"
              ? t("publishedText")
              : state === "stopped"
                ? t("stoppedText")
                : t("waitingText")
        }
      >
        <PublicationCard
          publication={publication}
          state={state}
          onApprove={onApprove}
          onReject={onReject}
        />
      </EveMessage>
    </ChatColumn>
  )
}

/**
 * The approval card itself, under Eve's steps and words: every entry and asset that goes out, then what was published
 * or where it stopped. The chat draws it from the publishing tool's call (P-8).
 */
export function PublicationCard({
  publication,
  state = "waiting",
  stoppedNote,
  onApprove,
  onReject,
}: {
  publication: Pick<
    Publication,
    "destination" | "items" | "decided" | "failure"
  >
  state?: PublicationState
  /** Under "publish the rest": what stays live; the board's own words without one. */
  stoppedNote?: string
  onApprove?: () => void
  onReject?: () => void
}) {
  const t = useTranslations("Screens.E9")
  const entries = publication.items.filter((item) => item.kind === "entry")
  const assets = publication.items.filter((item) => item.kind === "asset")
  const left = publication.items.filter(
    (item) => item.result && item.result !== "published"
  ).length
  const title = t("title", { entries: entries.length, assets: assets.length })
  return (
    <ApprovalCard
      title={title}
      description={
        state === "stopped"
          ? publication.failure
          : t("description", { destination: publication.destination })
      }
      status={
        state === "published"
          ? { label: t("status.published"), tone: "success" }
          : state === "stopped"
            ? { label: t("status.stopped"), tone: "danger" }
            : { label: t("status.waiting"), tone: "warning" }
      }
      loading={state === "loading"}
      faithful
      primary={{
        label:
          state === "stopped"
            ? t("publishRest", { count: left })
            : t("approve"),
        confirm: title,
        icon: "send",
        onClick: () => onApprove?.(),
        irreversible:
          state === "stopped"
            ? (stoppedNote ?? t("stoppedNote"))
            : t("irreversible"),
      }}
      secondary={[
        {
          label: state === "stopped" ? t("leave") : t("reject"),
          onClick: () => onReject?.(),
        },
      ]}
      decided={
        state === "published" && publication.decided
          ? t("decided", {
              person: publication.decided.by,
              when: publication.decided.at,
            })
          : undefined
      }
    >
      {state === "loading" ? (
        <div className="grid gap-4" aria-hidden="true">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="flex items-center gap-3">
              <Skeleton shape="box" className="size-8" />
              <div className="grid flex-1 gap-1.5">
                <Skeleton shape="line" className="h-3.5 w-48 max-w-full" />
                <Skeleton shape="line" className="h-3 w-32" />
              </div>
              <Skeleton shape="pill" className="h-5 w-12" />
            </div>
          ))}
        </div>
      ) : (
        <div className="grid gap-4">
          <Group
            label={t("entries", { count: entries.length })}
            items={entries}
          />
          <Group label={t("assets", { count: assets.length })} items={assets} />
        </div>
      )}
    </ApprovalCard>
  )
}

function Group({
  label,
  items,
}: {
  label: string
  items: readonly PublicationItem[]
}) {
  const t = useTranslations("Screens.E9")
  if (items.length === 0) return null
  return (
    <div className="grid gap-1">
      <h4 className="m-0 text-caption text-muted-foreground">{label}</h4>
      <ItemGroup bleed aria-label={label}>
        {items.map((item) => (
          <Item key={item.title} size="xs">
            <ItemMedia variant="icon">
              <Icon name={item.icon as IconName} />
            </ItemMedia>
            <ItemContent>
              <ItemTitle>{item.title}</ItemTitle>
              <ItemDescription>{item.detail}</ItemDescription>
            </ItemContent>
            <ItemActions>
              {item.result ? (
                <Badge variant={resultBadge[item.result]} size="sm">
                  {t(`result.${item.result}`)}
                </Badge>
              ) : (
                <Badge
                  variant={item.change === "new" ? "info" : "secondary"}
                  size="sm"
                >
                  {t(`change.${item.change}`)}
                </Badge>
              )}
            </ItemActions>
          </Item>
        ))}
      </ItemGroup>
    </div>
  )
}

/** The card while Eve prepares it, in the chat. */
export function PublicationApprovalSkeleton({
  publication,
}: {
  publication: Publication
}) {
  return <PublicationApprovalView publication={publication} state="loading" />
}
