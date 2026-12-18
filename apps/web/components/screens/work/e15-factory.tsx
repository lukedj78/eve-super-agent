"use client"

import { useTranslations } from "next-intl"
import { useRef, useState, useTransition } from "react"
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@eve-super-agent/ui/components/alert"
import { Badge } from "@eve-super-agent/ui/components/badge"
import { Button } from "@eve-super-agent/ui/components/button"
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@eve-super-agent/ui/components/card"
import { Field, FieldError } from "@eve-super-agent/ui/components/field"
import { Icon } from "@eve-super-agent/ui/components/icon"
import { Input } from "@eve-super-agent/ui/components/input"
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
import { Spinner } from "@eve-super-agent/ui/components/spinner"
import {
  Stat,
  StatDelta,
  StatDescription,
  StatGroup,
  StatLabel,
  StatValue,
} from "@eve-super-agent/ui/components/stat"

import {
  ScreenEmpty,
  ScreenErrorAlert,
  ScreenPage,
  ScreenPageSkeleton,
  type ScreenError,
} from "../parts"

// E15 · Factory (/factory): how the software factory did this week (threads, messages, answered, time to the first
// reply), the pull requests it opened and where they stand, the repos it works on, and a field to onboard one more
// (Eve opens a pull request that sets the repo up). Follows T24 (Board Factory, `components/overview.tsx` and
// `components/onboard.tsx`, the launcher's running state); ours: each figure says how it moved since last week, a
// repo being onboarded shows in the list and in a note while its pull request is on the way. The setup in four
// checked steps of T24 is G5, not this page.

/** A figure and how it moved since last week; an empty delta when last week has nothing to compare with. */
export type FactoryWeek = {
  range: string
  threads: { value: string; delta: string; trend: "up" | "down" | "flat" }
  messages: { value: string; delta: string; trend: "up" | "down" | "flat" }
  answered: { value: string; delta: string; trend: "up" | "down" | "flat" }
  firstReply: { value: string; delta: string; trend: "up" | "down" | "flat" }
}

export type FactoryPullRequest = {
  id: string
  number: number
  title: string
  repo: string
  updated: string
  state: "draft" | "open" | "merged" | "closed"
}

export type FactoryRepo = {
  id: string
  name: string
  detail: string
  state: "active" | "onboarding" | "failed"
}

export function FactoryView({
  week,
  pullRequests,
  counts,
  repos,
  onboarding,
  canOnboard = true,
  error,
  onOpenBoard,
  onOnboard,
  onRetry,
}: {
  week?: FactoryWeek
  pullRequests: readonly FactoryPullRequest[]
  counts: { open: number; merged: number; closed: number }
  repos: readonly FactoryRepo[]
  /** The repo Eve is onboarding right now. */
  onboarding?: string
  /** Only the workspace's admins onboard a repo; the others read. */
  canOnboard?: boolean
  error?: ScreenError
  onOpenBoard?: () => void
  onOnboard?: Onboard
  onRetry?: () => void
}) {
  const t = useTranslations("Screens.E15")
  const empty = repos.length === 0 && !error
  return (
    <ScreenPage
      title={t("title")}
      description={t("description")}
      actions={
        <Button variant="outline" onClick={onOpenBoard}>
          <Icon name="layout-grid" />
          {t("openBoard")}
        </Button>
      }
    >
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
          description={t(canOnboard ? "emptyDescription" : "emptyMember")}
          action={canOnboard ? <Onboard onOnboard={onOnboard} /> : undefined}
        />
      ) : (
        <div className="grid gap-6">
          {onboarding && (
            <Alert live>
              <Spinner />
              <AlertTitle>
                {t("onboardingTitle", { repo: onboarding })}
              </AlertTitle>
              <AlertDescription>{t("onboardingDescription")}</AlertDescription>
            </Alert>
          )}
          {week && (
            <Card size="sm">
              <CardHeader>
                <CardTitle>{t("week")}</CardTitle>
                <CardDescription>{week.range}</CardDescription>
              </CardHeader>
              <StatGroup aria-label={t("week")}>
                {(
                  ["threads", "messages", "answered", "firstReply"] as const
                ).map((key) => (
                  <Stat key={key} size="sm">
                    <StatLabel>{t(`stat.${key}`)}</StatLabel>
                    <StatValue>{week[key].value}</StatValue>
                    {week[key].delta ? (
                      <>
                        <StatDelta
                          trend={week[key].trend}
                          tone={
                            week[key].trend === "flat"
                              ? "neutral"
                              : (key === "firstReply") ===
                                  (week[key].trend === "down")
                                ? "positive"
                                : "negative"
                          }
                        >
                          {week[key].delta}
                        </StatDelta>
                        <StatDescription>{t("vsLastWeek")}</StatDescription>
                      </>
                    ) : (
                      <StatDescription>{t("noLastWeek")}</StatDescription>
                    )}
                  </Stat>
                ))}
              </StatGroup>
            </Card>
          )}
          <div className="grid items-start gap-6 lg:grid-cols-2">
            <Card size="sm">
              <CardHeader>
                <CardTitle>{t("pullRequests")}</CardTitle>
                <CardDescription>
                  {t("pullRequestsDescription")}
                </CardDescription>
              </CardHeader>
              <div className="flex flex-wrap gap-1.5">
                <Badge variant="info">
                  {t("counts.open", { count: counts.open })}
                </Badge>
                <Badge variant="success">
                  {t("counts.merged", { count: counts.merged })}
                </Badge>
                <Badge variant="outline">
                  {t("counts.closed", { count: counts.closed })}
                </Badge>
              </div>
              {pullRequests.length === 0 ? (
                <span className="text-sm text-muted-foreground">
                  {t("noPullRequests")}
                </span>
              ) : (
                <ItemGroup bleed>
                  {pullRequests.map((pr) => (
                    <Item key={pr.id} size="row" nowrap>
                      <ItemContent>
                        <ItemTitle>
                          <span className="min-w-0 truncate">
                            #{pr.number} {pr.title}
                          </span>
                        </ItemTitle>
                        <ItemDescription>
                          {pr.repo} · {pr.updated}
                        </ItemDescription>
                      </ItemContent>
                      <ItemActions>
                        <PrState state={pr.state} />
                      </ItemActions>
                    </Item>
                  ))}
                </ItemGroup>
              )}
            </Card>
            <Card size="sm">
              <CardHeader>
                <CardTitle>{t("repos")}</CardTitle>
                <CardDescription>
                  {t("reposDescription", { count: repos.length })}
                </CardDescription>
              </CardHeader>
              <ItemGroup bleed>
                {repos.map((repo) => (
                  <Item key={repo.id} size="row" nowrap>
                    <ItemMedia variant="icon">
                      <Icon name="code-xml" />
                    </ItemMedia>
                    <ItemContent>
                      <ItemTitle>{repo.name}</ItemTitle>
                      <ItemDescription>{repo.detail}</ItemDescription>
                    </ItemContent>
                    <ItemActions>
                      <Badge
                        variant={
                          repo.state === "active"
                            ? "success"
                            : repo.state === "onboarding"
                              ? "warning"
                              : "destructive"
                        }
                      >
                        {t(`repoState.${repo.state}`)}
                      </Badge>
                    </ItemActions>
                  </Item>
                ))}
              </ItemGroup>
              {canOnboard && (
                <CardFooter>
                  <Onboard onOnboard={onOnboard} busy={Boolean(onboarding)} />
                </CardFooter>
              )}
            </Card>
          </div>
        </div>
      )}
    </ScreenPage>
  )
}

/** The onboarding's answer: ok, or the key of what to say (Screens.E15.errors). */
type Onboard = (
  repo: string
) => Promise<{ ok: true } | { ok: false; error: string }>

const onboarded: Onboard = async () => ({ ok: true })

function Onboard({
  onOnboard = onboarded,
  busy,
}: {
  onOnboard?: Onboard
  /** A repo is being set up: the next one waits for it. */
  busy?: boolean
}) {
  const t = useTranslations("Screens.E15")
  const form = useRef<HTMLFormElement>(null)
  const [failure, setFailure] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  return (
    <form
      ref={form}
      noValidate
      className="w-full"
      onSubmit={(event) => {
        event.preventDefault()
        if (pending) return
        const repo = String(
          new FormData(event.currentTarget).get("repo") ?? ""
        ).trim()
        if (!repo) return setFailure("repo")
        setFailure(null)
        startTransition(async () => {
          const result = await onOnboard(repo)
          if (!result.ok) return setFailure(result.error)
          form.current?.reset()
        })
      }}
    >
      <Field invalid={failure !== null}>
        <div className="flex gap-2">
          <Input
            name="repo"
            aria-label={t("repoField")}
            placeholder={t("repoPlaceholder")}
            autoComplete="off"
            className="min-w-0 flex-1"
            onValueChange={() => failure && setFailure(null)}
          />
          <Button type="submit" pending={pending || busy}>
            <Icon name="plus" />
            {t("onboard")}
          </Button>
        </div>
        {failure && <FieldError>{t(`errors.${failure}`)}</FieldError>}
      </Field>
    </form>
  )
}

function PrState({ state }: { state: FactoryPullRequest["state"] }) {
  const t = useTranslations("Screens.E15")
  const variant =
    state === "merged"
      ? "success"
      : state === "open"
        ? "info"
        : state === "draft"
          ? "outline"
          : "secondary"
  return <Badge variant={variant}>{t(`prState.${state}`)}</Badge>
}

/** The shape of the loaded page: the week's four figures, the pull requests beside the repos. */
export function FactorySkeleton() {
  return (
    <ScreenPageSkeleton>
      <div className="grid gap-6">
        <Card size="sm">
          <div className="grid gap-2">
            <Skeleton shape="line" className="h-5 w-24" />
            <Skeleton shape="line" className="h-3.5 w-32" />
          </div>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,11rem),1fr))] gap-4">
            {Array.from({ length: 4 }, (_, i) => (
              <div key={i} className="grid gap-1.5">
                <Skeleton shape="line" className="h-3.5 w-24" />
                <Skeleton shape="line" className="h-6 w-16" />
                <Skeleton shape="line" className="h-3.5 w-20" />
              </div>
            ))}
          </div>
        </Card>
        <div className="grid items-start gap-6 lg:grid-cols-2">
          {[5, 4].map((rows, c) => (
            <Card key={c} size="sm">
              <div className="grid gap-2">
                <Skeleton shape="line" className="h-5 w-32" />
                <Skeleton shape="line" className="h-3.5 w-48" />
              </div>
              <div className="grid gap-5">
                {Array.from({ length: rows }, (_, i) => (
                  <div key={i} className="flex items-center gap-3">
                    <div className="grid flex-1 gap-1.5">
                      <Skeleton shape="line" className="h-3.5 w-3/4" />
                      <Skeleton shape="line" className="h-3 w-1/3" />
                    </div>
                    <Skeleton shape="pill" className="h-5 w-16" />
                  </div>
                ))}
              </div>
              {c === 1 && <Skeleton shape="field" className="w-full" />}
            </Card>
          ))}
        </div>
      </div>
    </ScreenPageSkeleton>
  )
}
