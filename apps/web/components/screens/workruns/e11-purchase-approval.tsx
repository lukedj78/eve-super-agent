"use client"

import { useTranslations } from "next-intl"
import {
  Alert,
  AlertAction,
  AlertDescription,
  AlertTitle,
} from "@eve-super-agent/ui/components/alert"
import { Button } from "@eve-super-agent/ui/components/button"
import { Icon } from "@eve-super-agent/ui/components/icon"

import { ApprovalCard } from "@/components/blocks/approval-card-01/approval-card"

import {
  ChatColumn,
  EveMessage,
  PersonMessage,
  type ChatStep,
} from "./chat-column"

// E11 · Purchase approval (a component in the chat): Eve has reached the checkout and asks before it pays. The card says
// what, from whom, every line of the price and the final total the seller fixed, the card it pays with, and the checks
// against the person's limit; one approval, one charge. States: waiting for approval, the card being prepared, bought,
// and the total changed after approval was asked (the approval is cancelled, nothing is charged).
// Origin: ours. T21 (Commerce) approves on the payment provider's page and T22 in iMessage; we ask in the chat with the
// app's approval card (blocks/approval-card-01), and never charge a total other than the one approved.

export type Purchase = {
  request: string
  steps: readonly ChatStep[]
  item: string
  seller: string
  lines: readonly { label: string; value: string }[]
  total: string
  card: string
  checks: readonly string[]
  decided?: { by: string; at: string; order: string }
  /** The total the seller asked once approval was waiting, when it changed. */
  changed?: { total: string; limit: string }
}

export type PurchaseState = "waiting" | "loading" | "bought" | "changed"

export function PurchaseApprovalView({
  purchase,
  state = "waiting",
  onApprove,
  onReject,
  onAskAgain,
}: {
  purchase: Purchase
  state?: PurchaseState
  onApprove?: () => void
  onReject?: () => void
  onAskAgain?: () => void
}) {
  const t = useTranslations("Screens.E11")
  return (
    <ChatColumn busy={state === "loading"}>
      <PersonMessage>{purchase.request}</PersonMessage>
      {state === "changed" && purchase.changed ? (
        <EveMessage
          steps={[
            ...purchase.steps.slice(0, -1),
            { title: t("checkout"), detail: purchase.seller, status: "error" },
          ]}
        >
          <PurchaseCard
            purchase={purchase}
            state={state}
            onAskAgain={onAskAgain}
          />
        </EveMessage>
      ) : (
        <EveMessage
          steps={
            state === "loading"
              ? [
                  ...purchase.steps.slice(0, -1),
                  {
                    title: t("checkout"),
                    detail: purchase.seller,
                    status: "running",
                  },
                ]
              : purchase.steps
          }
          text={
            state === "loading"
              ? undefined
              : state === "bought"
                ? t("boughtText")
                : t("waitingText")
          }
        >
          <PurchaseCard
            purchase={purchase}
            state={state}
            onApprove={onApprove}
            onReject={onReject}
          />
        </EveMessage>
      )}
    </ChatColumn>
  )
}

/**
 * The approval card itself, under Eve's steps and words: the price line by line and the total the seller fixed, the
 * card and the checks; once bought, who approved it and the order; a total that changed cancels it. The chat draws it
 * from the buying tool's call (P-8).
 */
export function PurchaseCard({
  purchase,
  state = "waiting",
  description,
  onApprove,
  onReject,
  onAskAgain,
}: {
  purchase: Omit<Purchase, "request" | "steps">
  state?: PurchaseState
  /** Who sells it and where it goes, in a sentence; the board's own words without one. */
  description?: string
  onApprove?: () => void
  onReject?: () => void
  onAskAgain?: () => void
}) {
  const t = useTranslations("Screens.E11")
  const title = t("title", { item: purchase.item })
  if (state === "changed" && purchase.changed)
    return (
      <Alert variant="destructive" live>
        <Icon name="circle-alert" />
        <AlertTitle>{t("changedTitle")}</AlertTitle>
        <AlertDescription>
          {t("changedDescription", {
            total: purchase.changed.total,
            approved: purchase.total,
            limit: purchase.changed.limit,
          })}
        </AlertDescription>
        <AlertAction>
          <Button variant="outline" size="sm" onClick={onAskAgain}>
            {t("askAgain")}
          </Button>
        </AlertAction>
      </Alert>
    )
  return (
    <ApprovalCard
      title={title}
      description={description ?? t("description", { seller: purchase.seller })}
      status={
        state === "bought"
          ? { label: t("status.bought"), tone: "success" }
          : { label: t("status.waiting"), tone: "warning" }
      }
      loading={state === "loading"}
      faithful
      figures={[{ label: t("finalTotal"), value: purchase.total }]}
      details={[
        ...purchase.lines.map((line) => ({
          label: line.label,
          value: line.value,
        })),
        { label: t("payWith"), value: purchase.card },
      ]}
      checks={purchase.checks.map((check) => ({
        label: check,
        tone: "success" as const,
      }))}
      primary={{
        label: t("approve", { total: purchase.total }),
        confirm: title,
        icon: "credit-card",
        onClick: () => onApprove?.(),
        irreversible: t("irreversible"),
      }}
      secondary={[{ label: t("reject"), onClick: () => onReject?.() }]}
      decided={
        state === "bought" && purchase.decided
          ? t("decided", {
              person: purchase.decided.by,
              when: purchase.decided.at,
              order: purchase.decided.order,
            })
          : undefined
      }
    />
  )
}

/** The card while Eve reaches the checkout, in the chat. */
export function PurchaseApprovalSkeleton({ purchase }: { purchase: Purchase }) {
  return <PurchaseApprovalView purchase={purchase} state="loading" />
}
