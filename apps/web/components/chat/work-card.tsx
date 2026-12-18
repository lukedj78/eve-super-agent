"use client"

import { useTranslations } from "next-intl"
import type { InteractionOption } from "eve/events"
import type { EveToolPart } from "eve/react"

import { AnalystCard } from "@/components/screens/workruns/e7-analyst-answer"
import { PublicationCard } from "@/components/screens/workruns/e9-publication-approval"
import { PurchaseCard } from "@/components/screens/workruns/e11-purchase-approval"
import type { WorkAsk, WorkOutcome } from "@/lib/chat/work-cards"

import { InteractionCard, type Answer } from "./interaction-card"

const isPrimary = (option: InteractionOption) => option.style === "primary"
const refusalOf = (options: readonly InteractionOption[]) =>
  options.find((option) => option.style === "danger") ??
  options.find((option) => !isPrimary(option))

/**
 * One call of work Eve asks about first (E7, E9, E11), as one card through its life: waiting for the approval, the work
 * under way, then how it went. A refused approval is the approval card's own refusal (B6). What a card offers once the
 * work stopped (the query again, the items left, a new total) is a request to Eve, sent as the person's message.
 */
export function WorkCard({
  part,
  ask,
  outcome,
  onAnswer,
  answering,
  onSay,
}: {
  part: EveToolPart
  ask: WorkAsk | null
  outcome: WorkOutcome | null
  onAnswer: (answer: Answer) => void
  answering: boolean
  onSay: (text: string) => void
}) {
  const t = useTranslations("Chat.work")
  const interaction = part.interaction
  const options = interaction?.request.options ?? []
  const approve = options.find(isPrimary) ?? options[0]
  const refuse = refusalOf(options)
  const open = interaction?.status === "open"
  if (
    interaction &&
    !open &&
    (interaction.outcome !== "accepted" ||
      interaction.answer?.optionId === refuse?.id)
  )
    return (
      <InteractionCard
        interaction={interaction}
        onAnswer={onAnswer}
        disabled={answering}
      />
    )
  const answer = (option?: InteractionOption) =>
    open && option && !answering && interaction
      ? () =>
          onAnswer({
            interactionId: interaction.interactionId,
            optionId: option.id,
          })
      : undefined
  const failed = part.state === "failed" || part.state === "cancelled"
  const failure = part.state !== "streaming" ? part.error?.message : undefined

  if (outcome?.ui === "analyst-answer")
    return <AnalystCard answer={outcome.result} />
  if (ask?.ui === "query-cost")
    return (
      <AnalystCard
        answer={ask.result}
        state={open ? "approval" : failed ? "failed" : "loading"}
        description={ask.description ?? t("queryReads")}
        error={failure ? { message: failure } : undefined}
        onApprove={answer(approve)}
        onCancel={answer(refuse)}
        onRetry={() => onSay(t("queryAgain"))}
      />
    )

  if (ask?.ui === "publication") {
    const result = outcome?.ui === "publication-result" ? outcome : null
    const stopped =
      failed ||
      Boolean(result?.items.some((item) => item.result !== "published"))
    return (
      <PublicationCard
        publication={{
          destination: ask.destination,
          items: result?.items ?? ask.items,
          decided: result?.decided,
          failure: result?.failure ?? failure ?? t("publicationStopped"),
        }}
        stoppedNote={t("publicationNote")}
        state={
          open
            ? "waiting"
            : stopped
              ? "stopped"
              : result
                ? "published"
                : "loading"
        }
        onApprove={
          open
            ? answer(approve)
            : stopped && !answering
              ? () => onSay(t("publishRest"))
              : undefined
        }
        onReject={
          open
            ? answer(refuse)
            : stopped && !answering
              ? () => onSay(t("leaveRest"))
              : undefined
        }
      />
    )
  }

  if (ask?.ui === "purchase") {
    if (failed) return null
    const changed = outcome?.ui === "purchase-changed" ? outcome.changed : null
    const decided = outcome?.ui === "purchase-result" ? outcome.decided : null
    return (
      <PurchaseCard
        description={
          ask.description ?? t("purchaseFrom", { seller: ask.purchase.seller })
        }
        purchase={{
          ...ask.purchase,
          ...(changed ? { changed } : {}),
          ...(decided ? { decided } : {}),
        }}
        state={
          open
            ? "waiting"
            : changed
              ? "changed"
              : decided
                ? "bought"
                : "loading"
        }
        onApprove={answer(approve)}
        onReject={answer(refuse)}
        onAskAgain={() =>
          onSay(t("askAgain", { total: changed?.total ?? ask.purchase.total }))
        }
      />
    )
  }
  return null
}
