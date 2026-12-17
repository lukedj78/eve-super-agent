import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { pageTitle } from "@/lib/page-title"
import { AppearanceView } from "@/components/screens/settings/g4-appearance"
import { saveWorkspaceModel } from "@/lib/settings/actions"
import { getAppearance } from "@/lib/settings/data"

export const generateMetadata = pageTitle("Settings", "appearance.title")

// G4: read on the server for the signed-in person; saved by a server action that checks the session again.
export default async function AppearancePage() {
  const [t, appearance] = await Promise.all([
    getTranslations("Settings"),
    getAppearance(),
  ])
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: t("appearance.title") }]}>
      <AppearanceView
        appearance={appearance}
        onSaveModel={saveWorkspaceModel}
      />
    </AppPage>
  )
}
