"use client"

import { Fragment, useState, useTransition } from "react"
import { useTranslations } from "next-intl"
import { Alert, AlertDescription } from "@eve-super-agent/ui/components/alert"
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@eve-super-agent/ui/components/dialog"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@eve-super-agent/ui/components/field"
import { Icon } from "@eve-super-agent/ui/components/icon"
import { Input } from "@eve-super-agent/ui/components/input"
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
import { Textarea } from "@eve-super-agent/ui/components/textarea"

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
// columns and the questions it answers, the access choice per model (the cost approval of E7 applies on top), and a
// dialog to document a table or change its documentation. Reading it before a query is the agent's step.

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
  /** Where it lives ("Warehouse › analytics"); empty when nobody said. */
  location: string
  /** How many rows, once Eve has read it. */
  rows?: number
  updated: string
  access: ModelAccess
  columns: readonly ModelColumn[]
  /** Questions it answers, written by people (and, once wired, the ones Eve answered from it). */
  examples: readonly string[]
}

const ACCESS: readonly ModelAccess[] = ["allowed", "ask", "blocked"]

export function DataCatalogueView({
  models,
  selected,
  error,
  failure,
  onSelect,
  onAdd,
  onEdit,
  onAccessChange,
  onRetry,
}: {
  models: readonly DataModel[]
  selected?: DataModelDetail
  error?: ScreenError
  /** A write that did not go through: a key of Screens.F10.errors. */
  failure?: string | null
  onSelect?: (id: string) => void
  onAdd?: () => void
  onEdit?: (id: string) => void
  onAccessChange?: (id: string, access: ModelAccess) => void
  onRetry?: () => void
}) {
  const t = useTranslations("Screens.F10")
  const empty = models.length === 0 && !error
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
          {failure && (
            <Alert
              variant="destructive"
              appearance="soft-tone"
              live
              className="lg:col-span-2"
            >
              <Icon name="circle-alert" />
              <AlertDescription>
                {t.has(`errors.${failure}`)
                  ? t(`errors.${failure}`)
                  : t("errors.generic")}
              </AlertDescription>
            </Alert>
          )}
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
                  {[
                    selected.location,
                    selected.rows === undefined
                      ? null
                      : t("rows", { count: selected.rows }),
                    t("updated", { date: selected.updated }),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </CardDescription>
                <CardAction>
                  <div className="hidden items-center gap-2 sm:flex">
                    <ModelControls
                      model={selected}
                      onEdit={onEdit}
                      onAccessChange={onAccessChange}
                    />
                  </div>
                </CardAction>
              </CardHeader>
              <CardContent>
                <div className="grid gap-5">
                  <div className="flex items-center gap-2 sm:hidden">
                    <ModelControls
                      model={selected}
                      onEdit={onEdit}
                      onAccessChange={onAccessChange}
                    />
                  </div>
                  {selected.description && (
                    <p className="m-0 text-sm">{selected.description}</p>
                  )}
                  <section className="grid gap-2">
                    <h3 className="m-0 eyebrow">
                      {t("columns", { count: selected.columns.length })}
                    </h3>
                    {selected.columns.length === 0 ? (
                      <p className="m-0 text-sm text-muted-foreground">
                        {t("noColumns")}
                      </p>
                    ) : (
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
                    )}
                  </section>
                  <Separator />
                  <section className="grid gap-2">
                    <h3 className="m-0 eyebrow">{t("examples")}</h3>
                    {selected.examples.length === 0 ? (
                      <p className="m-0 text-sm text-muted-foreground">
                        {t("noExamples")}
                      </p>
                    ) : (
                      <ul className="m-0 grid list-disc gap-1.5 ps-5 text-sm">
                        {selected.examples.map((example) => (
                          <li key={example}>{example}</li>
                        ))}
                      </ul>
                    )}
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

/** Edit and the access select of the open table: in its header from 640px, above its words on a phone. */
function ModelControls({
  model,
  onEdit,
  onAccessChange,
}: {
  model: DataModelDetail
  onEdit?: (id: string) => void
  onAccessChange?: (id: string, access: ModelAccess) => void
}) {
  const t = useTranslations("Screens.F10")
  const options = ACCESS.map((value) => ({
    value,
    label: t(`access.${value}`),
  }))
  return (
    <>
      <Button
        variant="outline"
        size="icon-sm"
        aria-label={t("editLabel", { name: model.name })}
        onClick={() => onEdit?.(model.id)}
      >
        <Icon name="pencil" />
      </Button>
      <Select
        items={options}
        value={model.access}
        onValueChange={(next) =>
          next && onAccessChange?.(model.id, next as ModelAccess)
        }
      >
        <SelectTrigger
          size="sm"
          aria-label={t("accessLabel", { name: model.name })}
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
    </>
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

export type DataModelDraft = {
  name: string
  description: string
  location: string
  columns: string
  examples: string
}

type Result = { ok: boolean; error?: string }

const FIELDS = new Set([
  "name",
  "taken",
  "description",
  "location",
  "columns",
  "examples",
])

/** The columns as the dialog writes them, one per line: `name type what it holds`. */
export function columnsText(columns: readonly ModelColumn[]) {
  return columns
    .map((column) =>
      [column.name, column.type, column.description].filter(Boolean).join(" ")
    )
    .join("\n")
}

/**
 * Document a table, or change the documentation of the open one (`model`): its name as the warehouse writes it, where
 * it lives, what it holds, its columns one per line and the questions it answers. Editing offers Remove table.
 */
export function DataModelDialog({
  open,
  model,
  onClose,
  onSave,
  onRemove,
}: {
  open: boolean
  model?: DataModelDetail | null
  onClose: () => void
  onSave: (draft: DataModelDraft) => Promise<Result>
  onRemove?: () => void
}) {
  const t = useTranslations("Screens.F10")
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent closeLabel={t("close")} className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{model ? model.name : t("addTitle")}</DialogTitle>
          <DialogDescription>
            {model ? t("editDescription") : t("addDescription")}
          </DialogDescription>
        </DialogHeader>
        {open && (
          <DataModelForm
            model={model ?? null}
            onClose={onClose}
            onSave={onSave}
            onRemove={onRemove}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

function DataModelForm({
  model,
  onClose,
  onSave,
  onRemove,
}: {
  model: DataModelDetail | null
  onClose: () => void
  onSave: (draft: DataModelDraft) => Promise<Result>
  onRemove?: () => void
}) {
  const t = useTranslations("Screens.F10")
  const [draft, setDraft] = useState<DataModelDraft>(() => ({
    name: model?.name ?? "",
    description: model?.description ?? "",
    location: model?.location ?? "",
    columns: model ? columnsText(model.columns) : "",
    examples: model?.examples.join("\n") ?? "",
  }))
  const [failure, setFailure] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const set = (key: keyof DataModelDraft) => (value: string) => {
    setDraft((current) => ({ ...current, [key]: value }))
    setFailure(null)
  }
  const nameError =
    failure === "name"
      ? "errors.name"
      : failure === "taken"
        ? "errors.taken"
        : null
  return (
    <form
      noValidate
      className="grid gap-6"
      onSubmit={(event) => {
        event.preventDefault()
        if (pending) return
        setFailure(null)
        if (!draft.name.trim()) return setFailure("name")
        startTransition(async () => {
          const result = await onSave(draft)
          if (!result.ok) return setFailure(result.error ?? "generic")
          onClose()
        })
      }}
    >
      <FieldGroup>
        {failure && !FIELDS.has(failure) && (
          <Alert variant="destructive" appearance="soft-tone" live>
            <Icon name="circle-alert" />
            <AlertDescription>
              {t.has(`errors.${failure}`)
                ? t(`errors.${failure}`)
                : t("errors.generic")}
            </AlertDescription>
          </Alert>
        )}
        <Field invalid={Boolean(nameError)}>
          <FieldLabel htmlFor="model-name">{t("nameLabel")}</FieldLabel>
          <Input
            id="model-name"
            autoComplete="off"
            spellCheck={false}
            maxLength={80}
            placeholder={t("namePlaceholder")}
            value={draft.name}
            onValueChange={set("name")}
          />
          {nameError ? (
            <FieldError>{t(nameError)}</FieldError>
          ) : (
            <FieldDescription>{t("nameHint")}</FieldDescription>
          )}
        </Field>
        <Field invalid={failure === "location"}>
          <FieldLabel htmlFor="model-location">{t("locationLabel")}</FieldLabel>
          <Input
            id="model-location"
            autoComplete="off"
            maxLength={80}
            placeholder={t("locationPlaceholder")}
            value={draft.location}
            onValueChange={set("location")}
          />
          {failure === "location" && (
            <FieldError>{t("errors.location")}</FieldError>
          )}
        </Field>
        <Field invalid={failure === "description"}>
          <FieldLabel htmlFor="model-description">
            {t("descriptionLabel")}
          </FieldLabel>
          <Textarea
            id="model-description"
            rows={2}
            maxLength={500}
            placeholder={t("descriptionPlaceholder")}
            value={draft.description}
            onValueChange={set("description")}
          />
          {failure === "description" && (
            <FieldError>{t("errors.description")}</FieldError>
          )}
        </Field>
        <Field invalid={failure === "columns"}>
          <FieldLabel htmlFor="model-columns">{t("columnsLabel")}</FieldLabel>
          <Textarea
            id="model-columns"
            rows={4}
            spellCheck={false}
            placeholder={t("columnsPlaceholder")}
            value={draft.columns}
            onValueChange={set("columns")}
          />
          {failure === "columns" ? (
            <FieldError>{t("errors.columns")}</FieldError>
          ) : (
            <FieldDescription>{t("columnsHint")}</FieldDescription>
          )}
        </Field>
        <Field invalid={failure === "examples"}>
          <FieldLabel htmlFor="model-examples">{t("examplesLabel")}</FieldLabel>
          <Textarea
            id="model-examples"
            rows={2}
            placeholder={t("examplesPlaceholder")}
            value={draft.examples}
            onValueChange={set("examples")}
          />
          {failure === "examples" ? (
            <FieldError>{t("errors.examples")}</FieldError>
          ) : (
            <FieldDescription>{t("examplesHint")}</FieldDescription>
          )}
        </Field>
      </FieldGroup>
      <DialogFooter>
        {model && onRemove && (
          <Button
            variant="destructive-outline"
            type="button"
            className="w-full sm:me-auto sm:w-auto"
            disabled={pending}
            onClick={onRemove}
          >
            {t("remove")}
          </Button>
        )}
        <Button variant="cancel" type="button" onClick={onClose}>
          {t("cancel")}
        </Button>
        <Button type="submit" pending={pending}>
          {model ? t("save") : t("add")}
        </Button>
      </DialogFooter>
    </form>
  )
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
            <div className="hidden gap-2 sm:flex">
              <Skeleton shape="field" className="w-8" />
              <Skeleton shape="field" className="w-36" />
            </div>
          </div>
          <div className="flex gap-2 sm:hidden">
            <Skeleton shape="field" className="w-8" />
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
