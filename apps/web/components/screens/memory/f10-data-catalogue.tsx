"use client"

import { Fragment } from "react"
import { useTranslations } from "next-intl"
import { Badge } from "@eve-super-agent/ui/components/badge"
import { Button } from "@eve-super-agent/ui/components/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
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
  ItemSeparator,
  ItemTitle,
} from "@eve-super-agent/ui/components/item"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@eve-super-agent/ui/components/select"
import { Separator } from "@eve-super-agent/ui/components/separator"
import { Skeleton } from "@eve-super-agent/ui/components/skeleton"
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
import { RowsCardSkeleton } from "./memory-parts"

// F10 · Data catalogue (/knowledge/data, admins): the tables of the company's data that are documented for Eve, what
// each holds, its columns, and whether Eve may query it freely, only after asking, or never. Ours: T26 gives the agent
// the tools to read the documentation before it queries, with no page. We add the list, the open model with its
// columns and the questions it answers, and the access choice per model (the cost approval of E7 applies on top).

export type ModelAccess = "allowed" | "ask" | "blocked"

export type DataModel = {
  id: string
  name: string
  description: string
  columns: number
  access: ModelAccess
}

export type ModelColumn = { name: string; type: string; description: string }

export type DataModelDetail = {
  id: string
  name: string
  description: string
  /** Where it lives ("Warehouse › analytics"), and how big it is. */
  location: string
  size: string
  updated: string
  access: ModelAccess
  columns: readonly ModelColumn[]
  /** Questions people asked that Eve answered from it. */
  examples: readonly string[]
}

const ACCESS: readonly ModelAccess[] = ["allowed", "ask", "blocked"]

export function DataCatalogueView({
  models,
  selected,
  error,
  onSelect,
  onAdd,
  onAccessChange,
  onRetry,
}: {
  models: readonly DataModel[]
  selected?: DataModelDetail
  error?: ScreenError
  onSelect?: (id: string) => void
  onAdd?: () => void
  onAccessChange?: (id: string, access: ModelAccess) => void
  onRetry?: () => void
}) {
  const t = useTranslations("Screens.F10")
  const empty = models.length === 0 && !error
  const options = ACCESS.map((value) => ({
    value,
    label: t(`access.${value}`),
  }))
  const add = (
    <Button onClick={onAdd}>
      <Icon name="plus" />
      {t("add")}
    </Button>
  )
  return (
    <ScreenPage
      title={t("title")}
      description={t("description")}
      actions={empty ? undefined : add}
    >
      {error ? (
        <ScreenErrorAlert
          error={error}
          onRetry={onRetry}
          title={t("errorTitle")}
        />
      ) : empty ? (
        <ScreenEmpty
          icon="database"
          title={t("emptyTitle")}
          description={t("emptyDescription")}
          action={add}
        />
      ) : (
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
          <Card size="sm">
            <CardHeader>
              <CardTitle>{t("models")}</CardTitle>
              <CardAction>
                <Badge variant="secondary">{models.length}</Badge>
              </CardAction>
            </CardHeader>
            <ItemGroup bleed>
              {models.map((model, index) => (
                <Fragment key={model.id}>
                  {index > 0 && <ItemSeparator />}
                  <Item
                    size="row"
                    nowrap
                    variant={model.id === selected?.id ? "muted" : "default"}
                    aria-current={
                      model.id === selected?.id ? "true" : undefined
                    }
                    className="text-start"
                    render={
                      <button
                        type="button"
                        onClick={() => onSelect?.(model.id)}
                      />
                    }
                  >
                    <ItemContent>
                      <ItemTitle>{model.name}</ItemTitle>
                      <ItemDescription>{model.description}</ItemDescription>
                    </ItemContent>
                    <ItemActions>
                      <Access access={model.access} />
                    </ItemActions>
                  </Item>
                </Fragment>
              ))}
            </ItemGroup>
          </Card>
          {selected && (
            <Card size="sm">
              <CardHeader>
                <CardTitle>{selected.name}</CardTitle>
                <CardDescription>
                  {selected.location} · {selected.size} ·{" "}
                  {t("updated", { date: selected.updated })}
                </CardDescription>
                <CardAction>
                  <Select
                    items={options}
                    value={selected.access}
                    onValueChange={(next) =>
                      next && onAccessChange?.(selected.id, next as ModelAccess)
                    }
                  >
                    <SelectTrigger
                      size="sm"
                      aria-label={t("accessLabel", { name: selected.name })}
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {options.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </CardAction>
              </CardHeader>
              <CardContent>
                <div className="grid gap-5">
                  <p className="m-0 text-sm">{selected.description}</p>
                  <section className="grid gap-2">
                    <h3 className="m-0 eyebrow">
                      {t("columns", { count: selected.columns.length })}
                    </h3>
                    <Table
                      aria-label={t("columns", {
                        count: selected.columns.length,
                      })}
                      appearance="inset"
                    >
                      <TableHeader>
                        <TableRow>
                          <TableHead>{t("column")}</TableHead>
                          <TableHead>{t("type")}</TableHead>
                          <TableHead>{t("meaning")}</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {selected.columns.map((column) => (
                          <TableRow key={column.name}>
                            <TableCell mono>{column.name}</TableCell>
                            <TableCell mono>{column.type}</TableCell>
                            <TableCell>{column.description}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </section>
                  <Separator />
                  <section className="grid gap-2">
                    <h3 className="m-0 eyebrow">{t("examples")}</h3>
                    <ul className="m-0 grid list-disc gap-1.5 ps-5 text-sm">
                      {selected.examples.map((example) => (
                        <li key={example}>{example}</li>
                      ))}
                    </ul>
                  </section>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </ScreenPage>
  )
}

function Access({ access }: { access: ModelAccess }) {
  const t = useTranslations("Screens.F10")
  const variant =
    access === "allowed"
      ? "success"
      : access === "ask"
        ? "warning"
        : "destructive"
  return <Badge variant={variant}>{t(`badge.${access}`)}</Badge>
}

/** The shape of the loaded page: the list of models beside the open one (head, line, columns, questions). */
export function DataCatalogueSkeleton() {
  return (
    <ScreenPageSkeleton>
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
        <RowsCardSkeleton rows={6} trailing="pill" head="title" />
        <Card size="sm">
          <div className="flex items-start justify-between gap-3">
            <div className="grid flex-1 gap-1.5">
              <Skeleton shape="line" className="h-3.5 w-32" />
              <Skeleton shape="line" className="h-3 w-64 max-w-full" />
            </div>
            <Skeleton shape="field" className="w-36" />
          </div>
          <Skeleton shape="line" className="h-3.5 w-4/5" />
          <div className="grid gap-3">
            <Skeleton shape="line" className="h-3 w-24" />
            {Array.from({ length: 6 }, (_, i) => (
              <div key={i} className="flex gap-4">
                <Skeleton shape="line" className="h-3.5 w-28" />
                <Skeleton shape="line" className="h-3.5 w-20" />
                <Skeleton shape="line" className="h-3.5 flex-1" />
              </div>
            ))}
          </div>
        </Card>
      </div>
    </ScreenPageSkeleton>
  )
}
