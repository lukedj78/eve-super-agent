"use client"

import { useOptimistic, useState, useTransition } from "react"
import { useTranslations } from "next-intl"

import {
  setChannelWho,
  setPersonLevel,
  setRoleLevel,
  type AccessResult,
} from "@/lib/access/actions"

import {
  AccessView,
  AddPersonDialog,
  type ListedPerson,
  type PlaceAccess,
  type RoleAccess,
  type TriggerLevel,
} from "./h8-access"

type Change =
  | { kind: "role"; role: RoleAccess["role"]; level: TriggerLevel }
  | { kind: "place"; id: string; who: PlaceAccess["who"] }
  | { kind: "person"; id: string; level: TriggerLevel | "role" }

/**
 * Who can use Eve (H8) with its writes: each choice holds at once and the page says what changed; one that does not
 * go through rolls back and says so. Add person lists a member or admin with their own rule.
 */
export function AccessScreen({
  roles,
  places,
  people,
  candidates,
}: {
  roles: RoleAccess[]
  places: PlaceAccess[]
  people: ListedPerson[]
  candidates: { id: string; name: string; role: RoleAccess["role"] }[]
}) {
  const t = useTranslations("Screens.H8")
  const channels = useTranslations("Screens.H7.kind")
  const [adding, setAdding] = useState(false)
  const [saved, setSaved] = useState<string>()
  const [failure, setFailure] = useState<string | null>(null)
  const [, startTransition] = useTransition()
  const [shown, apply] = useOptimistic(
    { roles, places, people },
    (current, change: Change) => {
      if (change.kind === "role")
        return {
          ...current,
          roles: current.roles.map((role) =>
            role.role === change.role ? { ...role, level: change.level } : role
          ),
        }
      if (change.kind === "place")
        return {
          ...current,
          places: current.places.map((place) =>
            place.id === change.id ? { ...place, who: change.who } : place
          ),
        }
      return {
        ...current,
        people:
          change.level === "role"
            ? current.people.filter((person) => person.id !== change.id)
            : current.people.map((person) =>
                person.id === change.id
                  ? { ...person, level: change.level as TriggerLevel }
                  : person
              ),
      }
    }
  )
  const run = (
    change: Change,
    write: () => Promise<AccessResult>,
    words: string
  ) => {
    setFailure(null)
    setSaved(undefined)
    startTransition(async () => {
      apply(change)
      const result = await write()
      if (!result.ok) return setFailure(result.error)
      setSaved(words)
    })
  }
  const nameOf = (id: string) =>
    people.find((person) => person.id === id)?.name ??
    candidates.find((person) => person.id === id)?.name ??
    ""
  return (
    <>
      <AccessView
        roles={shown.roles}
        places={shown.places}
        people={shown.people}
        saved={saved}
        failure={failure}
        onAdd={() => {
          setFailure(null)
          setAdding(true)
        }}
        onRole={(role, level) =>
          run(
            { kind: "role", role, level },
            () => setRoleLevel(role, level),
            t("savedRole", {
              role: t(`role.${role}`),
              level: t(`level.${level}`),
            })
          )
        }
        onPlace={(id, who) =>
          run(
            { kind: "place", id, who },
            () => setChannelWho(id, who),
            t("savedChannel", {
              channel: channels(`${id}.name`),
              who: t(`who.${who}`),
            })
          )
        }
        onPerson={(id, level) =>
          run(
            { kind: "person", id, level },
            () => setPersonLevel(id, level),
            t("savedPerson", {
              name: nameOf(id),
              level: level === "role" ? t("levelRole") : t(`level.${level}`),
            })
          )
        }
      />
      <AddPersonDialog
        open={adding}
        candidates={candidates}
        onClose={() => setAdding(false)}
        onAdd={async (id, level) => {
          setSaved(undefined)
          const result = await setPersonLevel(id, level)
          if (result.ok)
            setSaved(
              t("savedPerson", { name: nameOf(id), level: t(`level.${level}`) })
            )
          return result
        }}
      />
    </>
  )
}
