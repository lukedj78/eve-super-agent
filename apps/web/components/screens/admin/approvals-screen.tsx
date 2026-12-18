"use client"

import { useOptimistic, useState, useTransition } from "react"

import { saveApprovalDefault, saveApprovalRule } from "@/lib/admin/actions"
import type { ActionResult } from "@/lib/settings/actions"

import {
  ApprovalsView,
  type ApprovalAction,
  type ApprovalDefaults,
  type ApprovalRule,
} from "./h4-approvals"

type Change =
  | { kind: "defaults"; next: Partial<ApprovalDefaults> }
  | { kind: "rule"; action: ApprovalAction; rule: ApprovalRule["rule"] }

/** The approval policy (H4) with its writes: each choice holds at once, and the page settles on what was saved. */
export function ApprovalsScreen({
  defaults,
  rules,
  readOnly,
}: {
  defaults: ApprovalDefaults
  rules: ApprovalRule[]
  readOnly: boolean
}) {
  const [saved, setSaved] = useState<ApprovalAction>()
  const [failure, setFailure] = useState<string | null>(null)
  const [, startTransition] = useTransition()
  const [shown, apply] = useOptimistic(
    { defaults, rules },
    (current, change: Change) =>
      change.kind === "defaults"
        ? { ...current, defaults: { ...current.defaults, ...change.next } }
        : {
            ...current,
            rules: current.rules.map((rule) =>
              rule.action === change.action
                ? { ...rule, rule: change.rule }
                : rule
            ),
          }
  )
  const write = (change: Change, action: () => Promise<ActionResult>) => {
    setFailure(null)
    setSaved(undefined)
    startTransition(async () => {
      apply(change)
      const result = await action()
      if (!result.ok) setFailure(result.error)
      else if (change.kind === "rule") setSaved(change.action)
    })
  }
  return (
    <ApprovalsView
      defaults={shown.defaults}
      rules={shown.rules}
      saved={saved}
      readOnly={readOnly}
      failure={failure}
      onDefaults={(next) => {
        const [setting, value] = Object.entries(next)[0] ?? []
        if (setting && value)
          write({ kind: "defaults", next }, () =>
            saveApprovalDefault(setting, value)
          )
      }}
      onRule={(action, rule) =>
        write({ kind: "rule", action, rule }, () =>
          saveApprovalRule(action, rule)
        )
      }
    />
  )
}
