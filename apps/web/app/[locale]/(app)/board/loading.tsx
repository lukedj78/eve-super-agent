import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { BoardSkeleton } from "@/components/screens/work/e16-board"

export default async function BoardLoading() {
  const t = await getTranslations("Screens.E16")
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: t("title") }]}>
      <BoardSkeleton />
    </AppPage>
  )
}
