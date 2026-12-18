"use client"

import { useTranslations } from "next-intl"
import { Button } from "@eve-super-agent/ui/components/button"
import { Icon } from "@eve-super-agent/ui/components/icon"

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
  role: "owner" | "member" | "collaborator" | "guest"
  people: number
  level: TriggerLevel
}

export type PlaceAccess = {
  id: string
  name: string
  kind: ChannelKind
  members: number
  who: "everyone" | "members" | "nobody"
}

export type ListedPerson = {
  id: string
  name: string
  role: RoleAccess["role"]
  where: string
  level: TriggerLevel
}

export function AccessView({
  roles,
  places,
  people,
  saved,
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
  error?: ScreenError
  onRole?: (role: RoleAccess["role"], level: TriggerLevel) => void
  onPlace?: (id: string, who: PlaceAccess["who"]) => void
  onPerson?: (id: string, level: TriggerLevel) => void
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
          <SettingsList
            title={t("rolesTitle")}
            description={t("rolesDescription")}
            density="compact"
            rows={roles.map((role) => ({
              id: role.role,
              label: t(`role.${role.role}`),
              description: t("people", { count: role.people }),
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
              label: place.name,
              description: t("placeLine", {
                channel: channels(`${place.kind}.name`),
                count: place.members,
              }),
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
            rows={people.map((person) => ({
              id: person.id,
              label: person.name,
              description: `${t(`role.${person.role}`)} · ${person.where}`,
              control: {
                type: "select",
                value: person.level,
                options: levels,
                confirm: t("personConfirm", { name: person.name }),
                onChange: (value) =>
                  onPerson?.(person.id, value as TriggerLevel),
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
