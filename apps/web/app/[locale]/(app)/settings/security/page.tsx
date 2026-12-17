import type { Metadata } from "next"
import { getTranslations } from "next-intl/server"

import { PageFrame } from "@/components/screens/page-frame"
import { getSecurity } from "@/lib/settings/data"

import { SecurityScreen } from "./security-screen"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Settings")
  return { title: t("security.title") }
}

// A10: passkeys and sessions read on the server for the signed-in person. Passkeys are made in the browser (WebAuthn),
// so the page's actions run in SecurityScreen.
export default async function SecurityPage() {
  const [t, security] = await Promise.all([
    getTranslations("Settings"),
    getSecurity(),
  ])
  return (
    <PageFrame crumbs={[t("area"), t("security.title")]}>
      <SecurityScreen security={security} />
    </PageFrame>
  )
}
