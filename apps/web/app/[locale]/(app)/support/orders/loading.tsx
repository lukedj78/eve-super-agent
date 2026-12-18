import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { CustomerRecordSkeleton } from "@/components/screens/support/k2-customer-record"

export default async function SupportOrdersLoading() {
  const [k1, k2] = await Promise.all([
    getTranslations("Screens.K1"),
    getTranslations("Screens.K2"),
  ])
  return (
    <AppPage
      crumbs={[
        { label: k1("title"), href: "/support" },
        { label: k2("title") },
      ]}
    >
      <CustomerRecordSkeleton />
    </AppPage>
  )
}
