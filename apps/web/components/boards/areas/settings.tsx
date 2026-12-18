"use client"

import {
  AgentContextSkeleton,
  AgentContextView,
} from "@/components/screens/settings/g3-agent-context"
import {
  AgentNumberSkeleton,
  AgentNumberView,
} from "@/components/screens/settings/g6-agent-number"
import {
  BrowserSkeleton,
  BrowserView,
} from "@/components/screens/settings/g8-browser"
import {
  IntegrationsSkeleton,
  IntegrationsView,
} from "@/components/screens/settings/g2-integrations"
import {
  LoginApprovalSkeleton,
  LoginApprovalView,
} from "@/components/screens/settings/g7-login-approval"
import {
  SetupSkeleton,
  SetupView,
} from "@/components/screens/settings/g5-setup"
import {
  VaultSkeleton,
  VaultView,
} from "@/components/screens/settings/g9-vault"

import {
  AGENT_NUMBER,
  BROWSER_RULES,
  CONTEXT,
  CONTEXT_BLANK,
  CONTEXT_USES,
  IDENTITIES,
  IDENTITIES_OK,
  INTEGRATIONS,
  INTEGRATIONS_ATTENTION,
  INTEGRATIONS_NONE,
  LOAD_ERROR,
  LOGIN_REQUEST,
  PASSWORD_VAULT,
  SETUP_DONE,
  SETUP_FACTS,
  SETUP_FAILED,
  SETUP_STEPS,
  SETUP_SUGGESTION,
  TEST_FAILED,
  TEST_PASSED,
  VAULT,
  VAULT_CLOSES_IN,
  VAULT_EMPTY,
  WALLET,
} from "../fixtures/settings"
import type { BoardArea } from "../registry"

const noop = () => {}
const STATES = ["ready", "loading", "empty", "error"] as const

export const SETTINGS: BoardArea = {
  key: "settings",
  label: "G · Settings",
  entries: [
    {
      id: "G2",
      title: "Integrations",
      area: "settings",
      route: "/settings/integrations",
      nav: "integrations",
      crumbs: ["Settings", "Integrations"],
      states: [
        ...STATES,
        "extra-test-passed",
        "extra-connection-error",
        "extra-disconnect",
      ],
      render: (state) =>
        state === "loading" ? (
          <IntegrationsSkeleton />
        ) : (
          <IntegrationsView
            integrations={
              state === "empty"
                ? INTEGRATIONS_NONE
                : state === "extra-connection-error"
                  ? INTEGRATIONS_ATTENTION
                  : INTEGRATIONS
            }
            test={
              state === "extra-test-passed"
                ? TEST_PASSED
                : state === "extra-connection-error"
                  ? TEST_FAILED
                  : undefined
            }
            disconnecting={
              state === "extra-disconnect"
                ? { id: "slack", pausing: 2 }
                : undefined
            }
            error={state === "error" ? LOAD_ERROR : undefined}
            onRetry={noop}
          />
        ),
    },
    {
      id: "G3",
      title: "Agent context",
      area: "settings",
      route: "/settings/context",
      nav: "settings",
      crumbs: ["Settings", "Agent context"],
      states: [...STATES, "extra-saved"],
      render: (state) =>
        state === "loading" ? (
          <AgentContextSkeleton />
        ) : (
          <AgentContextView
            context={state === "empty" ? CONTEXT_BLANK : CONTEXT}
            uses={CONTEXT_USES}
            firstVisit={state === "empty"}
            saved={state === "extra-saved"}
            error={state === "error" ? LOAD_ERROR : undefined}
            onRetry={noop}
          />
        ),
    },
    {
      id: "G5",
      title: "Setup",
      area: "settings",
      route: "/admin/setup",
      nav: "admin",
      crumbs: ["Admin", "Setup"],
      states: [
        "ready",
        "loading",
        "error",
        "extra-check-failed",
        "extra-complete",
      ],
      render: (state) =>
        state === "loading" ? (
          <SetupSkeleton />
        ) : (
          <SetupView
            steps={
              state === "extra-check-failed"
                ? SETUP_FAILED
                : state === "extra-complete"
                  ? SETUP_DONE
                  : SETUP_STEPS
            }
            facts={SETUP_FACTS}
            suggestion={SETUP_SUGGESTION}
            error={state === "error" ? LOAD_ERROR : undefined}
            onRetry={noop}
          />
        ),
    },
    {
      id: "G6",
      title: "Agent number",
      area: "settings",
      route: "/settings/channels/number",
      nav: "settings",
      crumbs: ["Settings", "Agent number"],
      states: [
        "ready",
        "loading",
        "error",
        "extra-unavailable",
        "extra-setup-required",
        "extra-verify-phone",
        "extra-verify-code",
      ],
      render: (state) =>
        state === "loading" ? (
          <AgentNumberSkeleton />
        ) : (
          <AgentNumberView
            state={
              state === "extra-unavailable"
                ? "unavailable"
                : state === "extra-setup-required"
                  ? "setup-required"
                  : "ready"
            }
            agent={
              state.startsWith("extra-verify")
                ? { ...AGENT_NUMBER, phoneVerified: false }
                : AGENT_NUMBER
            }
            check={
              state === "extra-verify-code"
                ? { code: "482913", minutes: 10 }
                : undefined
            }
            error={state === "error" ? LOAD_ERROR : undefined}
            onRetry={noop}
          />
        ),
    },
    {
      id: "G7",
      title: "External login approval",
      area: "settings",
      route: "/approve/[token]",
      nav: "none",
      crumbs: [],
      frame: "bare",
      states: [
        "ready",
        "loading",
        "error",
        "extra-approved",
        "extra-denied",
        "extra-expired",
      ],
      render: (state) =>
        state === "loading" ? (
          <LoginApprovalSkeleton />
        ) : (
          <LoginApprovalView
            request={LOGIN_REQUEST}
            state={
              state === "extra-approved"
                ? "approved"
                : state === "extra-denied"
                  ? "denied"
                  : state === "extra-expired"
                    ? "expired"
                    : "waiting"
            }
            error={state === "error" ? LOAD_ERROR : undefined}
            onRetry={noop}
          />
        ),
    },
    {
      id: "G8",
      title: "Browser identities",
      area: "settings",
      route: "/settings/browser",
      nav: "settings",
      crumbs: ["Settings", "Browser"],
      states: [...STATES, "extra-login-failed"],
      render: (state) =>
        state === "loading" ? (
          <BrowserSkeleton />
        ) : (
          <BrowserView
            identities={
              state === "empty"
                ? []
                : state === "extra-login-failed"
                  ? IDENTITIES
                  : IDENTITIES_OK
            }
            wallet={state === "empty" ? undefined : WALLET}
            manager={PASSWORD_VAULT}
            rules={BROWSER_RULES}
            failure={state === "extra-login-failed" ? "i2" : undefined}
            error={state === "error" ? LOAD_ERROR : undefined}
            onRetry={noop}
          />
        ),
    },
    {
      id: "G9",
      title: "Vault",
      area: "settings",
      route: "/settings/vault",
      nav: "settings",
      crumbs: ["Settings", "Vault"],
      states: [...STATES, "extra-cards", "extra-import", "extra-locked"],
      render: (state) =>
        state === "loading" ? (
          <VaultSkeleton />
        ) : (
          <VaultView
            items={state === "empty" ? VAULT_EMPTY : VAULT}
            tab={
              state === "extra-cards"
                ? "cards"
                : state === "extra-import"
                  ? "import"
                  : "logins"
            }
            closesIn={VAULT_CLOSES_IN}
            locked={state === "extra-locked"}
            error={state === "error" ? LOAD_ERROR : undefined}
            onRetry={noop}
          />
        ),
    },
  ],
}
