import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { ChannelsSkeleton } from "@/components/screens/admin/h7-channels"

export default async function ChannelsLoading() {
  const [t, h7] = await Promise.all([
    getTranslations("Admin"),
    getTranslations("Screens.H7"),
  ])
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: h7("title") }]}>
      <ChannelsSkeleton />
    </AppPage>
  )
}
