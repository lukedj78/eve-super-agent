"use client"

import { Fragment } from "react"
import { useTranslations } from "next-intl"
import { SettingsList } from "@/components/blocks/settings-list-01/settings-list"
import { Alert, AlertDescription } from "@eve-super-agent/ui/components/alert"
import { Badge } from "@eve-super-agent/ui/components/badge"
import { Button } from "@eve-super-agent/ui/components/button"
import {
  Card,
  CardAction,
  CardHeader,
  CardTitle,
} from "@eve-super-agent/ui/components/card"
import { Icon, type IconName } from "@eve-super-agent/ui/components/icon"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@eve-super-agent/ui/components/input-group"
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemSeparator,
  ItemTitle,
} from "@eve-super-agent/ui/components/item"
import { Skeleton } from "@eve-super-agent/ui/components/skeleton"
import { Textarea } from "@eve-super-agent/ui/components/textarea"

import {
  ScreenEmpty,
  ScreenErrorAlert,
  ScreenPage,
  ScreenPageSkeleton,
  type ScreenError,
} from "../parts"
import { ConfirmDialog, RowsCardSkeleton } from "./memory-parts"

// F1 · Personal memory (/settings/memory): what Eve remembers about the person, grouped by kind, each fact with where
// it came from, to correct or forget. Follows T6 (the vercel/eve copy keeps the list inside the profile page, flat and
// with delete only). Ours: the categories, the source of each fact, editing in place, a confirmation before forgetting,
// the two switches on how Eve saves (on its own, or asking first with the card of B12) and the way to Import (F3).

export type MemoryCategory = "preferences" | "people" | "projects" | "work"

export type Memory = {
  id: string
  text: string
  category: MemoryCategory
  /** When Eve learned it, as it reads ("Dec 3"). */
  learned: string
  /** Where it came from: a chat by its title, an import, or typed by the person. */
  source: { kind: "chat" | "import" | "you"; label?: string }
}

export type MemorySettings = { save: boolean; askFirst: boolean }

const ORDER: readonly MemoryCategory[] = [
  "preferences",
  "people",
  "projects",
  "work",
]
const ICONS: Record<MemoryCategory, IconName> = {
  preferences: "sliders-horizontal",
  people: "users",
  projects: "briefcase",
  work: "calendar",
}

export function PersonalMemoryView({
  memories,
  total = memories.length,
  settings,
  query = "",
  failure,
  editingId,
  deletingId,
  error,
  onQueryChange,
  onClearQuery,
  onSettingsChange,
  onImport,
  onEdit,
  onSave,
  onCancelEdit,
  onDelete,
  onConfirmDelete,
  onCancelDelete,
  onRetry,
}: {
  /** The facts to show: all of them, or those the search matches. */
  memories: readonly Memory[]
  /** How many facts the person has, whatever the search. */
  total?: number
  settings: MemorySettings
  query?: string
  /** A write that failed, by its key in Screens.F1.errors. */
  failure?: string | null
  /** The fact open for editing in its row. */
  editingId?: string
  /** The fact waiting for the confirmation to forget it. */
  deletingId?: string
  error?: ScreenError
  onQueryChange?: (query: string) => void
  onClearQuery?: () => void
  onSettingsChange?: (settings: MemorySettings) => void
  onImport?: () => void
  onEdit?: (id: string) => void
  onSave?: (id: string, text: string) => void
  onCancelEdit?: () => void
  onDelete?: (id: string) => void
  onConfirmDelete?: (id: string) => void
  onCancelDelete?: () => void
  onRetry?: () => void
}) {
  const t = useTranslations("Screens.F1")
  const empty = total === 0 && !error
  const deleting = memories.find((memory) => memory.id === deletingId)
  return (
    <ScreenPage
      title={t("title")}
      description={t("description")}
      actions={
        empty || error ? undefined : (
          <Button variant="outline" onClick={onImport}>
            <Icon name="upload" />
            {t("import")}
          </Button>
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
          {failure && (
            <Alert variant="destructive" appearance="soft-tone" live>
              <Icon name="circle-alert" />
              <AlertDescription>{t(`errors.${failure}`)}</AlertDescription>
            </Alert>
          )}
          {empty ? (
            <ScreenEmpty
              icon="bookmark"
              title={t("emptyTitle")}
              description={t("emptyDescription")}
              action={
                <Button onClick={onImport}>
                  <Icon name="upload" />
                  {t("import")}
                </Button>
              }
            />
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <InputGroup className="w-full md:max-w-80">
                  <InputGroupAddon>
                    <Icon name="search" />
                  </InputGroupAddon>
                  <InputGroupInput
                    aria-label={t("search")}
                    placeholder={t("search")}
                    value={query}
                    onValueChange={(next) => onQueryChange?.(next)}
                  />
                </InputGroup>
                <span className="text-sm text-muted-foreground">
                  {t("count", { count: memories.length })}
                </span>
              </div>
              {memories.length === 0 && (
                <ScreenEmpty
                  icon="search"
                  title={t("noMatchesTitle")}
                  description={t("noMatchesDescription", { query })}
                  action={
                    <Button variant="outline" onClick={onClearQuery}>
                      {t("clearSearch")}
                    </Button>
                  }
                />
              )}
              <div className="grid items-start gap-4 lg:grid-cols-2">
                {ORDER.map((category) => {
                  const rows = memories.filter(
                    (memory) => memory.category === category
                  )
                  if (rows.length === 0) return null
                  return (
                    <Card key={category} size="sm">
                      <CardHeader>
                        <CardTitle>
                          <span className="inline-flex items-center gap-2">
                            <Icon name={ICONS[category]} />
                            {t(`category.${category}`)}
                          </span>
                        </CardTitle>
                        <CardAction>
                          <Badge variant="secondary">{rows.length}</Badge>
                        </CardAction>
                      </CardHeader>
                      <ItemGroup bleed>
                        {rows.map((memory, index) => (
                          <Fragment key={memory.id}>
                            {index > 0 && <ItemSeparator />}
                            {memory.id === editingId ? (
                              <EditRow
                                memory={memory}
                                onSave={onSave}
                                onCancel={onCancelEdit}
                              />
                            ) : (
                              <MemoryRow
                                memory={memory}
                                onEdit={onEdit}
                                onDelete={onDelete}
                              />
                            )}
                          </Fragment>
                        ))}
                      </ItemGroup>
                    </Card>
                  )
                })}
              </div>
            </>
          )}
          <SettingsList
            title={t("settingsTitle")}
            description={t("settingsDescription")}
            rows={[
              {
                id: "save",
                label: t("saveLabel"),
                description: t("saveDescription"),
                control: {
                  type: "switch",
                  checked: settings.save,
                  onChange: (save) => onSettingsChange?.({ ...settings, save }),
                },
              },
              {
                id: "ask",
                label: t("askLabel"),
                description: t("askDescription"),
                control: {
                  type: "switch",
                  checked: settings.askFirst,
                  onChange: (askFirst) =>
                    onSettingsChange?.({ ...settings, askFirst }),
                },
              },
            ]}
          />
        </div>
      )}
      <ConfirmDialog
        open={Boolean(deleting)}
        destructive
        title={t("deleteTitle")}
        description={t("deleteDescription", { text: deleting?.text ?? "" })}
        confirmLabel={t("deleteConfirm")}
        cancelLabel={t("cancel")}
        onConfirm={() => deleting && onConfirmDelete?.(deleting.id)}
        onOpenChange={(open) => !open && onCancelDelete?.()}
      />
    </ScreenPage>
  )
}

function MemoryRow({
  memory,
  onEdit,
  onDelete,
}: {
  memory: Memory
  onEdit?: (id: string) => void
  onDelete?: (id: string) => void
}) {
  const t = useTranslations("Screens.F1")
  const source =
    memory.source.kind === "chat" && memory.source.label
      ? t("fromChat", { chat: memory.source.label })
      : t(`from.${memory.source.kind}`)
  return (
    <Item size="row" nowrap>
      <ItemContent>
        <ItemTitle>{memory.text}</ItemTitle>
        <ItemDescription>
          {t("learned", { date: memory.learned })} · {source}
        </ItemDescription>
      </ItemContent>
      <ItemActions>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={t("editLabel", { text: memory.text })}
          onClick={() => onEdit?.(memory.id)}
        >
          <Icon name="pencil" />
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={t("deleteLabel", { text: memory.text })}
          onClick={() => onDelete?.(memory.id)}
        >
          <Icon name="trash" />
        </Button>
      </ItemActions>
    </Item>
  )
}

function EditRow({
  memory,
  onSave,
  onCancel,
}: {
  memory: Memory
  onSave?: (id: string, text: string) => void
  onCancel?: () => void
}) {
  const t = useTranslations("Screens.F1")
  return (
    <Item size="row">
      <form
        className="grid w-full gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          const text = new FormData(event.currentTarget).get("text")
          if (typeof text === "string" && text.trim())
            onSave?.(memory.id, text.trim())
        }}
      >
        <Textarea
          name="text"
          rows={2}
          aria-label={t("editField")}
          defaultValue={memory.text}
        />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
            {t("cancel")}
          </Button>
          <Button type="submit" size="sm">
            {t("save")}
          </Button>
        </div>
      </form>
    </Item>
  )
}

/** The shape of the loaded page: the head, the search, two columns of category cards, the card of switches. */
export function PersonalMemorySkeleton() {
  return (
    <ScreenPageSkeleton>
      <div className="grid gap-6">
        <div className="flex items-center justify-between gap-3">
          <Skeleton shape="field" className="w-full md:max-w-80" />
          <Skeleton shape="line" className="h-3.5 w-24 max-md:hidden" />
        </div>
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <RowsCardSkeleton rows={3} trailing="actions" head="title" />
          <RowsCardSkeleton rows={2} trailing="actions" head="title" />
          <RowsCardSkeleton rows={2} trailing="actions" head="title" />
          <RowsCardSkeleton rows={2} trailing="actions" head="title" />
        </div>
        <RowsCardSkeleton rows={2} trailing="none" head />
      </div>
    </ScreenPageSkeleton>
  )
}
