"use client"

import {
  CapabilitiesSkeleton,
  CapabilitiesView,
} from "@/components/screens/admin/h2-capabilities"
import {
  ProvidersSkeleton,
  ProvidersView,
} from "@/components/screens/admin/h3-providers"
import {
  ApprovalsSkeleton,
  ApprovalsView,
} from "@/components/screens/admin/h4-approvals"
import { AuditSkeleton, AuditView } from "@/components/screens/admin/h5-audit"
import { ConfirmChangeView } from "@/components/screens/admin/h6-confirm-change"
import {
  ChannelsSkeleton,
  ChannelsView,
} from "@/components/screens/admin/h7-channels"
import {
  AccessSkeleton,
  AccessView,
} from "@/components/screens/admin/h8-access"
import {
  WebhooksSkeleton,
  WebhooksView,
} from "@/components/screens/admin/h9-webhooks"
import { WatchSkeleton, WatchView } from "@/components/screens/admin/h10-watch"
import { EvalsSkeleton, EvalsView } from "@/components/screens/admin/h11-evals"
import {
  TemplatesSkeleton,
  TemplatesView,
} from "@/components/screens/admin/h13-templates"
import {
  DataRolesSkeleton,
  DataRolesView,
} from "@/components/screens/admin/h12-data-roles"

import {
  APPROVAL_DEFAULTS,
  APPROVAL_RULES,
  APPROVAL_RULES_SAVED,
  AUDIT,
  AUDIT_UNDONE,
  CHANNELS,
  CHANNELS_CONNECTING,
  CHANNELS_EXPIRED,
  DATA_ROLES,
  DATA_SOURCES,
  DELIVERIES,
  EVAL_RESULTS,
  EVAL_RUN,
  LISTED_PEOPLE,
  LOAD_ERROR,
  MODULES,
  NEW_TOKEN,
  PLACE_ACCESS,
  PROVIDERS,
  PROVIDERS_CHECKING,
  PROVIDERS_REJECTED,
  ROLE_ACCESS,
  ROUTING,
  RUNBOOK,
  WATCHED,
  WEBHOOKS,
  WORKSPACE,
} from "../fixtures/admin"
import type { BoardArea } from "../registry"

const noop = () => {}
const STATES = ["ready", "loading", "empty", "error"] as const
const error = (state: string) => (state === "error" ? LOAD_ERROR : undefined)

export const ADMIN: BoardArea = {
  key: "admin",
  label: "H · Admin",
  entries: [
    {
      id: "H2",
      title: "Capabilities",
      area: "admin",
      route: "/admin/capabilities",
      nav: "admin",
      crumbs: ["Admin", "Capabilities"],
      // Never empty: the core modules are always there.
      states: ["ready", "loading", "error"],
      render: (state) =>
        state === "loading" ? (
          <CapabilitiesSkeleton />
        ) : (
          <CapabilitiesView
            modules={MODULES}
            workspace={WORKSPACE}
            error={error(state)}
            onOpenEvals={noop}
            onRetry={noop}
          />
        ),
    },
    {
      id: "H3",
      title: "Model providers and key status",
      area: "admin",
      route: "/admin/providers",
      nav: "admin",
      crumbs: ["Admin", "Model providers"],
      states: [
        ...STATES,
        "extra-key-rejected",
        "extra-checking",
        "extra-saved",
        "extra-fallback",
        "extra-no-model",
      ],
      render: (state) =>
        state === "loading" ? (
          <ProvidersSkeleton />
        ) : (
          <ProvidersView
            providers={
              state === "empty"
                ? []
                : state === "extra-key-rejected"
                  ? PROVIDERS_REJECTED
                  : state === "extra-checking"
                    ? PROVIDERS_CHECKING
                    : PROVIDERS
            }
            routing={ROUTING}
            deployment={
              state === "extra-fallback"
                ? {
                    provider: "gateway",
                    skipped: [{ provider: "anthropic", reason: "refused" }],
                  }
                : state === "extra-no-model"
                  ? {
                      provider: null,
                      skipped: [
                        { provider: "anthropic", reason: "refused" },
                        { provider: "gateway", reason: "missing" },
                        { provider: "opencode-go", reason: "missing" },
                      ],
                    }
                  : undefined
            }
            notice={
              state === "extra-key-rejected"
                ? {
                    kind: "rejected",
                    provider: "Local gateway on the studio server",
                  }
                : state === "extra-saved"
                  ? {
                      kind: "saved",
                      provider: "Local gateway on the studio server",
                    }
                  : undefined
            }
            error={error(state)}
            onAdd={noop}
            onRetry={noop}
          />
        ),
    },
    {
      id: "H4",
      title: "Approval policy",
      area: "admin",
      route: "/admin/approvals",
      nav: "admin",
      crumbs: ["Admin", "Approval policy"],
      // Never empty: every kind of action has a rule.
      states: ["ready", "loading", "error", "extra-saved"],
      render: (state) =>
        state === "loading" ? (
          <ApprovalsSkeleton />
        ) : (
          <ApprovalsView
            defaults={APPROVAL_DEFAULTS}
            rules={
              state === "extra-saved" ? APPROVAL_RULES_SAVED : APPROVAL_RULES
            }
            saved={state === "extra-saved" ? "send" : undefined}
            error={error(state)}
            onAdd={noop}
            onRetry={noop}
          />
        ),
    },
    {
      id: "H5",
      title: "Audit trail with undo",
      area: "admin",
      route: "/admin/audit",
      nav: "audit",
      crumbs: ["Admin", "Audit trail"],
      states: [...STATES, "extra-undone"],
      render: (state) =>
        state === "loading" ? (
          <AuditSkeleton />
        ) : (
          <AuditView
            events={
              state === "empty"
                ? []
                : state === "extra-undone"
                  ? AUDIT_UNDONE
                  : AUDIT
            }
            undone={state === "extra-undone" ? AUDIT[0]!.change : undefined}
            error={error(state)}
            onRetry={noop}
          />
        ),
    },
    {
      id: "H6",
      title: "Confirm irreversible change",
      area: "admin",
      route: "/admin/capabilities (dialog)",
      nav: "admin",
      crumbs: ["Admin", "Capabilities"],
      // A dialog reads no data: it opens, the name is typed, the change fails or goes through.
      states: ["ready", "extra-typed", "error", "extra-done"],
      render: (state) => (
        <ConfirmChangeView
          modules={MODULES}
          target="browser"
          count={4}
          workspace={WORKSPACE}
          typed={state === "extra-typed" || state === "error" ? WORKSPACE : ""}
          error={state === "error" ? {} : undefined}
          done={state === "extra-done"}
        />
      ),
    },
    {
      id: "H7",
      title: "Channels",
      area: "admin",
      route: "/admin/channels",
      nav: "channels",
      crumbs: ["Admin", "Channels"],
      // Never empty: every channel Eve supports is listed, set up or not.
      states: [
        "ready",
        "loading",
        "error",
        "extra-expired",
        "extra-connecting",
        "extra-connected",
      ],
      render: (state) =>
        state === "loading" ? (
          <ChannelsSkeleton />
        ) : (
          <ChannelsView
            channels={
              state === "extra-expired"
                ? CHANNELS_EXPIRED
                : state === "extra-connecting"
                  ? CHANNELS_CONNECTING
                  : CHANNELS
            }
            notice={
              state === "extra-expired"
                ? { kind: "expired", channel: "linear", detail: "15 Dec" }
                : state === "extra-connected"
                  ? {
                      kind: "connected",
                      channel: "discord",
                      detail:
                        "Eve now answers mentions in 3 channels of Acme community.",
                    }
                  : undefined
            }
            error={error(state)}
            onRetry={noop}
          />
        ),
    },
    {
      id: "H8",
      title: "Who can trigger the agent",
      area: "admin",
      route: "/admin/access",
      nav: "members",
      crumbs: ["Admin", "Access"],
      // Never empty: every role has a rule.
      states: ["ready", "loading", "error", "extra-saved"],
      render: (state) =>
        state === "loading" ? (
          <AccessSkeleton />
        ) : (
          <AccessView
            roles={ROLE_ACCESS}
            places={PLACE_ACCESS}
            people={LISTED_PEOPLE}
            saved={
              state === "extra-saved" ? "Priya Nair: Ask only." : undefined
            }
            error={error(state)}
            onRetry={noop}
          />
        ),
    },
    {
      id: "H9",
      title: "Webhook intake and tokens",
      area: "admin",
      route: "/admin/webhooks",
      nav: "channels",
      crumbs: ["Admin", "Webhooks"],
      states: [...STATES, "extra-new-token"],
      render: (state) =>
        state === "loading" ? (
          <WebhooksSkeleton />
        ) : (
          <WebhooksView
            webhooks={state === "empty" ? [] : WEBHOOKS}
            deliveries={DELIVERIES}
            newToken={state === "extra-new-token" ? NEW_TOKEN : undefined}
            error={error(state)}
            onRetry={noop}
          />
        ),
    },
    {
      id: "H10",
      title: "Watched channels and runbook defaults",
      area: "admin",
      route: "/admin/watch",
      nav: "channels",
      crumbs: ["Admin", "Watched channels"],
      states: STATES,
      render: (state) =>
        state === "loading" ? (
          <WatchSkeleton />
        ) : (
          <WatchView
            channels={state === "empty" ? [] : WATCHED}
            runbook={RUNBOOK}
            error={error(state)}
            onRetry={noop}
          />
        ),
    },
    {
      id: "H11",
      title: "Evals results per module",
      area: "admin",
      route: "/admin/evals",
      nav: "admin",
      crumbs: ["Admin", "Evals"],
      states: [...STATES, "extra-running"],
      render: (state) =>
        state === "loading" ? (
          <EvalsSkeleton />
        ) : (
          <EvalsView
            results={state === "empty" ? [] : EVAL_RESULTS}
            run={state === "empty" ? undefined : EVAL_RUN}
            running={
              state === "extra-running" ? { done: 212, total: 760 } : undefined
            }
            error={error(state)}
            onRetry={noop}
          />
        ),
    },
    {
      id: "H12",
      title: "Data roles per person and per channel",
      area: "admin",
      route: "/admin/data-roles",
      nav: "members",
      crumbs: ["Admin", "Data roles"],
      states: [...STATES, "extra-channels"],
      render: (state) =>
        state === "loading" ? (
          <DataRolesSkeleton />
        ) : (
          <DataRolesView
            sources={DATA_SOURCES}
            roles={state === "empty" ? [] : DATA_ROLES}
            filter={state === "extra-channels" ? "channels" : "people"}
            error={error(state)}
            onRetry={noop}
          />
        ),
    },
    {
      id: "H13",
      title: "Eve templates: where each template lives here",
      area: "admin",
      route: "/admin/templates",
      nav: "admin",
      crumbs: ["Admin", "Eve templates"],
      // Never empty: the catalogue is static. "empty" is a search with no match.
      states: [...STATES, "extra-template", "extra-screen", "extra-list"],
      render: (state) =>
        state === "loading" ? (
          <TemplatesSkeleton />
        ) : (
          <TemplatesView
            view={state === "empty" || state === "extra-list" ? "list" : "map"}
            selected={
              state === "extra-template"
                ? "T6"
                : state === "extra-screen"
                  ? "s:F5"
                  : null
            }
            query={state === "empty" ? "spreadsheet" : ""}
            error={error(state)}
            onRetry={noop}
          />
        ),
    },
  ],
}
