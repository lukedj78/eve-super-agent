"use client"

import { useTranslations } from "next-intl"
import { Badge } from "@eve-super-agent/ui/components/badge"
import { Button } from "@eve-super-agent/ui/components/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@eve-super-agent/ui/components/card"
import { Icon } from "@eve-super-agent/ui/components/icon"
import { Spinner } from "@eve-super-agent/ui/components/spinner"

import { CallView, type CallViewProps } from "./c1-call"

// C2 · Call with an approval prompt (/voice): during a call Eve needs a yes before a step that acts for you (sending a
// message, booking). The prompt sits at the end of the transcript; the person answers by tapping, or by saying
// "approve" or "reject". The spoken answer has to match one of the two words: anything else is asked again.
// Template: T4 Voice (app/_components/agent-message.tsx, agent/tools/create_reminder.ts). Ours: the card says out loud
// which words it is listening for and shows how the answer came (voice or tap); T4 does not say it.

export type CallApproval = {
  title: string
  detail: string
  /** waiting: listening for an answer. unclear: heard something that is not an option. */
  status: "waiting" | "unclear" | "approved" | "rejected"
  /** How the answer came, once there is one. */
  answeredBy?: "voice" | "tap"
  /** What Eve heard, when the answer was not clear. */
  heard?: string
}

export function CallApprovalView({
  approval,
  onApprove,
  onReject,
  ...call
}: Omit<CallViewProps, "prompt"> & {
  approval: CallApproval
  onApprove?: () => void
  onReject?: () => void
}) {
  return (
    <CallView
      {...call}
      prompt={
        <ApprovalPrompt
          approval={approval}
          onApprove={onApprove}
          onReject={onReject}
        />
      }
    />
  )
}

/** The approval at the end of the transcript; also passed straight to CallView as its prompt during a live call. */
export function ApprovalPrompt({
  approval,
  onApprove,
  onReject,
}: {
  approval: CallApproval
  onApprove?: () => void
  onReject?: () => void
}) {
  const t = useTranslations("Screens.C2")
  const open = approval.status === "waiting" || approval.status === "unclear"
  const badge =
    approval.status === "approved"
      ? { variant: "success" as const, label: t("approved") }
      : approval.status === "rejected"
        ? { variant: "secondary" as const, label: t("rejected") }
        : { variant: "warning" as const, label: t("waiting") }
  return (
    <Card size="sm" aria-live="polite">
      <CardHeader>
        <Badge variant={badge.variant} size="sm" className="justify-self-start">
          {badge.label}
        </Badge>
        <CardTitle>{approval.title}</CardTitle>
        <CardDescription>{approval.detail}</CardDescription>
      </CardHeader>
      <CardContent>
        {open ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            {approval.status === "unclear" ? (
              <Icon name="circle-help" />
            ) : (
              <Spinner />
            )}
            {approval.status === "unclear"
              ? t("unclear", { heard: approval.heard ?? "" })
              : t("listening")}
          </p>
        ) : (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Icon
              name={approval.answeredBy === "voice" ? "mic" : "mouse-pointer"}
            />
            {approval.status === "approved"
              ? approval.answeredBy === "voice"
                ? t("approvedByVoice")
                : t("approvedByTap")
              : approval.answeredBy === "voice"
                ? t("rejectedByVoice")
                : t("rejectedByTap")}
          </p>
        )}
      </CardContent>
      {open && (
        <CardFooter>
          <Button variant="outline" onClick={onReject}>
            {t("reject")}
          </Button>
          <Button onClick={onApprove}>{t("approve")}</Button>
        </CardFooter>
      )}
    </Card>
  )
}
