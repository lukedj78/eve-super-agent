"use client"

import { useTranslations } from "next-intl"
import { Alert, AlertDescription } from "@eve-super-agent/ui/components/alert"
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

// H4 · Approval policy (/admin/approvals): which of Eve's actions run on their own, which wait for a person, which
// wait for an owner and which never run from a chat; how long a request waits and who may answer it. Ours (analysis
// rule 2): in the templates each tool decides in code (T15 by cost, T12 by trust, T20 per action) and nothing is set
// on a page. Built on settings-list-01: the defaults, then one row per kind of action with its rule as a toned choice.

export type ApprovalAction =
  "send" | "post" | "pr" | "merge" | "spend" | "browser" | "delete" | "read"

export type ApprovalRuleKind = "ask" | "auto" | "owner" | "block"

export type ApprovalRule = {
  action: ApprovalAction
  rule: ApprovalRuleKind
  /** Requests of this kind this week, when they are counted. */
  asked?: number
}

export type ApprovalDefaults = {
  newTools: "ask" | "auto" | "block"
  expiry: "1h" | "24h" | "7d"
  answeredBy: "requester" | "owner" | "anyone"
}

export function ApprovalsView({
  defaults,
  rules,
  saved,
  readOnly,
  failure,
  error,
  onDefaults,
  onRule,
  onAdd,
  onRetry,
}: {
  defaults: ApprovalDefaults
  rules: readonly ApprovalRule[]
  /** The action whose rule was just changed: the page says it is saved and what it changes. */
  saved?: ApprovalAction
  /** A member's view: every rule and default as words, with no control. */
  readOnly?: boolean
  /** A message key (Screens.H4.errors) when a change did not hold. */
  failure?: string | null
  error?: ScreenError
  onDefaults?: (next: Partial<ApprovalDefaults>) => void
  onRule?: (action: ApprovalAction, rule: ApprovalRuleKind) => void
  /** Rules for single tools; without it the page has no Add. */
  onAdd?: () => void
  onRetry?: () => void
}) {
  const t = useTranslations("Screens.H4")
  const savedRule = rules.find((rule) => rule.action === saved)?.rule
  const ruleOptions = (["ask", "auto", "owner", "block"] as const).map(
    (value) => ({
      value,
      label: t(`rule.${value}`),
      tone: (
        {
          ask: "info",
          auto: "success",
          owner: "violet",
          block: "danger",
        } as const
      )[value],
    })
  )
  return (
    <ScreenPage
      title={t("title")}
      description={t("description")}
      actions={
        onAdd &&
        !readOnly && (
          <Button onClick={onAdd}>
            <Icon name="plus" />
            {t("add")}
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
          {saved && (
            <Notice
              tone="success"
              icon="circle-check"
              title={t("savedTitle", { action: t(`action.${saved}.name`) })}
            >
              {t(`savedDescription.${savedRule ?? "ask"}`)}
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
            title={t("defaultsTitle")}
            description={readOnly ? t("readOnlyDescription") : undefined}
            density="compact"
            rows={[
              {
                id: "new-tools",
                label: t("newTools"),
                description: t("newToolsDescription"),
                control: readOnly
                  ? { type: "fixed", label: t(`short.${defaults.newTools}`) }
                  : {
                      type: "segmented",
                      value: defaults.newTools,
                      options: (["ask", "auto", "block"] as const).map(
                        (value) => ({
                          value,
                          label: t(`short.${value}`),
                        })
                      ),
                      onChange: (value) =>
                        onDefaults?.({
                          newTools: value as ApprovalDefaults["newTools"],
                        }),
                    },
              },
              {
                id: "expiry",
                label: t("expiry"),
                description: t("expiryDescription"),
                control: readOnly
                  ? {
                      type: "fixed",
                      label: t(`expiryOption.${defaults.expiry}`),
                    }
                  : {
                      type: "select",
                      value: defaults.expiry,
                      options: (["1h", "24h", "7d"] as const).map((value) => ({
                        value,
                        label: t(`expiryOption.${value}`),
                      })),
                      onChange: (value) =>
                        onDefaults?.({
                          expiry: value as ApprovalDefaults["expiry"],
                        }),
                    },
              },
              {
                id: "answered-by",
                label: t("answeredBy"),
                description: t("answeredByDescription"),
                control: readOnly
                  ? {
                      type: "fixed",
                      label: t(`answeredByOption.${defaults.answeredBy}`),
                    }
                  : {
                      type: "select",
                      value: defaults.answeredBy,
                      options: (["requester", "owner", "anyone"] as const).map(
                        (value) => ({
                          value,
                          label: t(`answeredByOption.${value}`),
                        })
                      ),
                      confirm: t("answeredByConfirm"),
                      onChange: (value) =>
                        onDefaults?.({
                          answeredBy: value as ApprovalDefaults["answeredBy"],
                        }),
                    },
              },
            ]}
          />
          <SettingsList
            title={t("rulesTitle")}
            description={t("rulesDescription")}
            density="compact"
            rows={rules.map((rule) => ({
              id: rule.action,
              label: t(`action.${rule.action}.name`),
              description: (
                <>
                  {t(`action.${rule.action}.description`)}
                  {rule.asked !== undefined && (
                    <span className="block">
                      {t("asked", { count: rule.asked })}
                    </span>
                  )}
                </>
              ),
              control: readOnly
                ? {
                    type: "fixed",
                    label: t(`rule.${rule.rule}`),
                    tone: ruleOptions.find((o) => o.value === rule.rule)?.tone,
                  }
                : {
                    type: "select",
                    value: rule.rule,
                    options: ruleOptions,
                    confirm: t("ruleConfirm", {
                      action: t(`action.${rule.action}.name`),
                    }),
                    onChange: (value) =>
                      onRule?.(rule.action, value as ApprovalRuleKind),
                  },
            }))}
            footer={t("footer")}
          />
        </div>
      )}
    </ScreenPage>
  )
}

/**
 * The shape of the loaded page: the head, the three defaults, the eight rules. `actions`: the head's buttons (none until
 * rules for single tools exist); `lines`: three when each rule also says how often it was asked.
 */
export function ApprovalsSkeleton({
  actions = 1,
  lines = 3,
}: {
  actions?: number
  lines?: 2 | 3
}) {
  return (
    <ScreenPageSkeleton actions={actions}>
      <div className="grid gap-4">
        <SettingsCardSkeleton rows={3} control="select" />
        <SettingsCardSkeleton rows={8} lines={lines} control="select" />
      </div>
    </ScreenPageSkeleton>
  )
}
