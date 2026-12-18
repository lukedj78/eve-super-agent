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
import { Button } from "@eve-super-agent/ui/components/button"
import { Card } from "@eve-super-agent/ui/components/card"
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
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from "@eve-super-agent/ui/components/segmented-control"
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
  type Act,
  type DocumentState,
  type KnowledgeDocument,
} from "./knowledge-parts"
import { DOCUMENTS_PATH } from "./n1-documents"

// N5 · Indexing (/knowledge/indexing, owners and admins): where every document stands, why one failed, and how search
// works today (by keywords only, or by meaning too with the embedding model the environment names).

export type EmbeddingsInfo =
  | { mode: "off" }
  | { mode: "local"; model: string }
  | { mode: "openai-compatible"; model: string; url?: string }
  | { mode: "incomplete"; missing: readonly string[] }

type Tab = "all" | DocumentState
const TABS: readonly Tab[] = ["all", "queued", "indexing", "ready", "failed"]

export function IndexingView({
  documents,
  embeddings = { mode: "off" },
  tab: initialTab = "all",
  error,
  onRetry,
  onReindex = ok,
  onReindexAll = ok,
}: {
  documents: readonly KnowledgeDocument[]
  embeddings?: EmbeddingsInfo
  tab?: Tab
  error?: ScreenError
  onRetry?: () => void
  onReindex?: Act<[id: string]>
  onReindexAll?: Act<[only: "failed" | "all"]>
}) {
  const t = useTranslations("Screens.N5")
  const k = useTranslations("Screens.knowledge")
  const [tab, setTab] = useState<Tab>(initialTab)
  const [confirming, setConfirming] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const count = (state: Tab) =>
    state === "all"
      ? documents.length
      : documents.filter((d) => d.status === state).length
  const shown =
    tab === "all" ? documents : documents.filter((d) => d.status === tab)
  const failed = documents.filter((d) => d.status === "failed")

  const run = (action: () => Promise<ActionResult>) => {
    setFailure(null)
    startTransition(async () => {
      const result = await action()
      if (!result.ok) setFailure(result.error)
    })
  }

  const progress = (doc: KnowledgeDocument) =>
    doc.status === "ready" ? (
      <span className="text-muted-foreground">
        {t("passages", { count: doc.passages ?? 0 })}
      </span>
    ) : doc.status === "failed" ? (
      <Button
        variant="ghost"
        size="sm"
        aria-label={t("retryDocument", { title: doc.title })}
        onClick={() => run(() => onReindex(doc.id))}
      >
        <Icon name="refresh-cw" />
        {t("retry")}
      </Button>
    ) : (
      <span className="text-muted-foreground">
        {t(`waiting.${doc.status}`)}
      </span>
    )

  return (
    <ScreenPage
      title={t("title")}
      description={t("description")}
      actions={
        !error &&
        documents.length > 0 && (
          <Button variant="outline" onClick={() => setConfirming(true)}>
            <Icon name="refresh-cw" />
            {t("reindexAll")}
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
        <div className="grid gap-4">
          <SearchMode embeddings={embeddings} />
          {documents.length === 0 ? (
            <ScreenEmpty
              icon="refresh-cw"
              title={t("emptyTitle")}
              description={t("emptyDescription")}
              action={
                <Button
                  variant="outline"
                  render={<Link href={DOCUMENTS_PATH} />}
                >
                  {t("toDocuments")}
                </Button>
              }
            />
          ) : (
            <>
              <SegmentedControl
                aria-label={t("show")}
                value={tab}
                onValueChange={(next) => next && setTab(next as Tab)}
                className="max-w-full justify-self-start overflow-x-auto"
              >
                <SegmentedControlIndicator />
                {TABS.map((value) => (
                  <SegmentedControlItem key={value} value={value}>
                    {value === "all" ? t("all") : k(`state.${value}`)}{" "}
                    <span className="text-muted-foreground tabular-nums">
                      {count(value)}
                    </span>
                  </SegmentedControlItem>
                ))}
              </SegmentedControl>
              <KnowledgeFailure failure={failure} />
              {failed.length > 0 && (
                <Alert variant="destructive" live>
                  <Icon name="circle-alert" />
                  <AlertTitle>
                    {t("failedTitle", { count: failed.length })}
                  </AlertTitle>
                  <AlertDescription>
                    {t("failedFirst", {
                      title: failed[0]!.title,
                      reason: k(`failures.${failed[0]!.failure ?? "unknown"}`),
                    })}
                  </AlertDescription>
                  <AlertAction>
                    <Button
                      variant="outline"
                      size="sm"
                      pending={pending}
                      onClick={() => run(() => onReindexAll("failed"))}
                    >
                      <Icon name="refresh-cw" />
                      {t("retryFailed")}
                    </Button>
                  </AlertAction>
                </Alert>
              )}
              {shown.length === 0 ? (
                <ScreenEmpty
                  icon="circle-check"
                  title={t("noneTitle")}
                  description={t("noneDescription")}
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
                          <TableHead>{t("document")}</TableHead>
                          <TableHead>{t("state")}</TableHead>
                          <TableHead>{t("progress")}</TableHead>
                          <TableHead>{t("updated")}</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {shown.map((doc) => (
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
                              <DocumentStatus status={doc.status} />
                            </TableCell>
                            <TableCell>{progress(doc)}</TableCell>
                            <TableCell>{doc.indexed ?? doc.updated}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </Card>
                  <Card size="sm" className="md:hidden">
                    <ItemGroup bleed>
                      {shown.map((doc) => (
                        <Item key={doc.id} size="row">
                          <ItemContent>
                            <ItemTitle>{doc.title}</ItemTitle>
                            <ItemDescription>
                              {doc.status === "ready"
                                ? t("passages", { count: doc.passages ?? 0 })
                                : doc.status === "failed"
                                  ? k(`failures.${doc.failure ?? "unknown"}`)
                                  : t(`waiting.${doc.status}`)}
                            </ItemDescription>
                          </ItemContent>
                          <ItemActions>
                            <DocumentStatus status={doc.status} />
                            {doc.status === "failed" && (
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                aria-label={t("retryDocument", {
                                  title: doc.title,
                                })}
                                onClick={() => run(() => onReindex(doc.id))}
                              >
                                <Icon name="refresh-cw" />
                              </Button>
                            )}
                          </ItemActions>
                        </Item>
                      ))}
                    </ItemGroup>
                  </Card>
                </>
              )}
            </>
          )}
        </div>
      )}
      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("reindexAllTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("reindexAllDescription", { count: documents.length })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
            <AlertDialogAction onClick={() => run(() => onReindexAll("all"))}>
              {t("reindexAll")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </ScreenPage>
  )
}

/** How search works today: by keywords only, or by meaning too. */
export function SearchMode({ embeddings }: { embeddings: EmbeddingsInfo }) {
  const k = useTranslations("Screens.knowledge")
  if (embeddings.mode === "incomplete")
    return (
      <Alert variant="warning" appearance="outline-tone">
        <Icon name="triangle-alert" />
        <AlertTitle>{k("embeddings.incompleteTitle")}</AlertTitle>
        <AlertDescription>
          {k("embeddings.incomplete", {
            missing: embeddings.missing.join(", "),
          })}
        </AlertDescription>
      </Alert>
    )
  return (
    <Alert variant="primary">
      <Icon name="info" />
      <AlertDescription>
        {embeddings.mode === "off"
          ? k("embeddings.off")
          : k("embeddings.on", { model: embeddings.model })}
      </AlertDescription>
    </Alert>
  )
}

/** The shape of the loaded page: the note, the filter and five rows. */
export function IndexingSkeleton() {
  return (
    <ScreenPageSkeleton>
      <div className="grid gap-4">
        <Skeleton shape="field" className="w-full" />
        <Skeleton shape="pill" className="w-80 max-w-full" />
        <Card size="sm">
          <ItemGroup bleed>
            {Array.from({ length: 5 }, (_, i) => (
              <Item key={i} size="row">
                <ItemContent>
                  <div className="flex items-center gap-4">
                    <Skeleton shape="line" className="h-3.5 flex-[2]" />
                    <Skeleton
                      shape="line"
                      className="h-3.5 flex-1 max-md:hidden"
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
    </ScreenPageSkeleton>
  )
}
