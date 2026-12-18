"use client"

import { useTranslations } from "next-intl"
import {
  Alert,
  AlertAction,
  AlertDescription,
  AlertTitle,
} from "@eve-super-agent/ui/components/alert"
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
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "@eve-super-agent/ui/components/item"
import { Skeleton } from "@eve-super-agent/ui/components/skeleton"
import { Typeset } from "@eve-super-agent/ui/components/typography"

import {
  ScreenErrorAlert,
  ScreenPage,
  ScreenPageSkeleton,
  type ScreenError,
} from "../parts"

// E8 · Content draft (/content/[id]): a piece Eve wrote (a blog post, a newsletter, a social thread) beside the
// reviewer's verdict: ready or revise, and for each finding the quoted words, the rule they break, how serious it is and
// the fix. The main action follows the verdict: revise with Eve, or send for approval (E9). States: revise, ready, the
// reviewer could not run, the page could not load.
// Origin: ours. T17 (Content Agent) gives the verdict schema (quote, rule, severity, fix) and the writing styles, in
// Slack; T18 and T20 review in Slack or Sanity. We show the draft as it will read and the verdict as a list to act on.

export type Finding = {
  rule: string
  quote: string
  fix: string
  severity: "high" | "medium" | "low"
}

export type ContentBlock = { kind: "heading" | "paragraph"; text: string }

export type ContentDraft = {
  title: string
  kind: string
  style: string
  version: number
  words: number
  edited: string
  body: readonly ContentBlock[]
  verdict?: {
    outcome: "ready" | "revise"
    summary: string
    findings: readonly Finding[]
    passed: readonly string[]
  }
}

const severityBadge = {
  high: "destructive",
  medium: "warning",
  low: "secondary",
} as const

export function ContentDraftView({
  draft,
  error,
  reviewerFailed,
  onRetry,
  onRetryReview,
  onRevise,
  onSendForApproval,
}: {
  draft: ContentDraft
  error?: ScreenError
  /** The reviewer did not run: the draft shows, without a verdict. */
  reviewerFailed?: boolean
  onRetry?: () => void
  onRetryReview?: () => void
  onRevise?: () => void
  onSendForApproval?: () => void
}) {
  const t = useTranslations("Screens.E8")
  const verdict = reviewerFailed ? undefined : draft.verdict
  return (
    <ScreenPage
      title={draft.title}
      description={t("description", {
        kind: draft.kind,
        style: draft.style,
        version: draft.version,
        words: draft.words,
        edited: draft.edited,
      })}
      badges={
        error ? undefined : verdict ? (
          <Badge variant={verdict.outcome === "ready" ? "success" : "warning"}>
            {t(`outcome.${verdict.outcome}`)}
          </Badge>
        ) : (
          <Badge variant="outline">{t("noVerdict")}</Badge>
        )
      }
    >
      {error ? (
        <ScreenErrorAlert
          error={error}
          onRetry={onRetry}
          title={t("errorTitle")}
        />
      ) : (
        <div className="grid gap-6">
          {reviewerFailed && (
            <Alert variant="destructive" live>
              <Icon name="circle-alert" />
              <AlertTitle>{t("reviewerFailedTitle")}</AlertTitle>
              <AlertDescription>
                {t("reviewerFailedDescription")}
              </AlertDescription>
              <AlertAction>
                <Button variant="outline" size="sm" onClick={onRetryReview}>
                  <Icon name="refresh-cw" />
                  {t("tryAgain")}
                </Button>
              </AlertAction>
            </Alert>
          )}
          <div className="grid items-start gap-6 md:grid-cols-[minmax(0,1fr)_24rem]">
            <Card size="sm" className="min-w-0 md:col-start-2 md:row-start-1">
              <CardHeader>
                <CardTitle>{t("verdict")}</CardTitle>
                <CardDescription>
                  {verdict ? verdict.summary : t("noVerdictDescription")}
                </CardDescription>
              </CardHeader>
              {verdict && (
                <CardContent>
                  <div className="grid gap-4">
                    {verdict.findings.length > 0 && (
                      <ItemGroup bleed aria-label={t("findings")}>
                        {verdict.findings.map((finding) => (
                          <Item
                            key={finding.rule}
                            size="sm"
                            className="items-start"
                          >
                            <ItemContent>
                              <ItemTitle>{finding.rule}</ItemTitle>
                              <ItemDescription>
                                “{finding.quote}”
                              </ItemDescription>
                              <ItemDescription>
                                {t("fix")} {finding.fix}
                              </ItemDescription>
                            </ItemContent>
                            <ItemActions>
                              <Badge
                                variant={severityBadge[finding.severity]}
                                size="sm"
                              >
                                {t(`severity.${finding.severity}`)}
                              </Badge>
                            </ItemActions>
                          </Item>
                        ))}
                      </ItemGroup>
                    )}
                    <ul
                      aria-label={t("passed")}
                      className="m-0 grid list-none gap-1.5 p-0 text-sm"
                    >
                      {verdict.passed.map((check) => (
                        <li key={check} className="flex items-start gap-2">
                          <span className="mt-0.5 flex text-(--success)">
                            <Icon name="circle-check" size={16} />
                          </span>
                          {check}
                        </li>
                      ))}
                    </ul>
                  </div>
                </CardContent>
              )}
              <CardFooter>
                <div className="grid w-full gap-2">
                  {verdict?.outcome === "revise" ? (
                    <>
                      <Button onClick={onRevise}>
                        <Icon name="sparkles" />
                        {t("revise")}
                      </Button>
                      <Button variant="ghost" onClick={onSendForApproval}>
                        {t("sendAnyway")}
                      </Button>
                    </>
                  ) : verdict ? (
                    <>
                      <Button onClick={onSendForApproval}>
                        <Icon name="send" />
                        {t("send")}
                      </Button>
                      <Button variant="ghost" onClick={onRevise}>
                        {t("revise")}
                      </Button>
                    </>
                  ) : (
                    <Button variant="outline" onClick={onSendForApproval}>
                      {t("sendAnyway")}
                    </Button>
                  )}
                </div>
              </CardFooter>
            </Card>
            <Card size="sm" className="min-w-0 md:col-start-1 md:row-start-1">
              <CardHeader>
                <CardTitle>{t("draft")}</CardTitle>
                <CardDescription>
                  {t("draftDescription", { version: draft.version })}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Typeset preset="docs">
                  {draft.body.map((block, index) =>
                    block.kind === "heading" ? (
                      <h3 key={index}>{block.text}</h3>
                    ) : (
                      <p key={index}>{block.text}</p>
                    )
                  )}
                </Typeset>
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </ScreenPage>
  )
}

/** The shape of the loaded page: the head, the draft's paragraphs, the verdict with its findings and actions. */
export function ContentDraftSkeleton() {
  return (
    <ScreenPageSkeleton actions={0} badges>
      <div className="grid items-start gap-6 md:grid-cols-[minmax(0,1fr)_24rem]">
        <Card size="sm" className="md:col-start-2 md:row-start-1">
          <CardHeader>
            <Skeleton shape="line" className="h-3.5 w-32" />
            <Skeleton shape="line" className="h-3 w-56 max-w-full" />
          </CardHeader>
          <CardContent>
            <div className="grid gap-5">
              {Array.from({ length: 3 }, (_, i) => (
                <div key={i} className="flex items-start gap-3">
                  <div className="grid flex-1 gap-2">
                    <Skeleton shape="line" className="h-3.5 w-40" />
                    <Skeleton shape="line" className="h-3 w-full" />
                    <Skeleton shape="line" className="h-3 w-3/5" />
                  </div>
                  <Skeleton shape="pill" className="h-5 w-14" />
                </div>
              ))}
            </div>
          </CardContent>
          <CardFooter>
            <div className="flex gap-2">
              <Skeleton shape="field" className="w-36" />
              <Skeleton shape="field" className="w-32" />
            </div>
          </CardFooter>
        </Card>
        <Card size="sm" className="md:col-start-1 md:row-start-1">
          <CardHeader>
            <Skeleton shape="line" className="h-3.5 w-16" />
            <Skeleton shape="line" className="h-3 w-40" />
          </CardHeader>
          <CardContent>
            <div className="grid gap-6">
              {Array.from({ length: 4 }, (_, i) => (
                <div key={i} className="grid gap-2.5">
                  <Skeleton shape="line" className="h-4 w-full" />
                  <Skeleton shape="line" className="h-4 w-full" />
                  <Skeleton shape="line" className="h-4 w-2/3" />
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </ScreenPageSkeleton>
  )
}
