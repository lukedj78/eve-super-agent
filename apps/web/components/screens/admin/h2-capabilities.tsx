"use client"

import type { ReactNode } from "react"
import { useTranslations } from "next-intl"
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
  notice,
  error,
  onToggle,
  onOpenEvals,
  onRetry,
}: {
  modules: readonly Module[]
  /** A notice above the modules: a change just made (H6). */
  notice?: ReactNode
  error?: ScreenError
  onToggle?: (id: ModuleId, on: boolean) => void
  onOpenEvals?: () => void
  onRetry?: () => void
}) {
  const t = useTranslations("Screens.H2")
  const row = (module: Module): SettingRow => ({
    id: module.id,
    label: t(`modules.${module.id}.name`),
    description: (
      <>
        {t(`modules.${module.id}.description`)}
        <span className="block">
          {module.needs
            ? t(`needs.${module.needs}`)
            : module.state === "off"
              ? t("offNote")
              : t("uses", { count: module.uses ?? 0 })}
        </span>
      </>
    ),
    control:
      module.state === "always"
        ? { type: "fixed", label: t("alwaysOn"), icon: "lock" }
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
      description={t("description")}
      actions={
        <Button variant="outline" onClick={onOpenEvals}>
          <Icon name="chart-column" />
          {t("evals")}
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
          {notice}
          <SettingsList
            title={t("core")}
            description={t("coreDescription")}
            density="compact"
            rows={modules.filter((m) => m.state === "always").map(row)}
          />
          <SettingsList
            title={t("optional")}
            description={t("listDescription")}
            density="compact"
            rows={modules.filter((m) => m.state !== "always").map(row)}
            footer={t("footer")}
          />
        </div>
      )}
    </ScreenPage>
  )
}

/** The shape of the loaded page: the head, the card of the two core modules, the card of the six others. */
export function CapabilitiesSkeleton() {
  return (
    <ScreenPageSkeleton>
      <div className="grid gap-4">
        <SettingsCardSkeleton rows={2} lines={3} />
        <SettingsCardSkeleton rows={6} lines={3} />
      </div>
    </ScreenPageSkeleton>
  )
}
