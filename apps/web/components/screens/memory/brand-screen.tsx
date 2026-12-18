"use client"

import { useState, useTransition } from "react"

import {
  decideBrandProposal,
  restoreBrandVersion,
  saveBrandVersion,
} from "@/lib/brand/actions"
import type { ActionResult } from "@/lib/settings/actions"

import {
  BrandContextView,
  BrandDialog,
  type BrandContext,
  type BrandDraft,
  type BrandProposal,
} from "./f8-brand-context"

const BLANK: BrandDraft = { sections: {}, note: "" }

/** The brand context (F8) with its writes: owners and admins edit, restore and decide Eve's proposals; members read. */
export function BrandScreen({
  brand,
  draft,
  proposal,
  proposalId,
  readOnly,
}: {
  brand?: BrandContext
  draft?: BrandDraft
  proposal?: BrandProposal
  proposalId?: string
  readOnly: boolean
}) {
  const [editing, setEditing] = useState<BrandDraft | null>(null)
  const [failure, setFailure] = useState<string | null>(null)
  const [, startTransition] = useTransition()

  const write = (action: () => Promise<ActionResult>) => {
    setFailure(null)
    startTransition(async () => {
      const result = await action()
      if (!result.ok) setFailure(result.error)
    })
  }

  return (
    <>
      <BrandContextView
        brand={brand}
        proposal={proposal}
        failure={failure}
        readOnly={readOnly}
        onEdit={() => setEditing(draft ?? BLANK)}
        onWrite={() => setEditing(BLANK)}
        onApprove={() =>
          proposalId && write(() => decideBrandProposal(proposalId, "approve"))
        }
        onDiscard={() =>
          proposalId && write(() => decideBrandProposal(proposalId, "decline"))
        }
        onRestore={(version) => write(() => restoreBrandVersion(version))}
      />
      {!readOnly && (
        <BrandDialog
          draft={editing}
          first={!brand}
          onClose={() => setEditing(null)}
          onSave={saveBrandVersion}
        />
      )}
    </>
  )
}
