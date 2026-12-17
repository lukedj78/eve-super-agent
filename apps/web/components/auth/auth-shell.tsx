import { useTranslations } from "next-intl"

import { EveHub } from "./eve-hub"

// The split of the access boards (A1, A3, A8, A9). On large screens the dark side holds the brand, the Eve hub and the
// promise, a little under half the width (5 of 12), and the form gets the larger side; on a phone the dark side is a
// band above the form with the brand, a small hub and the promise. The dark side keeps Mercury's colours in both
// themes, its card fill and a hairline keep it apart from the page when the whole app is dark.
export function AuthShell({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const t = useTranslations("Auth")
  return (
    <div className="grid min-h-svh grid-rows-[auto_1fr] bg-background text-foreground lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:grid-rows-1">
      <aside className="dark relative grid grid-cols-[1fr_auto] items-start gap-x-6 gap-y-4 overflow-hidden border-b border-border-muted bg-card px-6 pt-6 pb-7 text-foreground lg:flex lg:flex-col lg:justify-between lg:gap-0 lg:border-r lg:border-b-0 lg:p-12 xl:p-16">
        <span className="text-(length:--text-subheading) leading-(--leading-subheading)">
          {t("brand")}
        </span>
        <EveHub
          label={t("brand")}
          className="row-span-2 size-24 self-center lg:mx-auto lg:size-auto lg:w-full lg:max-w-[400px]"
        />
        <div className="flex max-w-md flex-col gap-3">
          <p className="text-(length:--text-subheading) leading-(--leading-subheading) lg:text-(length:--text-heading-lg) lg:leading-(--leading-heading-lg) lg:tracking-(--tracking-heading-lg)">
            {t("hero.title")}
          </p>
          <p className="hidden text-muted-foreground lg:block">
            {t("hero.subtitle")}
          </p>
        </div>
      </aside>
      <main className="flex justify-center px-6 pt-8 pb-12 sm:items-center sm:py-16 lg:px-16">
        <div className="flex w-full max-w-[480px] flex-col gap-4">
          {children}
        </div>
      </main>
    </div>
  )
}
