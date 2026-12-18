"use client"

import { useTranslations } from "next-intl"
import { Badge } from "@eve-super-agent/ui/components/badge"
import { Button } from "@eve-super-agent/ui/components/button"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@eve-super-agent/ui/components/card"
import {
  CodeBlock,
  CodeBlockActions,
  CodeBlockContent,
  CodeBlockCopyButton,
  CodeBlockHeader,
  CodeBlockTitle,
} from "@eve-super-agent/ui/components/code-block"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@eve-super-agent/ui/components/dialog"
import { Icon } from "@eve-super-agent/ui/components/icon"
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "@eve-super-agent/ui/components/item"
import {
  Meter,
  MeterIndicator,
  MeterTrack,
} from "@eve-super-agent/ui/components/meter"
import {
  Progress,
  ProgressIndicator,
  ProgressTrack,
} from "@eve-super-agent/ui/components/progress"
import { Skeleton } from "@eve-super-agent/ui/components/skeleton"
import {
  Stat,
  StatDelta,
  StatDescription,
  StatGroup,
  StatLabel,
  StatValue,
} from "@eve-super-agent/ui/components/stat"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@eve-super-agent/ui/components/table"

import {
  ScreenEmpty,
  ScreenErrorAlert,
  ScreenPage,
  ScreenPageSkeleton,
  type ScreenError,
} from "../parts"
import { ListCardSkeleton } from "./admin-parts"
import type { ModuleId } from "./h2-capabilities"

// H11 · Evals per module (/admin/evals): how each module does on its test cases in the latest run, against its
// target, and how that moved since the run before; the evals that did not pass and the runs before it. A run starts
// from the command line, as in the templates (it calls models, so it costs money): Run evals shows how, and a run
// under way shows its progress here. After T28's local dashboard that compares browser runs.

export type EvalResult = {
  module: ModuleId
  passRate: number
  /** Points since the run before, with their sign. */
  change: number
  cases: number
  target: number
}

export type EvalRun = {
  when: string
  cases: number
  passRate: number
  change: number
  failing: number
}

export type FailingEval = {
  evalId: string
  module: ModuleId
  /** `failed`: a gate failed or the eval errored; `scored`: below a soft threshold. */
  verdict: "failed" | "scored"
}

/** The command that runs the evals, from the repository's root. */
export const EVAL_COMMAND = "pnpm --filter @eve-super-agent/agent eval"

export function EvalsView({
  results,
  run,
  failing = [],
  earlier = [],
  running,
  error,
  onRun,
  onRetry,
}: {
  results: readonly EvalResult[]
  /** The latest finished run. */
  run?: EvalRun
  /** Evals that did not pass in the latest run. */
  failing?: readonly FailingEval[]
  /** Finished runs before the latest, newest first. */
  earlier?: readonly EvalRun[]
  /** A run under way: cases done of all. */
  running?: { done: number; total: number }
  error?: ScreenError
  /** Opens the way to run them (the command line). */
  onRun?: () => void
  onRetry?: () => void
}) {
  const t = useTranslations("Screens.H11")
  const modules = useTranslations("Screens.H2.modules")
  const empty = (results.length === 0 || !run) && !error && !running
  return (
    <ScreenPage
      title={t("title")}
      description={t("description")}
      actions={
        <Button onClick={onRun}>
          <Icon name="play" />
          {t("run")}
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
          icon="chart-column"
          title={t("emptyTitle")}
          description={t("emptyDescription")}
          action={
            <Button variant="outline" onClick={onRun}>
              <Icon name="play" />
              {t("run")}
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4">
          {running && (
            <Card size="sm">
              <CardHeader>
                <CardTitle>{t("runningTitle")}</CardTitle>
              </CardHeader>
              <CardContent>
                <Progress
                  value={(running.done / running.total) * 100}
                  aria-label={t("runningTitle")}
                >
                  <ProgressTrack>
                    <ProgressIndicator />
                  </ProgressTrack>
                </Progress>
                <span className="mt-2 block text-sm text-muted-foreground">
                  {t("runningLine", {
                    done: running.done,
                    total: running.total,
                  })}
                </span>
              </CardContent>
            </Card>
          )}
          {run && (
            <Card size="sm">
              <StatGroup aria-label={t("latest")} className="[--stat-min:9rem]">
                <Stat>
                  <StatLabel>{t("overall")}</StatLabel>
                  <StatDelta
                    trend={
                      run.change > 0 ? "up" : run.change < 0 ? "down" : "flat"
                    }
                    tone={
                      run.change > 0
                        ? "positive"
                        : run.change < 0
                          ? "negative"
                          : "neutral"
                    }
                  >
                    {t("points", { change: signed(run.change) })}
                  </StatDelta>
                  <StatValue>{run.passRate}%</StatValue>
                  <StatDescription>
                    {t("runOn", { when: run.when })}
                  </StatDescription>
                </Stat>
                <Stat>
                  <StatLabel>{t("cases")}</StatLabel>
                  <StatValue>{run.cases}</StatValue>
                  <StatDescription>
                    {t("modulesCount", { count: results.length })}
                  </StatDescription>
                </Stat>
                <Stat>
                  <StatLabel>{t("failing")}</StatLabel>
                  <StatValue>{run.failing}</StatValue>
                  <StatDescription>{t("failingNote")}</StatDescription>
                </Stat>
                <Stat>
                  <StatLabel>{t("below")}</StatLabel>
                  <StatValue>
                    {results.filter((r) => r.passRate < r.target).length}
                  </StatValue>
                  <StatDescription>{t("belowNote")}</StatDescription>
                </Stat>
              </StatGroup>
            </Card>
          )}
          <Card size="sm" className="max-md:hidden">
            <Table aria-label={t("tableName")} appearance="card">
              <TableHeader>
                <TableRow>
                  <TableHead>{t("module")}</TableHead>
                  <TableHead>{t("passRate")}</TableHead>
                  <TableHead numeric>{t("target")}</TableHead>
                  <TableHead numeric>{t("casesColumn")}</TableHead>
                  <TableHead>{t("change")}</TableHead>
                  <TableHead>{t("status")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {results.map((result) => (
                  <TableRow key={result.module}>
                    <TableCell ink>
                      {modules(`${result.module}.name`)}
                    </TableCell>
                    <TableCell>
                      <span className="flex items-center gap-3">
                        <Meter
                          value={result.passRate}
                          tone={tone(result)}
                          aria-label={t("passRateOf", {
                            name: modules(`${result.module}.name`),
                          })}
                          className="w-32"
                        >
                          <MeterTrack>
                            <MeterIndicator />
                          </MeterTrack>
                        </Meter>
                        <span className="text-foreground tabular-nums">
                          {result.passRate}%
                        </span>
                      </span>
                    </TableCell>
                    <TableCell numeric>{result.target}%</TableCell>
                    <TableCell numeric>{result.cases}</TableCell>
                    <TableCell>
                      <Change change={result.change} />
                    </TableCell>
                    <TableCell>
                      <Status result={result} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
          <Card size="sm" className="md:hidden">
            <ItemGroup bleed>
              {results.map((result) => (
                <Item key={result.module} size="row">
                  <ItemContent>
                    <ItemTitle>{modules(`${result.module}.name`)}</ItemTitle>
                    <ItemDescription>
                      {t("mobileLine", {
                        rate: result.passRate,
                        target: result.target,
                        cases: result.cases,
                      })}
                    </ItemDescription>
                  </ItemContent>
                  <ItemActions>
                    <Status result={result} />
                  </ItemActions>
                </Item>
              ))}
            </ItemGroup>
          </Card>
          {failing.length > 0 && (
            <Card size="sm">
              <CardHeader>
                <CardTitle>{t("failingTitle")}</CardTitle>
              </CardHeader>
              <ItemGroup bleed aria-label={t("failingTitle")}>
                {failing.map((item) => (
                  <Item key={item.evalId} size="row">
                    <ItemContent>
                      <ItemTitle>{item.evalId}</ItemTitle>
                      <ItemDescription>
                        {modules(`${item.module}.name`)}
                      </ItemDescription>
                    </ItemContent>
                    <ItemActions>
                      <Badge
                        variant={
                          item.verdict === "failed" ? "destructive" : "warning"
                        }
                      >
                        {t(`verdict.${item.verdict}`)}
                      </Badge>
                    </ItemActions>
                  </Item>
                ))}
              </ItemGroup>
            </Card>
          )}
          {earlier.length > 0 && (
            <Card size="sm">
              <CardHeader>
                <CardTitle>{t("history")}</CardTitle>
              </CardHeader>
              <ItemGroup bleed aria-label={t("history")}>
                {earlier.map((past) => (
                  <Item key={past.when} size="row">
                    <ItemContent>
                      <ItemTitle>{t("runOn", { when: past.when })}</ItemTitle>
                      <ItemDescription>
                        {t("earlierLine", {
                          cases: past.cases,
                          failing: past.failing,
                        })}
                      </ItemDescription>
                    </ItemContent>
                    <ItemActions>
                      <span className="text-foreground tabular-nums">
                        {past.passRate}%
                      </span>
                    </ItemActions>
                  </Item>
                ))}
              </ItemGroup>
            </Card>
          )}
        </div>
      )}
    </ScreenPage>
  )
}

/**
 * How to run the evals: from the command line, because each eval sends real messages to the agent and so uses the
 * model provider. The page fills in as each eval finishes.
 */
export function RunEvalsDialog({
  open,
  onClose,
}: {
  open: boolean
  onClose: () => void
}) {
  const t = useTranslations("Screens.H11")
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent closeLabel={t("close")} className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("runTitle")}</DialogTitle>
          <DialogDescription>{t("runDescription")}</DialogDescription>
        </DialogHeader>
        <CodeBlock>
          <CodeBlockHeader>
            <CodeBlockTitle>{t("terminal")}</CodeBlockTitle>
            <CodeBlockActions shown="always">
              <CodeBlockCopyButton
                value={EVAL_COMMAND}
                aria-label={t("copy")}
                labels={{ copy: t("copy"), copied: t("copied") }}
              />
            </CodeBlockActions>
          </CodeBlockHeader>
          <CodeBlockContent>{EVAL_COMMAND}</CodeBlockContent>
        </CodeBlock>
        <span className="text-sm text-muted-foreground">{t("runCost")}</span>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            {t("close")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

const signed = (n: number) =>
  n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : "0"

function tone(result: EvalResult) {
  return result.passRate >= result.target
    ? "success"
    : result.passRate >= result.target - 10
      ? "warning"
      : "danger"
}

function Change({ change }: { change: number }) {
  const t = useTranslations("Screens.H11")
  return (
    <span className="inline-flex items-center gap-1 tabular-nums">
      <Icon
        name={
          change > 0 ? "trending-up" : change < 0 ? "trending-down" : "minus"
        }
      />
      {t("points", { change: signed(change) })}
    </span>
  )
}

function Status({ result }: { result: EvalResult }) {
  const t = useTranslations("Screens.H11.state")
  const level = tone(result)
  const variant =
    level === "success"
      ? "success"
      : level === "warning"
        ? "warning"
        : "destructive"
  const key =
    level === "success" ? "passing" : level === "warning" ? "below" : "failing"
  return <Badge variant={variant}>{t(key)}</Badge>
}

/** The shape of the loaded page: the head, the four figures, the modules. */
export function EvalsSkeleton() {
  return (
    <ScreenPageSkeleton>
      <div className="grid gap-4">
        <Card size="sm">
          <StatGroup className="[--stat-min:9rem]">
            {Array.from({ length: 4 }, (_, i) => (
              <div key={i} className="grid gap-3">
                <Skeleton shape="line" className="h-3.5 w-28" />
                <Skeleton shape="line" className="h-7 w-16" />
                <Skeleton shape="line" className="h-3.5 w-32" />
              </div>
            ))}
          </StatGroup>
        </Card>
        <ListCardSkeleton rows={8} cells={4} />
      </div>
    </ScreenPageSkeleton>
  )
}
