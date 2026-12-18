"use client"

import { useTranslations } from "next-intl"
import { useEffect, useState, useTransition } from "react"
import { Button } from "@eve-super-agent/ui/components/button"
import { Checkbox } from "@eve-super-agent/ui/components/checkbox"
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
  FieldGroup,
  FieldLabel,
  FieldSet,
  FieldLegend,
} from "@eve-super-agent/ui/components/field"
import { Skeleton } from "@eve-super-agent/ui/components/skeleton"
import {
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from "@eve-super-agent/ui/components/segmented-control"

import {
  KnowledgeFailure,
  type Act,
  type KnowledgeVisibility,
} from "./knowledge-parts"

// N4 · Who can see: owners and admins choose, for a folder, a document or a wiki page, between the whole workspace and
// the people they pick; owners and admins always see everything. A document in a restricted folder needs the folder too.

export type AccessSubject = {
  kind: "folder" | "document" | "page"
  id: string
  name: string
}

export type AccessView = {
  visibility: KnowledgeVisibility
  /** The people granted it. */
  granted: readonly string[]
  /** Who can be picked: the workspace's members who are not owners or admins. */
  people: readonly { id: string; name: string; email: string }[]
}

export function AccessDialog({
  subject,
  initial,
  onClose,
  onLoad,
  onSave,
}: {
  subject: AccessSubject | null
  /** What the dialog shows without loading (a board). */
  initial?: AccessView
  onClose: () => void
  onLoad?: (subject: AccessSubject) => Promise<AccessView | null>
  onSave: Act<
    [subject: AccessSubject, visibility: KnowledgeVisibility, people: string[]]
  >
}) {
  const t = useTranslations("Screens.N4")
  return (
    <Dialog open={subject !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent closeLabel={t("close")} className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("title", { name: subject?.name ?? "" })}</DialogTitle>
          <DialogDescription>
            {subject ? t(`description.${subject.kind}`) : null}
          </DialogDescription>
        </DialogHeader>
        {subject && (
          <AccessLoader
            key={subject.id}
            subject={subject}
            initial={initial}
            onClose={onClose}
            onLoad={onLoad}
            onSave={onSave}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

function AccessLoader({
  subject,
  initial,
  onClose,
  onLoad,
  onSave,
}: {
  subject: AccessSubject
  initial?: AccessView
  onClose: () => void
  onLoad?: (subject: AccessSubject) => Promise<AccessView | null>
  onSave: Act<
    [subject: AccessSubject, visibility: KnowledgeVisibility, people: string[]]
  >
}) {
  const [view, setView] = useState<AccessView | null | "loading">(
    initial ?? (onLoad ? "loading" : null)
  )
  useEffect(() => {
    if (initial || !onLoad) return
    let live = true
    onLoad(subject).then(
      (loaded) => live && setView(loaded),
      () => live && setView(null)
    )
    return () => {
      live = false
    }
  }, [subject, initial, onLoad])

  if (view === "loading")
    return (
      <div aria-busy="true" className="grid gap-4">
        <Skeleton shape="field" className="w-64" />
        {Array.from({ length: 3 }, (_, i) => (
          <Skeleton key={i} shape="line" className="h-4 w-full" />
        ))}
      </div>
    )
  if (view === null)
    return (
      <div className="grid gap-6">
        <KnowledgeFailure failure="missing" />
        <AccessFooter onClose={onClose} />
      </div>
    )
  return (
    <AccessForm
      subject={subject}
      view={view}
      onClose={onClose}
      onSave={onSave}
    />
  )
}

function AccessForm({
  subject,
  view,
  onClose,
  onSave,
}: {
  subject: AccessSubject
  view: AccessView
  onClose: () => void
  onSave: Act<
    [subject: AccessSubject, visibility: KnowledgeVisibility, people: string[]]
  >
}) {
  const t = useTranslations("Screens.N4")
  const k = useTranslations("Screens.knowledge")
  const [visibility, setVisibility] = useState(view.visibility)
  const [granted, setGranted] = useState<string[]>([...view.granted])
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
        startTransition(async () => {
          const result = await onSave(subject, visibility, granted)
          if (!result.ok) return setFailure(result.error)
          onClose()
        })
      }}
    >
      <FieldGroup>
        <KnowledgeFailure failure={failure} />
        <Field>
          <FieldLabel id="access-visibility">{k("visibleTo")}</FieldLabel>
          <SegmentedControl
            aria-labelledby="access-visibility"
            value={visibility}
            onValueChange={(next) =>
              next && setVisibility(next as KnowledgeVisibility)
            }
          >
            <SegmentedControlIndicator />
            <SegmentedControlItem value="workspace">
              {k("workspace")}
            </SegmentedControlItem>
            <SegmentedControlItem value="restricted">
              {k("chosenPeople")}
            </SegmentedControlItem>
          </SegmentedControl>
          <FieldDescription>
            {visibility === "workspace"
              ? t("workspaceNote")
              : t("restrictedNote")}
          </FieldDescription>
        </Field>
        {visibility === "restricted" && (
          <FieldSet>
            <FieldLegend variant="label">{t("people")}</FieldLegend>
            {view.people.length === 0 ? (
              <FieldDescription>{t("noPeople")}</FieldDescription>
            ) : (
              <FieldGroup>
                {view.people.map((person) => (
                  <Field key={person.id} orientation="horizontal">
                    <Checkbox
                      name="people"
                      value={person.id}
                      checked={granted.includes(person.id)}
                      onCheckedChange={(checked) =>
                        setGranted((current) =>
                          checked === true
                            ? [...current, person.id]
                            : current.filter((id) => id !== person.id)
                        )
                      }
                    />
                    <FieldContent>
                      <FieldLabel>{person.name}</FieldLabel>
                      <FieldDescription>{person.email}</FieldDescription>
                    </FieldContent>
                  </Field>
                ))}
              </FieldGroup>
            )}
          </FieldSet>
        )}
      </FieldGroup>
      <AccessFooter onClose={onClose} pending={pending} save />
    </form>
  )
}

function AccessFooter({
  onClose,
  pending,
  save,
}: {
  onClose: () => void
  pending?: boolean
  save?: boolean
}) {
  const t = useTranslations("Screens.N4")
  return (
    <DialogFooter>
      <Button variant="outline" type="button" onClick={onClose}>
        {t("cancel")}
      </Button>
      {save && (
        <Button type="submit" pending={pending}>
          {t("save")}
        </Button>
      )}
    </DialogFooter>
  )
}
