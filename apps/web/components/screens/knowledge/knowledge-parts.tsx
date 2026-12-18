"use client"

import { useTranslations } from "next-intl"
import { Alert, AlertDescription } from "@eve-super-agent/ui/components/alert"
import { Badge } from "@eve-super-agent/ui/components/badge"
import { Button } from "@eve-super-agent/ui/components/button"
import { Icon } from "@eve-super-agent/ui/components/icon"
import {
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from "@eve-super-agent/ui/components/segmented-control"

import { Link } from "@/i18n/navigation"
import type { ActionResult } from "@/lib/settings/actions"

import { ScreenEmpty, ScreenPage } from "../parts"

// What the knowledge screens (N1 to N11) share: the shapes the views take, the state of a document as a badge, and a
// write that failed in the person's words. The routes read the data and format the dates; the boards pass sample data.

export type KnowledgeVisibility = "workspace" | "restricted"
export type DocumentState = "queued" | "indexing" | "ready" | "failed"

export type KnowledgeFolder = {
  id: string
  name: string
  /** Documents in it the reader may open. */
  count: number
  visibility: KnowledgeVisibility
}

export type KnowledgeDocument = {
  id: string
  title: string
  kind: "file" | "link" | "text"
  folder: string | null
  tags: readonly string[]
  visibility: KnowledgeVisibility
  status: DocumentState
  /** Why indexing failed: a key of Screens.knowledge.failures. */
  failure?: string | null
  /** When it last changed, as the reader says it ("Today, 09:12", "Dec 14"). */
  updated: string
  /** When it was last indexed, as the reader says it. */
  indexed?: string | null
  /** The page a link was read from. */
  sourceUrl?: string | null
  /** Passages cut from it, once ready. */
  passages?: number
}

export type Act<A extends unknown[]> = (...args: A) => Promise<ActionResult>
export const ok = async (): Promise<ActionResult> => ({ ok: true })

/** A document's state, in its tone; never yellow (DESIGN.md, Knowledge). */
export function DocumentStatus({ status }: { status: DocumentState }) {
  const t = useTranslations("Screens.knowledge")
  const variant =
    status === "ready"
      ? "success"
      : status === "failed"
        ? "destructive"
        : status === "indexing"
          ? "info"
          : "outline"
  return <Badge variant={variant}>{t(`state.${status}`)}</Badge>
}

/** Who may open it, in a word. */
export function visibleTo(
  t: ReturnType<typeof useTranslations>,
  visibility: KnowledgeVisibility
) {
  return visibility === "workspace" ? t("workspace") : t("chosenPeople")
}

/** A write that failed: the reason in the person's words. */
export function KnowledgeFailure({ failure }: { failure: string | null }) {
  const t = useTranslations("Screens.knowledge")
  if (!failure) return null
  return (
    <Alert variant="destructive" appearance="soft-tone" live>
      <Icon name="circle-alert" />
      <AlertDescription>
        {t.has(`errors.${failure}`)
          ? t(`errors.${failure}`)
          : t("errors.generic")}
      </AlertDescription>
    </Alert>
  )
}

/** Workspace, or only the person adding it (with owners and admins): a new folder or document. */
export function VisibilityControl({
  value,
  onChange,
  labelledBy,
}: {
  value: KnowledgeVisibility
  onChange: (value: KnowledgeVisibility) => void
  labelledBy: string
}) {
  const k = useTranslations("Screens.knowledge")
  return (
    <SegmentedControl
      aria-labelledby={labelledBy}
      value={value}
      onValueChange={(next) => next && onChange(next as KnowledgeVisibility)}
    >
      <SegmentedControlIndicator />
      <SegmentedControlItem value="workspace">
        {k("workspace")}
      </SegmentedControlItem>
      <SegmentedControlItem value="restricted">
        {k("onlyMe")}
      </SegmentedControlItem>
    </SegmentedControl>
  )
}

/** A page for owners and admins, opened by someone else: what it is, and where to go instead. */
export function ManagersOnly({ title }: { title: string }) {
  const k = useTranslations("Screens.knowledge")
  return (
    <ScreenPage title={title}>
      <ScreenEmpty
        icon="lock"
        title={k("managersOnlyTitle")}
        description={k("managersOnlyDescription")}
        action={
          <Button
            variant="outline"
            render={<Link href="/knowledge/documents" />}
          >
            {k("toDocuments")}
          </Button>
        }
      />
    </ScreenPage>
  )
}
