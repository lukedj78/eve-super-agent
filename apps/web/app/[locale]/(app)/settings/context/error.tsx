"use client"

import { useTranslations } from "next-intl"

import { AppPage } from "@/components/app/app-page"
import { AgentContextView } from "@/components/screens/settings/g3-agent-context"

const EMPTY = {
  agentName: "",
  yourName: "",
  about: "",
  email: "",
  phone: "",
  address: "",
  birthday: "",
}

export default function AgentContextError({
  error,
  retry,
}: {
  error: unknown
  retry: () => void
}) {
  const t = useTranslations("Settings")
  const g3 = useTranslations("Screens.G3")
  const digest =
    error instanceof Error
      ? (error as Error & { digest?: string }).digest
      : undefined
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: g3("title") }]}>
      <AgentContextView
        context={EMPTY}
        uses={{ address: false, birthday: false, learn: true }}
        error={{ digest }}
        onRetry={retry}
      />
    </AppPage>
  )
}
