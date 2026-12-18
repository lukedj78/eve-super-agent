"use client"

import { useTranslations } from "next-intl"
import { Button } from "@eve-super-agent/ui/components/button"
import { Card, CardFooter } from "@eve-super-agent/ui/components/card"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@eve-super-agent/ui/components/dropdown-menu"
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
import { AuthorLabel, type Author } from "./memory-parts"

// F7 · Library (/library): every file Eve made for the person or the team (images, drafts, exports, clips) and the
// files people uploaded for it to use, in one place, with the chat each came from. Follows T12, T17, T18 and T20, which
// make and store assets and artifacts with tools but show them only in the chat or in Slack. Ours: the page, the kinds
// to filter by, who made each file and in which chat, and the menu to download, share or delete.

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
  error,
  onFilterChange,
  onQueryChange,
  onUpload,
  onOpen,
  onDownload,
  onOpenChat,
  onDelete,
  onRetry,
}: {
  assets: readonly Asset[]
  filter?: LibraryFilter
  query?: string
  error?: ScreenError
  onFilterChange?: (filter: LibraryFilter) => void
  onQueryChange?: (query: string) => void
  onUpload?: () => void
  onOpen?: (id: string) => void
  onDownload?: (id: string) => void
  onOpenChat?: (id: string) => void
  onDelete?: (id: string) => void
  onRetry?: () => void
}) {
  const t = useTranslations("Screens.F7")
  const empty = assets.length === 0 && !error
  return (
    <ScreenPage
      title={t("title")}
      description={t("description")}
      actions={
        empty ? undefined : (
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
        <DropdownMenuSeparator />
        <DropdownMenuItem destructive onClick={() => onDelete?.(asset.id)}>
          <Icon name="trash" />
          {t("delete")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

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
