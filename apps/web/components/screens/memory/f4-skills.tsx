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
  CardContent,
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
import { Switch } from "@eve-super-agent/ui/components/switch"
import { Textarea } from "@eve-super-agent/ui/components/textarea"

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
  failure,
  readOnly = false,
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
  /** A write that failed, by its key in Screens.F4.errors. */
  failure?: string | null
  /** A member who is not an admin reads the skills: no new, edit, review or roll back. */
  readOnly?: boolean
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
  const add = readOnly ? undefined : (
    <Button onClick={onNew}>
      <Icon name="plus" />
      {t("new")}
    </Button>
  )
  return (
    <ScreenPage
      title={t("title")}
      description={t("description")}
      actions={empty || error ? undefined : add}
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
          description={t(readOnly ? "emptyReadOnly" : "emptyDescription")}
          action={add}
        />
      ) : (
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
          {failure && (
            <Alert
              variant="destructive"
              appearance="soft-tone"
              live
              className="lg:col-span-2"
            >
              <Icon name="circle-alert" />
              <AlertDescription>{t(`errors.${failure}`)}</AlertDescription>
            </Alert>
          )}
          <Card size="sm">
            <CardHeader>
              <CardTitle>{t("all")}</CardTitle>
              <CardAction>
                <Badge variant="secondary">{skills.length}</Badge>
              </CardAction>
            </CardHeader>
            {/* The rows are buttons that choose, not a list to read: no list roles. */}
            <ItemGroup bleed role={undefined}>
              {skills.map((skill, index) => (
                <Fragment key={skill.id}>
                  {index > 0 && <ItemSeparator />}
                  <Item
                    role={undefined}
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
            <Card size="sm" id="skill-detail" className="scroll-mt-4">
              <CardHeader>
                <CardTitle>{selected.name}</CardTitle>
                <CardDescription>{selected.summary}</CardDescription>
                {!readOnly && (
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
                )}
              </CardHeader>
              <CardContent>
                <div className="grid gap-5">
                  {selected.proposal && !readOnly && (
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
                            {version.version !== selected.current &&
                              !readOnly && (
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

type Result = { ok: true } | { ok: false; error: string }

/** What the skill dialog sends: the steps one a line, the note only when editing. */
export type SkillDraft = {
  name: string
  summary: string
  trigger: string
  steps: string[]
  note: string
  active: boolean
}

/** The errors shown under their own field; the rest go in an alert above the form. */
const FIELD_ERRORS = new Set([
  "name",
  "duplicate",
  "summary",
  "trigger",
  "steps",
  "note",
])

/**
 * Writes a new skill, or a new version of one: its name, what it is for, when Eve uses it, the steps (one a line),
 * what changed, and whether Eve follows it. `skill` null: closed; "new": a new skill.
 */
export function SkillDialog({
  skill,
  active = true,
  onClose,
  onSave,
  onDelete,
}: {
  skill: SkillDetail | "new" | null
  /** Whether Eve follows the skill now (editing). */
  active?: boolean
  onClose: () => void
  onSave: (draft: SkillDraft) => Promise<Result>
  onDelete?: () => void
}) {
  const t = useTranslations("Screens.F4")
  return (
    <Dialog open={skill !== null} onOpenChange={(next) => !next && onClose()}>
      <DialogContent
        closeLabel={t("close")}
        className="w-[min(600px,calc(100%-2rem))]"
        initialFocus="input"
      >
        <DialogHeader>
          <DialogTitle>
            {skill === "new"
              ? t("newTitle")
              : t("editTitle", { name: skill?.name ?? "" })}
          </DialogTitle>
          <DialogDescription>
            {skill === "new" ? t("newDescription") : t("editDescription")}
          </DialogDescription>
        </DialogHeader>
        {skill && (
          <SkillForm
            skill={skill === "new" ? null : skill}
            active={active}
            onClose={onClose}
            onSave={onSave}
            onDelete={onDelete}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

function SkillForm({
  skill,
  active: wasActive,
  onClose,
  onSave,
  onDelete,
}: {
  skill: SkillDetail | null
  active: boolean
  onClose: () => void
  onSave: (draft: SkillDraft) => Promise<Result>
  onDelete?: () => void
}) {
  const t = useTranslations("Screens.F4")
  const [name, setName] = useState(skill?.name ?? "")
  const [summary, setSummary] = useState(skill?.summary ?? "")
  const [trigger, setTrigger] = useState(skill?.trigger ?? "")
  const [steps, setSteps] = useState(skill?.steps.join("\n") ?? "")
  const [note, setNote] = useState("")
  const [active, setActive] = useState(wasActive)
  const [failure, setFailure] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const fieldError = (...fields: string[]) =>
    failure && fields.includes(failure) ? (
      <FieldError>{t(`errors.${failure}`)}</FieldError>
    ) : null
  const lines = steps
    .split("\n")
    .map((step) => step.trim())
    .filter(Boolean)
  return (
    <form
      noValidate
      className="grid gap-6"
      onSubmit={(event) => {
        event.preventDefault()
        if (pending) return
        setFailure(null)
        const missing = !name.trim()
          ? "name"
          : !summary.trim()
            ? "summary"
            : !trigger.trim()
              ? "trigger"
              : lines.length === 0
                ? "steps"
                : skill && !note.trim()
                  ? "note"
                  : null
        if (missing) return setFailure(missing)
        startTransition(async () => {
          const result = await onSave({
            name,
            summary,
            trigger,
            steps: lines,
            note,
            active,
          })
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
        <Field invalid={failure === "name" || failure === "duplicate"}>
          <FieldLabel>{t("nameLabel")}</FieldLabel>
          <Input
            name="name"
            value={name}
            maxLength={80}
            onValueChange={setName}
          />
          {fieldError("name", "duplicate")}
        </Field>
        <Field invalid={failure === "summary"}>
          <FieldLabel>{t("summaryLabel")}</FieldLabel>
          <Input
            name="summary"
            value={summary}
            maxLength={500}
            onValueChange={setSummary}
          />
          {fieldError("summary")}
        </Field>
        <Field invalid={failure === "trigger"}>
          <FieldLabel>{t("trigger")}</FieldLabel>
          <Input
            name="trigger"
            value={trigger}
            maxLength={500}
            placeholder={t("triggerPlaceholder")}
            onValueChange={setTrigger}
          />
          {fieldError("trigger")}
        </Field>
        <Field invalid={failure === "steps"}>
          <FieldLabel>{t("stepsLabel")}</FieldLabel>
          <Textarea
            name="steps"
            value={steps}
            rows={5}
            onValueChange={setSteps}
          />
          <FieldDescription>{t("stepsHint")}</FieldDescription>
          {fieldError("steps")}
        </Field>
        {skill && (
          <Field invalid={failure === "note"}>
            <FieldLabel>{t("noteLabel")}</FieldLabel>
            <Input
              name="note"
              value={note}
              maxLength={500}
              placeholder={t("notePlaceholder")}
              onValueChange={setNote}
            />
            <FieldDescription>
              {t("noteHint", {
                version: (skill.versions[0]?.version ?? 0) + 1,
              })}
            </FieldDescription>
            {fieldError("note")}
          </Field>
        )}
        <Field orientation="horizontal">
          <Switch checked={active} onCheckedChange={setActive} />
          <FieldLabel>{t("activeLabel")}</FieldLabel>
        </Field>
      </FieldGroup>
      <DialogFooter>
        {skill && onDelete && (
          <Button
            variant="ghost"
            type="button"
            className="me-auto"
            onClick={onDelete}
          >
            <Icon name="trash" />
            {t("delete")}
          </Button>
        )}
        <Button variant="outline" type="button" onClick={onClose}>
          {t("cancel")}
        </Button>
        <Button type="submit" pending={pending}>
          {skill ? t("saveVersion") : t("create")}
        </Button>
      </DialogFooter>
    </form>
  )
}

/** The version Eve proposes beside the one followed now: keep it (it becomes current) or decline it. */
export function SkillReviewDialog({
  skill,
  proposal,
  onClose,
  onDecide,
}: {
  skill: SkillDetail | null
  /** The proposed version's steps and trigger. */
  proposal: { trigger: string; steps: readonly string[] } | null
  onClose: () => void
  onDecide: (keep: boolean) => Promise<Result>
}) {
  const t = useTranslations("Screens.F4")
  const [failure, setFailure] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const decide = (keep: boolean) =>
    startTransition(async () => {
      setFailure(null)
      const result = await onDecide(keep)
      if (!result.ok) return setFailure(result.error)
      onClose()
    })
  const open = Boolean(skill?.proposal && proposal)
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent
        closeLabel={t("close")}
        className="w-[min(720px,calc(100%-2rem))]"
        // Neither answer is chosen for the person: focus starts on the dialog itself.
        initialFocus="content"
      >
        <DialogHeader>
          <DialogTitle>
            {t("reviewTitle", { version: skill?.proposal?.version ?? 0 })}
          </DialogTitle>
          <DialogDescription>{skill?.proposal?.note}</DialogDescription>
        </DialogHeader>
        {failure && (
          <Alert variant="destructive" inset live>
            <Icon name="circle-alert" />
            <AlertDescription>{t(`errors.${failure}`)}</AlertDescription>
          </Alert>
        )}
        {skill && proposal && (
          <div className="grid gap-4 md:grid-cols-2">
            {[
              {
                title: t("steps", { version: skill.current }),
                trigger: skill.trigger,
                steps: skill.steps,
              },
              {
                title: t("proposed", {
                  version: skill.proposal?.version ?? 0,
                }),
                ...proposal,
              },
            ].map((side) => (
              <section key={side.title} className="grid content-start gap-2">
                <h3 className="m-0 eyebrow">{side.title}</h3>
                <p className="m-0 text-sm text-muted-foreground">
                  {side.trigger}
                </p>
                <ol className="m-0 grid list-decimal gap-1.5 ps-5 text-sm">
                  {side.steps.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
              </section>
            ))}
          </div>
        )}
        <DialogFooter>
          <Button
            variant="outline"
            disabled={pending}
            onClick={() => decide(false)}
          >
            {t("decline")}
          </Button>
          <Button pending={pending} onClick={() => decide(true)}>
            <Icon name="check" />
            {t("keep", { version: skill?.proposal?.version ?? 0 })}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
