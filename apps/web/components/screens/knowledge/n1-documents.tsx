"use client"

import { useTranslations } from "next-intl"
import { useState, useTransition } from "react"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@eve-super-agent/ui/components/alert-dialog"
import { Button } from "@eve-super-agent/ui/components/button"
import { Card } from "@eve-super-agent/ui/components/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@eve-super-agent/ui/components/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@eve-super-agent/ui/components/dropdown-menu"
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@eve-super-agent/ui/components/field"
import { Icon } from "@eve-super-agent/ui/components/icon"
import { Input } from "@eve-super-agent/ui/components/input"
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@eve-super-agent/ui/components/select"
import { Skeleton } from "@eve-super-agent/ui/components/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@eve-super-agent/ui/components/table"

import { Link } from "@/i18n/navigation"
import type { ActionResult } from "@/lib/settings/actions"

import {
  ScreenEmpty,
  ScreenErrorAlert,
  ScreenPage,
  ScreenPageSkeleton,
  type ScreenError,
} from "../parts"
import {
  DocumentStatus,
  KnowledgeFailure,
  ok,
  visibleTo,
  VisibilityControl,
  type Act,
  type DocumentState,
  type KnowledgeDocument,
  type KnowledgeFolder,
  type KnowledgeVisibility,
} from "./knowledge-parts"
import { AccessDialog, type AccessSubject, type AccessView } from "./n4-access"
import { UploadDialog } from "./n2-upload"
import { confirmText } from "@/components/agent/confirm-text"

// N1 · Documents (/knowledge/documents): the workspace's documents in folders, filtered by words in the title, a tag and
// a state, all in the address. Upload (N2) is the page's one yellow action; owners and admins reach the indexing queue
// (N5), the settings (N9) and who may open a folder or a document (N4).

export type DocumentsFilter = {
  folder?: string
  q?: string
  tag?: string
  state?: DocumentState
}

const STATES: readonly DocumentState[] = [
  "queued",
  "indexing",
  "ready",
  "failed",
]
const ALL = "all"

export const DOCUMENTS_PATH = "/knowledge/documents"

/** The address of the documents page with a filter. */
export function documentsHref(filter: DocumentsFilter) {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(filter))
    if (value) params.set(key, value)
  const query = params.toString()
  return query ? `${DOCUMENTS_PATH}?${query}` : DOCUMENTS_PATH
}

export function DocumentsView({
  folders,
  documents,
  tags = [],
  total = documents.length,
  filter = {},
  manager = false,
  error,
  upload,
  access,
  onRetry,
  onFilterChange,
  onUpload = ok,
  onNewFolder = ok,
  onDelete = ok,
  onLoadAccess,
  onSaveAccess = ok,
}: {
  folders: readonly KnowledgeFolder[]
  documents: readonly KnowledgeDocument[]
  tags?: readonly string[]
  /** Every document the reader may open, whatever the filter: none at all is the empty state. */
  total?: number
  filter?: DocumentsFilter
  /** An owner or an admin: the queue, the settings and access. */
  manager?: boolean
  error?: ScreenError
  /** Opens the upload dialog at once (a board). */
  upload?: boolean
  /** Opens the access dialog at once on this subject (a board). */
  access?: { subject: AccessSubject; view: AccessView }
  onRetry?: () => void
  onFilterChange?: (filter: DocumentsFilter) => void
  onUpload?: Act<[form: FormData]>
  onNewFolder?: Act<[name: string, visibility: KnowledgeVisibility]>
  onDelete?: Act<[id: string]>
  onLoadAccess?: (subject: AccessSubject) => Promise<AccessView | null>
  onSaveAccess?: Act<
    [subject: AccessSubject, visibility: KnowledgeVisibility, people: string[]]
  >
}) {
  const t = useTranslations("Screens.N1")
  const k = useTranslations("Screens.knowledge")
  const [uploading, setUploading] = useState(upload ?? false)
  const [naming, setNaming] = useState(false)
  const [deleting, setDeleting] = useState<KnowledgeDocument | null>(null)
  const [sharing, setSharing] = useState<AccessSubject | null>(
    access?.subject ?? null
  )
  const [failure, setFailure] = useState<string | null>(null)
  const [, startTransition] = useTransition()
  const empty = total === 0 && !error
  const filtered = !!(filter.q || filter.tag || filter.state)
  const folder = folders.find((f) => f.id === filter.folder)

  const change = (next: DocumentsFilter) =>
    onFilterChange?.({ ...filter, ...next })

  const run = (action: () => Promise<ActionResult>) => {
    setFailure(null)
    startTransition(async () => {
      const result = await action()
      if (!result.ok) setFailure(result.error)
    })
  }

  const menu = (doc: KnowledgeDocument) => (
    <DropdownMenu>
      <DropdownMenuTrigger
        variant="ghost"
        size="icon-sm"
        aria-label={t("actionsFor", { title: doc.title })}
      >
        <Icon name="more-horizontal" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuItem
          render={<Link href={`${DOCUMENTS_PATH}/${doc.id}`} />}
        >
          <Icon name="file-text" />
          {t("open")}
        </DropdownMenuItem>
        {manager && (
          <DropdownMenuItem
            onClick={() =>
              setSharing({ kind: "document", id: doc.id, name: doc.title })
            }
          >
            <Icon name="lock" />
            {k("whoCanSee")}
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          onClick={() => setDeleting(doc)}
        >
          <Icon name="trash" />
          {t("delete")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )

  const folderItems = [
    { value: ALL, label: t("allDocuments") },
    ...folders.map((f) => ({ value: f.id, label: f.name })),
  ]

  return (
    <ScreenPage
      title={t("title")}
      description={t("description")}
      actions={
        <>
          {manager && (
            <DropdownMenu>
              <DropdownMenuTrigger
                variant="outline"
                size="icon"
                aria-label={t("more")}
              >
                <Icon name="more-horizontal" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuItem render={<Link href="/knowledge/indexing" />}>
                  <Icon name="refresh-cw" />
                  {t("indexing")}
                </DropdownMenuItem>
                <DropdownMenuItem render={<Link href="/knowledge/settings" />}>
                  <Icon name="settings" />
                  {t("settings")}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          <Button variant="outline" render={<Link href="/knowledge/ask" />}>
            <Icon name="text-search" />
            {t("ask")}
          </Button>
          {!error && !empty && (
            <Button onClick={() => setUploading(true)}>
              <Icon name="upload" />
              {t("upload")}
            </Button>
          )}
        </>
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
          icon="file-text"
          title={t("emptyTitle")}
          description={t("emptyDescription")}
          action={
            <Button onClick={() => setUploading(true)}>
              <Icon name="upload" />
              {t("upload")}
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[240px_minmax(0,1fr)]">
          <nav aria-label={t("folders")} className="grid gap-2 max-lg:hidden">
            <span className="px-2 text-caption font-medium tracking-wide text-muted-foreground uppercase">
              {t("folders")}
            </span>
            <ItemGroup>
              <FolderLink
                href={documentsHref({ ...filter, folder: undefined })}
                active={!filter.folder}
                name={t("allDocuments")}
                count={total}
              />
              {folders.map((f) => (
                <FolderLink
                  key={f.id}
                  href={documentsHref({ ...filter, folder: f.id })}
                  active={f.id === filter.folder}
                  name={f.name}
                  count={f.count}
                  restricted={f.visibility === "restricted"}
                />
              ))}
            </ItemGroup>
            <div className="flex flex-wrap gap-1">
              <Button variant="ghost" size="sm" onClick={() => setNaming(true)}>
                <Icon name="plus" />
                {t("newFolder")}
              </Button>
              {manager && folder && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    setSharing({
                      kind: "folder",
                      id: folder.id,
                      name: folder.name,
                    })
                  }
                >
                  <Icon name="lock" />
                  {k("whoCanSee")}
                </Button>
              )}
            </div>
          </nav>
          <div className="grid min-w-0 gap-4">
            <div className="flex flex-wrap gap-2">
              <Select
                items={folderItems}
                value={filter.folder ?? ALL}
                onValueChange={(next) =>
                  typeof next === "string" &&
                  change({ folder: next === ALL ? undefined : next })
                }
              >
                <SelectTrigger
                  aria-label={t("folder")}
                  className="w-full lg:hidden"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {folderItems.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <SearchField
                key={filter.q ?? ""}
                value={filter.q ?? ""}
                onSearch={(q) => change({ q: q || undefined })}
              />
              <div className="flex gap-2 max-sm:w-full">
                <TagFilter
                  tags={tags}
                  value={filter.tag}
                  onChange={(tag) => change({ tag })}
                />
                <StateFilter
                  value={filter.state}
                  onChange={(state) => change({ state })}
                />
              </div>
            </div>
            <KnowledgeFailure failure={failure} />
            {documents.length === 0 ? (
              <ScreenEmpty
                icon={filtered ? "search" : "folder"}
                title={filtered ? t("noMatchTitle") : t("emptyFolderTitle")}
                description={
                  filtered
                    ? t("noMatchDescription")
                    : t("emptyFolderDescription")
                }
                action={
                  filtered ? (
                    <Button
                      variant="outline"
                      onClick={() =>
                        onFilterChange?.({ folder: filter.folder })
                      }
                    >
                      {t("clearFilters")}
                    </Button>
                  ) : undefined
                }
              />
            ) : (
              <>
                <Card size="sm" className="max-md:hidden">
                  <Table
                    aria-label={t("title")}
                    appearance="card"
                    cellAlign="middle"
                  >
                    <TableHeader>
                      <TableRow>
                        <TableHead>{t("name")}</TableHead>
                        <TableHead>{t("folder")}</TableHead>
                        <TableHead>{t("state")}</TableHead>
                        <TableHead>{t("updated")}</TableHead>
                        <TableHead>{t("visibleTo")}</TableHead>
                        <TableHead>
                          <span className="sr-only">{t("actions")}</span>
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {documents.map((doc) => (
                        <TableRow key={doc.id}>
                          <TableCell ink>
                            <Button
                              variant="link"
                              render={
                                <Link href={`${DOCUMENTS_PATH}/${doc.id}`} />
                              }
                            >
                              {doc.title}
                            </Button>
                          </TableCell>
                          <TableCell>
                            {doc.folder ?? (
                              <span className="text-muted-foreground">
                                {t("noFolder")}
                              </span>
                            )}
                          </TableCell>
                          <TableCell>
                            <DocumentStatus status={doc.status} />
                          </TableCell>
                          <TableCell>{doc.updated}</TableCell>
                          <TableCell>{visibleTo(k, doc.visibility)}</TableCell>
                          <TableCell numeric>{menu(doc)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </Card>
                <Card size="sm" className="md:hidden">
                  <ItemGroup bleed>
                    {documents.map((doc) => (
                      <Item key={doc.id} size="row">
                        <ItemContent>
                          <ItemTitle>
                            <Button
                              variant="link"
                              className="max-w-full"
                              render={
                                <Link href={`${DOCUMENTS_PATH}/${doc.id}`} />
                              }
                            >
                              <span className="min-w-0 truncate">
                                {doc.title}
                              </span>
                            </Button>
                          </ItemTitle>
                          <ItemDescription>
                            {doc.folder ?? t("noFolder")} · {doc.updated}
                          </ItemDescription>
                        </ItemContent>
                        <ItemActions>
                          <DocumentStatus status={doc.status} />
                          {menu(doc)}
                        </ItemActions>
                      </Item>
                    ))}
                  </ItemGroup>
                </Card>
                <Button
                  variant="ghost"
                  size="sm"
                  className="justify-self-start lg:hidden"
                  onClick={() => setNaming(true)}
                >
                  <Icon name="plus" />
                  {t("newFolder")}
                </Button>
              </>
            )}
          </div>
        </div>
      )}
      <UploadDialog
        open={uploading}
        onOpenChange={setUploading}
        folders={folders}
        folderId={filter.folder}
        onUpload={onUpload}
      />
      <FolderDialog
        open={naming}
        onOpenChange={setNaming}
        onCreate={onNewFolder}
      />
      <AccessDialog
        subject={sharing}
        initial={
          sharing && access?.subject.id === sharing.id ? access.view : undefined
        }
        onClose={() => setSharing(null)}
        onLoad={onLoadAccess}
        onSave={onSaveAccess}
      />
      <AlertDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t("deleteTitle", { title: deleting?.title ?? "" })}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t("deleteDescription")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
            <AlertDialogAction
              data-agent-confirm={confirmText(
                t("deleteTitle", { title: deleting?.title ?? "" })
              )}
              variant="destructive"
              onClick={() => {
                const doc = deleting
                if (doc) run(() => onDelete(doc.id))
              }}
            >
              {t("delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </ScreenPage>
  )
}

function FolderLink({
  href,
  active,
  name,
  count,
  restricted,
}: {
  href: string
  active: boolean
  name: string
  count: number
  restricted?: boolean
}) {
  const k = useTranslations("Screens.knowledge")
  return (
    <Item
      size="xs"
      nowrap
      aria-current={active ? "page" : undefined}
      render={<Link href={href} />}
    >
      <Icon name={restricted ? "lock" : "folder"} />
      <ItemContent>
        <ItemTitle>
          <span className="min-w-0 truncate">{name}</span>
          {restricted && <span className="sr-only">{k("chosenPeople")}</span>}
        </ItemTitle>
      </ItemContent>
      <ItemActions>
        <span className="text-caption text-muted-foreground tabular-nums">
          {count}
        </span>
      </ItemActions>
    </Item>
  )
}

function SearchField({
  value,
  onSearch,
}: {
  value: string
  onSearch: (q: string) => void
}) {
  const t = useTranslations("Screens.N1")
  const [draft, setDraft] = useState(value)
  return (
    <form
      className="min-w-48 flex-1"
      onSubmit={(event) => {
        event.preventDefault()
        onSearch(draft.trim())
      }}
    >
      <InputGroup>
        <InputGroupAddon>
          <InputGroupText>
            <Icon name="search" />
          </InputGroupText>
        </InputGroupAddon>
        <InputGroupInput
          type="search"
          name="q"
          aria-label={t("search")}
          placeholder={t("search")}
          value={draft}
          onValueChange={setDraft}
        />
      </InputGroup>
    </form>
  )
}

function TagFilter({
  tags,
  value,
  onChange,
}: {
  tags: readonly string[]
  value?: string
  onChange: (tag: string | undefined) => void
}) {
  const t = useTranslations("Screens.N1")
  const items = [
    { value: ALL, label: t("allTags") },
    ...tags.map((tag) => ({ value: tag, label: tag })),
  ]
  return (
    <Select
      items={items}
      value={value ?? ALL}
      onValueChange={(next) =>
        typeof next === "string" && onChange(next === ALL ? undefined : next)
      }
    >
      <SelectTrigger
        aria-label={t("tag")}
        className="w-44 min-w-0 max-sm:w-auto max-sm:flex-1"
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {items.map((item) => (
          <SelectItem key={item.value} value={item.value}>
            {item.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

function StateFilter({
  value,
  onChange,
}: {
  value?: DocumentState
  onChange: (state: DocumentState | undefined) => void
}) {
  const t = useTranslations("Screens.N1")
  const k = useTranslations("Screens.knowledge")
  const items = [
    { value: ALL, label: t("anyState") },
    ...STATES.map((s) => ({ value: s, label: k(`state.${s}`) })),
  ]
  return (
    <Select
      items={items}
      value={value ?? ALL}
      onValueChange={(next) =>
        typeof next === "string" &&
        onChange(next === ALL ? undefined : (next as DocumentState))
      }
    >
      <SelectTrigger
        aria-label={t("state")}
        className="w-44 min-w-0 max-sm:w-auto max-sm:flex-1"
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {items.map((item) => (
          <SelectItem key={item.value} value={item.value}>
            {item.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

function FolderDialog({
  open,
  onOpenChange,
  onCreate,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCreate: Act<[name: string, visibility: KnowledgeVisibility]>
}) {
  const t = useTranslations("Screens.N1")
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent closeLabel={t("close")} className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("newFolder")}</DialogTitle>
          <DialogDescription>{t("newFolderDescription")}</DialogDescription>
        </DialogHeader>
        {open && (
          <FolderForm onClose={() => onOpenChange(false)} onCreate={onCreate} />
        )}
      </DialogContent>
    </Dialog>
  )
}

function FolderForm({
  onClose,
  onCreate,
}: {
  onClose: () => void
  onCreate: Act<[name: string, visibility: KnowledgeVisibility]>
}) {
  const t = useTranslations("Screens.N1")
  const k = useTranslations("Screens.knowledge")
  const [name, setName] = useState("")
  const [visibility, setVisibility] = useState<KnowledgeVisibility>("workspace")
  const [failure, setFailure] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const nameError = failure === "folderName" || failure === "folderExists"
  return (
    <form
      noValidate
      className="grid gap-6"
      onSubmit={(event) => {
        event.preventDefault()
        if (pending) return
        if (!name.trim()) return setFailure("folderName")
        setFailure(null)
        startTransition(async () => {
          const result = await onCreate(name.trim(), visibility)
          if (!result.ok) return setFailure(result.error)
          onClose()
        })
      }}
    >
      <FieldGroup>
        {failure && !nameError && <KnowledgeFailure failure={failure} />}
        <Field invalid={nameError}>
          <FieldLabel>{t("folderName")}</FieldLabel>
          <Input
            name="name"
            value={name}
            maxLength={60}
            autoFocus
            autoComplete="off"
            onValueChange={(value) => {
              setName(value)
              if (failure) setFailure(null)
            }}
          />
          {nameError && <FieldError>{k(`errors.${failure}`)}</FieldError>}
        </Field>
        <Field>
          <FieldLabel id="folder-visibility">{k("visibleTo")}</FieldLabel>
          <VisibilityControl
            labelledBy="folder-visibility"
            value={visibility}
            onChange={setVisibility}
          />
        </Field>
      </FieldGroup>
      <DialogFooter>
        <Button variant="outline" type="button" onClick={onClose}>
          {t("cancel")}
        </Button>
        <Button type="submit" pending={pending}>
          {t("create")}
        </Button>
      </DialogFooter>
    </form>
  )
}

/** The shape of the loaded page: the head, the folders, the filters and six rows. */
export function DocumentsSkeleton() {
  return (
    <ScreenPageSkeleton actions={2}>
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[240px_minmax(0,1fr)]">
        <div className="grid gap-3 max-lg:hidden">
          <Skeleton shape="line" className="h-3 w-16" />
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} shape="line" className="h-4 w-full" />
          ))}
        </div>
        <div className="grid gap-4">
          <div className="flex gap-2">
            <Skeleton shape="field" className="flex-1" />
            <Skeleton shape="field" className="w-28" />
            <Skeleton shape="field" className="w-28" />
          </div>
          <Card size="sm">
            <ItemGroup bleed>
              {Array.from({ length: 6 }, (_, i) => (
                <Item key={i} size="row">
                  <ItemContent>
                    <div className="flex items-center gap-4">
                      <Skeleton shape="line" className="h-3.5 flex-[2]" />
                      <Skeleton
                        shape="line"
                        className="h-3.5 flex-1 max-md:hidden"
                      />
                      <Skeleton
                        shape="line"
                        className="h-3.5 w-16 max-md:hidden"
                      />
                    </div>
                  </ItemContent>
                  <ItemActions>
                    <Skeleton shape="pill" className="h-5 w-14" />
                  </ItemActions>
                </Item>
              ))}
            </ItemGroup>
          </Card>
        </div>
      </div>
    </ScreenPageSkeleton>
  )
}
