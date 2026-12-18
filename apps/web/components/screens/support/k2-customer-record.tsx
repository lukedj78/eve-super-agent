"use client"

import type { ReactNode } from "react"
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
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from "@eve-super-agent/ui/components/input-group"
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "@eve-super-agent/ui/components/item"
import { Skeleton } from "@eve-super-agent/ui/components/skeleton"
import {
  Stat,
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

// K2 · Customer record (/support/orders, support agents): look a customer up by email or order number, see their
// orders and, for the order in hand, what Eve may do (cancel, return, refund, change the address) and why: the policy
// rule and the fact it was checked against. Template: T27 Support Agent (agent/lib/dashboard.ts: orders table with
// cancel and return eligibility; agent/lib/policy.ts). Ours: each verdict comes with its reason in plain words, and
// "needs approval" is a third answer beside yes and no.

export type Verdict = "allowed" | "not-allowed" | "approval"

export type CustomerOrder = {
  number: string
  date: string
  items: string
  total: string
  status: "processing" | "shipped" | "delivered" | "returned" | "cancelled"
  cancel: Verdict
  ret: Verdict
}

export type PolicyCheck = {
  id: string
  action: string
  verdict: Verdict
  reason: string
}

export type CustomerRecord = {
  name: string
  email: string
  since: string
  figures: { orders: string; spent: string; open: string }
  orders: readonly CustomerOrder[]
  /** The order the checks are about. */
  selected: string
  checks: readonly PolicyCheck[]
}

const statusVariant = {
  processing: "info",
  shipped: "info",
  delivered: "success",
  returned: "secondary",
  cancelled: "secondary",
} as const

const verdictVariant = {
  allowed: "success",
  "not-allowed": "destructive",
  approval: "warning",
} as const

export function CustomerRecordView({
  query = "",
  record,
  off,
  error,
  onSearch,
  onSelectOrder,
  onRetry,
}: {
  query?: string
  /** The customer found; none before a search, or when nothing matched. */
  record?: CustomerRecord
  /** The support module is off in this workspace: what the page says instead (SupportOff). */
  off?: ReactNode
  error?: ScreenError
  onSearch?: (query: string) => void
  onSelectOrder?: (number: string) => void
  onRetry?: () => void
}) {
  const t = useTranslations("Screens.K2")
  const search = <Search query={query} onSearch={onSearch} />
  return (
    <ScreenPage title={t("title")} description={t("description")}>
      {off ? (
        off
      ) : error ? (
        <ScreenErrorAlert
          error={error}
          title={t("errorTitle")}
          onRetry={onRetry}
        />
      ) : !record ? (
        <ScreenEmpty
          icon="search"
          title={query ? t("noMatchTitle") : t("emptyTitle")}
          description={
            query ? t("noMatchDescription", { query }) : t("emptyDescription")
          }
          action={search}
        />
      ) : (
        <div className="grid gap-6">
          {search}
          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_24rem]">
            <div className="grid min-w-0 gap-6">
              <Card size="sm">
                <CardHeader>
                  <CardTitle>{record.name}</CardTitle>
                  <CardDescription>
                    {record.email} · {t("since", { date: record.since })}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="[--stat-min:6rem]">
                    <StatGroup aria-label={t("figures")}>
                      <Stat size="sm">
                        <StatLabel>{t("orders")}</StatLabel>
                        <StatValue>{record.figures.orders}</StatValue>
                      </Stat>
                      <Stat size="sm">
                        <StatLabel>{t("spent")}</StatLabel>
                        <StatValue>{record.figures.spent}</StatValue>
                      </Stat>
                      <Stat size="sm">
                        <StatLabel>{t("openCases")}</StatLabel>
                        <StatValue>{record.figures.open}</StatValue>
                      </Stat>
                    </StatGroup>
                  </div>
                </CardContent>
              </Card>
              {record.orders.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t("noOrders")}</p>
              ) : (
                <>
                  <Card size="sm" className="max-md:hidden">
                    <Table aria-label={t("orders")} appearance="card">
                      <TableHeader>
                        <TableRow>
                          <TableHead>{t("order")}</TableHead>
                          <TableHead>{t("date")}</TableHead>
                          <TableHead>{t("items")}</TableHead>
                          <TableHead>{t("total")}</TableHead>
                          <TableHead>{t("status")}</TableHead>
                          <TableHead>{t("cancel")}</TableHead>
                          <TableHead>{t("return")}</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {record.orders.map((order) => (
                          <TableRow
                            key={order.number}
                            data-selected={
                              order.number === record.selected ? "" : undefined
                            }
                          >
                            <TableCell ink mono>
                              <Button
                                variant="link"
                                size="inline"
                                aria-label={t("showChecks", {
                                  order: order.number,
                                })}
                                onClick={() => onSelectOrder?.(order.number)}
                              >
                                {order.number}
                              </Button>
                            </TableCell>
                            <TableCell>
                              <span className="whitespace-nowrap">
                                {order.date}
                              </span>
                            </TableCell>
                            <TableCell>{order.items}</TableCell>
                            <TableCell numeric>{order.total}</TableCell>
                            <TableCell>
                              <Badge variant={statusVariant[order.status]}>
                                {t(`state.${order.status}`)}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              <VerdictBadge verdict={order.cancel} />
                            </TableCell>
                            <TableCell>
                              <VerdictBadge verdict={order.ret} />
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </Card>
                  <Card size="sm" className="md:hidden">
                    <ItemGroup bleed>
                      {record.orders.map((order) => (
                        <Item
                          key={order.number}
                          size="row"
                          variant={
                            order.number === record.selected
                              ? "muted"
                              : "default"
                          }
                          nowrap
                          render={
                            <a
                              href={`?order=${order.number}`}
                              onClick={(event) => {
                                if (!onSelectOrder) return
                                event.preventDefault()
                                onSelectOrder(order.number)
                              }}
                            />
                          }
                        >
                          <ItemContent>
                            <ItemTitle>
                              {t("orderNumber", { order: order.number })} ·{" "}
                              {order.total}
                            </ItemTitle>
                            <ItemDescription>
                              {order.date} · {order.items}
                            </ItemDescription>
                          </ItemContent>
                          <ItemActions>
                            <Badge variant={statusVariant[order.status]}>
                              {t(`state.${order.status}`)}
                            </Badge>
                          </ItemActions>
                        </Item>
                      ))}
                    </ItemGroup>
                  </Card>
                </>
              )}
            </div>
            {record.selected && (
              <Card size="sm" role="region" aria-labelledby="k2-policy">
                <CardHeader>
                  <CardTitle id="k2-policy">
                    {t("policyTitle", { order: record.selected })}
                  </CardTitle>
                  <CardDescription>{t("policyDescription")}</CardDescription>
                </CardHeader>
                <CardContent>
                  <ItemGroup bleed>
                    {record.checks.map((check) => (
                      <Item key={check.id} size="row" nowrap>
                        <ItemContent>
                          <ItemTitle>{check.action}</ItemTitle>
                          <ItemDescription>{check.reason}</ItemDescription>
                        </ItemContent>
                        <ItemActions>
                          <VerdictBadge verdict={check.verdict} />
                        </ItemActions>
                      </Item>
                    ))}
                  </ItemGroup>
                </CardContent>
                <CardFooter>
                  <p className="flex gap-2 text-caption text-muted-foreground">
                    <Icon name="shield-check" />
                    {t("policyFooter")}
                  </p>
                </CardFooter>
              </Card>
            )}
          </div>
        </div>
      )}
    </ScreenPage>
  )
}

function VerdictBadge({ verdict }: { verdict: Verdict }) {
  const t = useTranslations("Screens.K2")
  return (
    <Badge variant={verdictVariant[verdict]}>{t(`verdict.${verdict}`)}</Badge>
  )
}

function Search({
  query,
  onSearch,
}: {
  query: string
  onSearch?: (q: string) => void
}) {
  const t = useTranslations("Screens.K2")
  return (
    <form
      className="w-full max-w-md"
      onSubmit={(event) => {
        event.preventDefault()
        const q = new FormData(event.currentTarget).get("q")
        if (typeof q === "string" && q.trim()) onSearch?.(q.trim())
      }}
    >
      <InputGroup>
        <InputGroupAddon>
          <InputGroupText>
            <Icon name="search" />
          </InputGroupText>
        </InputGroupAddon>
        <InputGroupInput
          name="q"
          type="search"
          defaultValue={query}
          aria-label={t("search")}
          placeholder={t("searchPlaceholder")}
        />
      </InputGroup>
    </form>
  )
}

/** The shape of a record: the search, the customer with three figures, six orders, the policy beside them. */
export function CustomerRecordSkeleton() {
  return (
    <ScreenPageSkeleton actions={0}>
      <div className="grid gap-6">
        <Skeleton shape="field" className="w-full max-w-md" />
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_24rem]">
          <div className="grid gap-6">
            <Skeleton shape="block" className="h-36 w-full" />
            <Card size="sm">
              <ItemGroup bleed>
                {Array.from({ length: 6 }, (_, i) => (
                  <Item key={i} size="row">
                    <ItemContent>
                      <div className="flex items-center gap-4">
                        <Skeleton shape="line" className="h-3.5 w-16" />
                        <Skeleton shape="line" className="h-3.5 flex-1" />
                        <Skeleton
                          shape="line"
                          className="h-3.5 w-16 max-md:hidden"
                        />
                      </div>
                    </ItemContent>
                    <ItemActions>
                      <Skeleton shape="pill" className="h-5 w-16" />
                    </ItemActions>
                  </Item>
                ))}
              </ItemGroup>
            </Card>
          </div>
          <Skeleton shape="block" className="h-96 w-full" />
        </div>
      </div>
    </ScreenPageSkeleton>
  )
}
