"use client"

import { useState, useTransition } from "react"
import { useTranslations } from "next-intl"
import { Alert, AlertDescription } from "@eve-super-agent/ui/components/alert"
import { Button } from "@eve-super-agent/ui/components/button"
import { Card, CardFooter } from "@eve-super-agent/ui/components/card"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@eve-super-agent/ui/components/dropdown-menu"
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
import {
  FileInput,
  FileInputDropzone,
  FileInputList,
  FileInputTrigger,
} from "@eve-super-agent/ui/components/file-input"
import { Icon, type IconName } from "@eve-super-agent/ui/components/icon"
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@eve-super-agent/ui/components/item"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@eve-super-agent/ui/components/input-group"
import {
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from "@eve-super-agent/ui/components/segmented-control"
import { Skeleton } from "@eve-super-agent/ui/components/skeleton"

import {
  ScreenEmpty,
  ScreenErrorAlert,
  ScreenPage,
  ScreenPageSkeleton,
  type ScreenError,
} from "../parts"
import { AuthorLabel, ConfirmDialog, type Author } from "./memory-parts"

// F7 · Library (/library): every file Eve made for the person or the team (images, drafts, exports, clips) and the
// files people uploaded for it to use, in one place, with the chat each came from. Follows T12, T17, T18 and T20, which
// make and store assets and artifacts with tools but show them only in the chat or in Slack. Ours: the page, the kinds
// to filter by, who made each file and in which chat, and the menu to open, download or delete. A file is the
// workspace's or the person's own, chosen when it is uploaded.

export type AssetKind = "image" | "document" | "data" | "video"

export type Asset = {
  id: string
  name: string
  kind: AssetKind
  /** The format and size, as they read ("PNG · 1.4 MB"). */
  format: string
  created: string
  author: Author
  /** The chat it was made in, if any. */
  chat?: string
  /** The person may delete it (theirs, or the workspace's and they run it). */
  canDelete?: boolean
  /** Only the person sees it. */
  personal?: boolean
}

export type LibraryFilter = "all" | "image" | "document" | "data"

const ICONS: Record<AssetKind, IconName> = {
  image: "image",
  document: "file-text",
  data: "table",
  video: "film",
}

export function LibraryView({
  assets,
  filter = "all",
  query = "",
  total = assets.length,
  error,
  failure,
  deleting,
  onFilterChange,
  onQueryChange,
  onClear,
  onUpload,
  onOpen,
  onDownload,
  onOpenChat,
  onDelete,
  onConfirmDelete,
  onCancelDelete,
  onRetry,
}: {
  assets: readonly Asset[]
  filter?: LibraryFilter
  query?: string
  /** All the files, whatever the filter: none at all is the empty page. */
  total?: number
  error?: ScreenError
  /** A write that did not go through: the key of its message (Screens.F7.errors). */
  failure?: string | null
  /** The file whose deletion waits for a yes. */
  deleting?: Asset
  onFilterChange?: (filter: LibraryFilter) => void
  onQueryChange?: (query: string) => void
  /** Clears the filter and the search. */
  onClear?: () => void
  onUpload?: () => void
  onOpen?: (id: string) => void
  onDownload?: (id: string) => void
  onOpenChat?: (id: string) => void
  onDelete?: (id: string) => void
  onConfirmDelete?: (id: string) => void
  onCancelDelete?: () => void
  onRetry?: () => void
}) {
  const t = useTranslations("Screens.F7")
  const empty = total === 0 && !error
  return (
    <ScreenPage
      title={t("title")}
      description={t("description")}
      actions={
        empty || error ? undefined : (
          <Button variant="outline" onClick={onUpload}>
            <Icon name="upload" />
            {t("upload")}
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
      ) : empty ? (
        <ScreenEmpty
          icon="library"
          title={t("emptyTitle")}
          description={t("emptyDescription")}
          action={
            <Button onClick={onUpload}>
              <Icon name="upload" />
              {t("upload")}
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4">
          {failure && (
            <Alert variant="destructive" appearance="soft-tone" live>
              <Icon name="circle-alert" />
              <AlertDescription>{t(`errors.${failure}`)}</AlertDescription>
            </Alert>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <SegmentedControl
              aria-label={t("filter")}
              value={filter}
              onValueChange={(next) =>
                next && onFilterChange?.(next as LibraryFilter)
              }
            >
              <SegmentedControlIndicator />
              <SegmentedControlItem value="all">
                {t("all")}
              </SegmentedControlItem>
              <SegmentedControlItem value="image">
                {t("kinds.image")}
              </SegmentedControlItem>
              <SegmentedControlItem value="document">
                {t("kinds.document")}
              </SegmentedControlItem>
              <SegmentedControlItem value="data">
                {t("kinds.data")}
              </SegmentedControlItem>
            </SegmentedControl>
            <InputGroup className="w-full md:max-w-72">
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
          </div>
          {assets.length === 0 && (
            <ScreenEmpty
              icon="search"
              title={t("noMatchTitle")}
              description={t("noMatchDescription")}
              action={
                <Button variant="outline" onClick={onClear}>
                  {t("clear")}
                </Button>
              }
            />
          )}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
            {assets.map((asset) => (
              <Card key={asset.id} size="sm">
                <Item variant="bare" nowrap>
                  <ItemMedia variant="icon">
                    <Icon name={ICONS[asset.kind]} />
                  </ItemMedia>
                  <ItemContent>
                    <ItemTitle>
                      <span className="truncate">{asset.name}</span>
                    </ItemTitle>
                    <ItemDescription>
                      {asset.format} · {asset.created}
                      {asset.personal ? ` · ${t("onlyYou")}` : ""}
                    </ItemDescription>
                  </ItemContent>
                  <ItemActions>
                    <AssetMenu
                      asset={asset}
                      onOpen={onOpen}
                      onDownload={onDownload}
                      onOpenChat={onOpenChat}
                      onDelete={onDelete}
                    />
                  </ItemActions>
                </Item>
                <CardFooter>
                  <div className="flex min-w-0 items-center gap-1.5 text-caption text-muted-foreground">
                    <AuthorLabel author={asset.author} />
                    {asset.chat && (
                      <span className="truncate">
                        {t("inChat", { chat: asset.chat })}
                      </span>
                    )}
                  </div>
                </CardFooter>
              </Card>
            ))}
          </div>
        </div>
      )}
      <ConfirmDialog
        open={Boolean(deleting)}
        destructive
        title={t("deleteTitle")}
        description={t("deleteDescription", { name: deleting?.name ?? "" })}
        confirmLabel={t("deleteConfirm")}
        cancelLabel={t("cancel")}
        onConfirm={() => deleting && onConfirmDelete?.(deleting.id)}
        onOpenChange={(open) => !open && onCancelDelete?.()}
      />
    </ScreenPage>
  )
}

function AssetMenu({
  asset,
  onOpen,
  onDownload,
  onOpenChat,
  onDelete,
}: {
  asset: Asset
  onOpen?: (id: string) => void
  onDownload?: (id: string) => void
  onOpenChat?: (id: string) => void
  onDelete?: (id: string) => void
}) {
  const t = useTranslations("Screens.F7")
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={t("menu", { name: asset.name })}
          />
        }
      >
        <Icon name="more-horizontal" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuItem onClick={() => onOpen?.(asset.id)}>
          <Icon name="eye" />
          {t("open")}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => onDownload?.(asset.id)}>
          <Icon name="download" />
          {t("download")}
        </DropdownMenuItem>
        {asset.chat && (
          <DropdownMenuItem onClick={() => onOpenChat?.(asset.id)}>
            <Icon name="message-square" />
            {t("openChat")}
          </DropdownMenuItem>
        )}
        {asset.canDelete !== false && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem destructive onClick={() => onDelete?.(asset.id)}>
              <Icon name="trash" />
              {t("delete")}
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

type Result = { ok: true } | { ok: false; error: string }

/** The formats the library keeps, as the file picker filters them. */
export const LIBRARY_ACCEPT =
  ".png,.jpg,.jpeg,.gif,.webp,.svg,.pdf,.txt,.md,.docx,.pptx,.csv,.json,.xlsx,.mp4,.webm"
export const LIBRARY_MAX_MB = 4

/**
 * Adds one file to the library, for the workspace or only for the person. A file too large or of a format the library
 * does not keep is refused under the field, before upload. `open` false: closed.
 */
export function LibraryUploadDialog({
  open,
  onClose,
  onUpload,
}: {
  open: boolean
  onClose: () => void
  onUpload: (file: File, personal: boolean) => Promise<Result>
}) {
  const t = useTranslations("Screens.F7")
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent closeLabel={t("close")} className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("uploadTitle")}</DialogTitle>
          <DialogDescription>{t("uploadDescription")}</DialogDescription>
        </DialogHeader>
        {open && <UploadForm onClose={onClose} onUpload={onUpload} />}
      </DialogContent>
    </Dialog>
  )
}

function UploadForm({
  onClose,
  onUpload,
}: {
  onClose: () => void
  onUpload: (file: File, personal: boolean) => Promise<Result>
}) {
  const t = useTranslations("Screens.F7")
  const [files, setFiles] = useState<File[]>([])
  const [personal, setPersonal] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const fileError = failure && FILE_ERRORS.has(failure)
  return (
    <form
      noValidate
      className="grid gap-6"
      onSubmit={(event) => {
        event.preventDefault()
        if (pending) return
        const file = files[0]
        if (!file) return setFailure("file")
        setFailure(null)
        startTransition(async () => {
          const result = await onUpload(file, personal)
          if (!result.ok) return setFailure(result.error)
          onClose()
        })
      }}
    >
      <FieldGroup>
        {failure && !fileError && (
          <Alert variant="destructive" appearance="soft-tone" live>
            <Icon name="circle-alert" />
            <AlertDescription>{t(`errors.${failure}`)}</AlertDescription>
          </Alert>
        )}
        <Field invalid={Boolean(fileError)}>
          <FieldLabel className="sr-only">{t("fileLabel")}</FieldLabel>
          <FileInput
            accept={LIBRARY_ACCEPT}
            maxSize={LIBRARY_MAX_MB * 1024 * 1024}
            value={files}
            onValueChange={(next) => {
              setFiles(Array.from(next ?? []))
              setFailure(null)
            }}
            onReject={(rejections) => {
              const first = rejections[0]
              if (!first) return
              setFailure(
                first.reasons.includes("file-too-large") ? "size" : "type"
              )
            }}
          >
            <FileInputDropzone>
              <Icon name="upload" />
              <span className="grid gap-1">
                <span className="font-medium text-foreground">{t("drop")}</span>
                <span>{t("dropHint", { max: LIBRARY_MAX_MB })}</span>
              </span>
              <FileInputTrigger size="sm">{t("browse")}</FileInputTrigger>
            </FileInputDropzone>
            <FileInputList aria-label={t("chosen")} />
          </FileInput>
          {fileError && (
            <FieldError>
              {t(`errors.${failure}`, { max: LIBRARY_MAX_MB })}
            </FieldError>
          )}
        </Field>
        <Field>
          <FieldLabel id="library-scope">{t("scope")}</FieldLabel>
          <SegmentedControl
            aria-labelledby="library-scope"
            value={personal ? "personal" : "workspace"}
            onValueChange={(next) => next && setPersonal(next === "personal")}
          >
            <SegmentedControlIndicator />
            <SegmentedControlItem value="workspace">
              {t("workspace")}
            </SegmentedControlItem>
            <SegmentedControlItem value="personal">
              {t("onlyMe")}
            </SegmentedControlItem>
          </SegmentedControl>
          <FieldDescription>
            {t(personal ? "personalHint" : "workspaceHint")}
          </FieldDescription>
        </Field>
      </FieldGroup>
      <DialogFooter>
        <Button variant="cancel" type="button" onClick={onClose}>
          {t("cancel")}
        </Button>
        <Button type="submit" pending={pending}>
          {t("uploadAction")}
        </Button>
      </DialogFooter>
    </form>
  )
}

/** The errors shown under the file field; the rest go in an alert above the form. */
const FILE_ERRORS = new Set(["file", "size", "type", "empty", "name"])

/** The shape of the loaded page: the filter and the search, then eight cards (icon, name, line, author). */
export function LibrarySkeleton() {
  return (
    <ScreenPageSkeleton>
      <div className="grid gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Skeleton shape="pill" className="w-80 max-w-full" />
          <Skeleton shape="field" className="w-full md:max-w-72" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {Array.from({ length: 8 }, (_, i) => (
            <Card key={i} size="sm">
              <div className="flex items-start gap-4">
                <Skeleton shape="box" className="size-8" />
                <div className="grid flex-1 gap-1.5">
                  <Skeleton shape="line" className="h-3.5 w-3/4" />
                  <Skeleton shape="line" className="h-3 w-1/2" />
                </div>
              </div>
              <Skeleton shape="line" className="h-3 w-2/3" />
            </Card>
          ))}
        </div>
      </div>
    </ScreenPageSkeleton>
  )
}
