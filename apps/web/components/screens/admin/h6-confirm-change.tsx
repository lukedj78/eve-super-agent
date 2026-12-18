"use client"

import { useTranslations } from "next-intl"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
} from "@eve-super-agent/ui/components/alert-dialog"
import { Alert, AlertDescription } from "@eve-super-agent/ui/components/alert"
import {
  Field,
  FieldDescription,
  FieldLabel,
} from "@eve-super-agent/ui/components/field"
import { Icon } from "@eve-super-agent/ui/components/icon"
import { Input } from "@eve-super-agent/ui/components/input"

import type { ScreenError } from "../parts"
import { CapabilitiesView, type Module } from "./h2-capabilities"
import { Notice } from "./admin-parts"
import { confirmText } from "@/components/agent/confirm-text"

// H6 · Confirm irreversible change (a dialog, here on H2): before a change that deletes something for good, the
// person reads what will be lost and types the workspace's name. The same dialog answers an agent's request marked
// `data-agent-confirm`, so Eve never makes such a change on a click it made itself. Ours, after ui-agent's
// confirm-store: the templates ask in Slack (T15, T20) and never for a typed name. The action is never the yellow
// one: it is destructive, and Cancel takes the focus first.

export type IrreversibleChange = {
  /** What is turned off or removed, in the dialog's title. */
  name: string
  /** What is lost for good, one sentence. */
  loses: string
  workspace: string
}

export function ConfirmChangeDialog({
  open,
  change,
  typed = "",
  error,
  onTypedChange,
  onConfirm,
  onOpenChange,
}: {
  open: boolean
  change: IrreversibleChange
  typed?: string
  error?: ScreenError
  onTypedChange?: (value: string) => void
  onConfirm?: () => void | Promise<void>
  onOpenChange?: (open: boolean) => void
}) {
  const t = useTranslations("Screens.H6")
  const matches = typed.trim() === change.workspace
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent variant="destructive">
        <AlertDialogHeader>
          <AlertDialogMedia>
            <Icon name="triangle-alert" />
          </AlertDialogMedia>
          <AlertDialogTitle>
            {t("title", { name: change.name })}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {change.loses} {t("cannotUndo")}
          </AlertDialogDescription>
        </AlertDialogHeader>
        {error && (
          <Alert variant="destructive" inset live>
            <Icon name="circle-alert" />
            <AlertDescription>{error.message ?? t("error")}</AlertDescription>
          </Alert>
        )}
        <Field>
          <FieldLabel htmlFor="confirm-workspace">
            {t("typeLabel", { workspace: change.workspace })}
          </FieldLabel>
          <Input
            id="confirm-workspace"
            value={typed}
            autoComplete="off"
            placeholder={change.workspace}
            onValueChange={(value) => onTypedChange?.(value)}
          />
          <FieldDescription>{t("typeHint")}</FieldDescription>
        </Field>
        <AlertDialogFooter>
          <AlertDialogCancel variant="cancel">{t("cancel")}</AlertDialogCancel>
          {/* A Promise from onConfirm keeps the dialog open, the action waiting, until the change is done. */}
          <AlertDialogAction
            data-agent-confirm={confirmText(t("title", { name: change.name }))}
            variant="destructive"
            disabled={!matches}
            onClick={() => (matches ? onConfirm?.() : undefined)}
          >
            {t("confirm", { name: change.name })}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

/** H2 with the browser agent being turned off: the page behind, the dialog open; or, once done, the page saying so. */
export function ConfirmChangeView({
  modules,
  target,
  count,
  workspace,
  typed,
  error,
  done,
  onTypedChange,
  onConfirm,
  onOpenChange,
}: {
  modules: readonly Module[]
  /** The module being turned off: the one whose data goes with it. */
  target: "browser"
  /** How many saved sign-ins are deleted with it. */
  count: number
  workspace: string
  typed?: string
  error?: ScreenError
  /** The change went through: the dialog is closed and the page says what was deleted. */
  done?: boolean
  onTypedChange?: (value: string) => void
  onConfirm?: () => void | Promise<void>
  onOpenChange?: (open: boolean) => void
}) {
  const t = useTranslations("Screens.H6")
  const names = useTranslations("Screens.H2.modules")
  const change: IrreversibleChange = {
    name: names(`${target}.name`),
    loses: t(`loses.${target}`, { count }),
    workspace,
  }
  const shown = done
    ? modules.map((m) =>
        m.id === target ? { ...m, state: "off" as const, uses: undefined } : m
      )
    : modules
  return (
    <>
      <CapabilitiesView
        modules={shown}
        workspace={workspace}
        onOpenEvals={() => undefined}
        notice={
          done ? (
            <Notice
              tone="success"
              icon="circle-check"
              title={t("doneTitle", { name: change.name })}
            >
              {t("doneDescription")}
            </Notice>
          ) : undefined
        }
      />
      <ConfirmChangeDialog
        open={!done}
        change={change}
        typed={typed}
        error={error}
        onTypedChange={onTypedChange}
        onConfirm={onConfirm}
        onOpenChange={onOpenChange}
      />
    </>
  )
}
