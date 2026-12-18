"use client"

import { useTranslations } from "next-intl"

import { AppPage } from "@/components/app/app-page"
import { ChannelsView } from "@/components/screens/admin/h7-channels"

export default function ChannelsError({
  error,
  retry,
}: {
  error: unknown
  retry: () => void
}) {
  const t = useTranslations("Admin")
  const h7 = useTranslations("Screens.H7")
  const digest =
    error instanceof Error
      ? (error as Error & { digest?: string }).digest
      : undefined
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: h7("title") }]}>
      <ChannelsView channels={[]} error={{ digest }} onRetry={retry} />
    </AppPage>
  )
}
