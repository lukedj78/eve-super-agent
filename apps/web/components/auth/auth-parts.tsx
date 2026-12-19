import type { ReactNode } from "react"
import { Alert, AlertDescription } from "@eve-super-agent/ui/components/alert"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@eve-super-agent/ui/components/card"
import { FieldDescription } from "@eve-super-agent/ui/components/field"
import { Icon, type IconName } from "@eve-super-agent/ui/components/icon"

import { Link } from "@/i18n/navigation"

// The parts every access screen (A1 to A11) shares, so each page is only its form: the access card with the page's one
// heading, the notice inside it, and the line that switches between signing in and signing up. Sizes in DESIGN.md,
// "Pagine di accesso".

/** The access card: 480px wide, framed on a computer and bare on a phone, its title the page's `h1`. */
export function AuthCard({
  title,
  description,
  icon,
  lead,
  children,
}: Readonly<{
  title: string
  description?: ReactNode
  /** A mark over the title (the passkey's key), from the kit's icons. */
  icon?: IconName
  /** What the card is about, over its title (the workspace an invitation opens). */
  lead?: ReactNode
  children: ReactNode
}>) {
  return (
    <Card size="lg" phone="bare">
      <CardHeader>
        {icon && <Icon name={icon} size={24} />}
        {lead}
        <CardTitle render={<h1 />}>{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  )
}

const NOTICE = {
  error: { variant: "destructive", icon: "circle-alert" },
  warning: { variant: "warning", icon: "triangle-alert" },
  success: { variant: "success", icon: "circle-check" },
  info: { variant: "primary", icon: "info" },
} as const

/**
 * A message about the whole form (no passkey on this device, a new code is on its way), at the top of the card and
 * announced as it appears. A message about one field goes under that field instead (`Field invalid` + `FieldError`).
 */
export function AuthNotice({
  tone,
  children,
}: Readonly<{ tone: keyof typeof NOTICE; children: ReactNode }>) {
  const { variant, icon } = NOTICE[tone]
  return (
    <Alert variant={variant} inset live>
      <Icon name={icon} />
      <AlertDescription>{children}</AlertDescription>
    </Alert>
  )
}

/** "No account yet? Sign up" under the form, and its way back. */
export function AuthSwitch({
  question,
  action,
  href,
}: Readonly<{
  question: string
  action: string
  href: "/sign-in" | "/sign-up" | "/sign-in/recover"
}>) {
  return (
    <FieldDescription className="text-center">
      {question}{" "}
      <Link href={href} className="underline underline-offset-4">
        {action}
      </Link>
    </FieldDescription>
  )
}
