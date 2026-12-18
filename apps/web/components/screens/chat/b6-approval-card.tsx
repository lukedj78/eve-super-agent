"use client"

import { useTranslations } from "next-intl"
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@eve-super-agent/ui/components/alert"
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
import {
  Field,
  FieldDescription,
  FieldLabel,
} from "@eve-super-agent/ui/components/field"
import { Icon, type IconName } from "@eve-super-agent/ui/components/icon"
import { Textarea } from "@eve-super-agent/ui/components/textarea"
import { Trace } from "@eve-super-agent/ui/components/trace"
import { Typeset } from "@eve-super-agent/ui/components/typography"

import { ApprovalCard } from "@/components/blocks/approval-card-01/approval-card"

import type { ScreenError } from "../parts"
import {
  AssistantMessage,
  ComposerShape,
  ConversationColumn,
  StepLine,
  UserMessage,
} from "./conversation"

// B6 · Approval card (US-3): before a step that cannot be undone (an email sent, money spent, a file written to
// GitHub) the turn stops and asks. Follows T4's sample card, T16 (delete a task), T22 (spend) and T6 (GitHub writes),
// drawn with the app's approval block (approval-card-01): what will happen, to whom, what cannot be undone, one yellow
// Approve. Ours: Reject asks for one sentence so Eve knows what to change, and the card keeps its outcome (sent,
// rejected with the reason, failed with Try again) in the conversation once decided. While it waits the turn is
// running, so the composer shows Stop and the card holds the only yellow.

export type ApprovalRequest = {
  request: string
  intro: string
  title: string
  summary: string
  to: string
  subject: string
  from: string
  preview: string
  decidedAt: string
}

export type ApprovalStage = "waiting" | "rejecting" | "approved" | "rejected"

export function ApprovalCardView({
  approval,
  stage = "waiting",
  reason,
  error,
  onApprove,
  onReject,
  onRetry,
}: {
  approval: ApprovalRequest
  stage?: ApprovalStage
  /** The sentence that goes with a rejection. */
  reason?: string
  /** Approved, but the step failed. */
  error?: ScreenError
  onApprove?: () => void
  onReject?: (reason: string) => void
  onRetry?: () => void
}) {
  const t = useTranslations("Screens.B6")
  const details = [
    { label: t("to"), value: approval.to },
    { label: t("subject"), value: approval.subject },
    { label: t("from"), value: approval.from },
  ]
  const waiting = stage === "waiting" || stage === "rejecting"
  return (
    <ConversationColumn composer={<ComposerShape busy={waiting && !error} />}>
      <UserMessage text={approval.request} />
      <AssistantMessage
        text={[approval.intro]}
        before={
          <Trace>
            <StepLine>{t("drafted")}</StepLine>
            <StepLine
              status={
                waiting && !error ? "running" : error ? "error" : undefined
              }
            >
              {waiting && !error
                ? t("waitingStep")
                : error
                  ? t("failedStep")
                  : stage === "rejected"
                    ? t("rejectedStep")
                    : t("sentStep")}
            </StepLine>
          </Trace>
        }
      >
        <ApprovalStageCard
          title={approval.title}
          summary={approval.summary}
          details={details}
          preview={approval.preview}
          stage={stage}
          reason={reason}
          error={error}
          approve={{ label: t("approve"), icon: "send" }}
          confirm={t("confirm", { to: approval.to })}
          irreversible={t("irreversible")}
          decided={
            stage === "approved"
              ? t("sent", { to: approval.to, time: approval.decidedAt })
              : t("rejectedDescription", { time: approval.decidedAt })
          }
          onApprove={onApprove}
          onReject={onReject}
          onRetry={onRetry}
        />
      </AssistantMessage>
    </ConversationColumn>
  )
}

/**
 * The card itself, as the chat draws it in the turn that waits: what will happen and to whom, the one yellow Approve,
 * Reject that asks for one sentence, and once decided what happened (approved with when, rejected with the reason,
 * failed with Try again).
 */
export function ApprovalStageCard({
  title,
  summary,
  details,
  preview,
  stage = "waiting",
  reason,
  error,
  approve,
  confirm,
  irreversible,
  decided,
  onApprove,
  onReject,
  onBack,
  onRetry,
}: {
  title: string
  summary: string
  details: readonly { label: string; value: string }[]
  /** The words that will go out, quoted. */
  preview?: string
  stage?: ApprovalStage
  reason?: string
  error?: ScreenError
  approve: { label: string; icon?: IconName }
  /** The question Approve answers, for an assistant that presses it. */
  confirm: string
  irreversible?: string
  /** Once decided: when, and to whom. */
  decided?: string
  onApprove?: () => void
  /** With no words, Reject asks for them; with words, it sends them. */
  onReject?: (reason: string) => void
  onBack?: () => void
  onRetry?: () => void
}) {
  const t = useTranslations("Screens.B6")
  return error ? (
    <ApprovalCard
      title={title}
      description={summary}
      status={{ label: t("failed"), tone: "danger" }}
      details={[...details]}
      primary={{
        label: t("tryAgain"),
        icon: "refresh-cw",
        confirm,
        onClick: () => onRetry?.(),
      }}
    >
      <Alert variant="destructive" inset live>
        <Icon name="circle-alert" />
        <AlertTitle>{t("errorTitle")}</AlertTitle>
        <AlertDescription>
          {error.message ?? t("errorDescription")}
        </AlertDescription>
      </Alert>
    </ApprovalCard>
  ) : stage === "rejecting" ? (
    <Card size="sm">
      <CardHeader>
        <CardTitle render={<h3 />}>{t("rejectTitle")}</CardTitle>
        <CardDescription>{title}</CardDescription>
        <CardAction>
          <Badge variant="warning">{t("waiting")}</Badge>
        </CardAction>
      </CardHeader>
      <form
        onSubmit={(event) => {
          event.preventDefault()
          const field = new FormData(event.currentTarget).get("reason")
          onReject?.(typeof field === "string" ? field.trim() : "")
        }}
      >
        <CardContent>
          <Field>
            <FieldLabel htmlFor="b6-reason">{t("reasonLabel")}</FieldLabel>
            <Textarea
              id="b6-reason"
              name="reason"
              rows={2}
              defaultValue={reason}
              placeholder={t("reasonPlaceholder")}
            />
            <FieldDescription>{t("reasonHint")}</FieldDescription>
          </Field>
        </CardContent>
        <CardFooter>
          <div className="flex w-full flex-wrap justify-end gap-2">
            <Button type="button" variant="ghost" onClick={onBack}>
              {t("back")}
            </Button>
            <Button type="submit">{t("sendRejection")}</Button>
          </div>
        </CardFooter>
      </form>
    </Card>
  ) : stage === "rejected" ? (
    <Card size="sm">
      <CardHeader>
        <CardTitle render={<h3 />}>{title}</CardTitle>
        <CardDescription>{decided}</CardDescription>
        <CardAction>
          <Badge variant="destructive">{t("rejected")}</Badge>
        </CardAction>
      </CardHeader>
      {reason && (
        <CardContent>
          <div className="grid gap-1.5">
            <span className="text-caption text-muted-foreground">
              {t("yourReason")}
            </span>
            <Typeset preset="chat">
              <blockquote>{reason}</blockquote>
            </Typeset>
          </div>
        </CardContent>
      )}
    </Card>
  ) : (
    <ApprovalCard
      title={title}
      description={summary}
      status={
        stage === "approved"
          ? { label: t("approved"), tone: "success" }
          : { label: t("waiting"), tone: "warning" }
      }
      details={[...details]}
      decided={stage === "approved" ? decided : undefined}
      primary={{
        label: approve.label,
        icon: approve.icon,
        confirm,
        irreversible,
        onClick: () => onApprove?.(),
      }}
      secondary={[{ label: t("reject"), onClick: () => onReject?.("") }]}
    >
      {preview && (
        <Typeset preset="chat">
          <blockquote>{preview}</blockquote>
        </Typeset>
      )}
    </ApprovalCard>
  )
}
