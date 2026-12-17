import { getFormatter, getNow, getTranslations } from "next-intl/server"
import { Button } from "@eve-super-agent/ui/components/button"
import { FieldGroup } from "@eve-super-agent/ui/components/field"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
} from "@eve-super-agent/ui/components/table"

import { AuthCard, AuthNotice } from "@/components/auth/auth-parts"
import { Link } from "@/i18n/navigation"
import { pageTitle } from "@/lib/page-title"

export const generateMetadata = pageTitle("Auth", "authError.title")

/** Better Auth's error codes, as the reason the page gives. Anything else is the generic reason. */
const REASONS: Record<string, "expired" | "restart"> = {
  invalid_token: "expired",
  token_expired: "expired",
  expired_token: "expired",
  state_mismatch: "restart",
  state_not_found: "restart",
  please_restart_the_process: "restart",
}

// A6: where a sign-in that ends in a redirect lands when it fails (Better Auth's errorURL). It says why in the page's
// language and keeps the code as a reference for support; it never shows Better Auth's own message.
export default async function AuthErrorPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>
}) {
  const { error } = await searchParams
  const [t, format, now] = await Promise.all([
    getTranslations("Auth"),
    getFormatter(),
    getNow(),
  ])
  const code = (error ?? "").toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 64)
  const reason = REASONS[code] ?? "generic"
  return (
    <AuthCard title={t("authError.title")}>
      <FieldGroup>
        <AuthNotice tone="error">{t(`authError.reasons.${reason}`)}</AuthNotice>
        <Table appearance="inset">
          <TableBody>
            <TableRow>
              <TableHead scope="row">{t("authError.reference")}</TableHead>
              <TableCell>{code || "unknown"}</TableCell>
            </TableRow>
            <TableRow>
              <TableHead scope="row">{t("authError.time")}</TableHead>
              <TableCell>
                {format.dateTime(now, { dateStyle: "medium", timeStyle: "short" })}
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
        <Button size="lg" render={<Link href="/sign-in" />}>
          {t("authError.back")}
        </Button>
      </FieldGroup>
    </AuthCard>
  )
}
