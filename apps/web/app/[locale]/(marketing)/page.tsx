import { getTranslations } from "next-intl/server"

import { Button } from "@eve-super-agent/ui/components/button"

import { Link } from "@/i18n/navigation"

export default async function Page() {
  const t = await getTranslations("Home")
  return (
    <main className="mx-auto flex min-h-svh max-w-(--page-max-width) flex-col justify-center gap-6 px-(--page-gutter,24px)">
      <h1 className="text-(length:--text-heading-lg) leading-(--leading-heading-lg) font-(--font-weight-heading-lg) tracking-(--tracking-heading-lg)">
        {t("title")}
      </h1>
      <p className="max-w-prose text-(length:--text-body) text-muted-foreground">
        {t("description")}
      </p>
      <div>
        <Button render={<Link href="/showcase" />}>{t("showcase")}</Button>
      </div>
    </main>
  )
}
