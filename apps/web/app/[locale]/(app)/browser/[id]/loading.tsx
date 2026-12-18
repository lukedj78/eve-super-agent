import { getTranslations } from "next-intl/server"

import { AppTopBar } from "@/components/app/app-top-bar"
import { BrowserSessionSkeleton } from "@/components/screens/browser/d1-browser-session"

export default async function BrowserSessionLoading() {
  const t = await getTranslations("Screens.D1")
  return (
    <div className="flex h-full min-h-0 flex-col">
      <AppTopBar crumbs={[{ label: t("crumb") }, { label: t("pageTitle") }]} />
      <div className="min-h-0 flex-1 overflow-y-auto">
        <BrowserSessionSkeleton />
      </div>
    </div>
  )
}
