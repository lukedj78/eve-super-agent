"use client"

import { useTranslations } from "next-intl"
import { Button } from "@eve-super-agent/ui/components/button"

import { useRouter } from "@/i18n/navigation"

/** Back, as the browser's own: to the page before, or to the chat when this page was the first one. */
export function BackButton() {
  const t = useTranslations("System")
  const router = useRouter()
  return (
    <Button
      variant="outline"
      onClick={() => {
        if (window.history.length > 1) router.back()
        else router.push("/chat")
      }}
    >
      {t("back")}
    </Button>
  )
}
