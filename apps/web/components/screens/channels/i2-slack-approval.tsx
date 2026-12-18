"use client"

import { useTranslations } from "next-intl"
import { Badge } from "@eve-super-agent/ui/components/badge"
import { Bubble, BubbleContent } from "@eve-super-agent/ui/components/bubble"
import { Button } from "@eve-super-agent/ui/components/button"
import { Icon } from "@eve-super-agent/ui/components/icon"

import {
  ChannelMock,
  ThreadActions,
  ThreadMessage,
  ThreadText,
  type Speaker,
} from "./channel-parts"

// I2 · Slack approval buttons (channel: slack). Eve asks for approval in the channel where the work came from: what
// it will do, the facts it checked, who may approve and until when, then Approve, Reject and Open in Eve. Once decided
// the buttons give way to the outcome and Eve reports the result in the thread. Follows T17 to T20 (an approval
// card in Slack before publishing or changing content). Ours: the card names who may approve and when the request
// expires, and Open in Eve leads to the same approval on the web, which every channel falls back to.

export type ApprovalDecision = "pending" | "approved" | "rejected" | "expired"

export type SlackApproval = {
  /** The message that asked Eve, before the approval. */
  request: { from: Speaker; time: string; text: string }
  eve: Speaker
  time: string
  /** Eve's words over the card. */
  intro: string
  title: string
  details: readonly { label: string; value: string }[]
  approvers: string
  /** After the decision: who decided and when, and Eve's report in the thread. */
  decidedBy: string
  decidedAt: string
  result?: { time: string; text: string }
}

export function SlackApprovalView({
  place,
  approval,
  decision = "pending",
  onApprove,
  onReject,
  onOpen,
}: {
  place: string
  approval: SlackApproval
  decision?: ApprovalDecision
  onApprove?: () => void
  onReject?: () => void
  onOpen?: () => void
}) {
  const t = useTranslations("Screens.I2")
  const { request, eve } = approval
  return (
    <ChannelMock
      icon="message-square-text"
      channel={t("channel")}
      place={place}
    >
      <ThreadMessage from={request.from} time={request.time}>
        <ThreadText text={request.text} />
      </ThreadMessage>
      <ThreadMessage from={eve} time={approval.time}>
        <ThreadText text={approval.intro} />
        <Bubble variant="outline" className="max-md:max-w-full">
          <BubbleContent>
            <div className="grid gap-3 py-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-label">{approval.title}</span>
                <Status decision={decision} />
              </div>
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 md:gap-x-6">
                {approval.details.map((detail) => (
                  <div key={detail.label} className="contents">
                    <dt className="text-muted-foreground">{detail.label}</dt>
                    <dd>{detail.value}</dd>
                  </div>
                ))}
              </dl>
              {decision === "pending" ? (
                <>
                  <ThreadActions>
                    <Button size="sm" onClick={onApprove}>
                      <Icon name="check" />
                      {t("approve")}
                    </Button>
                    <Button size="sm" variant="outline" onClick={onReject}>
                      {t("reject")}
                    </Button>
                    <Button size="sm" variant="ghost" onClick={onOpen}>
                      <Icon name="external-link" />
                      {t("open")}
                    </Button>
                  </ThreadActions>
                  <span className="text-caption text-muted-foreground">
                    {t("who", { approvers: approval.approvers })}
                  </span>
                </>
              ) : (
                <span className="text-caption text-muted-foreground">
                  {decision === "expired"
                    ? t("expiredNote")
                    : t(
                        decision === "approved"
                          ? "approvedNote"
                          : "rejectedNote",
                        {
                          name: approval.decidedBy,
                          time: approval.decidedAt,
                        }
                      )}
                </span>
              )}
            </div>
          </BubbleContent>
        </Bubble>
      </ThreadMessage>
      {decision === "approved" && approval.result && (
        <ThreadMessage from={eve} time={approval.result.time}>
          <ThreadText text={approval.result.text} />
        </ThreadMessage>
      )}
      {decision === "rejected" && (
        <ThreadMessage from={eve} time={approval.decidedAt}>
          <ThreadText text={t("rejectedReply")} />
        </ThreadMessage>
      )}
      {decision === "expired" && (
        <ThreadMessage from={eve} time={approval.decidedAt}>
          <ThreadText text={t("expiredReply")} />
        </ThreadMessage>
      )}
    </ChannelMock>
  )
}

function Status({ decision }: { decision: ApprovalDecision }) {
  const t = useTranslations("Screens.I2")
  const variant =
    decision === "approved"
      ? "success"
      : decision === "rejected"
        ? "destructive"
        : decision === "expired"
          ? "secondary"
          : "warning"
  return <Badge variant={variant}>{t(`state.${decision}`)}</Badge>
}
