import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { PersonalMemoryScreen } from "@/components/screens/memory/personal-memory-screen"
import { getPersonalMemoryPage } from "@/lib/memory/data"
import { personalMemoryView } from "@/lib/memory/view"
import { pageTitle } from "@/lib/page-title"

export const generateMetadata = pageTitle("Screens.F1", "title")

// F1: the signed-in person's own facts in the active workspace, read on the server; every write is a server action
// that reads the session again. The import (F3) opens over it, here or at /settings/memory/import.
export default async function MemoryPage() {
  const [t, page] = await Promise.all([
    getTranslations("Settings"),
    getPersonalMemoryPage(),
  ])
  const f1 = await getTranslations("Screens.F1")
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: f1("title") }]}>
      <PersonalMemoryScreen
        memories={await personalMemoryView(page.memories)}
        settings={page.settings}
      />
    </AppPage>
  )
}
