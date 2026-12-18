"use client"

import { useTranslations } from "next-intl"
import { Badge } from "@eve-super-agent/ui/components/badge"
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

import {
  ScreenEmpty,
  ScreenErrorAlert,
  ScreenPage,
  ScreenPageSkeleton,
  type ScreenError,
} from "../parts"
import { ListCardSkeleton, Who } from "./admin-parts"

// H12 · Data roles (/admin/data-roles): which data Eve may read for each person and in each channel: all of it, only
// the records that belong to them, or none. Follows T15 (a role per person and per Slack channel, checked before any
// query, and only the person who asked can answer); ours is the page that shows the grid and edits a row. Every
// change goes to the audit trail (H5).

export type DataAccess = "read" | "own" | "none"

export type DataSource = { id: string; name: string }

export type DataRole = {
  id: string
  kind: "person" | "channel"
  name: string
  role: string
  access: Record<string, DataAccess>
}

export type DataRoleFilter = "people" | "channels"

export function DataRolesView({
  sources,
  roles,
  filter = "people",
  error,
  onFilterChange,
  onEdit,
  onAdd,
  onRetry,
}: {
  sources: readonly DataSource[]
  roles: readonly DataRole[]
  filter?: DataRoleFilter
  error?: ScreenError
  onFilterChange?: (filter: DataRoleFilter) => void
  onEdit?: (id: string) => void
  onAdd?: () => void
  onRetry?: () => void
}) {
  const t = useTranslations("Screens.H12")
  const empty = roles.length === 0 && !error
  const shown = roles.filter((role) =>
    filter === "people" ? role.kind === "person" : role.kind === "channel"
  )
  return (
    <ScreenPage
      title={t("title")}
      description={t("description")}
      actions={
        <Button onClick={onAdd}>
          <Icon name="plus" />
          {t("add")}
        </Button>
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
          icon="database"
          title={t("emptyTitle")}
          description={t("emptyDescription")}
          action={
            <Button variant="outline" onClick={onAdd}>
              <Icon name="plus" />
              {t("add")}
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <SegmentedControl
              aria-label={t("filter")}
              value={filter}
              onValueChange={(next) =>
                next && onFilterChange?.(next as DataRoleFilter)
              }
            >
              <SegmentedControlIndicator />
              <SegmentedControlItem value="people">
                {t("people")}
              </SegmentedControlItem>
              <SegmentedControlItem value="channels">
                {t("channels")}
              </SegmentedControlItem>
            </SegmentedControl>
            <span className="text-sm text-muted-foreground">
              {t("count", { count: shown.length })}
            </span>
          </div>
          <Card size="sm" className="max-md:hidden">
            <Table aria-label={t("title")} appearance="card">
              <TableHeader>
                <TableRow>
                  <TableHead>
                    {filter === "people" ? t("person") : t("channel")}
                  </TableHead>
                  <TableHead>{t("role")}</TableHead>
                  {sources.map((source) => (
                    <TableHead key={source.id}>{source.name}</TableHead>
                  ))}
                  <TableHead>
                    <span className="sr-only">{t("edit")}</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {shown.map((role) => (
                  <TableRow key={role.id}>
                    <TableCell ink>
                      <Who
                        name={role.name}
                        icon={
                          role.kind === "channel"
                            ? "message-square-text"
                            : undefined
                        }
                      />
                    </TableCell>
                    <TableCell>{role.role}</TableCell>
                    {sources.map((source) => (
                      <TableCell key={source.id}>
                        <Access access={role.access[source.id] ?? "none"} />
                      </TableCell>
                    ))}
                    <TableCell>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={t("editName", { name: role.name })}
                        onClick={() => onEdit?.(role.id)}
                      >
                        <Icon name="pencil" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
          <Card size="sm" className="md:hidden">
            <ItemGroup bleed>
              {shown.map((role) => (
                <Item key={role.id} size="row">
                  <ItemContent>
                    <ItemTitle>{role.name}</ItemTitle>
                    <ItemDescription>
                      {role.role} ·{" "}
                      {t("reads", {
                        list:
                          sources
                            .filter(
                              (source) => role.access[source.id] !== "none"
                            )
                            .map((source) =>
                              role.access[source.id] === "own"
                                ? t("ownOf", { name: source.name })
                                : source.name
                            )
                            .join(", ") || t("nothing"),
                      })}
                    </ItemDescription>
                  </ItemContent>
                  <ItemActions>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={t("editName", { name: role.name })}
                      onClick={() => onEdit?.(role.id)}
                    >
                      <Icon name="pencil" />
                    </Button>
                  </ItemActions>
                </Item>
              ))}
            </ItemGroup>
          </Card>
          <span className="text-sm text-muted-foreground">{t("footer")}</span>
        </div>
      )}
    </ScreenPage>
  )
}

function Access({ access }: { access: DataAccess }) {
  const t = useTranslations("Screens.H12.access")
  const variant =
    access === "read" ? "success" : access === "own" ? "info" : "solid"
  return <Badge variant={variant}>{t(access)}</Badge>
}

/** The shape of the loaded page: the head, the filter and its count, six rows of the grid. */
export function DataRolesSkeleton() {
  return (
    <ScreenPageSkeleton>
      <div className="grid gap-4">
        <div className="flex items-center justify-between gap-3">
          <Skeleton shape="pill" className="w-48" />
          <Skeleton shape="line" className="h-3.5 w-20" />
        </div>
        <ListCardSkeleton rows={6} cells={5} />
      </div>
    </ScreenPageSkeleton>
  )
}
