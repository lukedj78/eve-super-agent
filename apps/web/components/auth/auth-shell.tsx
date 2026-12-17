import { useTranslations } from "next-intl"
import { Kbd } from "@eve-super-agent/ui/components/kbd"

// The split of the access boards (A1, A3, A8, A9): the dark side with the Eve hub and the promise on the left (large
// screens only), the form on the right. The hub is the brand mark: Eve in the highlighter yellow, its tools around it.
const KEYS = ["M", "C", "{}", "#", "F", "W"] as const

export function AuthShell({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const t = useTranslations("Auth")
  return (
    <div className="grid min-h-svh bg-background text-foreground lg:grid-cols-2">
      <aside className="dark relative hidden flex-col justify-between bg-background p-12 text-foreground lg:flex">
        <span className="text-(length:--text-subheading)">{t("brand")}</span>
        <div
          aria-hidden
          className="flex flex-wrap items-center justify-center gap-6"
        >
          {KEYS.map((key) => (
            <Kbd key={key} className="size-16">
              {key}
            </Kbd>
          ))}
        </div>
        <div className="flex max-w-md flex-col gap-3">
          <p className="text-(length:--text-heading-sm) leading-(--leading-heading-sm)">
            {t("hero.title")}
          </p>
          <p className="text-muted-foreground">{t("hero.subtitle")}</p>
        </div>
      </aside>
      <main className="flex items-center justify-center p-6">
        <div className="flex w-full max-w-sm flex-col gap-6">{children}</div>
      </main>
    </div>
  )
}
