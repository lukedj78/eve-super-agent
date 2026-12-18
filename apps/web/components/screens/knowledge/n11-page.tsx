"use client"

import { useTranslations } from "next-intl"
import { useState, useTransition } from "react"
import {
  Alert,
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
  KnowledgeGraph,
  KnowledgeNoteBody,
} from "@eve-super-agent/ui/components/knowledge-graph"
import { Skeleton } from "@eve-super-agent/ui/components/skeleton"

import { Link, useRouter } from "@/i18n/navigation"
import type { ActionResult } from "@/lib/settings/actions"

import {
  ScreenErrorAlert,
  ScreenPage,
  ScreenPageSkeleton,
  type ScreenError,
} from "../parts"
import {
  KnowledgeFailure,
  ok,
  visibleTo,
  type Act,
  type KnowledgeVisibility,
} from "./knowledge-parts"
import { AccessDialog, type AccessSubject, type AccessView } from "./n4-access"
import {
  GRAPH_PATH,
  PageBadges,
  useGraphText,
  WIKI_PATH,
  wikiHref,
  type WikiGraph,
  type WikiPageItem,
  type WikiProposalItem,
} from "./wiki-parts"
import { confirmText } from "@/components/agent/confirm-text"

// N11 · A wiki page (/knowledge/wiki/[slug]): the note with its [[links]], the documents it was written from (marked
// when one has changed since), and beside it the pages that link here, the pages that name it without a link (link them
// in one press), its neighbourhood in the graph, Eve's suggestions to approve or reject, and its history.

export type WikiPageDetail = WikiPageItem & {
  body: string
  currentVersion: number
  /** Every [[link]] of the body: the page it opens, or null while it is not written (or not for this reader). */
  links: readonly { title: string; slug: string | null }[]
  backlinks: readonly { slug: string; title: string; context: string }[]
  mentions: readonly {
    id: string
    slug: string
    title: string
    context: string
  }[]
  sources: readonly {
    documentId: string
    title: string
    version: number
    currentVersion: number
  }[]
  versions: readonly { version: number; byline: string; byAgent: boolean }[]
  proposals: readonly WikiProposalItem[]
}

const target = (title: string) =>
  title.trim().toLowerCase().replace(/\s+/g, " ")

export function WikiPageView({
  page,
  graph = { nodes: [], edges: [] },
  manager = false,
  error,
  access,
  onRetry,
  onPublish = ok,
  onRestore = ok,
  onDelete = ok,
  onLinkMention = ok,
  onFindLinks = async () => ({ ok: true }),
  onDecide = ok,
  onLoadAccess,
  onSaveAccess = ok,
}: {
  page: WikiPageDetail | null
  graph?: WikiGraph
  manager?: boolean
  error?: ScreenError
  access?: AccessView
  onRetry?: () => void
  onPublish?: Act<[id: string]>
  onRestore?: Act<[id: string, version: number]>
  onDelete?: Act<[id: string]>
  onLinkMention?: Act<[fromPageId: string, title: string]>
  onFindLinks?: (id: string) => Promise<ActionResult & { found?: number }>
  onDecide?: Act<[id: string, approve: boolean]>
  onLoadAccess?: (subject: AccessSubject) => Promise<AccessView | null>
  onSaveAccess?: Act<
    [subject: AccessSubject, visibility: KnowledgeVisibility, people: string[]]
  >
}) {
  const t = useTranslations("Screens.N11")
  const w = useTranslations("Screens.wiki")
  const k = useTranslations("Screens.knowledge")
  const router = useRouter()
  const graphText = useGraphText()
  const [failure, setFailure] = useState<string | null>(null)
  const [note, setNote] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [sharing, setSharing] = useState<AccessSubject | null>(
    access && page ? { kind: "page", id: page.id, name: page.title } : null
  )
  const [pending, startTransition] = useTransition()

  const run = (action: () => Promise<ActionResult>, after?: () => void) => {
    setFailure(null)
    setNote(null)
    startTransition(async () => {
      const result = await action()
      if (!result.ok) return setFailure(result.error)
      after?.()
    })
  }

  const back = (
    <Button
      variant="link-plain"
      size="inline"
      render={<Link href={WIKI_PATH} />}
    >
      <Icon name="arrow-left" />
      {t("back")}
    </Button>
  )

  if (error || !page)
    return (
      <ScreenPage title={t("errorPageTitle")} back={back}>
        <ScreenErrorAlert
          error={error ?? {}}
          onRetry={onRetry}
          title={t("errorTitle")}
        />
      </ScreenPage>
    )

  const resolved = new Map(page.links.map((l) => [target(l.title), l.slug]))
  const stale = page.sources.filter((s) => s.currentVersion > s.version)
  const edits = page.proposals.filter((p) => p.kind === "edit")
  const links = page.proposals.filter((p) => p.kind === "link")

  return (
    <ScreenPage
      title={page.title}
      back={back}
      badges={<PageBadges page={page} />}
      description={
        <>
          {page.byAgent
            ? w("updatedByEve", { when: page.updated })
            : w("updated", { when: page.updated })}
          {" · "}
          {visibleTo(k, page.visibility)}
          {page.tags.length > 0 && <> · {page.tags.join(", ")}</>}
        </>
      }
      actions={
        <>
          <Button
            variant="outline"
            render={<Link href={`${wikiHref(page.slug)}/edit`} />}
          >
            <Icon name="pencil" />
            {t("edit")}
          </Button>
          {page.status === "draft" && (
            <Button
              pending={pending}
              onClick={() => run(() => onPublish(page.id))}
            >
              {t("publish")}
            </Button>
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
              <DropdownMenuItem
                render={<Link href={`${GRAPH_PATH}?focus=${page.id}`} />}
              >
                <Icon name="chart-scatter" />
                {t("openInGraph")}
              </DropdownMenuItem>
              {manager && (
                <DropdownMenuItem
                  onClick={() =>
                    setSharing({ kind: "page", id: page.id, name: page.title })
                  }
                >
                  <Icon name="lock" />
                  {k("whoCanSee")}
                </DropdownMenuItem>
              )}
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
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1fr)_368px]">
        <div className="grid min-w-0 gap-4">
          <KnowledgeFailure failure={failure} />
          {stale.length > 0 && (
            <Alert variant="warning" appearance="outline-tone">
              <Icon name="triangle-alert" />
              <AlertTitle>{t("staleTitle")}</AlertTitle>
              <AlertDescription>
                {t("staleDescription", {
                  titles: stale.map((s) => s.title).join(", "),
                })}
              </AlertDescription>
            </Alert>
          )}
          <Card>
            <CardContent>
              {page.body.trim() ? (
                <KnowledgeNoteBody
                  source={page.body}
                  missingLabel={w("notWritten")}
                  resolve={(title) => {
                    const slug = resolved.get(target(title))
                    return slug ? { href: wikiHref(slug) } : null
                  }}
                  renderLink={({ href, children, className, title }) => (
                    <Link href={href} className={className} title={title}>
                      {children}
                    </Link>
                  )}
                />
              ) : (
                <p className="text-sm text-muted-foreground">
                  {t("emptyBody")}
                </p>
              )}
            </CardContent>
          </Card>
          <Card size="sm">
            <CardHeader>
              <CardTitle>{t("sources")}</CardTitle>
              {page.sources.length === 0 && (
                <CardDescription>{t("noSources")}</CardDescription>
              )}
            </CardHeader>
            {page.sources.length > 0 && (
              <CardContent>
                <ItemGroup bleed>
                  {page.sources.map((source) => (
                    <Item
                      key={source.documentId}
                      size="row"
                      render={
                        <Link
                          href={`/knowledge/documents/${source.documentId}`}
                        />
                      }
                    >
                      <Icon name="file-text" />
                      <ItemContent>
                        <ItemTitle>{source.title}</ItemTitle>
                        <ItemDescription>
                          {t("sourceVersion", { version: source.version })}
                        </ItemDescription>
                      </ItemContent>
                      {source.currentVersion > source.version && (
                        <ItemActions>
                          <Badge variant="warning">
                            {t("newer", { version: source.currentVersion })}
                          </Badge>
                        </ItemActions>
                      )}
                    </Item>
                  ))}
                </ItemGroup>
              </CardContent>
            )}
          </Card>
        </div>
        <div className="grid gap-4">
          <Card size="sm">
            <CardHeader>
              <CardTitle>{t("backlinks")}</CardTitle>
              {page.backlinks.length === 0 && (
                <CardDescription>{t("noBacklinks")}</CardDescription>
              )}
            </CardHeader>
            {page.backlinks.length > 0 && (
              <CardContent>
                <ItemGroup bleed>
                  {page.backlinks.map((link) => (
                    <Item
                      key={link.slug}
                      size="row"
                      render={<Link href={wikiHref(link.slug)} />}
                    >
                      <ItemContent>
                        <ItemTitle>{link.title}</ItemTitle>
                        <ItemDescription>“{link.context}”</ItemDescription>
                      </ItemContent>
                    </Item>
                  ))}
                </ItemGroup>
              </CardContent>
            )}
          </Card>
          {page.mentions.length > 0 && (
            <Card size="sm">
              <CardHeader>
                <CardTitle>{t("mentions")}</CardTitle>
                <CardDescription>{t("mentionsDescription")}</CardDescription>
              </CardHeader>
              <CardContent>
                <ItemGroup bleed>
                  {page.mentions.map((mention) => (
                    <Item key={mention.id} size="row">
                      <ItemContent>
                        <ItemTitle>{mention.title}</ItemTitle>
                        <ItemDescription>“{mention.context}”</ItemDescription>
                      </ItemContent>
                      <ItemActions>
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-label={t("linkFrom", { title: mention.title })}
                          onClick={() =>
                            run(() => onLinkMention(mention.id, page.title))
                          }
                        >
                          {t("link")}
                        </Button>
                      </ItemActions>
                    </Item>
                  ))}
                </ItemGroup>
              </CardContent>
            </Card>
          )}
          {graph.nodes.length > 1 && (
            <Card size="sm">
              <CardHeader>
                <CardTitle>{t("localGraph")}</CardTitle>
                <CardAction>
                  <Button
                    variant="ghost"
                    size="sm"
                    render={<Link href={`${GRAPH_PATH}?focus=${page.id}`} />}
                  >
                    {t("openGraph")}
                  </Button>
                </CardAction>
              </CardHeader>
              <CardContent>
                <KnowledgeGraph
                  variant="local"
                  nodes={[...graph.nodes]}
                  edges={[...graph.edges]}
                  focusId={page.id}
                  selectedId={page.id}
                  depth={1}
                  text={graphText}
                  aria-label={t("localGraphLabel", { title: page.title })}
                  onOpen={(id) => {
                    const href = graph.hrefs?.[id]
                    if (href) router.push(href)
                  }}
                  className="h-56"
                />
              </CardContent>
            </Card>
          )}
          <Card size="sm">
            <CardHeader>
              <CardTitle>{t("suggests")}</CardTitle>
              <CardAction>
                <Button
                  variant="ghost"
                  size="sm"
                  pending={pending}
                  onClick={() => {
                    setFailure(null)
                    setNote(null)
                    startTransition(async () => {
                      const result = await onFindLinks(page.id)
                      if (!result.ok) return setFailure(result.error)
                      setNote(t("found", { count: result.found ?? 0 }))
                    })
                  }}
                >
                  {t("findLinks")}
                </Button>
              </CardAction>
              {edits.length + links.length === 0 && (
                <CardDescription>{note ?? t("noSuggestions")}</CardDescription>
              )}
            </CardHeader>
            {edits.length + links.length > 0 && (
              <CardContent>
                <ItemGroup bleed>
                  {edits.map((edit) => (
                    <Item key={edit.id} size="row">
                      <Icon name="sparkles" />
                      <ItemContent>
                        <ItemTitle>{t("editProposed")}</ItemTitle>
                        <ItemDescription>
                          {edit.reason ?? edit.created}
                        </ItemDescription>
                      </ItemContent>
                      <ItemActions>
                        <Button
                          variant="ghost"
                          size="sm"
                          render={<Link href={`${wikiHref(page.slug)}/edit`} />}
                        >
                          {t("review")}
                        </Button>
                      </ItemActions>
                    </Item>
                  ))}
                  {links.map((link) => (
                    <Item key={link.id} size="row">
                      <Icon name="link" />
                      <ItemContent>
                        <ItemTitle>
                          {t("linkProposal", { title: link.title })}
                        </ItemTitle>
                        <ItemDescription>
                          “{link.phrase ?? link.title}”
                          {link.reason && ` ${link.reason}`}
                        </ItemDescription>
                      </ItemContent>
                      <ItemActions>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={t("dismiss", { title: link.title })}
                          onClick={() => run(() => onDecide(link.id, false))}
                        >
                          <Icon name="x" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-label={t("addLink", { title: link.title })}
                          onClick={() => run(() => onDecide(link.id, true))}
                        >
                          {t("add")}
                        </Button>
                      </ItemActions>
                    </Item>
                  ))}
                </ItemGroup>
              </CardContent>
            )}
          </Card>
          <Card size="sm">
            <CardHeader>
              <CardTitle>{t("history")}</CardTitle>
            </CardHeader>
            <CardContent>
              <ItemGroup bleed>
                {page.versions.slice(0, 5).map((v) => (
                  <Item key={v.version} size="row">
                    <ItemContent>
                      <ItemTitle>
                        {t("version", { version: v.version })}
                      </ItemTitle>
                      <ItemDescription>{v.byline}</ItemDescription>
                    </ItemContent>
                    <ItemActions>
                      {v.version === page.currentVersion ? (
                        <Badge variant="success">{t("current")}</Badge>
                      ) : (
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-label={t("restoreVersion", {
                            version: v.version,
                          })}
                          onClick={() =>
                            run(() => onRestore(page.id, v.version))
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
              {t("deleteTitle", { title: page.title })}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t("deleteDescription")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
            <AlertDialogAction
              data-agent-confirm={confirmText(
                t("deleteTitle", { title: page.title })
              )}
              variant="destructive"
              onClick={() =>
                run(
                  () => onDelete(page.id),
                  () => router.replace(WIKI_PATH)
                )
              }
            >
              {t("delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </ScreenPage>
  )
}

/** The shape of the loaded page: the note and the cards beside it. */
export function WikiPageSkeleton() {
  return (
    <ScreenPageSkeleton actions={2} back badges>
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1fr)_368px]">
        <Card>
          <CardContent>
            <div className="grid gap-3">
              {Array.from({ length: 9 }, (_, i) => (
                <Skeleton
                  key={i}
                  shape="line"
                  className={i % 4 === 0 ? "h-5 w-48" : "h-3.5 w-full"}
                />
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
