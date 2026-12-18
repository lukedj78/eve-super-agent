"use client"

import { useTranslations } from "next-intl"

import { AppPage } from "@/components/app/app-page"
import { SharedSessionView } from "@/components/screens/chat/b4-shared-session"

const NONE = { title: "", owner: "", started: "", turns: [] }

export default function SessionLinkError({
  error,
  retry,
}: {
  error: unknown
  retry: () => void
}) {
  const t = useTranslations("Chat")
  const b4 = useTranslations("Screens.B4")
  const digest =
    error instanceof Error
      ? (error as Error & { digest?: string }).digest
      : undefined
  return (
    <AppPage
      crumbs={[
        { label: t("crumb"), href: "/chat" },
        { label: b4("pageTitle") },
      ]}
    >
      <SharedSessionView session={NONE} error={{ digest }} onRetry={retry} />
    </AppPage>
  )
}
