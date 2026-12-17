"use client"

import { useTranslations } from "next-intl"
import { useEffect, useState, type ReactNode } from "react"
import {
  Alert,
  AlertAction,
  AlertDescription,
  AlertTitle,
} from "@eve-super-agent/ui/components/alert"
import { Button } from "@eve-super-agent/ui/components/button"

// Parts every screen view shares (components/screens/<area>/): the page's loading wrapper and its error notice.

/**
 * The skeleton of a page while it loads (DESIGN.md, Caricamento): nothing for the first 300ms, so a fast page never
 * flashes, then the placeholders; the region says it is busy.
 */
export function Loading({ children }: { children: ReactNode }) {
  const [shown, setShown] = useState(false)
  const t = useTranslations("Screens")
  useEffect(() => {
    const timer = setTimeout(() => setShown(true), 300)
    return () => clearTimeout(timer)
  }, [])
  return (
    <div aria-busy="true" aria-label={t("loading")} className="contents">
      {shown ? children : null}
    </div>
  )
}

/**
 * What a page shows when its data could not be read: what happened and one way out (DESIGN.md, Messaggi di errore).
 * `onRetry` reads again; without it there is nothing to try.
 */
export function ScreenError({
  title,
  description,
  onRetry,
}: {
  title?: string
  description?: string
  onRetry?: (() => void) | undefined
}) {
  const t = useTranslations("Screens")
  return (
    <Alert variant="destructive" appearance="soft-tone" live>
      <AlertTitle>{title ?? t("error.title")}</AlertTitle>
      <AlertDescription>
        {description ?? t("error.description")}
      </AlertDescription>
      {onRetry && (
        <AlertAction>
          <Button variant="outline" size="sm" onClick={onRetry}>
            {t("error.retry")}
          </Button>
        </AlertAction>
      )}
    </Alert>
  )
}
