import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import { pageTitle } from "@/lib/page-title"
import { getSecurity } from "@/lib/settings/data"

import { SecurityScreen } from "./security-screen"

export const generateMetadata = pageTitle("Settings", "security.title")

// A10: passkeys and sessions read on the server for the signed-in person. Passkeys are made in the browser (WebAuthn),
// so the page's actions run in SecurityScreen.
export default async function SecurityPage() {
  const [t, security] = await Promise.all([
    getTranslations("Settings"),
    getSecurity(),
  ])
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: t("security.title") }]}>
      <SecurityScreen security={security} />
    </AppPage>
  )
}
