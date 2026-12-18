import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { PersonalMemoryScreen } from "@/components/screens/memory/personal-memory-screen"
import { getPersonalMemoryPage } from "@/lib/memory/data"
import { personalMemoryView } from "@/lib/memory/view"
import { pageTitle } from "@/lib/page-title"

export const generateMetadata = pageTitle("Screens.F3", "title")

// F3: Personal memory with the import dialog open, so the import has an address of its own (a link from a chat, or
// from the empty memory). Closing it goes back to /settings/memory.
export default async function ImportMemoryPage() {
  const [t, f1, f3, page] = await Promise.all([
    getTranslations("Settings"),
    getTranslations("Screens.F1"),
    getTranslations("Screens.F3"),
    getPersonalMemoryPage(),
  ])
  return (
    <AppPage
      crumbs={[
        { label: t("area") },
        { label: f1("title"), href: "/settings/memory" },
        { label: f3("title") },
      ]}
    >
      <PersonalMemoryScreen
        memories={await personalMemoryView(page.memories)}
        settings={page.settings}
        importing
      />
    </AppPage>
  )
}
