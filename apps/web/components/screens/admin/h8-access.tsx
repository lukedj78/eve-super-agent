"use client"

import { useState, useTransition } from "react"
import { useTranslations } from "next-intl"
import { Alert, AlertDescription } from "@eve-super-agent/ui/components/alert"
import { Button } from "@eve-super-agent/ui/components/button"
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
  FieldGroup,
  FieldLabel,
} from "@eve-super-agent/ui/components/field"
import { Icon } from "@eve-super-agent/ui/components/icon"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@eve-super-agent/ui/components/select"

import { SettingsList } from "@/components/blocks/settings-list-01/settings-list"

import {
  ScreenErrorAlert,
  ScreenPage,
  ScreenPageSkeleton,
  type ScreenError,
} from "../parts"
import { Notice, SettingsCardSkeleton } from "./admin-parts"
import type { ChannelKind } from "./h7-channels"

// H8 · Who can trigger the agent (/admin/access): what each role may ask Eve and approve, who may call it in each
// channel, and the people listed by name with their own rule. Follows T26 (the agent answers only listed people and
// channels) and the rule T11 and T13 write in code (on GitHub, only owners, members and collaborators); ours is the
// page that sets it. Built on settings-list-01, three cards; each change holds at once and goes to the audit trail.

export type TriggerLevel = "approve" | "ask" | "none"

export type RoleAccess = {
  role: "owner" | "admin" | "member" | "guest"
  /** How many people have the role; none for guests, who have no account here. */
  people?: number
  level: TriggerLevel
}

export type PlaceAccess = {
  id: string
  kind: ChannelKind
  /** Where it is installed or reached; none when the channel is not set up. */
  detail?: string
  who: "everyone" | "members" | "nobody"
}

export type ListedPerson = {
  id: string
  name: string
  role: RoleAccess["role"]
  level: TriggerLevel
}

export function AccessView({
  roles,
  places,
  people,
  saved,
  failure,
  error,
  onRole,
  onPlace,
  onPerson,
  onAdd,
  onRetry,
}: {
  roles: readonly RoleAccess[]
  places: readonly PlaceAccess[]
  people: readonly ListedPerson[]
  /** The change just saved, in words: the page confirms it. */
  saved?: string
  /** A change that did not go through: a key of Screens.H8.errors. */
  failure?: string | null
  error?: ScreenError
  onRole?: (role: RoleAccess["role"], level: TriggerLevel) => void
  onPlace?: (id: string, who: PlaceAccess["who"]) => void
  /** A level, or `role` to take the person off the list. */
  onPerson?: (id: string, level: TriggerLevel | "role") => void
  onAdd?: () => void
  onRetry?: () => void
}) {
  const t = useTranslations("Screens.H8")
  const channels = useTranslations("Screens.H7.kind")
  const levels = (["approve", "ask", "none"] as const).map((value) => ({
    value,
    label: t(`level.${value}`),
    tone: ({ approve: "success", ask: "info", none: "neutral" } as const)[
      value
    ],
  }))
  return (
    <ScreenPage
      title={t("title")}
      description={t("description")}
      actions={
        <Button onClick={onAdd}>
          <Icon name="user-plus" />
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
      ) : (
        <div className="grid gap-4">
          {saved && (
            <Notice tone="success" icon="circle-check" title={t("savedTitle")}>
              {saved}
            </Notice>
          )}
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
          <SettingsList
            title={t("rolesTitle")}
            description={t("rolesDescription")}
            density="compact"
            rows={roles.map((role) => ({
              id: role.role,
              label: t(`role.${role.role}`),
              description:
                role.people === undefined
                  ? t("guestLine")
                  : t("people", { count: role.people }),
              control:
                role.role === "owner"
                  ? {
                      type: "fixed",
                      label: t("level.approve"),
                      tone: "success",
                      icon: "lock",
                    }
                  : {
                      type: "select",
                      value: role.level,
                      options: levels,
                      confirm: t("roleConfirm", {
                        role: t(`role.${role.role}`),
                      }),
                      onChange: (value) =>
                        onRole?.(role.role, value as TriggerLevel),
                    },
            }))}
            footer={t("rolesFooter")}
          />
          <SettingsList
            title={t("placesTitle")}
            description={t("placesDescription")}
            density="compact"
            rows={places.map((place) => ({
              id: place.id,
              label: channels(`${place.kind}.name`),
              description: place.detail ?? t("placeNotSet"),
              control: {
                type: "segmented",
                value: place.who,
                options: (["everyone", "members", "nobody"] as const).map(
                  (value) => ({
                    value,
                    label: t(`who.${value}`),
                  })
                ),
                onChange: (value) =>
                  onPlace?.(place.id, value as PlaceAccess["who"]),
              },
            }))}
          />
          <SettingsList
            title={t("listedTitle")}
            description={t("listedDescription")}
            density="compact"
            footer={people.length ? undefined : t("listedEmpty")}
            rows={people.map((person) => ({
              id: person.id,
              label: person.name,
              description: t(`roleOne.${person.role}`),
              control: {
                type: "select",
                value: person.level,
                options: [
                  ...levels,
                  { value: "role", label: t("levelRole"), tone: "neutral" },
                ],
                confirm: t("personConfirm", { name: person.name }),
                onChange: (value) =>
                  onPerson?.(person.id, value as TriggerLevel | "role"),
              },
            }))}
          />
        </div>
      )}
    </ScreenPage>
  )
}

/** The shape of the loaded page: the head, then the roles, the channels and the listed people. */
export function AccessSkeleton() {
  return (
    <ScreenPageSkeleton>
      <div className="grid gap-4">
        <SettingsCardSkeleton rows={4} control="select" />
        <SettingsCardSkeleton rows={4} control="select" />
        <SettingsCardSkeleton rows={3} control="select" />
      </div>
    </ScreenPageSkeleton>
  )
}

/** Add person: a member or admin of the workspace who is not listed yet, and their own level. */
export function AddPersonDialog({
  open,
  candidates,
  onClose,
  onAdd,
}: {
  open: boolean
  candidates: readonly { id: string; name: string; role: RoleAccess["role"] }[]
  onClose: () => void
  onAdd: (
    id: string,
    level: TriggerLevel
  ) => Promise<{ ok: true } | { ok: false; error: string }>
}) {
  const t = useTranslations("Screens.H8")
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent closeLabel={t("close")} className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("addTitle")}</DialogTitle>
          <DialogDescription>{t("addDescription")}</DialogDescription>
        </DialogHeader>
        {open && (
          <AddPersonForm
            candidates={candidates}
            onClose={onClose}
            onAdd={onAdd}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

function AddPersonForm({
  candidates,
  onClose,
  onAdd,
}: {
  candidates: readonly { id: string; name: string; role: RoleAccess["role"] }[]
  onClose: () => void
  onAdd: (
    id: string,
    level: TriggerLevel
  ) => Promise<{ ok: true } | { ok: false; error: string }>
}) {
  const t = useTranslations("Screens.H8")
  const [person, setPerson] = useState(candidates[0]?.id ?? "")
  const [level, setLevel] = useState<TriggerLevel>("ask")
  const [failure, setFailure] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const people = candidates.map((c) => ({
    value: c.id,
    label: `${c.name} · ${t(`roleOne.${c.role}`)}`,
  }))
  const levels = (["approve", "ask", "none"] as const).map((value) => ({
    value,
    label: t(`level.${value}`),
  }))
  if (!candidates.length)
    return (
      <>
        <p className="m-0 text-sm text-muted-foreground">{t("noOneToAdd")}</p>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            {t("close")}
          </Button>
        </DialogFooter>
      </>
    )
  return (
    <form
      noValidate
      className="grid gap-6"
      onSubmit={(event) => {
        event.preventDefault()
        if (pending || !person) return
        setFailure(null)
        startTransition(async () => {
          const result = await onAdd(person, level)
          if (!result.ok) return setFailure(result.error)
          onClose()
        })
      }}
    >
      <FieldGroup>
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
        <Field>
          <FieldLabel id="access-person">{t("personLabel")}</FieldLabel>
          <Select
            items={people}
            value={person}
            onValueChange={(next) => next && setPerson(String(next))}
          >
            <SelectTrigger aria-labelledby="access-person">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {people.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FieldDescription>{t("personHint")}</FieldDescription>
        </Field>
        <Field>
          <FieldLabel id="access-level">{t("levelLabel")}</FieldLabel>
          <Select
            items={levels}
            value={level}
            onValueChange={(next) => next && setLevel(next as TriggerLevel)}
          >
            <SelectTrigger aria-labelledby="access-level">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {levels.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      </FieldGroup>
      <DialogFooter>
        <Button variant="cancel" type="button" onClick={onClose}>
          {t("cancel")}
        </Button>
        <Button type="submit" pending={pending}>
          {t("addConfirm")}
        </Button>
      </DialogFooter>
    </form>
  )
}
