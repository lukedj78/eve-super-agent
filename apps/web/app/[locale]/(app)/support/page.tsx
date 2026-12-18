import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { SupportConsoleScreen } from "@/components/screens/support/support-console-screen"
import { pageTitle } from "@/lib/page-title"
import { getSupportConsolePage } from "@/lib/support/data"

export const generateMetadata = pageTitle("Screens.K1", "title")

// K1: the conversations Eve handed to a person, taken over, answered and resolved here. With the Customer support
// module off, what it would do and where it is turned on.
export default async function SupportPage({
  searchParams,
}: {
  searchParams: Promise<{ case?: string; view?: string }>
}) {
  const params = await searchParams
  const [t, k1, page] = await Promise.all([
    getTranslations("App"),
    getTranslations("Screens.K1"),
    getSupportConsolePage(
      typeof params.case === "string" ? params.case : undefined,
      params.view === "resolved"
    ),
  ])
  return (
    <AppPage crumbs={[{ label: t("groups.work") }, { label: k1("title") }]}>
      <SupportConsoleScreen {...page} />
    </AppPage>
  )
}
