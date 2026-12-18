"use client"

import { useTranslations } from "next-intl"
import { Alert, AlertDescription } from "@eve-super-agent/ui/components/alert"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@eve-super-agent/ui/components/card"
import { Icon } from "@eve-super-agent/ui/components/icon"
import {
  Progress,
  ProgressLabel,
} from "@eve-super-agent/ui/components/progress"
import { Skeleton } from "@eve-super-agent/ui/components/skeleton"
import {
  Stat,
  StatDelta,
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
import { Trace } from "@eve-super-agent/ui/components/trace"

import type { ScreenError } from "../parts"
import {
  AssistantMessage,
  ComposerShape,
  ConversationColumn,
  StepLine,
  UserMessage,
} from "./conversation"

// B9 · Generative UI card (US-9): Eve answers with a card drawn from the app's catalogue (render_ui) instead of a
// paragraph: a figure, a column chart, a table. Follows T3 and T16 (the catalogue the model picks from, rendered in
// the reply). Ours: every part is a kit primitive (Stat, vertical Progress bars as the columns, Table), so a card
// reads like the rest of the app in both themes; while the card is built it keeps its shape, and when it cannot be
// drawn the plain answer stands in its place with a note, never an empty box.

export type GeneratedCard = {
  request: string
  title: string
  period: string
  total: { label: string; value: string; delta: string }
  days: readonly { label: string; value: number }[]
  max: number
  rows: readonly { product: string; sold: string; revenue: string }[]
  plain: readonly string[]
}

export function GenerativeCardView({
  card,
  building,
  error,
}: {
  card: GeneratedCard
  /** The card is still being built. */
  building?: boolean
  /** The card could not be drawn: the plain answer instead. */
  error?: ScreenError
}) {
  const t = useTranslations("Screens.B9")
  return (
    <ConversationColumn composer={<ComposerShape busy={building} />}>
      <UserMessage text={card.request} />
      <AssistantMessage
        text={error ? card.plain : undefined}
        before={
          <Trace>
            <StepLine>{t("read")}</StepLine>
            <StepLine
              status={building ? "running" : error ? "error" : undefined}
            >
              {building ? t("building") : error ? t("failedStep") : t("built")}
            </StepLine>
          </Trace>
        }
      >
        {error ? (
          <ChartCardFallback />
        ) : building ? (
          <ChartCardSkeleton />
        ) : (
          <ChartCard card={card} />
        )}
      </AssistantMessage>
    </ConversationColumn>
  )
}

/** The figure, the columns and the table of a generated card: the board's and the live chat's. */
export function ChartCard({
  card,
}: {
  card: Pick<
    GeneratedCard,
    "title" | "period" | "total" | "days" | "max" | "rows"
  >
}) {
  const t = useTranslations("Screens.B9")
  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle render={<h3 />}>{card.title}</CardTitle>
        <CardDescription>{card.period}</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid gap-5">
          <Stat size="sm">
            <StatLabel>{card.total.label}</StatLabel>
            <StatDelta trend="up" tone="positive">
              {card.total.delta}
            </StatDelta>
            <StatValue>{card.total.value}</StatValue>
          </Stat>
          <div
            className="grid grid-cols-7 items-end gap-2"
            role="group"
            aria-label={t("chart")}
          >
            {card.days.map((day) => (
              <Progress
                key={day.label}
                orientation="vertical"
                value={day.value}
                max={card.max}
                aria-label={t("day", {
                  day: day.label,
                  count: day.value,
                })}
              >
                <ProgressLabel variant="caption">{day.label}</ProgressLabel>
              </Progress>
            ))}
          </div>
          <Table aria-label={t("top")} appearance="inset">
            <TableHeader>
              <TableRow>
                <TableHead>{t("product")}</TableHead>
                <TableHead numeric>{t("sold")}</TableHead>
                <TableHead numeric>{t("revenue")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {card.rows.map((row) => (
                <TableRow key={row.product}>
                  <TableCell ink>{row.product}</TableCell>
                  <TableCell numeric>{row.sold}</TableCell>
                  <TableCell numeric>{row.revenue}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  )
}

/** The card's shape while Eve builds it. */
export function ChartCardSkeleton() {
  const t = useTranslations("Screens.B9")
  return (
    <Card size="sm" aria-busy="true" aria-label={t("building")}>
      <CardHeader>
        <Skeleton shape="line" className="h-4 w-40" />
        <Skeleton shape="line" className="h-3 w-28" />
      </CardHeader>
      <CardContent>
        <div className="grid gap-5">
          <Skeleton shape="line" className="h-7 w-24" />
          <div className="flex h-40 items-end gap-3">
            {[40, 60, 50, 80, 70, 90, 100].map((height) => (
              <Skeleton key={height} shape="box" className="h-full flex-1" />
            ))}
          </div>
          <div className="grid gap-2">
            <Skeleton shape="line" className="h-3.5 w-full" />
            <Skeleton shape="line" className="h-3.5 w-full" />
            <Skeleton shape="line" className="h-3.5 w-2/3" />
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

/** The note beside the plain answer when the card could not be drawn. */
export function ChartCardFallback() {
  const t = useTranslations("Screens.B9")
  return (
    <Alert appearance="soft" size="sm">
      <Icon name="info" />
      <AlertDescription>{t("errorDescription")}</AlertDescription>
    </Alert>
  )
}
