"use client"

import { Fragment } from "react"
import { useTranslations } from "next-intl"
import {
  Alert,
  AlertAction,
  AlertDescription,
  AlertTitle,
} from "@eve-super-agent/ui/components/alert"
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
import { Separator } from "@eve-super-agent/ui/components/separator"
import { Skeleton } from "@eve-super-agent/ui/components/skeleton"

import {
  ScreenEmpty,
  ScreenErrorAlert,
  ScreenPage,
  ScreenPageSkeleton,
  type ScreenError,
} from "../parts"
import { ConfirmDialog, RowsCardSkeleton, type Author } from "./memory-parts"

// F4 · Skills and runbooks (/knowledge/skills): the procedures Eve follows for a kind of request, each with its
// versions. Follows T9 (Company Brain keeps skills in versions and asks before a change; it does so with chat tools
// and approval cards, no page). Ours: the page itself, the list beside the open skill, when Eve uses it, the change
// Eve proposes waiting for review, and roll back to any earlier version with a confirmation. T14 overwrites with no
// versions; we never do.

export type SkillStatus = "active" | "draft" | "review"

export type Skill = {
  id: string
  name: string
  version: number
  uses: number
  status: SkillStatus
}

export type SkillVersion = {
  version: number
  date: string
  author: Author
  note: string
}

export type SkillDetail = {
  id: string
  name: string
  summary: string
  /** When Eve reaches for it, in the person's words. */
  trigger: string
  steps: readonly string[]
  current: number
  versions: readonly SkillVersion[]
  /** A new version Eve wrote, waiting for someone to review it. */
  proposal?: { version: number; note: string }
}

export function SkillsView({
  skills,
  selected,
  rollbackTo,
  error,
  onSelect,
  onNew,
  onEdit,
  onReview,
  onRollback,
  onConfirmRollback,
  onCancelRollback,
  onRetry,
}: {
  skills: readonly Skill[]
  selected?: SkillDetail
  /** The version waiting for the confirmation to roll back to it. */
  rollbackTo?: number
  error?: ScreenError
  onSelect?: (id: string) => void
  onNew?: () => void
  onEdit?: (id: string) => void
  onReview?: (id: string) => void
  onRollback?: (id: string, version: number) => void
  onConfirmRollback?: (id: string, version: number) => void
  onCancelRollback?: () => void
  onRetry?: () => void
}) {
  const t = useTranslations("Screens.F4")
  const empty = skills.length === 0 && !error
  const add = (
    <Button onClick={onNew}>
      <Icon name="plus" />
      {t("new")}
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
          icon="book-marked"
          title={t("emptyTitle")}
          description={t("emptyDescription")}
          action={add}
        />
      ) : (
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
          <Card size="sm">
            <CardHeader>
              <CardTitle>{t("all")}</CardTitle>
              <CardAction>
                <Badge variant="secondary">{skills.length}</Badge>
              </CardAction>
            </CardHeader>
            <ItemGroup bleed>
              {skills.map((skill, index) => (
                <Fragment key={skill.id}>
                  {index > 0 && <ItemSeparator />}
                  <Item
                    size="row"
                    nowrap
                    variant={skill.id === selected?.id ? "muted" : "default"}
                    className="text-start"
                    aria-current={
                      skill.id === selected?.id ? "true" : undefined
                    }
                    render={
                      <button
                        type="button"
                        onClick={() => onSelect?.(skill.id)}
                      />
                    }
                  >
                    <ItemContent>
                      <ItemTitle>{skill.name}</ItemTitle>
                      <ItemDescription>
                        {t("meta", {
                          version: skill.version,
                          uses: skill.uses,
                        })}
                      </ItemDescription>
                    </ItemContent>
                    <ItemActions>
                      <Status status={skill.status} />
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
                <CardDescription>{selected.summary}</CardDescription>
                <CardAction>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => onEdit?.(selected.id)}
                  >
                    <Icon name="pencil" />
                    {t("edit")}
                  </Button>
                </CardAction>
              </CardHeader>
              <CardContent>
                <div className="grid gap-5">
                  {selected.proposal && (
                    <Alert variant="warning" inset>
                      <Icon name="sparkles" />
                      <AlertTitle>
                        {t("proposalTitle", {
                          version: selected.proposal.version,
                        })}
                      </AlertTitle>
                      <AlertDescription>
                        {selected.proposal.note}
                      </AlertDescription>
                      <AlertAction>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => onReview?.(selected.id)}
                        >
                          {t("review")}
                        </Button>
                      </AlertAction>
                    </Alert>
                  )}
                  <section className="grid gap-2">
                    <h3 className="m-0 eyebrow">{t("trigger")}</h3>
                    <p className="m-0 text-sm">{selected.trigger}</p>
                  </section>
                  <Separator />
                  <section className="grid gap-2">
                    <h3 className="m-0 eyebrow">
                      {t("steps", { version: selected.current })}
                    </h3>
                    <ol className="m-0 grid list-decimal gap-1.5 ps-5 text-sm">
                      {selected.steps.map((step) => (
                        <li key={step}>{step}</li>
                      ))}
                    </ol>
                  </section>
                  <Separator />
                  <section className="grid gap-1">
                    <h3 className="m-0 eyebrow">{t("versions")}</h3>
                    <ItemGroup bleed>
                      {selected.versions.map((version, index) => (
                        <Fragment key={version.version}>
                          {index > 0 && <ItemSeparator />}
                          <Item size="row">
                            <ItemContent>
                              <ItemTitle>
                                {t("version", { version: version.version })}
                                {version.version === selected.current && (
                                  <Badge variant="success" size="sm">
                                    {t("current")}
                                  </Badge>
                                )}
                              </ItemTitle>
                              <ItemDescription>
                                {version.date} · {version.author.name} ·{" "}
                                {version.note}
                              </ItemDescription>
                            </ItemContent>
                            {version.version !== selected.current && (
                              <ItemActions>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() =>
                                    onRollback?.(selected.id, version.version)
                                  }
                                >
                                  <Icon name="rotate-ccw" />
                                  {t("rollback")}
                                </Button>
                              </ItemActions>
                            )}
                          </Item>
                        </Fragment>
                      ))}
                    </ItemGroup>
                  </section>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}
      <ConfirmDialog
        open={Boolean(selected && rollbackTo)}
        title={t("rollbackTitle", { version: rollbackTo ?? 0 })}
        description={t("rollbackDescription", {
          name: selected?.name ?? "",
          version: rollbackTo ?? 0,
          current: selected?.current ?? 0,
        })}
        confirmLabel={t("rollbackConfirm", { version: rollbackTo ?? 0 })}
        cancelLabel={t("cancel")}
        onConfirm={() =>
          selected && rollbackTo && onConfirmRollback?.(selected.id, rollbackTo)
        }
        onOpenChange={(open) => !open && onCancelRollback?.()}
      />
    </ScreenPage>
  )
}

function Status({ status }: { status: SkillStatus }) {
  const t = useTranslations("Screens.F4")
  const variant =
    status === "active"
      ? "success"
      : status === "review"
        ? "warning"
        : "secondary"
  return <Badge variant={variant}>{t(`state.${status}`)}</Badge>
}

/** The shape of the loaded page: the list of skills beside the open one (its head, two sections, the versions). */
export function SkillsSkeleton() {
  return (
    <ScreenPageSkeleton>
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
        <RowsCardSkeleton rows={6} trailing="pill" head="title" />
        <Card size="sm">
          <div className="grid gap-1.5">
            <Skeleton shape="line" className="h-5 w-52" />
            <Skeleton shape="line" className="h-3 w-3/4" />
          </div>
          <div className="grid gap-2">
            <Skeleton shape="line" className="h-3 w-24" />
            <Skeleton shape="line" className="h-3.5 w-2/3" />
          </div>
          <div className="grid gap-2">
            <Skeleton shape="line" className="h-3 w-24" />
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} shape="line" className="h-3.5 w-4/5" />
            ))}
          </div>
          <div className="grid gap-3">
            <Skeleton shape="line" className="h-3 w-24" />
            {Array.from({ length: 3 }, (_, i) => (
              <div key={i} className="flex items-center justify-between gap-3">
                <div className="grid flex-1 gap-1.5">
                  <Skeleton shape="line" className="h-3.5 w-16" />
                  <Skeleton shape="line" className="h-3 w-1/2" />
                </div>
                <Skeleton shape="field" className="w-28" />
              </div>
            ))}
          </div>
        </Card>
      </div>
    </ScreenPageSkeleton>
  )
}
