"use client"

import { Fragment, useState, useTransition } from "react"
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
  CardDescription,
  CardHeader,
  CardTitle,
} from "@eve-super-agent/ui/components/card"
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
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@eve-super-agent/ui/components/field"
import { Icon, type IconName } from "@eve-super-agent/ui/components/icon"
import { Input } from "@eve-super-agent/ui/components/input"
import {
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from "@eve-super-agent/ui/components/segmented-control"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@eve-super-agent/ui/components/select"
import { Switch } from "@eve-super-agent/ui/components/switch"
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemSeparator,
  ItemTitle,
} from "@eve-super-agent/ui/components/item"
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
import { RowsCardSkeleton } from "./memory-parts"

// F6 · Company context sources and citations (/knowledge/sources, admins): the systems Eve reads company knowledge
// from (a Drive folder, a Notion space, the help centre, the website, channels), how fresh each one is and who may see
// what it holds, and the answers that cited them. Ours: T9 (Company Brain) cites its sources in Slack and has no page.
// We add the list with sync state and audience, the reconnect when a source stops answering, and recent citations so
// an admin sees what Eve quotes. Files people upload themselves are Documents (N1): this page only links there.

export type SourceKind =
  "drive" | "notion" | "helpdesk" | "website" | "channels"
export type SourceStatus = "pending" | "synced" | "syncing" | "error" | "paused"

export type Source = {
  id: string
  name: string
  kind: SourceKind
  /** Where it is ("Shared drive › Handbook", "docs.northwind.example"). */
  location: string
  items?: number
  synced: string
  status: SourceStatus
  /** Who may see answers drawn from it ("Everyone", "Sales team"). */
  audience: string
  /** The audience as chosen, for editing: everyone, or owners and admins. */
  audienceId?: SourceAudienceId
}

export type SourceAudienceId = "everyone" | "managers"

/** The kinds that can be added today. */
export type AddableKind = "website" | "helpdesk" | "notion" | "channels"

export type SourceDraft = {
  kind: AddableKind
  name: string
  location: string
  audience: SourceAudienceId
}

type Result = { ok: true } | { ok: false; error: string }

export type Citation = {
  id: string
  quote: string
  source: string
  /** The place inside the source ("Refund policy, page 4"). */
  place: string
  askedBy: string
  when: string
}

const ICONS: Record<SourceKind, IconName> = {
  drive: "folder",
  notion: "book-open",
  helpdesk: "circle-help",
  website: "globe",
  channels: "message-square",
}

export function SourcesView({
  sources,
  citations = [],
  problem,
  failure,
  error,
  onAdd,
  onReconnect,
  onOpenSource,
  onOpenDocuments,
  onRetry,
}: {
  sources: readonly Source[]
  citations?: readonly Citation[]
  /** A source that stopped answering: what happened, said once above the list. */
  problem?: { sourceId: string; message: string }
  /** A change that did not go through: an `errors` key. */
  failure?: string | null
  error?: ScreenError
  onAdd?: () => void
  onReconnect?: (id: string) => void
  onOpenSource?: (id: string) => void
  onOpenDocuments?: () => void
  onRetry?: () => void
}) {
  const t = useTranslations("Screens.F6")
  const empty = sources.length === 0 && !error
  const broken =
    problem && sources.find((source) => source.id === problem.sourceId)
  const add = (
    <Button onClick={onAdd}>
      <Icon name="plus" />
      {t("add")}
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
          icon="plug-zap"
          title={t("emptyTitle")}
          description={t("emptyDescription")}
          action={add}
        />
      ) : (
        <div className="grid gap-6">
          {failure && (
            <Alert variant="destructive" appearance="soft-tone" live>
              <Icon name="circle-alert" />
              <AlertDescription>
                {t.has(`errors.${failure}`)
                  ? t(`errors.${failure}`)
                  : t("errors.generic")}
              </AlertDescription>
            </Alert>
          )}
          {broken && problem && (
            <Alert variant="destructive" live>
              <Icon name="circle-alert" />
              <AlertTitle>
                {t("problemTitle", { name: broken.name })}
              </AlertTitle>
              <AlertDescription>{problem.message}</AlertDescription>
              <AlertAction>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onReconnect?.(broken.id)}
                >
                  <Icon name="refresh-cw" />
                  {t("reconnect")}
                </Button>
              </AlertAction>
            </Alert>
          )}
          <Card size="sm" className="max-md:hidden">
            <Table aria-label={t("title")} appearance="card">
              <TableHeader>
                <TableRow>
                  <TableHead>{t("source")}</TableHead>
                  <TableHead numeric>{t("items")}</TableHead>
                  <TableHead>{t("audience")}</TableHead>
                  <TableHead>{t("synced")}</TableHead>
                  <TableHead>{t("status")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sources.map((source) => (
                  <TableRow key={source.id}>
                    <TableCell>
                      <Item
                        variant="bare"
                        className="text-start"
                        render={
                          <button
                            type="button"
                            onClick={() => onOpenSource?.(source.id)}
                          />
                        }
                      >
                        <ItemMedia variant="icon">
                          <Icon name={ICONS[source.kind]} />
                        </ItemMedia>
                        <ItemContent>
                          <ItemTitle>{source.name}</ItemTitle>
                          <ItemDescription>
                            {t(`kind.${source.kind}`)} · {source.location}
                          </ItemDescription>
                        </ItemContent>
                      </Item>
                    </TableCell>
                    <TableCell numeric>{source.items ?? "–"}</TableCell>
                    <TableCell>{source.audience}</TableCell>
                    <TableCell>{source.synced}</TableCell>
                    <TableCell>
                      <Status status={source.status} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
          <Card size="sm" className="md:hidden">
            <ItemGroup bleed>
              {sources.map((source, index) => (
                <Fragment key={source.id}>
                  {index > 0 && <ItemSeparator />}
                  <Item
                    size="row"
                    nowrap
                    className="text-start"
                    render={
                      <button
                        type="button"
                        onClick={() => onOpenSource?.(source.id)}
                      />
                    }
                  >
                    <ItemMedia variant="icon">
                      <Icon name={ICONS[source.kind]} />
                    </ItemMedia>
                    <ItemContent>
                      <ItemTitle>{source.name}</ItemTitle>
                      <ItemDescription>
                        {t("itemsCount", { count: source.items ?? 0 })} ·{" "}
                        {source.audience}
                      </ItemDescription>
                    </ItemContent>
                    <ItemActions>
                      <Status status={source.status} />
                    </ItemActions>
                  </Item>
                </Fragment>
              ))}
            </ItemGroup>
          </Card>
          <div className="flex flex-wrap items-center gap-x-1 text-sm text-muted-foreground">
            <span>{t("documentsNote")}</span>
            <Button variant="link" size="inline" onClick={onOpenDocuments}>
              {t("documentsLink")}
            </Button>
          </div>
          {citations.length > 0 && (
            <Card size="sm">
              <CardHeader>
                <CardTitle>{t("citationsTitle")}</CardTitle>
                <CardDescription>{t("citationsDescription")}</CardDescription>
                <CardAction>
                  <Badge variant="secondary">
                    {t("citationsCount", { count: citations.length })}
                  </Badge>
                </CardAction>
              </CardHeader>
              <ItemGroup bleed>
                {citations.map((citation, index) => (
                  <Fragment key={citation.id}>
                    {index > 0 && <ItemSeparator />}
                    <Item size="row">
                      <ItemMedia variant="icon">
                        <Icon name="file-text" />
                      </ItemMedia>
                      <ItemContent>
                        <ItemTitle>“{citation.quote}”</ItemTitle>
                        <ItemDescription>
                          {citation.source} · {citation.place} ·{" "}
                          {t("askedBy", {
                            name: citation.askedBy,
                            when: citation.when,
                          })}
                        </ItemDescription>
                      </ItemContent>
                    </Item>
                  </Fragment>
                ))}
              </ItemGroup>
            </Card>
          )}
        </div>
      )}
    </ScreenPage>
  )
}

function Status({ status }: { status: SourceStatus }) {
  const t = useTranslations("Screens.F6")
  const variant =
    status === "synced"
      ? "success"
      : status === "syncing"
        ? "info"
        : status === "error"
          ? "destructive"
          : status === "pending"
            ? "outline"
            : "secondary"
  return (
    <Badge variant={variant}>
      {status === "syncing" && <Icon name="loader-circle" />}
      {t(`state.${status}`)}
    </Badge>
  )
}

const KINDS: readonly AddableKind[] = [
  "website",
  "helpdesk",
  "notion",
  "channels",
]

/** Adds a source: its kind, a name, where it is, and who may see answers drawn from it. */
export function AddSourceDialog({
  open,
  onClose,
  onSave,
}: {
  open: boolean
  onClose: () => void
  onSave: (draft: SourceDraft) => Promise<Result>
}) {
  const t = useTranslations("Screens.F6")
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent closeLabel={t("close")} className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("addTitle")}</DialogTitle>
          <DialogDescription>{t("addDescription")}</DialogDescription>
        </DialogHeader>
        {open && <AddSourceForm onClose={onClose} onSave={onSave} />}
      </DialogContent>
    </Dialog>
  )
}

const ADD_FIELDS = new Set(["name", "location"])

function AddSourceForm({
  onClose,
  onSave,
}: {
  onClose: () => void
  onSave: (draft: SourceDraft) => Promise<Result>
}) {
  const t = useTranslations("Screens.F6")
  const [kind, setKind] = useState<AddableKind>("helpdesk")
  const [name, setName] = useState("")
  const [location, setLocation] = useState("")
  const [audience, setAudience] = useState<SourceAudienceId>("everyone")
  const [failure, setFailure] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const kinds = KINDS.map((value) => ({ value, label: t(`kind.${value}`) }))
  return (
    <form
      noValidate
      className="grid gap-6"
      onSubmit={(event) => {
        event.preventDefault()
        if (pending) return
        setFailure(null)
        if (!name.trim()) return setFailure("name")
        if (!location.trim()) return setFailure("location")
        startTransition(async () => {
          const result = await onSave({ kind, name, location, audience })
          if (!result.ok) return setFailure(result.error)
          onClose()
        })
      }}
    >
      <FieldGroup>
        {failure && !ADD_FIELDS.has(failure) && (
          <Alert variant="destructive" appearance="soft-tone" live>
            <Icon name="circle-alert" />
            <AlertDescription>
              {t.has(`errors.${failure}`)
                ? t(`errors.${failure}`)
                : t("errors.generic")}
            </AlertDescription>
          </Alert>
        )}
        <Field>
          <FieldLabel id="source-kind">{t("kindLabel")}</FieldLabel>
          <Select
            items={kinds}
            value={kind}
            onValueChange={(next) => {
              if (!next) return
              setKind(next as AddableKind)
              setFailure(null)
            }}
          >
            <SelectTrigger aria-labelledby="source-kind">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {kinds.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FieldDescription>{t(`kindHint.${kind}`)}</FieldDescription>
        </Field>
        <Field invalid={failure === "location"}>
          <FieldLabel htmlFor="source-location">
            {t(`locationLabel.${kind}`)}
          </FieldLabel>
          <Input
            id="source-location"
            autoComplete="off"
            spellCheck={false}
            maxLength={500}
            placeholder={t(`locationPlaceholder.${kind}`)}
            value={location}
            onValueChange={(value) => {
              setLocation(value)
              setFailure(null)
            }}
          />
          {failure === "location" && (
            <FieldError>{t(`errors.location.${kind}`)}</FieldError>
          )}
        </Field>
        <Field invalid={failure === "name"}>
          <FieldLabel htmlFor="source-name">{t("nameLabel")}</FieldLabel>
          <Input
            id="source-name"
            autoComplete="off"
            maxLength={80}
            placeholder={t("namePlaceholder")}
            value={name}
            onValueChange={(value) => {
              setName(value)
              setFailure(null)
            }}
          />
          {failure === "name" && <FieldError>{t("errors.name")}</FieldError>}
        </Field>
        <AudienceField value={audience} onChange={setAudience} />
      </FieldGroup>
      <DialogFooter>
        <Button variant="cancel" type="button" onClick={onClose}>
          {t("cancel")}
        </Button>
        <Button type="submit" pending={pending}>
          {t("add")}
        </Button>
      </DialogFooter>
    </form>
  )
}

function AudienceField({
  value,
  onChange,
}: {
  value: SourceAudienceId
  onChange: (value: SourceAudienceId) => void
}) {
  const t = useTranslations("Screens.F6")
  return (
    <Field>
      <FieldLabel id="source-audience">{t("audience")}</FieldLabel>
      <SegmentedControl
        aria-labelledby="source-audience"
        value={value}
        onValueChange={(next) => next && onChange(next as SourceAudienceId)}
      >
        <SegmentedControlIndicator />
        <SegmentedControlItem value="everyone">
          {t("audienceOf.everyone")}
        </SegmentedControlItem>
        <SegmentedControlItem value="managers">
          {t("audienceOf.managers")}
        </SegmentedControlItem>
      </SegmentedControl>
      <FieldDescription>{t("audienceHint")}</FieldDescription>
    </Field>
  )
}

/** A source opened from the list: rename it, change who sees it, pause or resume it, or remove it. */
export function SourceDialog({
  source,
  onClose,
  onSave,
  onRemove,
}: {
  source: Source | null
  onClose: () => void
  onSave: (change: {
    name: string
    audience: SourceAudienceId
    paused: boolean
  }) => Promise<Result>
  onRemove: () => void
}) {
  const t = useTranslations("Screens.F6")
  return (
    <Dialog open={source !== null} onOpenChange={(next) => !next && onClose()}>
      <DialogContent closeLabel={t("close")} className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{source?.name}</DialogTitle>
          <DialogDescription>
            {source && `${t(`kind.${source.kind}`)} · ${source.location}`}
          </DialogDescription>
        </DialogHeader>
        {source && (
          <SourceForm
            key={source.id}
            source={source}
            onClose={onClose}
            onSave={onSave}
            onRemove={onRemove}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

function SourceForm({
  source,
  onClose,
  onSave,
  onRemove,
}: {
  source: Source
  onClose: () => void
  onSave: (change: {
    name: string
    audience: SourceAudienceId
    paused: boolean
  }) => Promise<Result>
  onRemove: () => void
}) {
  const t = useTranslations("Screens.F6")
  const [name, setName] = useState(source.name)
  const [audience, setAudience] = useState<SourceAudienceId>(
    source.audienceId ?? "everyone"
  )
  const [syncing, setSyncing] = useState(source.status !== "paused")
  const [failure, setFailure] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  return (
    <form
      noValidate
      className="grid gap-6"
      onSubmit={(event) => {
        event.preventDefault()
        if (pending) return
        setFailure(null)
        if (!name.trim()) return setFailure("name")
        startTransition(async () => {
          const result = await onSave({ name, audience, paused: !syncing })
          if (!result.ok) return setFailure(result.error)
          onClose()
        })
      }}
    >
      <FieldGroup>
        {failure && failure !== "name" && (
          <Alert variant="destructive" appearance="soft-tone" live>
            <Icon name="circle-alert" />
            <AlertDescription>
              {t.has(`errors.${failure}`)
                ? t(`errors.${failure}`)
                : t("errors.generic")}
            </AlertDescription>
          </Alert>
        )}
        <Field invalid={failure === "name"}>
          <FieldLabel htmlFor="source-edit-name">{t("nameLabel")}</FieldLabel>
          <Input
            id="source-edit-name"
            autoComplete="off"
            maxLength={80}
            value={name}
            onValueChange={(value) => {
              setName(value)
              setFailure(null)
            }}
          />
          {failure === "name" && <FieldError>{t("errors.name")}</FieldError>}
        </Field>
        <AudienceField value={audience} onChange={setAudience} />
        <Field orientation="horizontal">
          <FieldContent>
            <FieldLabel htmlFor="source-syncing">{t("syncLabel")}</FieldLabel>
            <FieldDescription>{t("syncHint")}</FieldDescription>
          </FieldContent>
          <Switch
            id="source-syncing"
            checked={syncing}
            onCheckedChange={setSyncing}
          />
        </Field>
      </FieldGroup>
      <DialogFooter>
        <Button
          variant="destructive-outline"
          type="button"
          className="w-full sm:w-auto sm:me-auto"
          disabled={pending}
          onClick={onRemove}
        >
          {t("remove")}
        </Button>
        <Button variant="cancel" type="button" onClick={onClose}>
          {t("cancel")}
        </Button>
        <Button type="submit" pending={pending}>
          {t("save")}
        </Button>
      </DialogFooter>
    </form>
  )
}

/** The shape of the loaded page: the table of sources, the line to Documents, the card of citations. */
export function SourcesSkeleton() {
  return (
    <ScreenPageSkeleton>
      <div className="grid gap-6">
        <RowsCardSkeleton rows={6} trailing="pill" />
        <Skeleton shape="line" className="h-3.5 w-80 max-w-full" />
        <RowsCardSkeleton rows={4} trailing="none" head />
      </div>
    </ScreenPageSkeleton>
  )
}
