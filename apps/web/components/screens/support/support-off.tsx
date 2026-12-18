"use client"

import { useTranslations } from "next-intl"
import { Button } from "@eve-super-agent/ui/components/button"
import { Icon } from "@eve-super-agent/ui/components/icon"

import { ScreenEmpty } from "../parts"

// K1 and K2 when the Customer support module is off in the workspace: what it would do, and for an owner or an admin
// the way to Capabilities, where it is turned on. A member is told to ask them.
export function SupportOff({
  manager,
  onOpenCapabilities,
}: {
  manager: boolean
  onOpenCapabilities?: () => void
}) {
  const t = useTranslations("Screens.K1.off")
  return (
    <ScreenEmpty
      icon="inbox"
      title={t("title")}
      description={manager ? t("manager") : t("member")}
      action={
        manager && (
          <Button variant="outline" onClick={onOpenCapabilities}>
            <Icon name="shapes" />
            {t("open")}
          </Button>
        )
      }
    />
  )
}
