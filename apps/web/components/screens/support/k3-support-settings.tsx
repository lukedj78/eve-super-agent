"use client"

import { useTranslations } from "next-intl"
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@eve-super-agent/ui/components/alert"
import { Button } from "@eve-super-agent/ui/components/button"
import { Card } from "@eve-super-agent/ui/components/card"
import { Icon } from "@eve-super-agent/ui/components/icon"
import {
  Item,
  ItemActions,
  ItemContent,
  ItemGroup,
} from "@eve-super-agent/ui/components/item"
import { Skeleton } from "@eve-super-agent/ui/components/skeleton"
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

// K3 · Support settings (/admin/support, admins): the rules Eve follows with customers. Policy (refund window, what
// Eve refunds alone, cancels and returns, address changes), the channels customers reach Eve on, and the ticket
// system an escalation opens a case in, with a connection test. Template: none (ours); T27 keeps the policy in code
// (agent/lib/policy.ts) and the tickets behind a file to replace (agent/lib/helpdesk.ts): here an admin sets both.

export type SupportPolicy = {
  refundDays: string
  refundLimit: string
  currency: string
  cancelBeforeShipping: boolean
  returns: boolean
  addressAfterShipping: boolean
  overLimit: "escalate" | "owner"
  /** The knowledge folder Eve answers customers' questions from (C-14), or "none". */
  helpFolder: string
}

/** A knowledge folder open to the whole workspace, that can hold the help articles. */
export type HelpFolder = { id: string; name: string }

export type SupportChannel = {
  id: string
  name: string
  detail: string
  on: boolean
}

export type TicketSystem = {
  system: "built-in" | "email" | "webhook"
  /** The support inbox (email) or the help desk's https address (webhook). */
  target?: string
  /** ok: the last test passed. failed: it did not. */
  test?: "ok" | "failed"
  testedAt?: string
}

export function SupportSettingsView({
  policy,
  helpFolders = [],
  channels,
  tickets,
  saved,
  failure,
  testing = false,
  error,
  onPolicyChange,
  onChannelChange,
  onTicketsChange,
  onTest,
  onSave,
  onRetry,
}: {
  policy: SupportPolicy
  /** The folders the help articles can come from. */
  helpFolders?: readonly HelpFolder[]
  channels: readonly SupportChannel[]
  tickets: TicketSystem
  /** The last save went through. */
  saved?: boolean
  /** The last save did not go through: why, in a sentence. */
  failure?: string
  /** A connection test is running. */
  testing?: boolean
  error?: ScreenError
  onPolicyChange?: (policy: SupportPolicy) => void
  onChannelChange?: (id: string, on: boolean) => void
  onTicketsChange?: (tickets: TicketSystem) => void
  onTest?: () => void
  onSave?: () => void
  onRetry?: () => void
}) {
  const t = useTranslations("Screens.K3")
  const set = (patch: Partial<SupportPolicy>) =>
    onPolicyChange?.({ ...policy, ...patch })

  const policyRows: SettingRow[] = [
    {
      id: "refund-days",
      label: t("refundDays"),
      description: t("refundDaysDetail"),
      control: {
        type: "input",
        value: policy.refundDays,
        unit: t("days"),
        onChange: (refundDays) => set({ refundDays }),
      },
    },
    {
      id: "refund-limit",
      label: t("refundLimit"),
      description: t("refundLimitDetail"),
      control: {
        type: "input",
        value: policy.refundLimit,
        unit: policy.currency,
        inputMode: "decimal",
        wide: true,
        onChange: (refundLimit) => set({ refundLimit }),
      },
    },
    {
      id: "over-limit",
      label: t("overLimit"),
      description: t("overLimitDetail"),
      control: {
        type: "select",
        value: policy.overLimit,
        options: [
          { value: "escalate", label: t("overLimitEscalate") },
          { value: "owner", label: t("overLimitOwner") },
        ],
        onChange: (value) =>
          set({ overLimit: value as SupportPolicy["overLimit"] }),
      },
    },
    {
      id: "cancel",
      label: t("cancel"),
      description: t("cancelDetail"),
      control: {
        type: "switch",
        checked: policy.cancelBeforeShipping,
        onChange: (cancelBeforeShipping) => set({ cancelBeforeShipping }),
      },
    },
    {
      id: "returns",
      label: t("returns"),
      description: t("returnsDetail"),
      control: {
        type: "switch",
        checked: policy.returns,
        onChange: (returns) => set({ returns }),
      },
    },
    {
      id: "address",
      label: t("address"),
      description: t("addressDetail"),
      control: {
        type: "switch",
        checked: policy.addressAfterShipping,
        onChange: (addressAfterShipping) => set({ addressAfterShipping }),
      },
    },
    {
      id: "help",
      label: t("help"),
      description: t("helpDetail"),
      control: {
        type: "select",
        value: policy.helpFolder,
        options: [
          { value: "none", label: t("helpNone") },
          ...helpFolders.map((folder) => ({
            value: folder.id,
            label: folder.name,
          })),
        ],
        onChange: (helpFolder) => set({ helpFolder }),
      },
    },
  ]

  const channelRows: SettingRow[] = channels.map((channel) => ({
    id: channel.id,
    label: channel.name,
    description: channel.detail,
    control: {
      type: "switch",
      checked: channel.on,
      onChange: (on) => onChannelChange?.(channel.id, on),
    },
  }))

  const ticketRows: SettingRow[] = [
    {
      id: "system",
      label: t("system"),
      description: t("systemDetail"),
      control: {
        type: "select",
        value: tickets.system,
        options: [
          { value: "built-in", label: t("systemBuiltIn") },
          { value: "email", label: t("systemEmail") },
          { value: "webhook", label: t("systemWebhook") },
        ],
        onChange: (value) =>
          onTicketsChange?.({
            ...tickets,
            system: value as TicketSystem["system"],
          }),
      },
    },
    ...(tickets.system === "built-in"
      ? []
      : [
          {
            id: "target",
            label:
              tickets.system === "email"
                ? t("targetEmail")
                : t("targetWebhook"),
            description:
              tickets.system === "email"
                ? t("targetEmailDetail")
                : t("targetWebhookDetail"),
            stack: true,
            control: {
              type: "input",
              value: tickets.target ?? "",
              inputMode: tickets.system === "email" ? "email" : "url",
              placeholder:
                tickets.system === "email"
                  ? t("targetEmailPlaceholder")
                  : t("targetWebhookPlaceholder"),
              onChange: (target) => onTicketsChange?.({ ...tickets, target }),
            },
          } satisfies SettingRow,
        ]),
    {
      id: "test",
      label: t("test"),
      description: testing
        ? t("testing")
        : tickets.test === "ok"
          ? t("testOk", { time: tickets.testedAt ?? "" })
          : tickets.test === "failed"
            ? t("testFailed", { time: tickets.testedAt ?? "" })
            : t("testNever"),
      control: {
        type: "link",
        label: t("testNow"),
        onClick: onTest ?? (() => {}),
      },
    },
  ]

  return (
    <ScreenPage
      title={t("title")}
      description={t("description")}
      actions={
        !error && (
          <Button onClick={onSave}>
            <Icon name="check" />
            {t("save")}
          </Button>
        )
      }
    >
      {error ? (
        <ScreenErrorAlert
          error={error}
          title={t("errorTitle")}
          onRetry={onRetry}
        />
      ) : (
        <div className="grid gap-6">
          {failure && (
            <Alert variant="destructive" live>
              <Icon name="circle-alert" />
              <AlertTitle>{t("failureTitle")}</AlertTitle>
              <AlertDescription>{failure}</AlertDescription>
            </Alert>
          )}
          {saved && (
            <Alert variant="success" appearance="soft" live>
              <Icon name="circle-check" />
              <AlertTitle>{t("savedTitle")}</AlertTitle>
              <AlertDescription>{t("savedDescription")}</AlertDescription>
            </Alert>
          )}
          <div className="grid items-start gap-6 lg:grid-cols-2">
            <SettingsList
              title={t("policy")}
              description={t("policyDescription")}
              density="compact"
              rows={policyRows}
            />
            <div className="grid gap-6">
              <SettingsList
                title={t("channels")}
                description={t("channelsDescription")}
                density="compact"
                rows={channelRows}
              />
              <SettingsList
                title={t("tickets")}
                description={t("ticketsDescription")}
                density="compact"
                rows={ticketRows}
                after={
                  tickets.test === "failed" && (
                    <Alert variant="destructive" inset>
                      <Icon name="circle-alert" />
                      <AlertTitle>{t("testFailedTitle")}</AlertTitle>
                      <AlertDescription>
                        {t("testFailedDescription")}
                      </AlertDescription>
                    </Alert>
                  )
                }
              />
            </div>
          </div>
        </div>
      )}
    </ScreenPage>
  )
}

/** The shape of the settings: the head with Save, the policy card of seven rows, the channels and tickets beside it. */
export function SupportSettingsSkeleton() {
  return (
    <ScreenPageSkeleton>
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <SkeletonCard rows={7} />
        <div className="grid gap-6">
          <SkeletonCard rows={3} />
          <SkeletonCard rows={2} />
        </div>
      </div>
    </ScreenPageSkeleton>
  )
}

function SkeletonCard({ rows }: { rows: number }) {
  return (
    <Card size="sm">
      <div className="grid gap-2">
        <Skeleton shape="line" className="h-4 w-32" />
        <Skeleton shape="line" className="h-3 w-64" />
      </div>
      <ItemGroup>
        {Array.from({ length: rows }, (_, i) => (
          <Item key={i} size="sm">
            <ItemContent>
              <Skeleton shape="line" className="h-3.5 w-2/5" />
              <Skeleton shape="line" className="h-3 w-3/5" />
            </ItemContent>
            <ItemActions>
              <Skeleton shape="pill" className="h-6 w-11" />
            </ItemActions>
          </Item>
        ))}
      </ItemGroup>
    </Card>
  )
}
