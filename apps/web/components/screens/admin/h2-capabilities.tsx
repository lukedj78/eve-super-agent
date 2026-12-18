"use client"

import type { ReactNode } from "react"
import { useTranslations } from "next-intl"
import { Alert, AlertDescription } from "@eve-super-agent/ui/components/alert"
import { Button } from "@eve-super-agent/ui/components/button"
import { Icon } from "@eve-super-agent/ui/components/icon"

import {
  SettingsList,
  type SettingRow,
} from "@/components/blocks/settings-list-01/settings-list"

import {
  ScreenErrorAlert,
  ScreenPage,
  ScreenPageSkeleton,
  type ScreenError,
} from "../parts"
import { SettingsCardSkeleton } from "./admin-parts"

// H2 · Capabilities (/admin/capabilities): the workspace's modules, on and off. A module that is off leaves the
// sidebar for everyone and Eve stops using its tools. Ours (analysis section 4): no Eve template has a module switch,
// each template is one agent with a fixed set of tools. Built on settings-list-01: one row per module, its use this
// week or what it still needs, and a switch that holds at once; a switch that would delete data asks first (H6).

export type ModuleId =
  | "chat"
  | "knowledge"
  | "browser"
  | "code"
  | "watches"
  | "analyst"
  | "support"
  | "voice"

export type Module = {
  id: ModuleId
  /** `always`: the core, which cannot be turned off. */
  state: "always" | "on" | "off"
  /** Times Eve used the module's tools this week. */
  uses?: number
  /** The channel the module needs before it can work. */
  needs?: "github" | "slack"
}

export function CapabilitiesView({
  modules,
  workspace,
  notice,
  readOnly,
  failure,
  error,
  onToggle,
  onOpenEvals,
  onRetry,
}: {
  modules: readonly Module[]
  workspace: string
  /** A notice above the modules: a change just made (H6). */
  notice?: ReactNode
  /** A member's view: each module says whether it is on, with no switch. */
  readOnly?: boolean
  /** A message key (Screens.H2.errors) when a switch did not hold. */
  failure?: string | null
  error?: ScreenError
  onToggle?: (id: ModuleId, on: boolean) => void
  /** The eval results (H11); without it the page has no action. */
  onOpenEvals?: () => void
  onRetry?: () => void
}) {
  const t = useTranslations("Screens.H2")
  // The fact under a module: what it still needs, that it is off, or its use this week when it is counted.
  const fact = (module: Module) =>
    module.needs
      ? t(`needs.${module.needs}`)
      : module.state === "off"
        ? t("offNote")
        : module.uses !== undefined
          ? t("uses", { count: module.uses })
          : null
  const row = (module: Module): SettingRow => ({
    id: module.id,
    label: t(`modules.${module.id}.name`),
    description: (
      <>
        {t(`modules.${module.id}.description`)}
        {fact(module) && <span className="block">{fact(module)}</span>}
      </>
    ),
    control:
      module.state === "always"
        ? { type: "fixed", label: t("alwaysOn"), icon: "lock" }
        : readOnly
          ? {
              type: "fixed",
              label: module.state === "on" ? t("on") : t("off"),
              tone: module.state === "on" ? "success" : undefined,
            }
          : {
              type: "switch",
              checked: module.state === "on",
              confirm: t("confirm", { name: t(`modules.${module.id}.name`) }),
              onChange: (on) => onToggle?.(module.id, on),
            },
  })
  return (
    <ScreenPage
      title={t("title")}
      description={
        workspace ? t("description", { workspace }) : t("descriptionAny")
      }
      actions={
        onOpenEvals && (
          <Button variant="outline" onClick={onOpenEvals}>
            <Icon name="chart-column" />
            {t("evals")}
          </Button>
        )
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
          {notice}
          {failure && (
            <Alert variant="destructive" appearance="soft-tone" live>
              <Icon name="circle-alert" />
              <AlertDescription>{t(`errors.${failure}`)}</AlertDescription>
            </Alert>
          )}
          <SettingsList
            title={t("core")}
            description={t("coreDescription")}
            density="compact"
            rows={modules.filter((m) => m.state === "always").map(row)}
          />
          <SettingsList
            title={t("optional")}
            description={
              readOnly ? t("readOnlyDescription") : t("listDescription")
            }
            density="compact"
            rows={modules.filter((m) => m.state !== "always").map(row)}
            footer={readOnly ? undefined : t("footer")}
          />
        </div>
      )}
    </ScreenPage>
  )
}

/**
 * The shape of the loaded page: the head, the card of the two core modules, the card of the six others. `actions`: the
 * head's buttons (none until the eval results page exists).
 */
export function CapabilitiesSkeleton({
  actions = 1,
  counted = true,
}: {
  actions?: number
  /** Each core module also says how often it was used. */
  counted?: boolean
}) {
  return (
    <ScreenPageSkeleton actions={actions}>
      <div className="grid gap-4">
        <SettingsCardSkeleton rows={2} lines={counted ? 3 : 2} />
        <SettingsCardSkeleton rows={6} lines={3} />
      </div>
    </ScreenPageSkeleton>
  )
}
