import type { ReactNode } from "react"
import { Button } from "react-email"

/** The one call to action of an email: the highlighter yellow with ink text, as the app's primary button. */
export function CtaButton({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Button
      href={href}
      className="box-border rounded-control bg-primary px-[24px] py-[12px] text-center text-label font-medium text-on-primary no-underline"
    >
      {children}
    </Button>
  )
}
