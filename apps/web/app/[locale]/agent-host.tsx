"use client"

import { useTranslations } from "next-intl"

import "@/components/agent/bridge"
import { AgentConfirmHost } from "@/components/agent/confirm"

// The question an agent's step marked `data-agent-confirm` asks before it runs (T-16), in the person's language.
export function AgentHost() {
  const t = useTranslations("App.agentConfirm")
  return (
    <AgentConfirmHost
      labels={{
        title: t("title"),
        allowIt: t("allowIt"),
        deny: t("deny"),
        allow: t("allow"),
      }}
    />
  )
}
