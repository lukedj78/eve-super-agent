"use client"

import {
  SupportConsoleSkeleton,
  SupportConsoleView,
} from "@/components/screens/support/k1-support-console"
import {
  CustomerRecordSkeleton,
  CustomerRecordView,
} from "@/components/screens/support/k2-customer-record"
import {
  SupportSettingsSkeleton,
  SupportSettingsView,
} from "@/components/screens/support/k3-support-settings"

import {
  CASES,
  CHANNELS,
  CONVERSATION,
  CUSTOMER,
  HELP_FOLDERS,
  LOAD_ERROR,
  POLICY,
  SUPPORT_ERROR,
  TICKETS,
} from "../fixtures/support"
import type { BoardArea } from "../registry"

const noop = () => {}

export const SUPPORT: BoardArea = {
  key: "support",
  label: "K · Customer support",
  entries: [
    {
      id: "K1",
      wide: true,
      title: "Support console",
      area: "support",
      route: "/support",
      nav: "support",
      crumbs: ["Work", "Support"],
      states: ["ready", "loading", "empty", "error", "extra-eve-answering"],
      render: (state) =>
        state === "loading" ? (
          <SupportConsoleSkeleton />
        ) : (
          <SupportConsoleView
            cases={state === "empty" ? [] : CASES}
            conversation={CONVERSATION}
            takeover={state !== "extra-eve-answering"}
            error={state === "error" ? SUPPORT_ERROR : undefined}
            onSelect={noop}
            onTakeoverChange={noop}
            onReply={noop}
            onResolve={noop}
            onShowResolved={noop}
            onRetry={noop}
          />
        ),
    },
    {
      id: "K2",
      title: "Customer record",
      area: "support",
      route: "/support/orders",
      nav: "support",
      crumbs: ["Support", "Orders"],
      states: ["ready", "loading", "empty", "error", "extra-no-match"],
      render: (state) =>
        state === "loading" ? (
          <CustomerRecordSkeleton />
        ) : (
          <CustomerRecordView
            query={
              state === "extra-no-match"
                ? "sofia.marinno@example.com"
                : state === "empty"
                  ? ""
                  : CUSTOMER.email
            }
            record={state === "ready" ? CUSTOMER : undefined}
            error={state === "error" ? LOAD_ERROR : undefined}
            onSearch={noop}
            onSelectOrder={noop}
            onRetry={noop}
          />
        ),
    },
    {
      id: "K3",
      title: "Support settings",
      area: "support",
      route: "/admin/support",
      nav: "admin",
      crumbs: ["Admin", "Support settings"],
      states: ["ready", "loading", "error", "extra-saved", "extra-test-failed"],
      render: (state) =>
        state === "loading" ? (
          <SupportSettingsSkeleton />
        ) : (
          <SupportSettingsView
            policy={POLICY}
            helpFolders={HELP_FOLDERS}
            channels={CHANNELS}
            tickets={
              state === "extra-test-failed"
                ? { system: "webhook", test: "failed", testedAt: "10:04" }
                : TICKETS
            }
            saved={state === "extra-saved"}
            error={state === "error" ? LOAD_ERROR : undefined}
            onPolicyChange={noop}
            onChannelChange={noop}
            onTicketsChange={noop}
            onTest={noop}
            onSave={noop}
            onRetry={noop}
          />
        ),
    },
  ],
}
