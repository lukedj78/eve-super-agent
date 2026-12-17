import Link from "next/link"

import { Button } from "@eve-super-agent/ui/components/button"

export default function Page() {
  return (
    <main className="mx-auto flex min-h-svh max-w-(--page-max-width) flex-col justify-center gap-6 px-(--page-gutter,24px)">
      <h1 className="text-(length:--text-heading-lg) leading-(--leading-heading-lg) font-(--font-weight-heading-lg) tracking-(--tracking-heading-lg)">
        Eve Super Agent
      </h1>
      <p className="max-w-prose text-(length:--text-body) text-muted-foreground">
        Scaffold ready. Screens come from the ui-agent catalogue, one approved batch at a time.
      </p>
      <div>
        <Button render={<Link href="/showcase" />}>Showcase</Button>
      </div>
    </main>
  )
}
