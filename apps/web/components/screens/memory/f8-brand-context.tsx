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
  CardFooter,
  CardHeader,
  CardTitle,
} from "@eve-super-agent/ui/components/card"
import {
  CodeBlock,
  CodeBlockContent,
  CodeBlockHeader,
  CodeBlockLine,
  CodeBlockTitle,
} from "@eve-super-agent/ui/components/code-block"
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
import { Separator } from "@eve-super-agent/ui/components/separator"
import { Skeleton } from "@eve-super-agent/ui/components/skeleton"

import {
  ScreenEmpty,
  ScreenErrorAlert,
  ScreenPage,
  ScreenPageSkeleton,
  type ScreenError,
} from "../parts"
import { RowsCardSkeleton, type Author } from "./memory-parts"

// F8 · Brand context (/knowledge/brand, admins): the one document Eve reads before it writes anything in the
// company's name (voice, words to use and avoid, audience, visual rules), with its versions. Follows T18 (marketing
// team), which keeps the brand context and lets the agent overwrite it with no approval and no undo. Ours: a change
// Eve proposes is shown line by line and saved only when an admin approves it, and every version can be restored.

export type BrandSection = { id: string; title: string; body: string }

export type BrandVersion = {
  version: number
  date: string
  author: Author
  note: string
}

export type BrandContext = {
  version: number
  updated: string
  author: Author
  sections: readonly BrandSection[]
  versions: readonly BrandVersion[]
}

/** A change Eve proposes: why, and each changed line of a section. */
export type BrandProposal = {
  reason: string
  changes: readonly { section: string; removed?: string; added: string }[]
}

export function BrandContextView({
  brand,
  proposal,
  error,
  onEdit,
  onDraft,
  onApprove,
  onDiscard,
  onRestore,
  onRetry,
}: {
  /** Undefined when nobody has written it yet. */
  brand?: BrandContext
  proposal?: BrandProposal
  error?: ScreenError
  onEdit?: () => void
  onDraft?: () => void
  onApprove?: () => void
  onDiscard?: () => void
  onRestore?: (version: number) => void
  onRetry?: () => void
}) {
  const t = useTranslations("Screens.F8")
  const empty = !brand && !error
  return (
    <ScreenPage
      title={t("title")}
      description={t("description")}
      actions={
        brand ? (
          <Button variant="outline" onClick={onEdit}>
            <Icon name="pencil" />
            {t("edit")}
          </Button>
        ) : undefined
      }
    >
      {error ? (
        <ScreenErrorAlert
          error={error}
          onRetry={onRetry}
          title={t("errorTitle")}
        />
      ) : empty || !brand ? (
        <ScreenEmpty
          icon="palette"
          title={t("emptyTitle")}
          description={t("emptyDescription")}
          action={
            <Button onClick={onDraft}>
              <Icon name="sparkles" />
              {t("draft")}
            </Button>
          }
        />
      ) : (
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,20rem)]">
          <div className="grid gap-4">
            {proposal && (
              <Card size="sm">
                <CardHeader>
                  <CardTitle>
                    {t("proposalTitle", { version: brand.version + 1 })}
                  </CardTitle>
                  <CardDescription>{proposal.reason}</CardDescription>
                  <CardAction>
                    <Badge variant="warning">{t("waiting")}</Badge>
                  </CardAction>
                </CardHeader>
                <CardContent>
                  <div className="grid gap-3">
                    {proposal.changes.map((change) => (
                      <CodeBlock key={change.section} size="sm">
                        <CodeBlockHeader>
                          <CodeBlockTitle>{change.section}</CodeBlockTitle>
                        </CodeBlockHeader>
                        <CodeBlockContent wrap>
                          {change.removed && (
                            <CodeBlockLine variant="removed">
                              {change.removed}
                            </CodeBlockLine>
                          )}
                          <CodeBlockLine variant="added">
                            {change.added}
                          </CodeBlockLine>
                        </CodeBlockContent>
                      </CodeBlock>
                    ))}
                  </div>
                </CardContent>
                <CardFooter>
                  <div className="flex w-full flex-wrap items-center justify-between gap-3">
                    <span className="text-caption text-muted-foreground">
                      {t("undoNote")}
                    </span>
                    <div className="flex gap-2">
                      <Button variant="outline" onClick={onDiscard}>
                        {t("discard")}
                      </Button>
                      <Button onClick={onApprove}>{t("approve")}</Button>
                    </div>
                  </div>
                </CardFooter>
              </Card>
            )}
            <Card size="sm">
              <CardHeader>
                <CardTitle>{t("document")}</CardTitle>
                <CardDescription>
                  {t("byline", {
                    version: brand.version,
                    date: brand.updated,
                    name: brand.author.name,
                  })}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid gap-4">
                  {brand.sections.map((section, index) => (
                    <Fragment key={section.id}>
                      {index > 0 && <Separator />}
                      <section className="grid gap-1.5">
                        <h3 className="m-0 eyebrow">{section.title}</h3>
                        <p className="m-0 max-w-prose text-sm">
                          {section.body}
                        </p>
                      </section>
                    </Fragment>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
          <Card size="sm">
            <CardHeader>
              <CardTitle>{t("versions")}</CardTitle>
              <CardDescription>{t("versionsDescription")}</CardDescription>
            </CardHeader>
            <ItemGroup bleed>
              {brand.versions.map((version, index) => (
                <Fragment key={version.version}>
                  {index > 0 && <ItemSeparator />}
                  <Item size="row">
                    <ItemContent>
                      <ItemTitle>
                        {t("version", { version: version.version })}
                        {version.version === brand.version && (
                          <Badge variant="success" size="sm">
                            {t("current")}
                          </Badge>
                        )}
                      </ItemTitle>
                      <ItemDescription>
                        {version.date} · {version.author.name} · {version.note}
                      </ItemDescription>
                    </ItemContent>
                    {version.version !== brand.version && (
                      <ItemActions>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => onRestore?.(version.version)}
                        >
                          <Icon name="rotate-ccw" />
                          {t("restore")}
                        </Button>
                      </ItemActions>
                    )}
                  </Item>
                </Fragment>
              ))}
            </ItemGroup>
          </Card>
        </div>
      )}
    </ScreenPage>
  )
}

/** The shape of the loaded page: the document (head, four sections) beside the versions. */
export function BrandContextSkeleton() {
  return (
    <ScreenPageSkeleton>
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,20rem)]">
        <Card size="sm">
          <div className="grid gap-1.5">
            <Skeleton shape="line" className="h-3.5 w-36" />
            <Skeleton shape="line" className="h-3 w-56" />
          </div>
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="grid gap-2">
              <Skeleton shape="line" className="h-3 w-24" />
              <Skeleton shape="line" className="h-3.5 w-full max-w-prose" />
              <Skeleton shape="line" className="h-3.5 w-2/3" />
            </div>
          ))}
        </Card>
        <RowsCardSkeleton rows={4} trailing="none" head />
      </div>
    </ScreenPageSkeleton>
  )
}
