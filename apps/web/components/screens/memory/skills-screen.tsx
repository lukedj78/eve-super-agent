"use client"

import { useState, useTransition } from "react"
import { useTranslations } from "next-intl"

import { usePathname, useRouter } from "@/i18n/navigation"
import type { ActionResult } from "@/lib/settings/actions"
import {
  addSkill,
  decideSkillProposal,
  removeSkill,
  rollBackSkill,
  saveSkillVersion,
} from "@/lib/skills/actions"

import {
  SkillDialog,
  SkillReviewDialog,
  SkillsView,
  type Skill,
  type SkillDetail,
} from "./f4-skills"
import { ConfirmDialog } from "./memory-parts"

/** Skills (F4) with their writes; the open skill is in the address (?skill=), so it survives a reload. */
export function SkillsScreen({
  skills,
  selected,
  active,
  proposal,
  readOnly,
}: {
  skills: Skill[]
  selected?: SkillDetail
  /** Whether Eve follows the open skill. */
  active: boolean
  proposal: { trigger: string; steps: string[] } | null
  readOnly: boolean
}) {
  const t = useTranslations("Screens.F4")
  const router = useRouter()
  const pathname = usePathname()
  const [dialog, setDialog] = useState<"new" | "edit" | "review" | null>(null)
  const [rollbackTo, setRollbackTo] = useState<number>()
  const [deleting, setDeleting] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const [, startTransition] = useTransition()

  const open = (id: string) => {
    router.replace(`${pathname}?skill=${id}`, { scroll: false })
    // Under 1024px the open skill is below the list: bring it into view.
    if (!window.matchMedia("(min-width: 1024px)").matches)
      document
        .getElementById("skill-detail")
        ?.scrollIntoView({ behavior: "smooth" })
  }
  const run = (action: () => Promise<ActionResult>) => {
    setFailure(null)
    startTransition(async () => {
      const result = await action()
      if (!result.ok) setFailure(result.error)
    })
  }

  return (
    <>
      <SkillsView
        skills={skills}
        selected={selected}
        rollbackTo={rollbackTo}
        failure={failure}
        readOnly={readOnly}
        onSelect={open}
        onNew={() => setDialog("new")}
        onEdit={() => setDialog("edit")}
        onReview={() => setDialog("review")}
        onRollback={(_, version) => setRollbackTo(version)}
        onCancelRollback={() => setRollbackTo(undefined)}
        onConfirmRollback={(id, version) => {
          setRollbackTo(undefined)
          run(() => rollBackSkill(id, version))
        }}
      />
      {!readOnly && (
        <>
          <SkillDialog
            skill={
              dialog === "new"
                ? "new"
                : dialog === "edit"
                  ? (selected ?? null)
                  : null
            }
            active={dialog === "new" ? true : active}
            onClose={() => setDialog(null)}
            onDelete={() => {
              setDialog(null)
              setDeleting(true)
            }}
            onSave={async (draft) => {
              if (dialog === "new" || !selected) {
                const result = await addSkill(draft)
                if (result.ok) open(result.id)
                return result.ok ? { ok: true } : result
              }
              return saveSkillVersion(selected.id, draft)
            }}
          />
          <SkillReviewDialog
            skill={dialog === "review" ? (selected ?? null) : null}
            proposal={proposal}
            onClose={() => setDialog(null)}
            onDecide={(keep) =>
              selected
                ? decideSkillProposal(selected.id, keep)
                : Promise.resolve({ ok: false, error: "missing" })
            }
          />
          <ConfirmDialog
            open={deleting && Boolean(selected)}
            destructive
            title={t("deleteTitle", { name: selected?.name ?? "" })}
            description={t("deleteDescription")}
            confirmLabel={t("deleteConfirm")}
            cancelLabel={t("cancel")}
            onConfirm={() => {
              setDeleting(false)
              if (selected) {
                run(() => removeSkill(selected.id))
                router.replace(pathname, { scroll: false })
              }
            }}
            onOpenChange={(next) => !next && setDeleting(false)}
          />
        </>
      )}
    </>
  )
}
