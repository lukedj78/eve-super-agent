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
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@eve-super-agent/ui/components/card"
import {
  CodeBlock,
  CodeBlockContent,
  CodeBlockHeader,
  CodeBlockLine,
  CodeBlockTitle,
} from "@eve-super-agent/ui/components/code-block"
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

import { Link } from "@/i18n/navigation"

import {
  ScreenEmpty,
  ScreenErrorAlert,
  ScreenPage,
  ScreenPageSkeleton,
  type ScreenError,
} from "../parts"
import { ChatSteps, type ChatStep } from "./chat-column"

// E4 · Code run (/code/[id]): a coding task Eve runs in a sandbox on a repository, followed from the web. The context
// bar (repository, branch, model, state) heads the page; the diff of every file it changed fills the main column; the
// pull request and its checks stand beside it with the one action (mark it ready for review). States: running, no
// changes yet (empty), the run failed (extra), the page could not load (error).
// Origin: ours. T11 (Coding Agent) has the context bar and the diff only as a Slack code channel, and answers on
// GitHub; we give the same run a page, with the checks of the pull request read in place.

export type DiffLine =
  | { kind: "context"; text: string; old: number; new: number }
  | { kind: "added"; text: string; new: number }
  | { kind: "removed"; text: string; old: number }

export type DiffFile = {
  path: string
  added: number
  removed: number
  lines: readonly DiffLine[]
}

export type RunCheck = {
  name: string
  detail: string
  state: "passed" | "failed" | "running" | "pending"
}

export type CodeRun = {
  title: string
  repo: string
  branch: string
  model: string
  startedBy: string
  started: string
  status: "running" | "done" | "failed"
  steps: readonly ChatStep[]
  files: readonly DiffFile[]
  pullRequest?: { number: number; title: string; state: "draft" | "open" }
  checks: readonly RunCheck[]
  /** Why the run stopped, in the person's words. */
  failure?: string
  /** The investigation it was started from (C-4): its question. */
  investigation?: string
}

export function CodeRunView({
  run,
  error,
  onRetry,
  onStop,
  onRestart,
  onOpenPullRequest,
  onMarkReady,
  onOpenChat,
  investigationHref,
  canChange = true,
}: {
  run: CodeRun
  /** The reader started it, or is an admin: stop, run again and mark ready are theirs. */
  canChange?: boolean
  error?: ScreenError
  onRetry?: () => void
  onStop?: () => void
  onRestart?: () => void
  onOpenPullRequest?: () => void
  onMarkReady?: () => void
  onOpenChat?: () => void
  /** The investigation's page, when it was started from one (C-4). */
  investigationHref?: string
}) {
  const t = useTranslations("Screens.E4")
  const failed = run.status === "failed"
  return (
    <ScreenPage
      title={run.title}
      description={t("description", {
        person: run.startedBy,
        when: run.started,
      })}
      actions={
        error || !canChange ? undefined : run.status === "running" ? (
          <Button variant="outline" onClick={onStop}>
            <Icon name="square" />
            {t("stop")}
          </Button>
        ) : failed ? (
          <Button variant="outline" onClick={onRestart}>
            <Icon name="rotate-ccw" />
            {t("restart")}
          </Button>
        ) : undefined
      }
      badges={
        error ? undefined : (
          <>
            <RunStatus status={run.status} />
            <Badge variant="outline">
              <Icon name="folder" />
              {run.repo}
            </Badge>
            <Badge variant="outline">
              <Icon name="code" />
              {run.branch}
            </Badge>
            <Badge variant="outline">
              <Icon name="sparkles" />
              {run.model}
            </Badge>
          </>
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
          {failed && run.failure && (
            <Alert variant="destructive" live>
              <Icon name="circle-alert" />
              <AlertTitle>{t("failedTitle")}</AlertTitle>
              <AlertDescription>{run.failure}</AlertDescription>
              <AlertAction>
                <Button variant="outline" size="sm" onClick={onOpenChat}>
                  {t("openChat")}
                </Button>
              </AlertAction>
            </Alert>
          )}
          <div className="grid items-start gap-6 md:grid-cols-[minmax(0,1fr)_22rem]">
            <div className="grid min-w-0 gap-6 md:col-start-2 md:row-start-1">
              <PullRequestCard
                run={run}
                canChange={canChange}
                onOpenPullRequest={onOpenPullRequest}
                onMarkReady={onMarkReady}
              />
              {run.investigation && investigationHref && (
                <Card size="sm">
                  <CardHeader>
                    <CardTitle>{t("investigation")}</CardTitle>
                    <CardDescription>{run.investigation}</CardDescription>
                  </CardHeader>
                  <CardFooter>
                    <Button
                      variant="outline"
                      className="max-md:flex-1"
                      render={<Link href={investigationHref ?? "/chat"} />}
                    >
                      <Icon name="search" />
                      {t("openInvestigation")}
                    </Button>
                  </CardFooter>
                </Card>
              )}
            </div>
            <div className="grid min-w-0 gap-6 md:col-start-1 md:row-start-1">
              <Card size="sm">
                <CardHeader>
                  <CardTitle>{t("activity")}</CardTitle>
                  <CardDescription>{t("activityDescription")}</CardDescription>
                </CardHeader>
                <CardContent>
                  <ChatSteps steps={run.steps} />
                </CardContent>
              </Card>
              {run.files.length === 0 ? (
                <ScreenEmpty
                  icon="code-xml"
                  title={t("emptyTitle")}
                  description={t("emptyDescription")}
                  action={
                    <Button variant="outline" onClick={onOpenChat}>
                      <Icon name="message-square" />
                      {t("openChat")}
                    </Button>
                  }
                />
              ) : (
                <section
                  aria-label={t("changes")}
                  className="grid min-w-0 gap-3"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h2 className="text-sm font-label">{t("changes")}</h2>
                    <span className="text-caption text-muted-foreground">
                      {t("changesCount", {
                        files: run.files.length,
                        added: run.files.reduce(
                          (sum, file) => sum + file.added,
                          0
                        ),
                        removed: run.files.reduce(
                          (sum, file) => sum + file.removed,
                          0
                        ),
                      })}
                    </span>
                  </div>
                  {run.files.map((file) => (
                    <FileDiff key={file.path} file={file} />
                  ))}
                </section>
              )}
            </div>
          </div>
        </div>
      )}
    </ScreenPage>
  )
}

function RunStatus({ status }: { status: CodeRun["status"] }) {
  const t = useTranslations("Screens.E4")
  const variant =
    status === "done" ? "success" : status === "failed" ? "destructive" : "info"
  return <Badge variant={variant}>{t(`state.${status}`)}</Badge>
}

function FileDiff({ file }: { file: DiffFile }) {
  return (
    <CodeBlock tone="status">
      <CodeBlockHeader>
        <Icon name="file-text" />
        <CodeBlockTitle>{file.path}</CodeBlockTitle>
        <span className="ms-auto flex flex-none gap-1.5">
          <Badge variant="success" size="sm">
            +{file.added}
          </Badge>
          <Badge variant="destructive" size="sm">
            −{file.removed}
          </Badge>
        </span>
      </CodeBlockHeader>
      {/* Without line numbers: the kit's split diff (lineNumbers="split") draws the numbers and the code on separate
          rows here; the + and − marks still say which lines changed. */}
      <CodeBlockContent>
        {file.lines.map((line, index) => (
          <CodeBlockLine
            key={index}
            variant={line.kind === "context" ? "default" : line.kind}
          >
            {` ${line.text}`}
          </CodeBlockLine>
        ))}
      </CodeBlockContent>
    </CodeBlock>
  )
}

const checkLook: Record<
  RunCheck["state"],
  {
    icon: IconName
    tone?: "success" | "danger" | "info"
    badge: "success" | "destructive" | "info" | "secondary"
  }
> = {
  passed: { icon: "circle-check", tone: "success", badge: "success" },
  failed: { icon: "circle-x", tone: "danger", badge: "destructive" },
  running: { icon: "loader-circle", tone: "info", badge: "info" },
  pending: { icon: "circle-dashed", badge: "secondary" },
}

function PullRequestCard({
  run,
  canChange,
  onOpenPullRequest,
  onMarkReady,
}: {
  run: CodeRun
  canChange: boolean
  onOpenPullRequest?: () => void
  onMarkReady?: () => void
}) {
  const t = useTranslations("Screens.E4")
  const pr = run.pullRequest
  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>{t("pullRequest")}</CardTitle>
        <CardDescription>
          {pr ? `#${pr.number} ${pr.title}` : t("noPullRequest")}
        </CardDescription>
        {pr && (
          <CardAction>
            <Badge variant={pr.state === "draft" ? "warning" : "info"}>
              {t(`prState.${pr.state}`)}
            </Badge>
          </CardAction>
        )}
      </CardHeader>
      {run.checks.length > 0 && (
        <CardContent>
          <ItemGroup bleed aria-label={t("checks")}>
            {run.checks.map((check) => {
              const look = checkLook[check.state]
              return (
                <Item key={check.name} size="xs" nowrap>
                  <ItemMedia tone={look.tone}>
                    <Icon name={look.icon} />
                  </ItemMedia>
                  <ItemContent>
                    <ItemTitle>{check.name}</ItemTitle>
                    <ItemDescription>{check.detail}</ItemDescription>
                  </ItemContent>
                  <ItemActions>
                    <Badge variant={look.badge} size="sm">
                      {t(`check.${check.state}`)}
                    </Badge>
                  </ItemActions>
                </Item>
              )
            })}
          </ItemGroup>
        </CardContent>
      )}
      {pr && (
        <CardFooter>
          <div className="flex w-full flex-wrap gap-2 max-md:[&>*]:flex-1">
            {canChange && pr.state === "draft" && run.status !== "failed" && (
              <Button onClick={onMarkReady}>{t("markReady")}</Button>
            )}
            <Button variant="outline" onClick={onOpenPullRequest}>
              <Icon name="external-link" />
              {t("openOnGitHub")}
            </Button>
          </div>
        </CardFooter>
      )}
    </Card>
  )
}

/** The shape of the loaded page: the head with its context badges, the activity, two file diffs, the pull request. */
export function CodeRunSkeleton() {
  return (
    <ScreenPageSkeleton badges>
      <div className="-mt-4 flex flex-wrap gap-2">
        <Skeleton shape="pill" className="h-6 w-16" />
        <Skeleton shape="pill" className="h-6 w-24" />
        <Skeleton shape="pill" className="h-6 w-36" />
        <Skeleton shape="pill" className="h-6 w-28" />
      </div>
      <div className="grid items-start gap-6 md:grid-cols-[minmax(0,1fr)_22rem]">
        <Card size="sm" className="md:col-start-2 md:row-start-1">
          <CardHeader>
            <Skeleton shape="line" className="h-3.5 w-28" />
            <Skeleton shape="line" className="h-3 w-48" />
          </CardHeader>
          <CardContent>
            <div className="grid gap-4">
              {Array.from({ length: 3 }, (_, i) => (
                <div key={i} className="flex items-center gap-3">
                  <Skeleton shape="circle" className="size-4" />
                  <Skeleton shape="line" className="h-3.5 flex-1" />
                  <Skeleton shape="pill" className="h-5 w-14" />
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
        <div className="grid min-w-0 gap-6 md:col-start-1 md:row-start-1">
          <Card size="sm">
            <CardHeader>
              <Skeleton shape="line" className="h-3.5 w-24" />
              <Skeleton shape="line" className="h-3 w-64 max-w-full" />
            </CardHeader>
            <CardContent>
              <div className="grid gap-3">
                {Array.from({ length: 4 }, (_, i) => (
                  <Skeleton key={i} shape="line" className="h-3.5 w-3/5" />
                ))}
              </div>
            </CardContent>
          </Card>
          <Skeleton shape="line" className="h-3.5 w-24" />
          {[0, 1].map((i) => (
            <Skeleton key={i} className="h-48 w-full" />
          ))}
        </div>
      </div>
    </ScreenPageSkeleton>
  )
}
