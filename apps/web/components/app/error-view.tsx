"use client"

import { useTranslations } from "next-intl"
import { Alert, AlertDescription } from "@eve-super-agent/ui/components/alert"
import { Button } from "@eve-super-agent/ui/components/button"

import { SystemPage } from "@/components/app/system-page"
import { Link } from "@/i18n/navigation"

// J2: a page that failed to load. It says so in plain words, never the stack or a technical message; the reference
// (Next's digest) is what an admin matches in the server's log.
export function ErrorView({
  error,
  retry,
}: {
  error: unknown
  retry: () => void
}) {
  const t = useTranslations("System")
  const digest =
    error instanceof Error && "digest" in error && typeof error.digest === "string"
      ? error.digest
      : undefined
  return (
    <SystemPage
      label={t("error.label")}
      title={t("error.title")}
      description={
        digest
          ? t("error.descriptionWithReference", { reference: digest })
          : t("error.description")
      }
      note={
        <Alert variant="warning" appearance="outline-tone" size="sm">
          <AlertDescription>{t("error.note")}</AlertDescription>
        </Alert>
      }
      actions={
        <>
          <Button onClick={() => retry()}>{t("tryAgain")}</Button>
          <Button variant="outline" render={<Link href="/chat" />}>
            {t("goToChat")}
          </Button>
        </>
      }
    />
  )
}
