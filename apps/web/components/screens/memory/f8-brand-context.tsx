"use client"

import { Fragment, useState, useTransition } from "react"
import { useTranslations } from "next-intl"
import { Alert, AlertDescription } from "@eve-super-agent/ui/components/alert"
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
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@eve-super-agent/ui/components/field"
import { Icon } from "@eve-super-agent/ui/components/icon"
import { Input } from "@eve-super-agent/ui/components/input"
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
import { Textarea } from "@eve-super-agent/ui/components/textarea"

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
// Owners and admins write it; members read it, since they write in the company's name too.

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
  /** A section the change takes out has no `added`. */
  changes: readonly { section: string; removed?: string; added?: string }[]
}

export function BrandContextView({
  brand,
  proposal,
  error,
  failure,
  readOnly,
  onEdit,
  onWrite,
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
  /** A write that did not go through: the key of its message (Screens.F8.errors). */
  failure?: string | null
  /** Members read it: no edit, no proposal, no restore. */
  readOnly?: boolean
  onEdit?: () => void
  /** The empty page's action: write the first version by hand. */
  onWrite?: () => void
  /** Left out until the agent can draft it: the empty page then offers only writing it. */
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
        brand && !readOnly && !error ? (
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
          description={t(readOnly ? "emptyReadOnly" : "emptyDescription")}
          action={
            readOnly ? undefined : (
              <div className="flex flex-wrap justify-center gap-2">
                {onDraft && (
                  <Button variant="outline" onClick={onDraft}>
                    <Icon name="sparkles" />
                    {t("draft")}
                  </Button>
                )}
                <Button onClick={onWrite}>
                  <Icon name="pencil" />
                  {t("write")}
                </Button>
              </div>
            )
          }
        />
      ) : (
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,20rem)]">
          <div className="grid gap-4">
            {failure && (
              <Alert variant="destructive" appearance="soft-tone" live>
                <Icon name="circle-alert" />
                <AlertDescription>{t(`errors.${failure}`)}</AlertDescription>
              </Alert>
            )}
            {proposal && !readOnly && (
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
                          {change.added && (
                            <CodeBlockLine variant="added">
                              {change.added}
                            </CodeBlockLine>
                          )}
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
              {!readOnly && (
                <CardDescription>{t("versionsDescription")}</CardDescription>
              )}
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
                    {version.version !== brand.version && !readOnly && (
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

type Result = { ok: true } | { ok: false; error: string }

/** What the editor writes: each section's text, and what changed. */
export type BrandDraft = { sections: Record<string, string>; note: string }

const SECTION_IDS = ["voice", "words", "audience", "visual"] as const

/** The errors shown under their own field; the rest go in an alert above the form. */
const FIELD_ERRORS = new Set(["empty", "body", "note"])

/**
 * Writes the brand context: the four sections and what changed. Saving makes a new version; the earlier ones stay.
 * `draft` null: closed.
 */
export function BrandDialog({
  draft,
  first,
  onClose,
  onSave,
}: {
  draft: BrandDraft | null
  /** Nothing written yet: the title says so and there is no "what changed". */
  first?: boolean
  onClose: () => void
  onSave: (draft: BrandDraft) => Promise<Result>
}) {
  const t = useTranslations("Screens.F8")
  return (
    <Dialog open={draft !== null} onOpenChange={(next) => !next && onClose()}>
      <DialogContent
        closeLabel={t("close")}
        className="sm:max-w-xl"
        initialFocus="textarea"
      >
        <DialogHeader>
          <DialogTitle>{first ? t("writeTitle") : t("editTitle")}</DialogTitle>
          <DialogDescription>{t("formDescription")}</DialogDescription>
        </DialogHeader>
        {draft && (
          <BrandForm
            initial={draft}
            first={first}
            onClose={onClose}
            onSave={onSave}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

function BrandForm({
  initial,
  first,
  onClose,
  onSave,
}: {
  initial: BrandDraft
  first?: boolean
  onClose: () => void
  onSave: (draft: BrandDraft) => Promise<Result>
}) {
  const t = useTranslations("Screens.F8")
  const [draft, setDraft] = useState(initial)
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
        if (!SECTION_IDS.some((id) => draft.sections[id]?.trim()))
          return setFailure("empty")
        startTransition(async () => {
          const result = await onSave(draft)
          if (!result.ok) return setFailure(result.error)
          onClose()
        })
      }}
    >
      <FieldGroup>
        {failure && !FIELD_ERRORS.has(failure) && (
          <Alert variant="destructive" appearance="soft-tone" live>
            <Icon name="circle-alert" />
            <AlertDescription>{t(`errors.${failure}`)}</AlertDescription>
          </Alert>
        )}
        {SECTION_IDS.map((id, index) => (
          <Field key={id} invalid={failure === "empty" || failure === "body"}>
            <FieldLabel>{t(`section.${id}`)}</FieldLabel>
            <Textarea
              name={id}
              rows={3}
              maxLength={2000}
              value={draft.sections[id] ?? ""}
              placeholder={t(`placeholder.${id}`)}
              onValueChange={(body) => {
                setDraft((current) => ({
                  ...current,
                  sections: { ...current.sections, [id]: body },
                }))
                setFailure(null)
              }}
            />
            {index === SECTION_IDS.length - 1 &&
              (failure === "empty" || failure === "body") && (
                <FieldError>{t(`errors.${failure}`)}</FieldError>
              )}
          </Field>
        ))}
        {!first && (
          <Field invalid={failure === "note"}>
            <FieldLabel>{t("noteLabel")}</FieldLabel>
            <Input
              name="note"
              maxLength={200}
              value={draft.note}
              placeholder={t("notePlaceholder")}
              onValueChange={(note) =>
                setDraft((current) => ({ ...current, note }))
              }
            />
            <FieldDescription>{t("noteHint")}</FieldDescription>
            {failure === "note" && <FieldError>{t("errors.note")}</FieldError>}
          </Field>
        )}
      </FieldGroup>
      <DialogFooter>
        <Button variant="cancel" type="button" onClick={onClose}>
          {t("cancel")}
        </Button>
        <Button type="submit" pending={pending}>
          {first ? t("saveFirst") : t("save")}
        </Button>
      </DialogFooter>
    </form>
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
