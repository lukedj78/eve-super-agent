"use client"

import { useTranslations } from "next-intl"
import { useState, useTransition } from "react"
import { Button } from "@eve-super-agent/ui/components/button"
import {
  Card,
  CardContent,
  CardDescription,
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

import { Link } from "@/i18n/navigation"
import type { ActionResult } from "@/lib/settings/actions"

import {
  ScreenEmpty,
  ScreenErrorAlert,
  ScreenPage,
  ScreenPageSkeleton,
  type ScreenError,
} from "../parts"
import { KnowledgeFailure, ok, type Act } from "./knowledge-parts"
import {
  GRAPH_PATH,
  groupPages,
  PageBadges,
  wikiHref,
  type WikiPageItem,
  type WikiProposalItem,
} from "./wiki-parts"

// N7 · Wiki (/knowledge/wiki): the workspace's pages grouped by their first tag, a search over their titles, and the
// new pages Eve proposes, which a person approves (a draft by Eve) or rejects. Pages link with [[Title]].

export function WikiIndexView({
  pages,
  proposals = [],
  error,
  onRetry,
  onDecide = ok,
}: {
  pages: readonly WikiPageItem[]
  proposals?: readonly WikiProposalItem[]
  error?: ScreenError
  onRetry?: () => void
  onDecide?: Act<[id: string, approve: boolean]>
}) {
  const t = useTranslations("Screens.N7")
  const w = useTranslations("Screens.wiki")
  const [query, setQuery] = useState("")
  const [failure, setFailure] = useState<string | null>(null)
  const [, startTransition] = useTransition()
  const words = query.trim().toLowerCase()
  const shown = words
    ? pages.filter((page) => page.title.toLowerCase().includes(words))
    : pages
  const empty = pages.length === 0 && proposals.length === 0 && !error

  const run = (action: () => Promise<ActionResult>) => {
    setFailure(null)
    startTransition(async () => {
      const result = await action()
      if (!result.ok) setFailure(result.error)
    })
  }

  return (
    <ScreenPage
      title={t("title")}
      description={t("description")}
      actions={
        !error && (
          <>
            {pages.length > 0 && (
              <Button
                variant="outline"
                render={<Link href={GRAPH_PATH} />}
              >
                <Icon name="chart-scatter" />
                {t("graph")}
              </Button>
            )}
            {!empty && (
              <Button render={<Link href="/knowledge/wiki/new" />}>
                <Icon name="plus" />
                {t("newPage")}
              </Button>
            )}
          </>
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
          icon="book-open"
          title={t("emptyTitle")}
          description={t("emptyDescription")}
          action={
            <Button render={<Link href="/knowledge/wiki/new" />}>
              <Icon name="plus" />
              {t("newPage")}
            </Button>
          }
        />
      ) : (
        <div className="grid gap-6">
          <KnowledgeFailure failure={failure} />
          {proposals.length > 0 && (
            <Card size="sm">
              <CardHeader>
                <CardTitle>{t("proposed")}</CardTitle>
                <CardDescription>{t("proposedDescription")}</CardDescription>
              </CardHeader>
              <CardContent>
                <ItemGroup bleed>
                  {proposals.map((proposal) => (
                    <Item key={proposal.id} size="row">
                      <Icon name="sparkles" />
                      <ItemContent>
                        <ItemTitle>{proposal.title}</ItemTitle>
                        <ItemDescription>
                          {proposal.reason ??
                            t("proposedBy", { when: proposal.created })}
                        </ItemDescription>
                      </ItemContent>
                      <ItemActions>
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-label={t("rejectPage", {
                            title: proposal.title,
                          })}
                          onClick={() =>
                            run(() => onDecide(proposal.id, false))
                          }
                        >
                          {w("reject")}
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          aria-label={t("approvePage", {
                            title: proposal.title,
                          })}
                          onClick={() => run(() => onDecide(proposal.id, true))}
                        >
                          {w("approve")}
                        </Button>
                      </ItemActions>
                    </Item>
                  ))}
                </ItemGroup>
              </CardContent>
            </Card>
          )}
          {pages.length > 0 && (
            <div className="grid gap-4">
              <InputGroup className="max-w-md">
                <InputGroupAddon>
                  <InputGroupText>
                    <Icon name="search" />
                  </InputGroupText>
                </InputGroupAddon>
                <InputGroupInput
                  type="search"
                  aria-label={t("search")}
                  placeholder={t("search")}
                  value={query}
                  onValueChange={setQuery}
                />
              </InputGroup>
              {shown.length === 0 ? (
                <ScreenEmpty
                  icon="search"
                  title={t("noMatchTitle")}
                  description={t("noMatchDescription")}
                  action={
                    <Button variant="outline" onClick={() => setQuery("")}>
                      {t("clearSearch")}
                    </Button>
                  }
                />
              ) : (
                <div className="grid items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {groupPages(shown).map(([tag, group]) => (
                    <Card key={tag || "untagged"} size="sm">
                      <CardHeader>
                        <CardTitle>{tag || w("untagged")}</CardTitle>
                        <CardDescription>
                          {t("count", { count: group.length })}
                        </CardDescription>
                      </CardHeader>
                      <CardContent>
                        <ItemGroup bleed>
                          {group.map((page) => (
                            <Item
                              key={page.id}
                              size="row"
                              render={<Link href={wikiHref(page.slug)} />}
                            >
                              <Icon name="file-text" />
                              <ItemContent>
                                <ItemTitle>
                                  <span className="min-w-0 truncate">
                                    {page.title}
                                  </span>
                                </ItemTitle>
                                <ItemDescription>
                                  {page.byAgent
                                    ? t("updatedByEve", { when: page.updated })
                                    : t("updated", { when: page.updated })}
                                </ItemDescription>
                              </ItemContent>
                              {(page.status === "draft" ||
                                page.stale ||
                                page.pending > 0) && (
                                <ItemActions>
                                  <PageBadges page={page} />
                                </ItemActions>
                              )}
                            </Item>
                          ))}
                        </ItemGroup>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </ScreenPage>
  )
}

/** The shape of the loaded page: the search and three groups of pages. */
export function WikiIndexSkeleton() {
  return (
    <ScreenPageSkeleton actions={2}>
      <div className="grid gap-4">
        <Skeleton shape="field" className="w-full max-w-md" />
        <div className="grid items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
          {[4, 3, 2].map((rows, i) => (
            <Card key={i} size="sm">
              <CardContent>
                <div className="grid gap-3">
                  <Skeleton shape="line" className="h-4 w-28" />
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
