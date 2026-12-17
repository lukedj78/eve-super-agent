import { getTranslations } from "next-intl/server"
import { Button } from "@eve-super-agent/ui/components/button"

import { BackButton } from "@/components/app/back-button"
import { SystemPage } from "@/components/app/system-page"
import { Link } from "@/i18n/navigation"

// J1: a page that does not exist, or that this person cannot open. On the page background, outside the shell.
export default async function NotFound() {
  const t = await getTranslations("System")
  return (
    <main className="flex min-h-svh bg-(--page)">
      <title>{t("notFound.title")}</title>
      <SystemPage
        label="404"
        title={t("notFound.title")}
        description={t("notFound.description")}
        actions={
          <>
            <Button render={<Link href="/chat" />}>{t("goToChat")}</Button>
            <BackButton />
          </>
        }
      />
    </main>
  )
}
