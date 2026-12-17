import { getTranslations } from "next-intl/server"

import { Alert, AlertDescription, AlertTitle } from "@eve-super-agent/ui/components/alert"
import { Button } from "@eve-super-agent/ui/components/button"

const swatches = [
  "background",
  "card",
  "popover",
  "foreground",
  "muted-foreground",
  "border",
  "border-muted",
  "primary",
  "selected",
  "success",
  "warning",
  "destructive",
  "info",
  "violet",
] as const

export default async function ShowcasePage() {
  const t = await getTranslations("Showcase")
  return (
    <main className="mx-auto flex max-w-(--page-max-width) flex-col gap-10 px-(--page-gutter,24px) py-12">
      <h1 className="text-(length:--text-heading) leading-(--leading-heading) font-(--font-weight-heading)">
        {t("title")}
      </h1>

      <section className="flex flex-col gap-3">
        <h2 className="text-(length:--text-subheading)">{t("colors")}</h2>
        <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {swatches.map((name) => (
            <li key={name} className="flex items-center gap-3 text-(length:--text-caption)">
              <span
                className="size-8 shrink-0 rounded-sm border border-border-muted"
                style={{ background: `var(--${name})` }}
              />
              {name}
            </li>
          ))}
        </ul>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-(length:--text-subheading)">{t("buttons")}</h2>
        <div className="flex flex-wrap gap-3">
          <Button>{t("primary")}</Button>
          <Button variant="secondary">{t("secondary")}</Button>
          <Button variant="outline">{t("outline")}</Button>
          <Button variant="ghost">{t("ghost")}</Button>
          <Button variant="destructive">{t("destructive")}</Button>
          <Button disabled>{t("disabled")}</Button>
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-(length:--text-subheading)">{t("alerts")}</h2>
        <Alert>
          <AlertTitle>{t("alertTitle")}</AlertTitle>
          <AlertDescription>{t("alertDescription")}</AlertDescription>
        </Alert>
      </section>
    </main>
  )
}
