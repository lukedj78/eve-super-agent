import { getTranslations } from "next-intl/server"

import { AppPage } from "@/components/app/app-page"
import type { VaultTab } from "@/components/screens/settings/g9-vault"
import { VaultScreen } from "@/components/screens/settings/vault-screen"
import { pageTitle } from "@/lib/page-title"
import { getVaultPage } from "@/lib/vault/data"

export const generateMetadata = pageTitle("Screens.G9", "title")

const TABS = new Set(["logins", "cards", "addresses", "contacts", "import"])

// G9: the signed-in person's vault in the active workspace, open for fifteen minutes from a private link or a sign-in.
export default async function VaultPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const [t, g9, page, query] = await Promise.all([
    getTranslations("Settings"),
    getTranslations("Screens.G9"),
    getVaultPage(),
    searchParams,
  ])
  const tab = String(query.tab ?? "")
  return (
    <AppPage crumbs={[{ label: t("area") }, { label: g9("title") }]}>
      <VaultScreen
        page={page}
        tab={TABS.has(tab) ? (tab as VaultTab) : undefined}
      />
    </AppPage>
  )
}
