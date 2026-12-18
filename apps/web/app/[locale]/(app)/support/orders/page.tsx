import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { CustomerRecordScreen } from "@/components/screens/support/customer-record-screen"
import { pageTitle } from "@/lib/page-title"
import { getCustomerRecordPage } from "@/lib/support/data"

export const generateMetadata = pageTitle("Screens.K2", "title")

// K2: a customer found by email or order number, their orders, and what Eve may do for each one and why.
export default async function SupportOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; order?: string }>
}) {
  const params = await searchParams
  const [k1, k2, page] = await Promise.all([
    getTranslations("Screens.K1"),
    getTranslations("Screens.K2"),
    getCustomerRecordPage(
      typeof params.q === "string" ? params.q : "",
      typeof params.order === "string" ? params.order : undefined
    ),
  ])
  return (
    <AppPage
      crumbs={[
        { label: k1("title"), href: "/support" },
        { label: k2("title") },
      ]}
    >
      <CustomerRecordScreen {...page} />
    </AppPage>
  )
}
