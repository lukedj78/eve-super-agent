"use client"

import { useTranslations } from "next-intl"
import { useState, useTransition } from "react"
import {
  Alert,
  AlertAction,
  AlertDescription,
  AlertTitle,
} from "@eve-super-agent/ui/components/alert"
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@eve-super-agent/ui/components/dropdown-menu"
import {
  FileInput,
  FileInputTrigger,
} from "@eve-super-agent/ui/components/file-input"
import { Icon } from "@eve-super-agent/ui/components/icon"
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "@eve-super-agent/ui/components/item"
import { KnowledgeNoteBody } from "@eve-super-agent/ui/components/knowledge-graph"
import { Skeleton } from "@eve-super-agent/ui/components/skeleton"

import { Link } from "@/i18n/navigation"
import { UPLOAD_ACCEPT, UPLOAD_MAX_BYTES } from "@/lib/knowledge/limits"
import type { ActionResult } from "@/lib/settings/actions"

import {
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
  type Act,
  type KnowledgeDocument,
  type KnowledgeVisibility,
} from "./knowledge-parts"
import { AccessDialog, type AccessSubject, type AccessView } from "./n4-access"
import { DOCUMENTS_PATH } from "./n1-documents"
import { confirmText } from "@/components/agent/confirm-text"

// N3 · A document (/knowledge/documents/[id]): the text read from it, its indexing, its versions (restore one as a new
// version), and the wiki pages written from it. A new file makes a new version; owners and admins choose who sees it.

export type DocumentVersion = {
  version: number
  /** When and by whom, as the reader says it ("Today, Maya Rossi"). */
  byline: string
  fileName?: string | null
  /** Restored from an older version. */
  restoredFrom?: number | null
}

export type DocumentPage = { slug: string; title: string }

/** The preview shows this much of the text; the passages hold all of it. */
const PREVIEW_CHARS = 8000

export function DocumentView({
  document,
  content = "",
  versions = [],
  pages = [],
  manager = false,
  error,
  access,
  onRetry,
  onReindex = ok,
  onRestore = ok,
  onNewVersion = ok,
  onDelete = ok,
  onLoadAccess,
  onSaveAccess = ok,
}: {
  document: KnowledgeDocument | null
  content?: string
  versions?: readonly DocumentVersion[]
  pages?: readonly DocumentPage[]
  manager?: boolean
  error?: ScreenError
  access?: AccessView
  onRetry?: () => void
  onReindex?: Act<[id: string]>
  onRestore?: Act<[id: string, version: number]>
  onNewVersion?: Act<[form: FormData]>
  onDelete?: Act<[id: string]>
  onLoadAccess?: (subject: AccessSubject) => Promise<AccessView | null>
  onSaveAccess?: Act<
    [subject: AccessSubject, visibility: KnowledgeVisibility, people: string[]]
  >
}) {
  const t = useTranslations("Screens.N3")
  const k = useTranslations("Screens.knowledge")
  const [failure, setFailure] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [sharing, setSharing] = useState<AccessSubject | null>(
    access && document
      ? { kind: "document", id: document.id, name: document.title }
      : null
  )
  const [pending, startTransition] = useTransition()

  const run = (action: () => Promise<ActionResult>) => {
    setFailure(null)
    startTransition(async () => {
      const result = await action()
      if (!result.ok) setFailure(result.error)
    })
  }

  const back = (
    <Button
      variant="link-plain"
      size="inline"
      render={<Link href={DOCUMENTS_PATH} />}
    >
      <Icon name="arrow-left" />
      {t("back")}
    </Button>
  )

  if (error || !document)
    return (
      <ScreenPage title={t("errorPageTitle")} back={back}>
        <ScreenErrorAlert
          error={error ?? {}}
          onRetry={onRetry}
          title={t("errorTitle")}
        />
      </ScreenPage>
    )

  const current = versions[0]?.version ?? 1
  const preview =
    content.length > PREVIEW_CHARS ? content.slice(0, PREVIEW_CHARS) : content

  return (
    <ScreenPage
      title={document.title}
      back={back}
      description={
        <>
          {document.folder ?? t("noFolder")} ·{" "}
          {visibleTo(k, document.visibility)}
          {document.tags.length > 0 && <> · {document.tags.join(", ")}</>}
        </>
      }
      actions={
        <>
          {manager && (
            <Button
              variant="outline"
              onClick={() =>
                setSharing({
                  kind: "document",
                  id: document.id,
                  name: document.title,
                })
              }
            >
              <Icon name="lock" />
              {k("whoCanSee")}
            </Button>
          )}
          {document.kind === "file" && (
            <NewVersion
              id={document.id}
              onNewVersion={onNewVersion}
              onFailure={setFailure}
            />
          )}
          <DropdownMenu>
            <DropdownMenuTrigger
              variant="outline"
              size="icon"
              aria-label={t("more")}
            >
              <Icon name="more-horizontal" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52">
              {document.sourceUrl && (
                <DropdownMenuItem
                  render={
                    <Link
                      href={document.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                    />
                  }
                >
                  <Icon name="external-link" />
                  {t("openSource")}
                </DropdownMenuItem>
              )}
              <DropdownMenuItem
                onClick={() => run(() => onReindex(document.id))}
              >
                <Icon name="refresh-cw" />
                {t("reindex")}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                variant="destructive"
                onClick={() => setDeleting(true)}
              >
                <Icon name="trash" />
                {t("delete")}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </>
      }
    >
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="grid min-w-0 gap-4">
          <KnowledgeFailure failure={failure} />
          {document.status === "failed" && (
            <Alert variant="destructive" live>
              <Icon name="circle-alert" />
              <AlertTitle>{t("failedTitle")}</AlertTitle>
              <AlertDescription>
                {k(`failures.${document.failure ?? "unknown"}`)}
              </AlertDescription>
              <AlertAction>
                <Button
                  variant="outline"
                  size="sm"
                  pending={pending}
                  onClick={() => run(() => onReindex(document.id))}
                >
                  <Icon name="refresh-cw" />
                  {t("tryAgain")}
                </Button>
              </AlertAction>
            </Alert>
          )}
          {(document.status === "indexing" || document.status === "queued") && (
            <Alert variant="primary" live>
              <Icon name="loader-circle" />
              <AlertDescription>{t("indexingNote")}</AlertDescription>
            </Alert>
          )}
          <Card>
            <CardHeader>
              <CardTitle>{t("preview")}</CardTitle>
              <CardDescription>
                {content.length > PREVIEW_CHARS
                  ? t("previewPart")
                  : t("previewAll")}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <KnowledgeNoteBody source={preview} />
            </CardContent>
          </Card>
        </div>
        <div className="grid gap-4">
          <Card size="sm">
            <CardHeader>
              <CardTitle>{t("indexing")}</CardTitle>
              <CardAction>
                <DocumentStatus status={document.status} />
              </CardAction>
              <CardDescription>
                {document.status === "ready"
                  ? t("indexed", {
                      count: document.passages ?? 0,
                      when: document.indexed ?? "",
                    })
                  : t(`waiting.${document.status}`)}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button
                variant="outline"
                className="w-full"
                pending={pending}
                onClick={() => run(() => onReindex(document.id))}
              >
                {t("reindex")}
              </Button>
            </CardContent>
          </Card>
          <Card size="sm">
            <CardHeader>
              <CardTitle>{t("versions")}</CardTitle>
            </CardHeader>
            <CardContent>
              <ItemGroup bleed>
                {versions.map((v) => (
                  <Item key={v.version} size="row">
                    <ItemContent>
                      <ItemTitle>
                        {t("version", { version: v.version })}
                      </ItemTitle>
                      <ItemDescription>
                        {v.byline}
                        {v.restoredFrom
                          ? ` · ${t("restoredFrom", { version: v.restoredFrom })}`
                          : ""}
                      </ItemDescription>
                    </ItemContent>
                    <ItemActions>
                      {v.version === current ? (
                        <Badge variant="success">{t("current")}</Badge>
                      ) : (
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-label={t("restoreVersion", {
                            version: v.version,
                          })}
                          onClick={() =>
                            run(() => onRestore(document.id, v.version))
                          }
                        >
                          {t("restore")}
                        </Button>
                      )}
                    </ItemActions>
                  </Item>
                ))}
              </ItemGroup>
            </CardContent>
          </Card>
          <Card size="sm">
            <CardHeader>
              <CardTitle>{t("pages")}</CardTitle>
              {pages.length === 0 && (
                <CardDescription>{t("noPages")}</CardDescription>
              )}
            </CardHeader>
            {pages.length > 0 && (
              <CardContent>
                <ItemGroup bleed>
                  {pages.map((page) => (
                    <Item
                      key={page.slug}
                      size="row"
                      render={<Link href={`/knowledge/wiki/${page.slug}`} />}
                    >
                      <Icon name="book-open" />
                      <ItemContent>
                        <ItemTitle>{page.title}</ItemTitle>
                      </ItemContent>
                    </Item>
                  ))}
                </ItemGroup>
              </CardContent>
            )}
          </Card>
        </div>
      </div>
      <AccessDialog
        subject={sharing}
        initial={access}
        onClose={() => setSharing(null)}
        onLoad={onLoadAccess}
        onSave={onSaveAccess}
      />
      <AlertDialog open={deleting} onOpenChange={setDeleting}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t("deleteTitle", { title: document.title })}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t("deleteDescription")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
            <AlertDialogAction
              data-agent-confirm={confirmText(
                t("deleteTitle", { title: document.title })
              )}
              variant="destructive"
              onClick={() => run(() => onDelete(document.id))}
            >
              {t("delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </ScreenPage>
  )
}

/** A new file for the same document: chosen, then sent at once. */
function NewVersion({
  id,
  onNewVersion,
  onFailure,
}: {
  id: string
  onNewVersion: Act<[form: FormData]>
  onFailure: (failure: string | null) => void
}) {
  const t = useTranslations("Screens.N3")
  const [pending, startTransition] = useTransition()
  return (
    <FileInput
      accept={UPLOAD_ACCEPT}
      maxSize={UPLOAD_MAX_BYTES}
      value={[]}
      onReject={(rejected) =>
        onFailure(
          rejected[0]?.reasons.includes("file-too-large")
            ? "tooLarge"
            : "unsupported"
        )
      }
      onValueChange={(files) => {
        const file = files?.[0]
        if (!file) return
        onFailure(null)
        const form = new FormData()
        form.set("documentId", id)
        form.set("file", file)
        startTransition(async () => {
          const result = await onNewVersion(form)
          if (!result.ok) onFailure(result.error)
        })
      }}
    >
      <FileInputTrigger disabled={pending}>
        <Icon name="upload" />
        {t("newVersion")}
      </FileInputTrigger>
    </FileInput>
  )
}

/** The shape of the loaded page: the head, the text, and the three cards beside it. */
export function DocumentSkeleton() {
  return (
    <ScreenPageSkeleton actions={2} back>
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <Card>
          <CardContent>
            <div className="grid gap-3">
              <Skeleton shape="line" className="h-3 w-24" />
              <Skeleton shape="line" className="h-5 w-48" />
              {Array.from({ length: 8 }, (_, i) => (
                <Skeleton key={i} shape="line" className="h-3.5 w-full" />
              ))}
            </div>
          </CardContent>
        </Card>
        <div className="grid gap-4">
          {[2, 3, 2].map((rows, i) => (
            <Card key={i} size="sm">
              <CardContent>
                <div className="grid gap-3">
                  <Skeleton shape="line" className="h-4 w-24" />
                  {Array.from({ length: rows }, (_, j) => (
                    <Skeleton key={j} shape="line" className="h-3.5 w-full" />
                  ))}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </ScreenPageSkeleton>
  )
}
