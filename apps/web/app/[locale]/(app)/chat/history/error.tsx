"use client"

import { useTranslations } from "next-intl"

import { AppPage } from "@/components/app/app-page"
import { AllConversationsView } from "@/components/screens/chat/b17-all-conversations"

const NO_TOTALS = { conversations: "", messages: "", tokens: "", cost: "" }

export default function ChatHistoryError({
  error,
  retry,
}: {
  error: unknown
  retry: () => void
}) {
  const t = useTranslations("Chat")
  const b17 = useTranslations("Screens.B17")
  const digest =
    error instanceof Error
      ? (error as Error & { digest?: string }).digest
      : undefined
  return (
    <AppPage
      crumbs={[{ label: t("crumb"), href: "/chat" }, { label: b17("title") }]}
    >
      <AllConversationsView
        conversations={[]}
        totals={NO_TOTALS}
        error={{ digest }}
        onRetry={retry}
      />
    </AppPage>
  )
}
