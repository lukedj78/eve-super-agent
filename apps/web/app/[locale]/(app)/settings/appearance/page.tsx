import type { Metadata } from "next"
import { getTranslations } from "next-intl/server"

import { PageFrame } from "@/components/screens/page-frame"
import { AppearanceView } from "@/components/screens/settings/g4-appearance"
import { saveWorkspaceModel } from "@/lib/settings/actions"
import { getAppearance } from "@/lib/settings/data"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Settings")
  return { title: t("appearance.title") }
}

// G4: read on the server for the signed-in person; saved by a server action that checks the session again.
export default async function AppearancePage() {
  const [t, appearance] = await Promise.all([
    getTranslations("Settings"),
    getAppearance(),
  ])
  return (
    <PageFrame crumbs={[t("area"), t("appearance.title")]}>
      <AppearanceView
        appearance={appearance}
        onSaveModel={saveWorkspaceModel}
      />
    </PageFrame>
  )
}
