import type { ReactNode } from "react"

// A system page (boards J1 and J2, DESIGN.md, System pages): a 480px column in the middle of the panel, a small
// capital label (404, Error), the title in heading-lg, one line on what happened and what to do, an optional note,
// then the actions. The label is drawn as the sidebar's group labels;: one primary, the other outline.
export function SystemPage({
  label,
  title,
  description,
  note,
  actions,
}: {
  label: string
  title: ReactNode
  description: ReactNode
  note?: ReactNode
  actions: ReactNode
}) {
  return (
    <div className="grid min-h-full flex-1 place-items-center p-6 max-md:p-4">
      <div className="grid w-full max-w-[480px] gap-4">
        <p className="m-0 text-caption font-label tracking-wider text-muted-foreground uppercase">
          {label}
        </p>
        <div className="grid gap-3">
          <h1 className="m-0 text-(length:--text-heading) leading-(--leading-heading) font-(--font-weight-heading) md:text-(length:--text-heading-lg) md:leading-(--leading-heading-lg)">
            {title}
          </h1>
          <p className="m-0 text-muted-foreground">{description}</p>
        </div>
        {note}
        <div className="flex flex-wrap gap-2 pt-1">{actions}</div>
      </div>
    </div>
  )
}
