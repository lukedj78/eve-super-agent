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

export default function ShowcasePage() {
  return (
    <main className="mx-auto flex max-w-(--page-max-width) flex-col gap-10 px-(--page-gutter,24px) py-12">
      <h1 className="text-(length:--text-heading) leading-(--leading-heading) font-(--font-weight-heading)">
        Showcase
      </h1>

      <section className="flex flex-col gap-3">
        <h2 className="text-(length:--text-subheading)">Colors</h2>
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
        <h2 className="text-(length:--text-subheading)">Buttons</h2>
        <div className="flex flex-wrap gap-3">
          <Button>Primary</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="outline">Outline</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="destructive">Destructive</Button>
          <Button disabled>Disabled</Button>
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-(length:--text-subheading)">Alerts</h2>
        <Alert>
          <AlertTitle>Heads up</AlertTitle>
          <AlertDescription>Status colors are their own, never the yellow.</AlertDescription>
        </Alert>
      </section>
    </main>
  )
}
