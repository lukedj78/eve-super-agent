"use client"

import { useTranslations } from "next-intl"
import { useState } from "react"
import { Alert, AlertDescription } from "@eve-super-agent/ui/components/alert"
import { Button } from "@eve-super-agent/ui/components/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@eve-super-agent/ui/components/card"
import { Icon } from "@eve-super-agent/ui/components/icon"

import { useRouter } from "@/i18n/navigation"
import { authClient, passkeysSupported } from "@/lib/auth-client"

import { PASSKEY_SKIPPED } from "./code-form"

// A9: offered once after the first sign-in, and skippable: a passkey is never the only way in (the email code stays).
export function PasskeyOffer() {
  const t = useTranslations("Auth")
  const router = useRouter()
  const [result, setResult] = useState<
    "success" | "cancelled" | "unsupported" | null
  >(() =>
    typeof window !== "undefined" && !passkeysSupported() ? "unsupported" : null
  )

  async function create() {
    setResult(null)
    if (!passkeysSupported()) return setResult("unsupported")
    const { error } = await authClient.passkey.addPasskey()
    if (error) return setResult("cancelled")
    setResult("success")
    router.replace("/chat")
  }

  function skip() {
    localStorage.setItem(PASSKEY_SKIPPED, "1")
    router.replace("/chat")
  }

  return (
    <>
      <Card>
        <CardHeader>
          <Icon name="key" />
          <CardTitle>{t("passkey.title")}</CardTitle>
          <CardDescription>{t("passkey.description")}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col gap-2">
            <Button type="button" onClick={create}>
              {t("passkey.create")}
            </Button>
            <Button type="button" variant="ghost" onClick={skip}>
              {t("passkey.skip")}
            </Button>
          </div>
        </CardContent>
      </Card>
      {result && (
        <Alert
          variant={
            result === "success"
              ? "success"
              : result === "cancelled"
                ? "destructive"
                : "warning"
          }
          live
        >
          <AlertDescription>{t(`passkey.${result}`)}</AlertDescription>
        </Alert>
      )}
    </>
  )
}
